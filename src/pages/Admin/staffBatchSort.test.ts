import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStaffSort, sortStaffRows, type StaffSortColumn } from './staffBatchSort';

const rows = [
  { id: 1, employeeNumber: '10', name: 'Zoe', department: 'Zulu', station: 'Station 10', shift: 'Red', rank: 'Unresolved (previous ID 5)' },
  { id: 2, employeeNumber: '2', name: 'anna', department: 'Alpha', station: 'Station 2', shift: 'Blue', rank: 'Captain' },
  { id: 3, employeeNumber: '3', name: 'Anna', department: 'Alpha', station: 'Unassigned', shift: 'Green', rank: 'Unknown (4)' },
];
const getValue = (row: typeof rows[number], column: StaffSortColumn) => row[column];
const ids = (column: StaffSortColumn, direction: 'ascending' | 'descending') => sortStaffRows(rows, [{ column, direction }], getValue).map(row => row.id);

test('sorts each displayed column in ascending and descending order', () => {
  assert.deepEqual(ids('employeeNumber', 'ascending'), [2, 3, 1]);
  assert.deepEqual(ids('employeeNumber', 'descending'), [1, 3, 2]);
  assert.deepEqual(ids('name', 'ascending'), [2, 3, 1]);
  assert.deepEqual(ids('name', 'descending'), [1, 2, 3]);
  assert.deepEqual(ids('department', 'ascending'), [2, 3, 1]);
  assert.deepEqual(ids('station', 'ascending'), [2, 1, 3]);
  assert.deepEqual(ids('shift', 'descending'), [1, 3, 2]);
  assert.deepEqual(ids('rank', 'ascending'), [2, 3, 1]);
  assert.deepEqual(rows.map(row => row.id), [1, 2, 3]);
});

test('adds columns in priority order, toggles direction, and removes only the chosen column', () => {
  const first = nextStaffSort([], 'name');
  assert.deepEqual(first, [{ column: 'name', direction: 'ascending' }]);
  const second = nextStaffSort(first, 'rank');
  assert.deepEqual(second, [{ column: 'name', direction: 'ascending' }, { column: 'rank', direction: 'ascending' }]);
  const third = nextStaffSort(second, 'name');
  assert.deepEqual(third, [{ column: 'name', direction: 'descending' }, { column: 'rank', direction: 'ascending' }]);
  assert.deepEqual(nextStaffSort(third, 'name'), [{ column: 'rank', direction: 'ascending' }]);
});

test('sorts by multiple columns in priority order with independent directions', () => {
  const sort = [{ column: 'department' as const, direction: 'ascending' as const }, { column: 'employeeNumber' as const, direction: 'descending' as const }];
  assert.deepEqual(sortStaffRows(rows, sort, getValue).map(row => row.id), [3, 2, 1]);
  const tied = [
    { ...rows[1], id: 4, employeeNumber: '2', name: 'Zoe' },
    rows[1],
    { ...rows[1], id: 5, employeeNumber: '2', name: 'Anna' },
    rows[2],
  ];
  assert.deepEqual(sortStaffRows(tied, [...sort, { column: 'name', direction: 'ascending' }], getValue).map(row => row.id), [3, 2, 5, 4]);
});

test('sorting keeps only the filtered rows and preserves their identities', () => {
  const filtered = rows.filter(row => row.department === 'Alpha');
  const sorted = sortStaffRows(filtered, [{ column: 'employeeNumber', direction: 'descending' }], getValue);
  assert.deepEqual(sorted.map(row => row.id), [3, 2]);
  assert.equal(sorted[0], rows[2]);
  assert.deepEqual(sortStaffRows(filtered, [], getValue), filtered);
});
