import test from 'node:test';
import assert from 'node:assert/strict';
import { updateEDOBEntry, deleteEDOBEntry } from '../src/pages/Control/edobEntryMutations.ts';

function clientFor(result) {
  const calls = [];
  const query = {
    update(fields) { calls.push(['update', fields]); return this; },
    delete() { calls.push(['delete']); return this; },
    eq(field, value) { calls.push(['eq', field, value]); return this; },
    async select(fields) { calls.push(['select', fields]); return result; }
  };
  return { calls, client: { from(table) { calls.push(['from', table]); return query; } } };
}

const fields = { incident_type: 'fire', location: 'Runway', description: 'Fire', action_taken: 'Responded', reported_by: 'Original', incident_id: 'keep' };

test('update changes only editable fields on the selected entry', async () => {
  const { calls, client } = clientFor({ data: [{ id: '42' }], error: null });
  await updateEDOBEntry(client, '42', fields);
  assert.deepEqual(calls, [
    ['from', '03_ecc_01_edob_01_entries'],
    ['update', { incident_type: 'fire', location: 'Runway', description: 'Fire', action_taken: 'Responded' }],
    ['eq', 'id', '42'], ['select', 'id']
  ]);
});

test('delete targets only the selected entry', async () => {
  const { calls, client } = clientFor({ data: [{ id: '42' }], error: null });
  await deleteEDOBEntry(client, '42');
  assert.deepEqual(calls, [['from', '03_ecc_01_edob_01_entries'], ['delete'], ['eq', 'id', '42'], ['select', 'id']]);
});

test('update and delete reject blocked, missing and failed writes', async () => {
  for (const action of [client => updateEDOBEntry(client, '42', fields), client => deleteEDOBEntry(client, '42')]) {
    await assert.rejects(action(clientFor({ data: [], error: null }).client), /not (updated|deleted)/);
    const dbError = { message: 'database failure' };
    await assert.rejects(action(clientFor({ data: null, error: dbError }).client), error => error === dbError);
  }
});
