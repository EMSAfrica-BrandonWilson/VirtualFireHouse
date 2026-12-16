import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__VITE_SUPABASE_URL__ = '';
globalThis.__VITE_SUPABASE_ANON_KEY__ = '';

const { supabase } = await import('../src/lib/supabase.ts');
const { formatStaffHeadingInfo, loadStaffHeadingInfo } = await import('../src/pages/Admin/Register/Staff/loadStaffHeadingInfo.ts');

test('formats full names with or without a middle name', () => {
  assert.deepEqual(formatStaffHeadingInfo({ first_name: 'Alex', middle_name: 'R', last_name: 'Smith', employee_number: '123' }), {
    name: 'Alex R Smith', employeeNumber: '123'
  });
  assert.deepEqual(formatStaffHeadingInfo({ first_name: 'Alex', middle_name: null, last_name: 'Smith', employee_number: '123' }), {
    name: 'Alex Smith', employeeNumber: '123'
  });
});

test('loads the selected staff member from the registration table', async () => {
  let request;
  supabase.functions.invoke = async (name, options) => {
    request = { name, ...options };
    return { data: { data: { first_name: 'Alex', middle_name: 'R', last_name: 'Smith', employee_number: '123' } }, error: null };
  };

  assert.deepEqual(await loadStaffHeadingInfo(42), { name: 'Alex R Smith', employeeNumber: '123' });
  assert.deepEqual(request, {
    name: 'staff-multi-form-crud',
    method: 'POST',
    body: { action: 'read', table: '02_admin_staff_1_registration', staff_id: 42 }
  });
});

test('reports missing staff records and function errors', async () => {
  supabase.functions.invoke = async () => ({ data: { data: null }, error: null });
  await assert.rejects(loadStaffHeadingInfo(42), /Staff registration not found/);

  const failure = new Error('Lookup failed');
  supabase.functions.invoke = async () => ({ data: null, error: failure });
  await assert.rejects(loadStaffHeadingInfo(42), failure);
});
