import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { checkWriteAccess } from '../supabase/functions/_shared/write-access.ts';

const authenticated = async () => ({ userId: 'verified-user', error: null });

for (const roles of [[], ['user'], ['administrator'], ['system_admin']]) {
  test(`allows existing write role ${roles.join(',') || '(legacy missing role)'}`, async () => {
    const result = await checkWriteAccess(authenticated, async userId => {
      assert.equal(userId, 'verified-user');
      return { roles, error: null };
    });
    assert.deepEqual(result, { allowed: true });
  });
}

for (const roles of [['guest'], ['pending'], ['user', 'guest'], ['unknown']]) {
  test(`denies write role ${roles.join(',')}`, async () => {
    const result = await checkWriteAccess(authenticated, async () => ({ roles, error: null }));
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.status, 403);
  });
}

test('rejects invalid authentication without looking up roles', async () => {
  const result = await checkWriteAccess(
    async () => ({ userId: null, error: new Error('invalid token') }),
    async () => { throw new Error('role lookup must not run'); },
  );
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.status, 401);
});

test('fails closed if the role lookup fails', async () => {
  const result = await checkWriteAccess(authenticated, async () => ({ roles: null, error: new Error('database unavailable') }));
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.status, 503);
});
