import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesStaffSearch, parseStaffSearch, type SearchableStaff } from './staffBatchSearch';

const staff: SearchableStaff[] = [
  { employee_number: '00123', first_name: 'Jane', middle_name: 'Anne', last_name: 'Smith' },
  { employee_number: '00456', first_name: 'John', middle_name: null, last_name: 'Doe' },
  { employee_number: '00789', first_name: 'Mary', middle_name: null, last_name: 'Jones' },
  { employee_number: null, first_name: null, middle_name: null, last_name: null },
];
const matches = (search: string) => staff.map(person => matchesStaffSearch(person, parseStaffSearch(search)));

test('matches any comma-separated name, full name, or employee number', () => {
  assert.deepEqual(matches(' jane anne smith, 456 '), [true, true, false, false]);
  assert.deepEqual(matches('SMITH, 00789'), [true, false, true, false]);
  assert.deepEqual(matches('jane,Smith, 123'), [true, false, false, false]);
});

test('preserves partial case-insensitive single-term matching', () => {
  assert.deepEqual(matches('AnN'), [true, false, false, false]);
  assert.deepEqual(matches('45'), [false, true, false, false]);
  assert.deepEqual(matches('john doe'), [false, true, false, false]);
});

test('ignores empty entries and shows all employees with no search terms', () => {
  assert.deepEqual(parseStaffSearch(' , JANE, , 456, '), ['jane', '456']);
  assert.deepEqual(matches(' , , '), [true, true, true, true]);
  assert.deepEqual(matches('unknown, ,'), [false, false, false, false]);
});
