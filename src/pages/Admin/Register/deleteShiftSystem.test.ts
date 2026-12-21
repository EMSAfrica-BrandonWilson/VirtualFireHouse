import test from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteShiftSystem } from './deleteShiftSystem';

function clientFor(result: { data: { id: string | number }[] | null; error: { message: string } | null }) {
  const calls: unknown[][] = [];
  const query = {
    delete() { calls.push(['delete']); return this; },
    eq(column: string, value: string | number) { calls.push(['eq', column, value]); return this; },
    async select(columns: string) { calls.push(['select', columns]); return result; }
  };
  return { calls, client: { from(table: string) { calls.push(['from', table]); return query; } } as unknown as SupabaseClient };
}

test('deletes only the selected definition by its ID and confirms the deleted row', async () => {
  const { calls, client } = clientFor({ data: [{ id: 42 }], error: null });
  await deleteShiftSystem(client, 42);
  assert.deepEqual(calls, [['from', '02_admin_shift_system_definitions'], ['delete'], ['eq', 'id', 42], ['select', 'id']]);
});

test('reports database errors, blocked or unverified deletes and unexpected results', async () => {
  const dbError = { message: 'Delete denied' };
  await assert.rejects(deleteShiftSystem(clientFor({ data: null, error: dbError }).client, 'a'), error => error === dbError);
  for (const data of [null, [], [{ id: 1 }, { id: 2 }]]) {
    await assert.rejects(deleteShiftSystem(clientFor({ data, error: null }).client, 'a'), /not deleted or its deletion could not be verified/);
  }
});
