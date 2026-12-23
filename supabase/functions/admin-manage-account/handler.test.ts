import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAccountRequest } from './handler.ts';

const adminId = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70101';
const targetId = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70102';
const config = { url: 'https://example.invalid', serviceKey: 'service-key' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const input = (body: unknown) => new Request('https://example.invalid', { method: 'POST', headers: { Authorization: 'Bearer actor-token', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('non-admin and invalid sessions cannot invoke account operations', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => { calls++; return calls === 1 ? json({ id: adminId }) : json([]); };
  const result = await handleAccountRequest(input({ action: 'delete', userId: targetId }), config, fetcher);
  assert.equal(result.status, 403);
  assert.equal(calls, 2);
  const invalid = await handleAccountRequest(input({ action: 'create' }), config, async () => json({}, 401));
  assert.equal(invalid.status, 401);
});

test('creation assigns the authoritative role using the caller session', async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    requests.push({ url: String(url), init });
    if (requests.length === 1) return json({ id: adminId });
    if (requests.length === 2) return json([{ role_name: 'system_admin' }]);
    if (requests.length === 3) return json({ id: targetId });
    return json('administrator');
  };
  const result = await handleAccountRequest(input({ action: 'create', email: 'new@example.invalid', password: 'password', role: 'administrator' }), config, fetcher);
  assert.equal(result.status, 200);
  assert.match(requests[3].url, /system_admin_set_user_role$/);
  assert.equal((requests[3].init?.headers as Record<string, string>).Authorization, 'Bearer actor-token');
  assert.deepEqual(JSON.parse(String(requests[3].init?.body)), { target_user_id: targetId, new_role: 'administrator' });
});

test('failed role assignment deletes the newly created user and reports cleanup failures', async () => {
  for (const cleanupOk of [true, false]) {
    let calls = 0;
    const fetcher: typeof fetch = async (_url, init) => {
      calls++;
      if (calls === 1) return json({ id: adminId });
      if (calls === 2) return json([{ role_name: 'system_admin' }]);
      if (calls === 3) return json({ id: targetId });
      if (calls === 4) return json({ message: 'role rejected' }, 403);
      assert.equal(init?.method, 'DELETE');
      return cleanupOk ? json({}) : json({ message: 'cleanup failed' }, 500);
    };
    const result = await handleAccountRequest(input({ action: 'create', email: 'new@example.invalid', password: 'password', role: 'administrator' }), config, fetcher);
    assert.equal(result.status, 500);
    const data = await result.json();
    assert.match(data.error.message, cleanupOk ? /not retained/ : /resolve the account manually/);
    assert.equal(calls, 5);
  }
});

test('edits omit role and preserve password unless provided', async () => {
  const calls: RequestInit[] = [];
  const fetcher: typeof fetch = async (_url, init) => {
    calls.push(init ?? {});
    if (calls.length === 1) return json({ id: adminId });
    if (calls.length === 2) return json([{ role_name: 'system_admin' }]);
    return json({ id: targetId });
  };
  const result = await handleAccountRequest(input({ action: 'update', userId: targetId, email: 'changed@example.invalid' }), config, fetcher);
  assert.equal(result.status, 200);
  assert.deepEqual(JSON.parse(String(calls[2].body)), { email: 'changed@example.invalid' });
  const invalid = await handleAccountRequest(input({ action: 'update', userId: targetId, email: 'changed@example.invalid', role: 'system_admin' }), config, async (url) => String(url).includes('/auth/v1/user') ? json({ id: adminId }) : json([{ role_name: 'system_admin' }]));
  assert.equal(invalid.status, 400);
});

test('self-deletion is rejected and referenced-account errors are surfaced', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls++;
    if (calls === 1) return json({ id: adminId });
    if (calls === 2) return json([{ role_name: 'system_admin' }]);
    return json({ message: 'Database error deleting user' }, 500);
  };
  const self = await handleAccountRequest(input({ action: 'delete', userId: adminId }), config, fetcher);
  assert.equal(self.status, 403);
  assert.equal(calls, 2);
  calls = 0;
  const blocked = await handleAccountRequest(input({ action: 'delete', userId: targetId }), config, fetcher);
  assert.equal(blocked.status, 500);
  assert.match((await blocked.json()).error.message, /Existing records may prevent deletion/);
});

test('valid deletion uses the admin API and invalid roles never create users', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async (url, init) => {
    calls++;
    if (calls === 1) return json({ id: adminId });
    if (calls === 2) return json([{ role_name: 'system_admin' }]);
    assert.match(String(url), new RegExp(`/auth/v1/admin/users/${targetId}$`));
    assert.equal(init?.method, 'DELETE');
    return json({});
  };
  const deleted = await handleAccountRequest(input({ action: 'delete', userId: targetId }), config, fetcher);
  assert.equal(deleted.status, 200);
  calls = 0;
  const invalid = await handleAccountRequest(input({ action: 'create', email: 'new@example.invalid', password: 'password', role: 'Officer' }), config, fetcher);
  assert.equal(invalid.status, 400);
  assert.equal(calls, 2);
});
