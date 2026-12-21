import test from 'node:test';
import assert from 'node:assert/strict';
import type { EdobIncidentEntry, IncidentTypeClassification } from './incidentQueue.ts';

Object.assign(globalThis, { __VITE_SUPABASE_URL__: '', __VITE_SUPABASE_ANON_KEY__: '' });
const { buildIncidentGroups, getEdobIncidentTag } = await import('./incidentQueue.ts');

const fullNumber = (number: number) => `2026-12-19 10:25:00 ${String(number).padStart(4, '0')}`;
const entry = (number: number, incidentType = 'emergency01'): EdobIncidentEntry => ({
  id: `entry-${number}`, edob_entry_number: number, emergency_incident_number: fullNumber(number), incident_type: incidentType,
  incident_date: '2026-12-19', incident_time: '10:25:00', created_at: '2026-12-19T07:25:00Z'
});
const types: IncidentTypeClassification[] = [
  { name: 'emergency01', display_name: 'Aircraft Accident', incident_types: 'Emergency' },
  { name: 'emergency08', display_name: 'HazMat', incident_types: 'Emergency Incident' },
  { name: 'routine01', display_name: 'Routine', incident_types: 'Routine' }
];

test('uses the full persistent emergency number independently of entry order or key type', () => {
  assert.equal(getEdobIncidentTag(entry(42)), '2026-12-19 10:25:00 0042');
  assert.equal(buildIncidentGroups([entry(42)], types, [], [], []).toDispatch[0].incident_number, fullNumber(42));
  assert.equal(buildIncidentGroups([entry(9), entry(42)], types, [], [], []).toDispatch[1].incident_number, fullNumber(42));
});

test('includes only emergency entries awaiting dispatch', () => {
  const groups = buildIncidentGroups([entry(1), entry(2, 'routine01'), entry(3, 'Aircraft Accident'), entry(4, 'Emergencies'), entry(5, 'emergency08')], types, [], [], []);
  assert.deepEqual(groups.toDispatch.map(item => item.incident_number), [1, 3, 4, 5].map(fullNumber));
});

test('moves the number on call-taking save and only completes it after lock-status save', () => {
  const entries = [entry(1)];
  const calls = [{ incident_number: fullNumber(1) }];
  const pending = buildIncidentGroups(entries, types, [], [], []);
  const dispatched = buildIncidentGroups(entries, types, calls, [], []);
  const completed = buildIncidentGroups(entries, types, calls, [{ incident_number: fullNumber(1) }], []);
  assert.equal(pending.toDispatch.length, 1);
  assert.equal(dispatched.toDispatch.length, 0);
  assert.equal(dispatched.inProgress[0].incident_number, fullNumber(1));
  assert.equal(dispatched.completed.length, 0);
  assert.equal(completed.inProgress.length, 0);
  assert.equal(completed.completed[0].incident_number, fullNumber(1));
});

test('excludes canceled entries and surfaces invalid emergency numbers', () => {
  const groups = buildIncidentGroups([entry(1)], types, [], [], [{ incident_number: fullNumber(1), cancel_reason: 'Operator Error' }]);
  assert.equal(groups.toDispatch.length, 0);
  assert.throws(() => buildIncidentGroups([{ ...entry(1), emergency_incident_number: null }], types, [], [], []), /no valid emergency incident number/);
});

test('keeps delayed incidents pending until dispatched or actually cancelled', () => {
  const delayed = { incident_number: fullNumber(1), cancel_reason: 'Delay Response' };
  const cancelled = { incident_number: fullNumber(1), cancel_reason: 'Operator Error' };
  assert.equal(buildIncidentGroups([entry(1)], types, [], [], [delayed]).toDispatch[0].incident_number, fullNumber(1));
  assert.equal(buildIncidentGroups([entry(1)], types, [], [], [delayed, cancelled]).toDispatch.length, 0);
  const dispatched = buildIncidentGroups([entry(1)], types, [{ incident_number: fullNumber(1) }], [], [delayed]);
  assert.equal(dispatched.toDispatch.length, 0);
  assert.equal(dispatched.inProgress[0].incident_number, fullNumber(1));
});

test('matches historical short numbers without rewriting incident records', () => {
  const calls = [{ incident_number: '000,001' }];
  const progress = buildIncidentGroups([entry(1)], types, calls, [], []);
  const completed = buildIncidentGroups([entry(1)], types, calls, [{ incident_number: '000,001' }], []);
  assert.equal(progress.toDispatch.length, 0);
  assert.equal(progress.inProgress[0].incident_number, fullNumber(1));
  assert.equal(completed.completed[0].incident_number, fullNumber(1));
  assert.equal(buildIncidentGroups([entry(1)], types, [], [], [{ incident_number: '000,001', cancel_reason: 'Operator Error' }]).toDispatch.length, 0);
});

test('does not place unrelated non-emergency calls in either status list', () => {
  const calls = [{ incident_number: 'routine', incident_category: 'Routine' }, { incident_number: 'legacy', incident_category: 'Emergency' }];
  const groups = buildIncidentGroups([], types, calls, [], []);
  assert.deepEqual(groups.inProgress.map(call => call.incident_number), ['legacy']);
  assert.equal(groups.completed.length, 0);
});
