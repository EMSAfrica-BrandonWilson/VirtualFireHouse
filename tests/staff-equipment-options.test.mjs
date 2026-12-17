import test from 'node:test';
import assert from 'node:assert/strict';
import { hasUnmatchedIssuedEquipment } from '../src/pages/Admin/Register/Staff/staffEquipmentOptions.ts';

const options = [
  { id: 1, item_type: 'uniform', name: 'Shirt' },
  { id: 2, item_type: 'ppe', name: 'Helmet' },
  { id: 3, item_type: 'equipment', name: 'Radio' }
];

test('recognized issued items match their catalog IDs and categories', () => {
  assert.equal(hasUnmatchedIssuedEquipment(options, ['1'], ['2'], ['3']), false);
  assert.equal(hasUnmatchedIssuedEquipment(options, [], [], []), false);
});

test('unknown or wrongly categorized issued items block saving', () => {
  assert.equal(hasUnmatchedIssuedEquipment(options, [], [], ['4']), true);
  assert.equal(hasUnmatchedIssuedEquipment(options, ['2'], [], []), true);
  assert.equal(hasUnmatchedIssuedEquipment(options, [], ['1'], []), true);
  assert.equal(hasUnmatchedIssuedEquipment(options, [], [], ['2']), true);
});
