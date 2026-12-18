import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_SHIFTS, ALL_STATIONS, emptyDraft, filterAssignments, getPeerAssignments, normalizeAssignment,
  upsertAssignment, removeAssignment, validateAssignment, withSavedOption, resetDraftForContext,
  isDraftDirty, validateLookups, validateAvailableSelections, toDraft, type RosterAssignment
} from './rosterAssignments.ts';

const row = (id: string, over: Partial<RosterAssignment> = {}): RosterAssignment => ({
  id, roster_date: '2026-01-01', shift_name: 'Blue', station_name: 'Main Fire Station', vehicle: `V${id}`,
  officer: '', driver: '', crew1: '', crew2: '', daily_duty: '', updated_at: 'T1', ...over
});
const ctx = { date: '2026-01-01', shift: 'Blue', station: 'Main Fire Station' };

test('requires date, concrete shift, station and vehicle', () => {
  const errors = validateAssignment({ date: '', shift: ALL_SHIFTS, station: ALL_STATIONS }, emptyDraft(), []);
  assert.equal(errors.length, 4);
});

test('optional staff may be blank', () => {
  assert.deepEqual(validateAssignment(ctx, { ...emptyDraft(), vehicle: 'V1' }, []), []);
});

test('detects duplicate staff in the draft and across peers', () => {
  const peers = [row('2', { officer: 'Ann Lee' })];
  const errors = validateAssignment(ctx, { ...emptyDraft(), vehicle: 'V1', driver: 'Bob', crew1: 'bob', crew2: 'ann lee' }, peers);
  assert.equal(errors.length, 2);
});

test('detects vehicle already used, ignoring the edited row', () => {
  const rows = [row('1', { vehicle: 'V1' })];
  const draft = { ...emptyDraft(), vehicle: 'V1' };
  assert.equal(validateAssignment(ctx, draft, getPeerAssignments(rows, ctx, null)).length, 1);
  assert.equal(validateAssignment(ctx, draft, getPeerAssignments(rows, ctx, '1')).length, 0);
});

test('peers are limited to the same date and shift', () => {
  const rows = [row('1', { shift_name: 'Red' }), row('2', { roster_date: '2026-01-02' }), row('3')];
  assert.deepEqual(getPeerAssignments(rows, ctx, null).map(r => r.id), ['3']);
});

test('filters, upserts and removes', () => {
  const rows = [row('1'), row('2', { station_name: 'Medic Tango' })];
  assert.equal(filterAssignments(rows, { ...ctx, shift: ALL_SHIFTS, station: ALL_STATIONS }).length, 2);
  assert.equal(filterAssignments(rows, ctx).length, 1);
  assert.equal(upsertAssignment(rows, row('1', { officer: 'X' })).find(r => r.id === '1')?.officer, 'X');
  assert.equal(removeAssignment(rows, '1').length, 1);
});

test('normalizes nulls and keeps unavailable saved options', () => {
  assert.equal(normalizeAssignment({ id: 'a', roster_date: '2026-01-01T00:00:00Z', crew1: null })?.crew1, '');
  assert.equal(normalizeAssignment({}), null);
  const options = withSavedOption([{ value: 'A' }], 'Z', 'Z');
  assert.equal(options.length, 2);
  assert.equal(withSavedOption([{ value: 'A' }], 'Z').length, 1);
  assert.equal(withSavedOption([{ value: 'A' }], 'Z', 'X').length, 1);
  assert.equal(withSavedOption([{ value: 'A' }], 'A', 'A').length, 1);
});

test('changing context clears only affected draft selections and retains daily duty', () => {
  const draft = { vehicle: 'V', officer: 'A', driver: 'B', crew1: 'C', crew2: 'D', dailyDuty: 'Ready' };
  assert.deepEqual(resetDraftForContext(draft, 'date'), { ...draft, vehicle: '' });
  assert.deepEqual(resetDraftForContext(draft, 'shift'), { ...draft, officer: '', driver: '', crew1: '', crew2: '' });
  assert.deepEqual(resetDraftForContext(draft, 'station'), { ...emptyDraft(), dailyDuty: 'Ready' });
});

test('dirty detection compares against empty add and original edit drafts', () => {
  const original = row('1', { officer: 'Ann' });
  assert.equal(isDraftDirty('view', toDraft(original), original), false);
  assert.equal(isDraftDirty('add', emptyDraft(), null), false);
  assert.equal(isDraftDirty('add', { ...emptyDraft(), dailyDuty: 'X' }, null), true);
  assert.equal(isDraftDirty('edit', toDraft(original), original), false);
  assert.equal(isDraftDirty('edit', { ...toDraft(original), officer: '' }, original), true);
});

test('loading or failed lookups block save', () => {
  assert.equal(validateLookups(['ready', 'ready']).length, 0);
  assert.match(validateLookups(['ready', 'loading'])[0], /loading/i);
  assert.match(validateLookups(['error', 'loading'])[0], /failed/i);
});

test('only original edit values can remain unavailable', () => {
  const draft = { ...emptyDraft(), vehicle: 'V1', officer: 'Ann' };
  const options = { vehicle: [], officer: [], driver: [], crew1: [], crew2: [] };
  assert.equal(validateAvailableSelections(draft, null, options).length, 2);
  assert.equal(validateAvailableSelections(draft, row('1', { officer: 'Ann' }), options).length, 0);
  assert.equal(validateAvailableSelections({ ...draft, officer: 'Other' }, row('1', { officer: 'Ann' }), options).length, 1);
});
