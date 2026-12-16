import test from 'node:test';
import assert from 'node:assert/strict';
import { describeRecordSaveFailure } from '../src/pages/Admin/Register/Staff/staffRecordSaveFailure.ts';

const denied = { code: '42501', message: 'new row violates row-level security policy' };

test('removes the new attachment after a confirmed permission rejection', async () => {
  const removed = [];
  const message = await describeRecordSaveFailure(denied, 403, 'staff/new.pdf', async path => { removed.push(path); return true; });
  assert.deepEqual(removed, ['staff/new.pdf']);
  assert.match(message, /row-level security/);
  assert.match(message, /newly uploaded attachment was removed/);
});

test('reports the path if cleanup fails', async () => {
  const message = await describeRecordSaveFailure(denied, 403, 'staff/new.pdf', async () => false);
  assert.match(message, /could not be removed/);
  assert.match(message, /staff\/new\.pdf/);
});

test('does not remove an attachment when the save outcome is uncertain', async () => {
  for (const [error, status] of [[{ message: 'network failure' }, 0], [denied, 500], [{ code: '23505', message: 'duplicate' }, 409]]) {
    const message = await describeRecordSaveFailure(error, status, 'staff/new.pdf', async () => { throw new Error('must not remove'); });
    assert.match(message, /save could not be confirmed/);
    assert.match(message, /staff\/new\.pdf/);
  }
});

test('does not attempt cleanup when no attachment was uploaded', async () => {
  assert.equal(await describeRecordSaveFailure(denied, 403, null, async () => { throw new Error('must not remove'); }), denied.message);
});
