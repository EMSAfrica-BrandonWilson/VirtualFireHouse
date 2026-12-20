import React, { useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import { supabase, isSupabaseFallback } from '../../lib/supabase';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { nextStaffSort, sortStaffRows, type StaffSort, type StaffSortColumn } from './staffBatchSort';
import { matchesStaffSearch, parseStaffSearch } from './staffBatchSearch';

const Main = styled.main`margin: 10px; font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif; font-size: 112.5%;`;
const Title = styled.h1`font-size: 2rem; color: #FF9900; margin-bottom: 10px;`;
const Divider = styled.hr`border: 5px solid #FF9900; border-radius: 3px; margin: 15px 0;`;
const Paragraph = styled.p`font-size: 125%; letter-spacing: 1.25px; line-height: 25px; text-align: justify;`;
const TableWrapper = styled.div`max-height: 60vh; overflow: auto;`;
const Table = styled.table`
  width: 100%; border-collapse: separate; border-spacing: 0;
  th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
  th { position: sticky; top: 0; z-index: 1; background: #1177BB; color: white; }
`;
const SortButton = styled.button`
  display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
  border: 0; padding: 0; background: transparent; color: inherit; font: inherit; font-weight: bold; cursor: pointer;
  &:focus-visible { outline: 2px solid white; outline-offset: 3px; }
`;
const HeaderContent = styled.div`
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  button { white-space: nowrap; }
`;
const Notice = styled.div<{ $error?: boolean }>`
  padding: 10px; margin: 12px 0; border-radius: 3px;
  color: ${p => p.$error ? '#a12626' : '#216c31'};
  background: ${p => p.$error ? '#fdecea' : '#e8f5e9'};
`;

type Staff = { staff_id: number; employee_number: string; first_name: string | null; middle_name: string | null; last_name: string | null; fire_dept_id: number | null; fire_station_id: number | null; operational_shift_id: number | null; rank_id: number | null };
type Department = { id: number; dept_name: string };
type Station = { id: number; fire_station_name: string; department_id: number | null };
type Shift = { id: number; shift_name: string };
type Rank = { id: number; name: string; code: string };

async function allRows<T>(fetchPage: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await fetchPage(start, start + 999);
    if (error) throw new Error(error.message);
    if (!data) throw new Error('No data was returned.');
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export const StaffBatchUpdate: React.FC = () => {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [unresolvedRankIds, setUnresolvedRankIds] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState('');
  const [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [sort, setSort] = useState<StaffSort[]>([]);
  const [department, setDepartment] = useState('');
  const [station, setStation] = useState('');
  const [shift, setShift] = useState('');
  const [rank, setRank] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    if (isSupabaseFallback) throw new Error('Database connection is not configured.');
    const [staffRows, departmentRows, stationRows, shiftRows, rankRows, unresolvedRows] = await Promise.all([
      allRows<Staff>((start, end) => supabase.from('02_admin_staff_1_registration').select('staff_id, employee_number, first_name, middle_name, last_name, fire_dept_id, fire_station_id, operational_shift_id, rank_id').order('staff_id').range(start, end)),
      allRows<Department>((start, end) => supabase.from('02_admin_register_fd1_departments').select('id, dept_name').order('id').range(start, end)),
      allRows<Station>((start, end) => supabase.from('02_admin_register_fd3_stations').select('id, fire_station_name, department_id').order('id').range(start, end)),
      allRows<Shift>((start, end) => supabase.from('02_admin_register_fd2_operational_shifts').select('id, shift_name').order('id').range(start, end)),
      allRows<Rank>((start, end) => supabase.from('02_admin_staff_9_ranks').select('id, name, code').order('code').range(start, end)),
      allRows<{ id: number }>((start, end) => supabase.from('unresolved_rank_ids').select('id').order('id').range(start, end)),
    ]);
    setStaff(staffRows); setDepartments(departmentRows); setStations(stationRows); setShifts(shiftRows); setRanks(rankRows);
    setUnresolvedRankIds(new Set(unresolvedRows.map(item => item.id)));
  };

  useEffect(() => {
    let active = true;
    load().catch(e => { if (active) setError(e instanceof Error ? e.message : 'Failed to load employees.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const rankCounts = useMemo(() => ranks.reduce((counts, item) => counts.set(item.id, (counts.get(item.id) || 0) + 1), new Map<number, number>()), [ranks]);
  const filtered = useMemo(() => {
    const terms = parseStaffSearch(search);
    return staff.filter(person => (!unresolvedOnly || (person.rank_id != null && unresolvedRankIds.has(person.rank_id))) &&
      matchesStaffSearch(person, terms));
  }, [staff, search, unresolvedOnly, unresolvedRankIds]);
  const departmentName = (id: number | null) => departments.find(d => d.id === id)?.dept_name || (id == null ? 'Unassigned' : `Unknown (${id})`);
  const stationName = (id: number | null) => stations.find(s => s.id === id)?.fire_station_name || (id == null ? 'Unassigned' : `Unknown (${id})`);
  const shiftName = (id: number | null) => shifts.find(s => s.id === id)?.shift_name || (id == null ? 'Unassigned' : `Unknown (${id})`);
  const rankName = (id: number | null) => id == null ? 'Unassigned' : unresolvedRankIds.has(id) || (rankCounts.get(id) || 0) > 1 ? `Unresolved (previous ID ${id})` : ranks.find(r => r.id === id)?.name || `Unknown (${id})`;
  const staffName = (person: Staff) => [person.first_name, person.middle_name, person.last_name].filter(Boolean).join(' ');
  const sorted = sortStaffRows(filtered, sort, (person, column) => {
    switch (column) {
      case 'employeeNumber': return person.employee_number || '';
      case 'name': return staffName(person);
      case 'department': return departmentName(person.fire_dept_id);
      case 'station': return stationName(person.fire_station_id);
      case 'shift': return shiftName(person.operational_shift_id);
      case 'rank': return rankName(person.rank_id);
    }
  });
  const sortHeader = (column: StaffSortColumn, label: string) => {
    const index = sort.findIndex(item => item.column === column);
    const criterion = sort[index];
    const description = criterion ? `${label}, sort priority ${index + 1}, ${criterion.direction}` : `${label}, not sorted`;
    return <th scope="col" aria-sort={index === 0 ? criterion.direction : undefined}>
      <HeaderContent>
        <SortButton className="no-global-styles" type="button" aria-label={description} onClick={() => setSort(current => nextStaffSort(current, column))}>
          {label}<span aria-hidden="true">{criterion ? `${criterion.direction === 'ascending' ? '▲' : '▼'} ${index + 1}` : '↕'}</span>
        </SortButton>
        {column === 'rank' && sort.length > 0 && <FormButton type="button" onClick={() => setSort([])}>Clear sorting</FormButton>}
      </HeaderContent>
    </th>;
  };
  const toggle = (id: number) => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const allVisibleSelected = filtered.length > 0 && filtered.every(person => selected.has(person.staff_id));
  const toggleVisible = () => setSelected(current => { const next = new Set(current); filtered.forEach(person => { if (allVisibleSelected) next.delete(person.staff_id); else next.add(person.staff_id); }); return next; });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setSuccess('');
    if (!selected.size) { setError('Select at least one employee.'); return; }
    if (!department && !station && !shift && !rank) { setError('Choose at least one field to update.'); return; }
    const changes = [department && `Department: ${departmentName(Number(department))}`, station && `Fire station: ${stationName(Number(station))}`, shift && `Operational shift: ${shiftName(Number(shift))}`, rank && `Rank: ${rankName(Number(rank))}`].filter(Boolean).join('\n');
    if (!window.confirm(`Update ${selected.size} selected employee(s)?\n\n${changes}\n\nOther fields will remain unchanged.`)) return;
    setSaving(true);
    try {
      const { data, error: saveError } = await supabase.rpc('batch_update_staff_assignments', {
        staff_ids: Array.from(selected), department_id: department ? Number(department) : null,
        station_id: station ? Number(station) : null, shift_id: shift ? Number(shift) : null,
        selected_rank_id: rank ? Number(rank) : null,
      });
      if (saveError) throw new Error(saveError.message);
      if (data !== selected.size) throw new Error('The update result could not be verified. Reload and check records before retrying.');
      const count = data;
      setSelected(new Set()); setDepartment(''); setStation(''); setShift(''); setRank('');
      try { await load(); setSuccess(`Updated ${count} employee(s).`); }
      catch (reloadError) { setError(`Updated ${count} employee(s), but refreshing the list failed: ${reloadError instanceof Error ? reloadError.message : 'Unknown error'}. Reload the page.`); }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'The batch update could not be confirmed. Reload and check records before retrying.');
    } finally { setSaving(false); }
  };

  return <Main>
    <Title>Batch Update Staff</Title><Divider />
    <Paragraph>Select employees and the assignment fields to update. Fields left as “No change” retain their existing values. A station must belong to each employee’s resulting department. An unresolved rank means the previous ID matched multiple ranks; select the correct rank to resolve it.</Paragraph>
    {error && <Notice $error role="alert">{error}</Notice>}{success && <Notice role="status">{success}</Notice>}
    <form onSubmit={save}>
      <FormPanel><FormSectionTitle>Fields to update</FormSectionTitle><FormGrid>
        <FormField><FormLabel htmlFor="batch-department">Department</FormLabel><FormSelect id="batch-department" value={department} disabled={loading || saving} onChange={e => { setDepartment(e.target.value); setStation(''); }}><option value="">No change</option>{departments.map(d => <option key={d.id} value={d.id}>{d.dept_name}</option>)}</FormSelect></FormField>
        <FormField><FormLabel htmlFor="batch-station">Fire station</FormLabel><FormSelect id="batch-station" value={station} disabled={loading || saving} onChange={e => setStation(e.target.value)}><option value="">No change</option>{stations.filter(s => !department || s.department_id === Number(department)).map(s => <option key={s.id} value={s.id}>{s.fire_station_name} ({departmentName(s.department_id)})</option>)}</FormSelect></FormField>
        <FormField><FormLabel htmlFor="batch-shift">Operational shift</FormLabel><FormSelect id="batch-shift" value={shift} disabled={loading || saving} onChange={e => setShift(e.target.value)}><option value="">No change</option>{shifts.map(s => <option key={s.id} value={s.id}>{s.shift_name}</option>)}</FormSelect></FormField>
        <FormField><FormLabel htmlFor="batch-rank">Rank</FormLabel><FormSelect id="batch-rank" value={rank} disabled={loading || saving} onChange={e => setRank(e.target.value)}><option value="">No change</option>{ranks.map(r => <option key={r.code} value={r.id} disabled={(rankCounts.get(r.id) || 0) > 1}>{r.name} ({r.code}){(rankCounts.get(r.id) || 0) > 1 ? ' - shared ID; unavailable' : ''}</option>)}</FormSelect></FormField>
      </FormGrid>
        <FormActions><FormButton type="submit" disabled={loading || saving || !staff.length}>{saving ? 'Updating...' : 'Update selected employees'}</FormButton></FormActions>
      </FormPanel>
      <FormPanel>
        <FormSectionTitle>Employees</FormSectionTitle>
        <FormField><FormLabel htmlFor="batch-search">Search employee number or name</FormLabel><FormInput id="batch-search" aria-describedby="batch-search-help" value={search} disabled={loading || saving} onChange={e => setSearch(e.target.value)} /><small id="batch-search-help">Separate multiple names or numbers with commas.</small></FormField>
        <label><input type="checkbox" checked={unresolvedOnly} disabled={loading || saving} onChange={e => setUnresolvedOnly(e.target.checked)} /> Show unresolved ranks only</label>
        <p>{selected.size} selected. Selection is retained when searching or filtering.</p>
        <p>Click column headers to add sorting in priority order. Click again to reverse, and a third time to remove that sort.</p>
        {loading ? <p>Loading employees...</p> : <TableWrapper><Table><thead><tr><th scope="col"><input type="checkbox" aria-label="Select all visible employees" checked={allVisibleSelected} disabled={!filtered.length || saving} onChange={toggleVisible} /></th>{sortHeader('employeeNumber', 'Emp #')}{sortHeader('name', 'Name')}{sortHeader('department', 'Department')}{sortHeader('station', 'Fire Station')}{sortHeader('shift', 'Shift')}{sortHeader('rank', 'Rank')}</tr></thead><tbody>
          {sorted.map(person => <tr key={person.staff_id}><td><input type="checkbox" aria-label={`Select employee ${person.employee_number}`} checked={selected.has(person.staff_id)} disabled={saving} onChange={() => toggle(person.staff_id)} /></td><td>{person.employee_number}</td><td>{staffName(person)}</td><td>{departmentName(person.fire_dept_id)}</td><td>{stationName(person.fire_station_id)}</td><td>{shiftName(person.operational_shift_id)}</td><td>{rankName(person.rank_id)}</td></tr>)}
        </tbody></Table>{!filtered.length && <p>No employees found.</p>}</TableWrapper>}
      </FormPanel>
    </form>
  </Main>;
};
