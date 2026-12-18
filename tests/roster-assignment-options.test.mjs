import test from 'node:test';
import assert from 'node:assert/strict';
import { getRosterStaffOptions } from '../src/pages/Control/rosterAssignmentOptions.ts';

const staff = [
  { staff_id: '1', full_name: 'Alex Example' },
  { staff_id: '2', full_name: 'Blair Example' },
  { staff_id: '3', full_name: 'Casey Example' }
];
const stations = new Map([['1', 'Main Fire Station'], ['2', 'Main Fire Station'], ['3', 'Sub Fire Station 1']]);

test('filters staff by station and disables assignments in other fields', () => {
  const result = getRosterStaffOptions(staff, ' main fire station ', stations, {
    'oic-1': 'Alex Example',
    'crew1-2': 'Blair Example'
  }, 'oic-1');
  assert.deepEqual(result.map(({ full_name, disabled }) => [full_name, disabled]), [
    ['Alex Example', false], ['Blair Example', true]
  ]);
});

test('falls back to the source when no staff match the selected station', () => {
  const result = getRosterStaffOptions(staff, 'Other Station', stations, {}, 'driver-1');
  assert.deepEqual(result.map(member => member.full_name), staff.map(member => member.full_name));
});

test('all stations includes every source member and excludes duplicate selections', () => {
  const result = getRosterStaffOptions(staff, 'All Stations', stations, { 'driver-2': 'Casey Example' }, 'crew2-1');
  assert.equal(result.length, 3);
  assert.equal(result.find(member => member.full_name === 'Casey Example').disabled, true);
});
