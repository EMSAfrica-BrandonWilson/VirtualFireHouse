import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const actor = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const authorization = `Bearer header.${btoa(JSON.stringify({ sub: actor }))}.signature`;
const oldImage = {
  id: 'image-1', page_name: 'home', image_url: 'https://images.example.invalid/old.png', image_name: 'old.png',
};
const endpoints = [
  {
    module: '../supabase/functions/list-page-images/index.ts', method: 'GET', body: undefined,
  },
  {
    module: '../supabase/functions/upload-page-image/index.ts', method: 'POST',
    body: { imageData: 'data:image/png;base64,YQ==', fileName: 'new.png', pageName: 'home' },
  },
  {
    module: '../supabase/functions/update-page-image/index.ts', method: 'POST',
    body: { imageId: oldImage.id, imageData: 'data:image/png;base64,YQ==', fileName: 'new.png' },
  },
  {
    module: '../supabase/functions/delete-page-image/index.ts', method: 'POST', body: { imageId: oldImage.id },
  },
] as const;

test('page-image management denies guest/pending before work and preserves administrator workflows', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  let businessRequests = 0;

  Object.defineProperty(globalThis, 'Deno', {
    configurable: true,
    value: {
      serve: (handler: Handler) => { captured = handler; },
      env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : 'service-key' },
    },
  });
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: actor });
    if (url.includes('/user_roles?')) {
      return Response.json(url.includes('role_name=in.') ? [{ role_name: role }] : [{ role_name: role }]);
    }

    businessRequests++;
    if (url.includes('/rest/v1/page_images')) {
      if (url.includes('select=count')) {
        return Response.json([], { headers: { 'content-range': '0-0/0' } });
      }
      if (url.includes('id=eq.')) return Response.json([oldImage]);
      if (init?.method === 'POST' || init?.method === 'PATCH') return Response.json([{ ...oldImage, image_name: 'new.png' }]);
      return Response.json([]);
    }
    if (url.includes('/storage/v1/object/')) return Response.json({ Key: 'page-images/new.png' });
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    for (const endpoint of endpoints) {
      captured = undefined;
      await import(endpoint.module);
      assert.ok(captured, `No handler registered by ${endpoint.module}`);
      const handler = captured;
      const invoke = () => handler(new Request(`https://local.example.invalid/function${endpoint.method === 'GET' ? '?page=1' : ''}`, {
        method: endpoint.method,
        headers: { authorization, 'content-type': 'application/json' },
        ...(endpoint.body ? { body: JSON.stringify(endpoint.body) } : {}),
      }));

      for (const deniedRole of ['pending', 'guest']) {
        role = deniedRole;
        businessRequests = 0;
        assert.equal((await invoke()).status, 403, `${endpoint.module}: ${deniedRole}`);
        assert.equal(businessRequests, 0, `${endpoint.module}: ${deniedRole} reached image or storage data`);
      }

      role = 'administrator';
      businessRequests = 0;
      const response = await invoke();
      assert.equal(response.status, 200, `${endpoint.module}: administrator behavior`);
      assert.ok(businessRequests > 0, `${endpoint.module}: administrator request did not reach its data path`);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
