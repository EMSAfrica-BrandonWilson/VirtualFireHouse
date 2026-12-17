import test from 'node:test';
import assert from 'node:assert/strict';
import { areStationFieldsDisabled, isStationQuotaReached } from '../src/pages/Admin/Register/stationQuota.ts';

test('station fields require a verified department with available capacity', () => {
  assert.equal(areStationFieldsDisabled(false, false), true);
  assert.equal(areStationFieldsDisabled(true, true), true);
  assert.equal(areStationFieldsDisabled(true, false), false);
});

test('new station registration is blocked at or above the department limit', () => {
  assert.equal(isStationQuotaReached(2, 1, '1', null), false);
  assert.equal(isStationQuotaReached(2, 2, '1', null), true);
  assert.equal(isStationQuotaReached(2, 3, '1', null), true);
  assert.equal(isStationQuotaReached(0, 0, '1', null), true);
});

test('editing in the original department remains available even when it is full', () => {
  assert.equal(isStationQuotaReached(2, 2, '1', '1'), false);
  assert.equal(isStationQuotaReached(1, 2, '1', '1'), false);
});

test('moving a station to another department requires an available slot', () => {
  assert.equal(isStationQuotaReached(2, 1, '2', '1'), false);
  assert.equal(isStationQuotaReached(2, 2, '2', '1'), true);
});
