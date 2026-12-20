import * as XLSX from 'xlsx';

export type StaffImportRow = Record<string, string | number>;

export function parseStaffImport(data: ArrayBuffer | string, extension: string): StaffImportRow[] {
  if (!['csv', 'xlsx', 'xls'].includes(extension)) throw new Error('Select a CSV, XLSX or XLS file.');
  const workbook = XLSX.read(data, { type: typeof data === 'string' ? 'string' : 'array', raw: true, dateNF: 'yyyy-mm-dd' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('The file has no worksheet.');
  const range = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : null;
  if (range && range.s.r !== 0) throw new Error('Column headers must be in the first row.');
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '', blankrows: true, dateNF: 'yyyy-mm-dd' });
  if (matrix.length < 2) throw new Error('The file must contain a header and at least one staff row.');
  const headers = matrix[0].map(value => String(value).trim().toLowerCase().replace(/[\s_]+/g, ''));
  if (!headers.includes('employeenumber')) throw new Error('The EmployeeNumber column is required.');
  const named = headers.filter(Boolean);
  if (new Set(named).size !== named.length) throw new Error('Duplicate column headers are not allowed.');
  const rows: StaffImportRow[] = [];
  matrix.slice(1).forEach((cells, index) => {
    if (!cells.some(cell => String(cell).trim())) return;
    const row: StaffImportRow = { _row: index + 2 };
    cells.forEach((value, column) => {
      const text = String(value).trim();
      if (!text) return;
      if (!headers[column]) {
        const columnName = XLSX.utils.encode_col((range?.s.c ?? 0) + column);
        throw new Error(`Row ${index + 2}, column ${columnName}: Add a header in ${columnName}1 or remove the value from ${columnName}${index + 2}.`);
      }
      if (headers[column] === 'rankid' || headers[column] === 'rankname') return;
      row[headers[column]] = text;
    });
    rows.push(row);
  });
  if (!rows.length) throw new Error('The file must contain at least one staff row.');
  return rows;
}
