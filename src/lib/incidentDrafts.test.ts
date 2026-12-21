import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { clearIncidentDrafts } from './incidentDrafts';

test('clears only the selected incident drafts and active call-taking context', () => {
  const incident = '2026-12-19 12:40:05 0001';
  const other = '2026-12-19 12:40:05 0002';
  const entries = new Map([
    ['vfh_call_taking_form', 'draft'],
    ['vfh_current_incident_number', incident],
    [`vfh_call_taking_form:${incident}`, 'delayed draft'],
    [`vfh_dispatching_form:${incident}`, 'draft'],
    [`vfh_damage_loss:${incident}`, 'draft'],
    [`vfh_route_directions_${incident}`, 'draft'],
    [`vfh_lock_status_${incident}`, 'draft'],
    [`vfh_damage_loss:${other}`, 'other incident'],
    ['vfh_shift_on_duty', 'Blue']
  ]);

  clearIncidentDrafts({ removeItem: key => { entries.delete(key); } }, incident);

  assert.deepEqual([...entries], [
    [`vfh_damage_loss:${other}`, 'other incident'],
    ['vfh_shift_on_duty', 'Blue']
  ]);
});
