import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { checkRequestAccess } from '../supabase/functions/_shared/request-access';

const userId = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70401';
const makeRequest = () => new Request('https://local.example.invalid/function', { headers: { authorization: 'Bearer user-token' } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const withRoles = (roles: string[]): typeof fetch => async (input, init) => {
  const url = String(input);
  if (url.endsWith('/auth/v1/user')) {
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer user-token');
    return json({ id: userId });
  }
  assert.match(url, /user_roles/);
  const headers = new Headers(init?.headers);
  assert.equal(headers.get('apikey'), 'service-key');
  assert.equal(headers.has('authorization'), false);
  return json(roles.map(role_name => ({ role_name })));
};

for (const mode of ['read', 'write'] as const) {
  test(`blocks pending role for ${mode}`, async () => {
    const result = await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', mode, withRoles(['pending']));
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.status, 403);
  });
}

test('guests can read but cannot write through service-role functions', async () => {
  assert.equal((await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'read', withRoles(['guest']))).allowed, true);
  assert.equal((await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'write', withRoles(['guest']))).allowed, false);
});

test('existing users retain access and conflicting roles are rejected', async () => {
  assert.equal((await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'write', withRoles([]))).allowed, true);
  assert.equal((await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'read', withRoles(['system_admin', 'guest']))).allowed, false);
});

test('rejects invalid and unavailable authentication', async () => {
  const invalid: typeof fetch = async () => json({}, 401);
  const unavailable: typeof fetch = async () => json({}, 503);
  const invalidResult = await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'read', invalid);
  const unavailableResult = await checkRequestAccess(makeRequest(), 'https://local.example.invalid', 'service-key', 'read', unavailable);
  assert.equal(invalidResult.allowed, false);
  assert.equal(unavailableResult.allowed, false);
  if (!invalidResult.allowed) assert.equal(invalidResult.status, 401);
  if (!unavailableResult.allowed) assert.equal(unavailableResult.status, 503);
});
