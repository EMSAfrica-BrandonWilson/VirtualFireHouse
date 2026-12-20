import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import { parseStaffImport } from './staffImportFile';

test('parses quoted CSV, preserves employee numbers and physical row numbers', () => {
  const rows = parseStaffImport('EmployeeNumber,FirstName,DepartmentId,FireStationId\n"0012","Smith, Jane",1,2\n\n0034,Alex,1,2', 'csv');
  assert.deepEqual(rows, [
    { _row: 2, employeenumber: '0012', firstname: 'Smith, Jane', departmentid: '1', firestationid: '2' },
    { _row: 4, employeenumber: '0034', firstname: 'Alex', departmentid: '1', firestationid: '2' },
  ]);
});

test('omits rank fields while retaining other staff information', () => {
  const rows = parseStaffImport('EmployeeNumber,Rank_ID,Rank Name,FirstName,ShiftName\n001,3,Captain,Alex,Blue Shift', 'csv');
  assert.deepEqual(rows, [{ _row: 2, employeenumber: '001', firstname: 'Alex', shiftname: 'Blue Shift' }]);
});

test('imports the first worksheet and formats spreadsheet dates', () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['EmployeeNumber', 'DateOfBirth'], ['0007', new Date(Date.UTC(2001, 0, 2))]], { cellDates: true });
  XLSX.utils.book_append_sheet(workbook, sheet, 'Staff');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Ignored'], ['x']]), 'Other');
  const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  assert.deepEqual(parseStaffImport(data, 'xlsx'), [{ _row: 2, employeenumber: '0007', dateofbirth: '2001-01-02' }]);
});

test('rejects empty files, missing and duplicated headers, and values without headers', () => {
  assert.throws(() => parseStaffImport('EmployeeNumber\n', 'csv'), /at least one/);
  assert.throws(() => parseStaffImport('FirstName\nAlex', 'csv'), /EmployeeNumber/);
  assert.throws(() => parseStaffImport('EmployeeNumber,Employee_Number\n1,2', 'csv'), /Duplicate/);
  assert.throws(() => parseStaffImport('EmployeeNumber,\n1,extra', 'csv'), /Row 2, column B: Add a header in B1 or remove the value from B2/);
});

test('reports the physical cell when a worksheet begins after column A', () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([[], [null, '001', 'extra']]);
  XLSX.utils.sheet_add_aoa(sheet, [['EmployeeNumber']], { origin: 'B1' });
  XLSX.utils.book_append_sheet(workbook, sheet, 'Staff');
  const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  assert.throws(() => parseStaffImport(data, 'xlsx'), /Row 2, column C: Add a header in C1 or remove the value from C2/);
});
