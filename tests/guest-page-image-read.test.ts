import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const userId = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const authorization = `Bearer header.${btoa(JSON.stringify({ sub: userId }))}.signature`;

test('active page image reads preserve public mode and enforce pending Home-only access when enabled', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'guest';
  let featureEnabled = true;
  let imageRequests = 0;

  Object.defineProperty(globalThis, 'Deno', {
    configurable: true,
    value: {
      serve: (handler: Handler) => { captured = handler; },
      env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : 'service-key' },
    },
  });
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.includes('/guest_access_settings?')) return Response.json([{ enabled: featureEnabled }]);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: userId });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    if (url.includes('/rest/v1/page_images?')) {
      imageRequests++;
      return Response.json([{ page_name: 'home', image_url: 'https://images.example.invalid/home.png' }]);
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    await import('../supabase/functions/get-page-image/index.ts');
    assert.ok(captured);
    const handler = captured;
    const invoke = (pageName: string, token?: string) => handler(new Request(
      `https://local.example.invalid/function?pageName=${encodeURIComponent(pageName)}`,
      { headers: token ? { authorization: token } : {} },
    ));

    featureEnabled = false;
    imageRequests = 0;
    assert.equal((await invoke('home')).status, 200, 'legacy anonymous Home reads remain public when disabled');
    assert.equal(imageRequests, 1);

    featureEnabled = true;
    role = 'guest';
    imageRequests = 0;
    assert.equal((await invoke('department', authorization)).status, 200, 'approved guests can read active page images');
    assert.equal(imageRequests, 1);

    role = 'pending';
    imageRequests = 0;
    assert.equal((await invoke('department', authorization)).status, 403, 'pending accounts cannot read non-Home images');
    assert.equal(imageRequests, 0);
    assert.equal((await invoke('home', authorization)).status, 200, 'pending accounts retain Home access');
    assert.equal(imageRequests, 1);

    imageRequests = 0;
    assert.equal((await invoke('home')).status, 401, 'anonymous reads require a session when the feature is enabled');
    assert.equal(imageRequests, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
