import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const modules = [
  '../supabase/functions/staff-crud/index.ts',
  '../supabase/functions/staff-crud-enhanced/index.ts',
  '../supabase/functions/dropdown-options-crud/index.ts',
  '../supabase/functions/departments-crud/index.ts',
  '../supabase/functions/equipment-crud/index.ts',
  '../supabase/functions/vehicle-crud/index.ts',
  '../supabase/functions/fire-stations-crud/index.ts',
  '../supabase/functions/staff-expiry-status/index.ts',
];

test('service-role CRUD endpoints check roles before accessing business data', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  let businessRequests = 0;
  Object.defineProperty(globalThis, 'Deno', { configurable: true, value: {
    serve: (handler: Handler) => { captured = handler; },
    env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : 'service-key' },
  } });
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401' });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    businessRequests++;
    return Response.json([]);
  };
  try {
    for (const module of modules) {
      captured = undefined;
      await import(module);
      assert.ok(captured, `No handler registered by ${module}`);
      const invoke = (method: string) => captured!(new Request('https://local.example.invalid/function', {
        method, headers: { authorization: 'Bearer user-token', 'content-type': 'application/json' },
        ...(method === 'GET' ? {} : { body: JSON.stringify({ action: 'create' }) }),
      }));
      role = 'pending';
      businessRequests = 0;
      assert.equal((await invoke('GET')).status, 403, `${module}: pending GET`);
      assert.equal(businessRequests, 0, `${module}: pending accessed business data`);
      role = 'guest';
      assert.equal((await invoke('POST')).status, 403, `${module}: guest POST`);
      assert.equal(businessRequests, 0, `${module}: guest write accessed business data`);
      const result = await invoke('GET');
      assert.equal(result.status, 200, `${module}: guest GET`);
      assert.ok(businessRequests > 0, `${module}: allowed read did not reach business data`);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
