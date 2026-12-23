import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const userId = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const authorization = `Bearer header.${btoa(JSON.stringify({ sub: userId }))}.signature`;
const endpoints = [
  { module: '../supabase/functions/daily-vehicle-records-get/index.ts', mode: 'read' },
  { module: '../supabase/functions/daily-vehicle-records-post/index.ts', mode: 'write' },
  { module: '../supabase/functions/daily-vehicle-records-put/index.ts', mode: 'write' },
] as const;

test('daily vehicle record endpoints authorize roles before data access and retain POST reads', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  let activeModule = '';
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
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: userId });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    businessRequests++;
    if (url.includes('daily_out_of_service_vehicles?') && url.includes('select=id')) {
      return Response.json(activeModule.includes('-post/') ? [] : [{ id: 'record-1' }]);
    }
    if (init?.method === 'POST' || init?.method === 'PATCH') return Response.json([{ id: 'record-1' }]);
    return Response.json([{ id: 'record-1', record_date: '2026-12-22' }]);
  };

  try {
    for (const endpoint of endpoints) {
      captured = undefined;
      activeModule = endpoint.module;
      await import(endpoint.module);
      assert.ok(captured, `No handler registered by ${endpoint.module}`);
      const handler = captured;
      const invoke = () => handler(new Request('https://local.example.invalid/function?date=2026-12-22', {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify({ recordDate: '2026-12-22', vehiclesData: [] }),
      }));

      role = 'pending';
      businessRequests = 0;
      assert.equal((await invoke()).status, 403, `${endpoint.module}: pending access`);
      assert.equal(businessRequests, 0, `${endpoint.module}: pending reached record data`);

      role = 'guest';
      businessRequests = 0;
      if (endpoint.mode === 'read') {
        const response = await invoke();
        assert.equal(response.status, 200, 'POST-based read remains available to guests');
        assert.ok(businessRequests > 0, 'guest read reaches the record query');
        assert.deepEqual((await response.json()).data, { id: 'record-1', record_date: '2026-12-22' });
      } else {
        assert.equal((await invoke()).status, 403, `${endpoint.module}: guest write`);
        assert.equal(businessRequests, 0, `${endpoint.module}: guest reached record data`);
      }

      if (endpoint.mode === 'write') {
        role = 'user';
        businessRequests = 0;
        assert.equal((await invoke()).status, 200, `${endpoint.module}: ordinary-user behavior`);
        assert.ok(businessRequests > 0, `${endpoint.module}: permitted write did not reach its data path`);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
