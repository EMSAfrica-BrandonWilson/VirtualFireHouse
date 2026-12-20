import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { checklistResults, dailyChecks, defaultChecklist, initialCheckState, isChecklistOperatorRank, monthlyChecks, thirdTuesday } from './applianceBayDoorChecks';

test('defaults to monthly only on the third Tuesday', () => {
  assert.equal(defaultChecklist(new Date(2026, 11, 14)), 'daily');
  assert.equal(defaultChecklist(new Date(2026, 11, 15)), 'monthly');
  assert.equal(defaultChecklist(new Date(2026, 11, 16)), 'daily');
  assert.equal(defaultChecklist(new Date(2026, 11, 8)), 'daily');
  assert.equal(defaultChecklist(new Date(2027, 1, 16)), 'monthly');
  assert.equal(defaultChecklist(new Date(2028, 1, 15)), 'monthly');
});

test('recognizes ARO and ARO Supervisor ranks without including other supervisors', () => {
  assert.equal(isChecklistOperatorRank({ name: 'Alarm Room Operator', code: 'ARO' }), true);
  assert.equal(isChecklistOperatorRank({ name: 'ARO Supervisor', code: null }), true);
  assert.equal(isChecklistOperatorRank({ name: 'Other', code: 'ARO_SUPERVISOR' }), true);
  assert.equal(isChecklistOperatorRank({ name: 'Alarm Room Operator Supervisor', code: null }), true);
  assert.equal(isChecklistOperatorRank({ name: 'Supervisor: Fire Control', code: 'SFC' }), false);
  assert.equal(isChecklistOperatorRank({ name: 'Firefighter', code: 'FF' }), false);
});

test('daily and monthly checklists start checked and monthly includes every daily item', () => {
  const state = initialCheckState();
  const daily = checklistResults('daily', state);
  const monthly = checklistResults('monthly', state);
  assert.equal(daily.length, dailyChecks.length);
  assert.equal(monthly.length, dailyChecks.length + monthlyChecks.length);
  assert.deepEqual(monthly.slice(0, daily.length), daily);
  assert.equal(daily[1].id, 'tracks_hardware');
  assert.equal(daily[daily.length - 1].id, 'manual_override');
  assert.ok(monthly.every(item => item.checked && item.reason === null));
});

test('unchecked reasons are trimmed and retained only for unchecked items', () => {
  const state = initialCheckState();
  state.door_operation = { checked: false, reason: '  Door obstructed  ' };
  state.opener_release = { checked: true, reason: 'old reason' };
  const results = checklistResults('daily', state);
  assert.equal(results.find(item => item.id === 'door_operation')?.reason, 'Door obstructed');
  assert.equal(results.find(item => item.id === 'opener_release')?.reason, null);
  state.door_operation.reason = '   ';
  assert.equal(checklistResults('daily', state).find(item => item.id === 'door_operation')?.reason, '');
});

test('third Tuesday is correct for different month starts and leap years', () => {
  assert.equal(thirdTuesday(2026, 12), 15);
  assert.equal(thirdTuesday(2026, 9), 15);
  assert.equal(thirdTuesday(2027, 2), 16);
  assert.equal(thirdTuesday(2028, 2), 15);
});
