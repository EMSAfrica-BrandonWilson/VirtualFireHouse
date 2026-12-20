import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getStaffImportErrorMessage } from './staffImportError';

test('reads the structured message from a non-2xx function response', async () => {
  const response = new Response(JSON.stringify({ error: { message: 'Table not found' } }), { status: 500 });
  const error = { message: 'Edge Function returned a non-2xx status code', context: response };
  assert.equal(await getStaffImportErrorMessage(error, null), 'Table not found');
  assert.deepEqual(await response.json(), { error: { message: 'Table not found' } });
});

test('handles response text and a regular database error', async () => {
  const response = new Response('Service unavailable', { status: 503 });
  assert.equal(await getStaffImportErrorMessage({ message: 'non-2xx', context: response }, null), 'Service unavailable');
  assert.equal(await getStaffImportErrorMessage({ message: 'Permission denied' }, null), 'Permission denied');
});

test('prefers a structured error returned as data', async () => {
  assert.equal(await getStaffImportErrorMessage(null, { error: { message: 'Invalid input' } }), 'Invalid input');
});
