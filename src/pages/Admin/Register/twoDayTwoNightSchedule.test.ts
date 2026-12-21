import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftTimes, twoDayTwoNightAssignments } from './twoDayTwoNightSchedule';

test('rotates green, blue and red through two days, two nights and two days off', () => {
  const crews = ['Green Shift', 'Blue Shift', 'Red Shift'];
  const expected = [
    ['Green Shift', 'Blue Shift', 'Red Shift'],
    ['Green Shift', 'Blue Shift', 'Red Shift'],
    ['Red Shift', 'Green Shift', 'Blue Shift'],
    ['Red Shift', 'Green Shift', 'Blue Shift'],
    ['Blue Shift', 'Red Shift', 'Green Shift'],
    ['Blue Shift', 'Red Shift', 'Green Shift']
  ];
  for (let day = -12; day < 18; day++) {
    const { day: dayCrew, night, off } = twoDayTwoNightAssignments(day);
    assert.deepEqual([crews[dayCrew], crews[night], crews[off]], expected[((day % 6) + 6) % 6]);
  }
});

test('uses the saved start time for both twelve-hour shifts', () => {
  assert.deepEqual(shiftTimes('07:00:00'), { day: '07:00', night: '19:00' });
  assert.deepEqual(shiftTimes('18:30'), { day: '18:30', night: '06:30' });
  assert.equal(shiftTimes('25:00'), null);
  assert.equal(shiftTimes('not a time'), null);
});
