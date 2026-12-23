import { strict as assert } from 'node:assert';
import { test } from 'node:test';

type Handler = (request: Request) => Promise<Response>;
const actor = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const target = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70402';
const authorization = `Bearer header.${btoa(JSON.stringify({ sub: actor }))}.signature`;
const modules = [
  { name: 'assign-user-role', module: '../supabase/functions/assign-user-role/index.ts', allowedRole: 'administrator' },
  { name: 'contact-us-fetch', module: '../supabase/functions/contact-us-fetch/index.ts', allowedRole: 'system_admin' },
  { name: 'debug-auth-check', module: '../supabase/functions/debug-auth-check/index.ts', allowedRole: 'user' },
  { name: 'get-all-users', module: '../supabase/functions/get-all-users/index.ts', allowedRole: 'system_admin' },
  { name: 'get-profile', module: '../supabase/functions/get-profile/index.ts', allowedRole: 'user' },
  { name: 'get-role-audit-log', module: '../supabase/functions/get-role-audit-log/index.ts', allowedRole: 'system_admin' },
  { name: 'setup-storage-policies', module: '../supabase/functions/setup-storage-policies/index.ts', allowedRole: 'system_admin' },
] as const;

test('remaining privileged endpoints deny guest/pending before privileged work and retain legacy callers', async () => {
  const originalFetch = globalThis.fetch;
  const previousDeno = Object.getOwnPropertyDescriptor(globalThis, 'Deno');
  let captured: Handler | undefined;
  let role = 'pending';
  let currentModule = '';
  const requests: Array<{ url: string; method?: string; body?: string }> = [];

  Object.defineProperty(globalThis, 'Deno', {
    configurable: true,
    value: {
      serve: (handler: Handler) => { captured = handler; },
      env: { get: (name: string) => name === 'SUPABASE_URL' ? 'https://local.example.invalid' : 'service-key' },
    },
  });
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    requests.push({ url, method: init?.method, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: actor, email: 'person@example.invalid' });
    if (url.includes('/user_roles?')) {
      if (role === 'legacy') return Response.json([]);
      if (url.includes('user_id=eq.')) return Response.json([{ role_name: role }]);
      return Response.json([{ user_id: actor, role_name: role, updated_at: null }]);
    }
    if (url.includes('/rpc/can_assign_role')) return Response.json(true);
    if (url.includes('/rest/v1/user_roles?user_id=eq.') && init?.method === 'POST') return Response.json({}, { status: 201 });
    if (url.includes('/rest/v1/role_assignment_audit') && init?.method === 'POST') return Response.json({}, { status: 201 });
    if (url.includes('/rpc/get_users_with_roles')) return Response.json([{ id: target, role: 'user' }]);
    if (url.includes('/auth/v1/admin/users')) return Response.json({ users: [] });
    if (url.includes('/rest/v1/user_profiles?')) {
      return Response.json([{ id: actor, email: 'person@example.invalid', role: 'System Administrator' }]);
    }
    if (url.includes('/01_home_contact_us?')) return Response.json([{ id: 'message-1' }]);
    if (url.includes('/rest/v1/profiles?user_id=')) return Response.json([{ user_id: actor, display_name: 'User' }]);
    if (url.includes('/rest/v1/role_assignment_audit?')) {
      if (url.includes('select=count')) return Response.json([{ count: 1 }]);
      return Response.json([{ id: 'audit-1' }]);
    }
    if (url.includes('/rpc/exec_sql')) return Response.json(null);
    if (url.includes('/storage/v1/bucket/page-images')) return Response.json({ id: 'page-images' });
    throw new Error(`${currentModule}: unexpected service request ${init?.method ?? 'GET'} ${url}`);
  };

  try {
    for (const endpoint of modules) {
      captured = undefined;
      currentModule = endpoint.name;
      await import(endpoint.module);
      assert.ok(captured, `No handler registered by ${endpoint.module}`);
      const handler = captured;
      const makeRequest = () => new Request(`https://local.example.invalid/function`, {
        method: endpoint.name === 'get-all-users' || endpoint.name === 'get-role-audit-log' || endpoint.name === 'assign-user-role' ? 'POST' : 'GET',
        headers: { authorization, 'content-type': 'application/json' },
        body: endpoint.name === 'assign-user-role'
          ? JSON.stringify({ targetUserId: target, newRole: 'user', reason: 'test' })
          : endpoint.name === 'get-role-audit-log'
            ? JSON.stringify({ limit: 7, offset: 3, targetUserId: target })
            : endpoint.name === 'get-all-users' ? '{}' : undefined,
      });

      for (const deniedRole of endpoint.name === 'get-profile' ? ['pending'] : ['pending', 'guest']) {
        role = deniedRole;
        requests.length = 0;
        assert.equal((await handler(makeRequest())).status, 403, `${endpoint.name}: ${deniedRole} denied`);
        assert.equal(
          requests.filter(({ url }) => !url.endsWith('/auth/v1/user') && !url.includes('/user_roles?')).length,
          0,
          `${endpoint.name}: ${deniedRole} reached privileged endpoint data/actions`,
        );
      }

      role = endpoint.allowedRole;
      requests.length = 0;
      const response = await handler(makeRequest());
      assert.equal(response.status, 200, `${endpoint.name}: legacy ${endpoint.allowedRole} behavior`);
      assert.ok(requests.length > 1, `${endpoint.name}: no request reached its business path`);

      if (endpoint.name === 'get-role-audit-log') {
        assert.ok(requests.some(({ url }) => url.includes('limit=7&offset=3') && url.includes(`target_user_id=eq.${target}`)),
          'POST-based role-audit callers retain their requested paging and target filter');
      }
      if (endpoint.name === 'setup-storage-policies') {
        assert.ok(requests.some(({ url, method }) => url.includes('/rpc/exec_sql') && method === 'POST'));
        assert.ok(requests.some(({ url, method }) => url.includes('/storage/v1/bucket/page-images') && method === 'PUT'));
      }
      if (endpoint.name === 'get-profile' || endpoint.name === 'debug-auth-check' || endpoint.name === 'contact-us-fetch') {
        role = 'legacy';
        requests.length = 0;
        assert.equal((await handler(makeRequest())).status, 200,
          `${endpoint.name}: legacy profile-based or implicit-user access remains available`);
      }
      if (endpoint.name === 'get-profile') {
        role = 'guest';
        requests.length = 0;
        assert.equal((await handler(makeRequest())).status, 200,
          'approved guest may read their own profile, not other users’ data');
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousDeno) Object.defineProperty(globalThis, 'Deno', previousDeno);
    else Reflect.deleteProperty(globalThis, 'Deno');
  }
});
