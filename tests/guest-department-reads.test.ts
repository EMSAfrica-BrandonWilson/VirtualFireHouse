import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;

test('department information guards user reads and preserves internal service requests', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  const businessUrls: URL[] = [];
  Object.defineProperty(globalThis, 'Deno', { configurable: true, value: {
    serve: (handler: Handler) => { captured = handler; },
    env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : 'service-key' },
  } });
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401' });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    businessUrls.push(new URL(url));
    if (url.includes('/emergency_departments?')) return Response.json([{ id: 1, dept_name: 'Test', number_of_fire_stations: 2, number_of_staff: 5, number_of_fire_vehicles: 3 }]);
    return Response.json([]);
  };
  try {
    for (const module of ['get-department-allocation-info', 'get-department-station-info']) {
      captured = undefined;
      await import(`../supabase/functions/${module}/index.ts`);
      assert.ok(captured);
      const invoke = (token?: string) => captured!(new Request('https://local.example.invalid/function?departmentId=1%26select%3D*&excludeStationId=2%26select%3D*', {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      }));
      businessUrls.length = 0;
      assert.equal((await invoke()).status, 401);
      role = 'pending';
      assert.equal((await invoke('session')).status, 403);
      assert.equal(businessUrls.length, 0);
      role = 'guest';
      assert.equal((await invoke('session')).status, 200);
      assert.equal(businessUrls.length, 2);
      assert.equal(businessUrls[0].searchParams.get('id'), 'eq.1&select=*');
      assert.equal(businessUrls[1].searchParams.get('department_id'), 'eq.1&select=*');
      assert.equal(businessUrls[0].searchParams.getAll('select').length, 1);
      assert.equal(businessUrls[1].searchParams.getAll('select').length, 1);
      if (module === 'get-department-allocation-info') assert.equal(businessUrls[1].searchParams.get('id'), 'neq.2&select=*');
      businessUrls.length = 0;
      assert.equal((await invoke('service-key')).status, 200);
      assert.equal(businessUrls.length, 2);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
