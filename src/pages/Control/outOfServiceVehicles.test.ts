import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileOutOfServiceVehicles, type OutOfServiceVehicle, type VehicleAssignment } from './outOfServiceVehicles';

const assignment = (id: number, call_sign: string, status: string, is_workshop = false): VehicleAssignment => ({
  id, call_sign, status, is_workshop, assignment_date: '2026-12-21', vehicle_type: 'Fire', readiness: 'At Station',
  station_assignment: 'Station 1', crew_members: '', vehicle_make: '', vehicle_model: '', notes: 'Roster note'
});
const vehicle = (call_sign: string, details: Partial<OutOfServiceVehicle> = {}): OutOfServiceVehicle => ({
  id: 'old', call_sign, vehicle_number: call_sign, vehicle_type: 'Old', status: 'Out of Service',
  readiness: 'Old', assigned_station: 'Old station', ...details
});

test('loads current out-of-service assignments and retains saved maintenance details', () => {
  const result = reconcileOutOfServiceVehicles([
    assignment(1, 'F1', 'Out of Service'), assignment(2, 'F2', 'Workshop'),
    assignment(3, 'F3', 'In Service'), assignment(4, 'F4', 'Available', true)
  ], [vehicle('f1', { maintenance_type: 'Corrective Maintenance', reason_text: 'Saved reason', out_of_service_date: '2026-12-19T10:00:00' }), vehicle('F3')],
  [vehicle('F2', { out_of_service_date: '2026-12-20T08:00:00', reason_text: 'Earlier reason' })]);
  assert.deepEqual(result.map(item => item.call_sign), ['F1', 'F2', 'F4']);
  assert.equal(result[0].id, '1');
  assert.equal(result[0].vehicle_type, 'Fire');
  assert.equal(result[0].reason_text, 'Saved reason');
  assert.equal(result[0].maintenance_type, 'Corrective Maintenance');
  assert.equal(result[0].out_of_service_date, '2026-12-19T10:00:00');
  assert.equal(result[1].out_of_service_date, '2026-12-20T08:00:00');
  assert.equal(result[2].out_of_service_date, '2026-12-21T00:00:00');
});

test('returns no vehicles when the current roster has no out-of-service assignments', () => {
  assert.deepEqual(reconcileOutOfServiceVehicles([], [vehicle('F1')], []), []);
  assert.deepEqual(reconcileOutOfServiceVehicles([assignment(1, 'F1', 'In Service')], [vehicle('F1')], []), []);
});

test('retains a deliberately blank saved reason rather than replacing it with roster notes', () => {
  const result = reconcileOutOfServiceVehicles([assignment(1, 'F1', 'Out of Service')], [vehicle('F1', { reason_text: '' })], []);
  assert.equal(result[0].reason_text, '');
});
