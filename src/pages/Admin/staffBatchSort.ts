export type StaffSortColumn = 'employeeNumber' | 'name' | 'department' | 'station' | 'shift' | 'rank';
export type StaffSort = { column: StaffSortColumn; direction: 'ascending' | 'descending' };

export const nextStaffSort = (current: StaffSort[], column: StaffSortColumn): StaffSort[] => {
  const existing = current.find(item => item.column === column);
  if (!existing) return [...current, { column, direction: 'ascending' }];
  if (existing.direction === 'descending') return current.filter(item => item.column !== column);
  return current.map(item => item.column === column ? { ...item, direction: 'descending' } : item);
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function sortStaffRows<T>(rows: T[], sort: StaffSort[], value: (row: T, column: StaffSortColumn) => string): T[] {
  if (!sort.length) return rows;
  return rows.map((row, index) => ({ row, index, values: sort.map(item => value(row, item.column)) }))
    .sort((a, b) => {
      for (let i = 0; i < sort.length; i++) {
        const comparison = collator.compare(a.values[i], b.values[i]);
        if (comparison) return (sort[i].direction === 'ascending' ? 1 : -1) * comparison;
      }
      return a.index - b.index;
    })
    .map(item => item.row);
}
