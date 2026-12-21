export const mock = {
  rows: [
    { id: 1, system_name: 'Default Shift', is_default: true },
    { id: 2, system_name: 'Other Shift', is_default: false, active: false, number_of_shifts: 1, shift_names: ['Other Shift'], rotation_order: [0] }
  ],
  deletes: [],
  saved: null,
  result: 'success'
};

export const supabase = {
  from() {
    let id;
    return {
      select() { return this; },
      order() { return Promise.resolve({ data: mock.rows, error: null }); },
      eq(column, value) { if (column === 'id') id = value; else this.name = value; return this; },
      single() { return Promise.resolve({ data: mock.rows.find(row => row.system_name === this.name), error: null }); },
      async upsert(rows) { mock.saved = rows[0]; return { error: null }; },
      delete() {
        return {
          eq(column, value) { id = value; return this; },
          async select() {
            mock.deletes.push(id);
            if (mock.result === 'error') return { data: null, error: { message: 'Delete denied' } };
            if (mock.result === 'empty') return { data: [], error: null };
            mock.rows = mock.rows.filter(row => row.id !== id);
            return { data: [{ id }], error: null };
          }
        };
      }
    };
  }
};
