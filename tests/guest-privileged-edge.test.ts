import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const cases = [
  { module: 'create-admin-user', method: 'POST', adminOnly: true, body: { email: 'test@example.invalid', password: 'test-password' } },
  { module: 'admin-delete-all-users', method: 'DELETE', adminOnly: true, body: { confirm_deletion: 'DELETE_ALL_USERS_CONFIRMED' } },
  { module: 'create-user', method: 'POST', adminOnly: true, body: {} },
  { module: 'update-user', method: 'POST', adminOnly: true, body: {} },
  { module: 'delete-user', method: 'POST', adminOnly: true, body: {} },
  { module: 'admin-user-management', method: 'PATCH', adminOnly: true, body: { user_id: 'test', display_name: 'Test' } },
  { module: 'bulk-set-operational-shift', method: 'POST', adminOnly: true, body: {} },
  { module: 'create-room-photos-bucket', method: 'POST', adminOnly: true, body: {} },
  { module: 'create-bucket-page-images-temp', method: 'POST', adminOnly: true, body: {} },
  { module: 'create-bucket-vehicle-images-temp', method: 'POST', adminOnly: true, body: {} },
  { module: 'vehicle-image-upload', method: 'POST', adminOnly: false, body: { imageData: 'data:image/png;base64,AA==', fileName: 'test.png' } },
  { module: 'update-profile', method: 'POST', adminOnly: false, body: { full_name: 'Test User' } },
  { module: 'register-staff', method: 'POST', adminOnly: false, body: { departmentId: 1, staffIdNumber: '1', firstName: 'Test', lastName: 'User' } },
  { module: 'register-staff-enhanced', method: 'POST', adminOnly: false, body: { departmentId: 1, staffIdNumber: '1', firstName: 'Test', lastName: 'User' } },
  { module: 'register-department-enhanced', method: 'POST', adminOnly: false, body: { deptName: 'Test', deptType: 'Test', deptCountry: 'Test', deptCity: 'Test', deptTelephone: '123' } },
  { module: 'register-fire-station', method: 'POST', adminOnly: false, body: { departmentId: 1, fireStationName: 'Test' } },
];

test('privileged endpoints deny restricted roles before service-role operations', async () => {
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
    return Response.json([], { status: 400 });
  };
  try {
    for (const item of cases) {
      captured = undefined;
      await import(`../supabase/functions/${item.module}/index.ts`);
      assert.ok(captured, `No handler registered by ${item.module}`);
      const invoke = () => captured!(new Request('https://local.example.invalid/function', {
        method: item.method, headers: { authorization: 'Bearer test-session', 'content-type': 'application/json' },
        body: JSON.stringify(item.body),
      }));
      for (const restricted of item.adminOnly ? ['pending', 'guest', 'user', 'administrator'] : ['pending', 'guest']) {
        role = restricted;
        businessRequests = 0;
        assert.equal((await invoke()).status, 403, `${item.module}: ${restricted}`);
        assert.equal(businessRequests, 0, `${item.module}: ${restricted} accessed business data`);
      }
      role = item.adminOnly ? 'system_admin' : 'user';
      businessRequests = 0;
      await invoke();
      assert.ok(businessRequests > 0, `${item.module}: authorized user did not reach business logic`);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
