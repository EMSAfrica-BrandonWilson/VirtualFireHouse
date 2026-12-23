import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;

test('action-based service-role endpoints enforce guest restrictions before accessing data', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  let businessRequests = 0;
  let lastBusinessUrl = '';
  let secretKeys: string | undefined = JSON.stringify({ default: 'replacement-secret-key' });
  let lastBusinessHeaders = new Headers();
  Object.defineProperty(globalThis, 'Deno', { configurable: true, value: {
    serve: (handler: Handler) => { captured = handler; },
    env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : name === 'SUPABASE_SECRET_KEYS' ? secretKeys : 'service-key' },
  } });
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401' });
    if (url.includes('/user_roles?')) return Response.json([{ role_name: role }]);
    businessRequests++;
    lastBusinessUrl = url;
    lastBusinessHeaders = new Headers(init?.headers);
    return Response.json([]);
  };
  try {
    for (const module of [
      '../supabase/functions/dropdown-management/index.ts',
      '../supabase/functions/vehicle-station-assignments-crud/index.ts',
    ]) {
      captured = undefined;
      await import(module);
      assert.ok(captured, `No handler registered by ${module}`);
      const invoke = (method: string, action?: string) => captured!(new Request('https://local.example.invalid/function?date=2026-01-01', {
        method, headers: { authorization: 'Bearer test-session', 'content-type': 'application/json' },
        ...(method === 'GET' ? {} : { body: JSON.stringify({ action }) }),
      }));
      role = 'pending';
      businessRequests = 0;
      assert.equal((await invoke('GET')).status, 403, `${module}: pending GET`);
      assert.equal(businessRequests, 0);
      role = 'guest';
      assert.equal((await invoke('POST', 'save')).status, 403, `${module}: guest write`);
      assert.equal((await invoke('POST', 'audit_log')).status, 403, `${module}: guest privileged action`);
      assert.equal(businessRequests, 0);
      assert.equal((await invoke('GET')).status, 200, `${module}: guest GET`);
      assert.ok(businessRequests > 0);
      if (module.includes('vehicle-station-assignments')) {
        const result = await captured!(new Request('https://local.example.invalid/function?date=2026-01-01%26select%3D*', {
          headers: { authorization: 'Bearer test-session' },
        }));
        assert.equal(result.status, 200);
        assert.equal(new URL(lastBusinessUrl).searchParams.get('assignment_date'), 'eq.2026-01-01&select=*');
        assert.equal(new URL(lastBusinessUrl).searchParams.has('select'), false);
      }
    }

    captured = undefined;
    await import('../supabase/functions/get-departments/index.ts');
    assert.ok(captured);
    const invokeDepartments = () => captured!(new Request('https://local.example.invalid/function', {
      method: 'POST', headers: { authorization: 'Bearer test-session' },
    }));
    role = 'pending';
    businessRequests = 0;
    assert.equal((await invokeDepartments()).status, 403);
    assert.equal(businessRequests, 0);
    role = 'guest';
    assert.equal((await invokeDepartments()).status, 200);
    assert.ok(businessRequests > 0);
    assert.equal(new URL(lastBusinessUrl).pathname, '/rest/v1/02_admin_register_fd1_departments');
    assert.equal(lastBusinessHeaders.get('apikey'), 'replacement-secret-key');
    assert.equal(lastBusinessHeaders.has('authorization'), false);
    businessRequests = 0;
    secretKeys = undefined;
    assert.equal((await invokeDepartments()).status, 500);
    assert.equal(businessRequests, 0);
    secretKeys = JSON.stringify({ default: 'replacement-secret-key' });

    captured = undefined;
    await import('../supabase/functions/staff-multi-form-crud/index.ts');
    assert.ok(captured);
    const invokeStaff = (action: string, table: string, staffId = '123') => captured!(new Request('https://local.example.invalid/function', {
      method: 'POST', headers: { authorization: 'Bearer test-session', 'content-type': 'application/json' },
      body: JSON.stringify({ action, table, staff_id: staffId }),
    }));
    role = 'pending';
    businessRequests = 0;
    assert.equal((await invokeStaff('read', '02_admin_staff_1_registration')).status, 403);
    role = 'guest';
    assert.equal((await invokeStaff('create', '02_admin_staff_1_registration')).status, 403);
    assert.equal((await invokeStaff('list', '02_admin_staff_6_disciplinary_records')).status, 403);
    assert.equal((await invokeStaff('read', 'user_roles')).status, 400);
    assert.equal((await invokeStaff('read', '02_admin_staff_1_registration', '123&select=*')).status, 400);
    assert.equal(businessRequests, 0);
    assert.equal((await invokeStaff('read', '02_admin_staff_1_registration')).status, 200);
    assert.ok(businessRequests > 0);
    role = 'user';
    businessRequests = 0;
    assert.equal((await invokeStaff('create', 'user_roles')).status, 400);
    assert.equal((await invokeStaff('list', '02_admin_staff_6_disciplinary_records')).status, 403);
    const deleteRegistration = () => captured!(new Request('https://local.example.invalid/function', {
      method: 'DELETE', headers: { authorization: 'Bearer test-session', 'content-type': 'application/json' },
      body: JSON.stringify({ table: '02_admin_staff_1_registration', id: 1, idColumn: 'staff_id' }),
    }));
    assert.equal((await deleteRegistration()).status, 403);
    assert.equal((await invokeStaff('delete', '02_admin_staff_1_registration')).status, 403);
    assert.equal(businessRequests, 0);
    role = 'system_admin';
    assert.equal((await deleteRegistration()).status, 200);
    assert.ok(businessRequests > 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
