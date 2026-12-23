import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { supabase } from '../../lib/supabase';
import { getRoleIndex } from '../../utils/pdfReportHelper';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { getRosterStaffOptions } from './rosterAssignmentOptions';
import {
  ALL_SHIFTS, ALL_STATIONS, ASSIGNMENT_COLUMNS, shiftColourCss, STAFF_FIELDS, STAFF_FIELD_LABELS,
  buildPayload, buildStaffSelections, describeSaveError, emptyDraft, filterAssignments, getPeerAssignments,
  getUsedVehicles, normalizeAssignment, removeAssignment, sortAssignments, toDraft, upsertAssignment,
  validateAssignment, withSavedOption, resetDraftForContext, isDraftDirty, validateLookups, validateAvailableSelections,
  type RosterAssignment, type RosterContext, type RosterDraft, type StaffField, type LookupStatus
} from './rosterAssignments';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;

const Section = styled.section`
  margin-bottom: 2rem;
`;

const FlexRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
`;

const Column = styled.div`
  flex: 1;
  min-width: 0;
  text-align: left;

  @media (max-width: 768px) {
    width: 100% !important;
  }
`;

const ImageColumn = styled.div`
  width: 240px;
  display: flex;
  justify-content: center;
  align-items: flex-start;

  @media (max-width: 768px) {
    width: 100% !important;
    margin-top: 20px;
  }
`;

const Title = styled.h1`
  font-size: 2.2rem;
  color: #FF9900;
  font-weight: bold;
  margin-bottom: 10px;
`;

const Divider = styled.hr`
  width: 100%;
  border: 5px solid #FF9900;
  border-radius: 3px;
  margin: 15px 0;
`;

const Paragraph = styled.p`
  font-size: 125%;
  letter-spacing: 1.25px;
  line-height: 25px;
  text-align: justify;
  margin-bottom: 15px;
`;

const HeaderImage = styled.img`
  width: 224px;
  height: auto;
  max-width: 224px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const ImagePlaceholder = styled.div`
  width: 224px;
  height: 160px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const Message = styled.p<{ $tone: 'error' | 'success' | 'info' }>`
  margin: 12px 0;
  padding: 10px 12px;
  border-radius: 4px;
  border: 1px solid ${p => p.$tone === 'error' ? '#dc3545' : p.$tone === 'success' ? '#28A745' : '#1177BB'};
  background: ${p => p.$tone === 'error' ? '#fdecea' : p.$tone === 'success' ? '#e8f6ec' : '#eef6fc'};
  color: #222;
`;

const ContextRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin: 8px 0 12px;
  font-size: 1.35rem;
  & > span:nth-child(2) { text-align: center; }
  & > span:nth-child(3) { text-align: right; }
`;

const ListWrapper = styled.div`
  margin-top: 12px;
  overflow-x: auto;
`;

const RosterTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  background: white;

  th, td { padding: 8px; text-align: left; border-bottom: 1px solid #e0e0e0; vertical-align: top; }
  th { background: #1177BB; color: white; }

  @media (max-width: 768px) {
    thead { display: none; }
    tr { display: block; margin-bottom: 12px; border: 1px solid #C9D7E5; }
    td { display: flex; gap: 8px; border-bottom: 1px solid #eee; }
    td::before { content: attr(data-label); font-weight: bold; min-width: 120px; color: #1177BB; }
  }
`;

const RosterRow = styled.tr<{ $selected: boolean }>`
  cursor: pointer;
  background: ${p => p.$selected ? '#FFF1D6' : 'white'};
  outline: ${p => p.$selected ? '3px solid #FF9900' : 'none'};
  outline-offset: -3px;
`;

const Badge = styled.span<{ $editing?: boolean }>`
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 0.8rem;
  font-weight: bold;
  color: white;
  background: ${p => p.$editing ? '#dc3545' : '#FF9900'};
`;

const STATION_ORDER_MAP = new Map([
  'main fire station',
  'sub fire station 1',
  'sub fire station 2',
  'sub fire station 3',
  'medic tango'
].map((name, index) => [name, index]));

const SHIFTS_TABLE = '02_admin_register_fd2_operational_shifts';
const REGISTRATION_TABLE = '02_admin_staff_1_registration';

const normalizeStation = (name?: string) => (name || '').toLowerCase().replace(/\./g, '').trim();
const getStationIndex = (name?: string) => {
  const key = normalizeStation(name);
  return STATION_ORDER_MAP.has(key) ? (STATION_ORDER_MAP.get(key) as number) : 9999;
};

const formatRankName = (name?: string): string => {
  if (!name) return '-';
  const lower = name.toLowerCase();
  if (lower.includes('ambulance attendent') || lower.includes('ambulance attendant')) return 'Ambulance Assistant';
  return name;
};

const toRoleMember = (row: any) => ({
  staff_id: String(row?.staff_id ?? row?.id ?? ''),
  full_name: [row?.first_name, row?.middle_name, row?.last_name].filter(Boolean).join(' ').trim(),
  rank_id: row?.rank_id
});

async function fetchRoleMembers(shiftId: any, rankIds: number[] | null) {
  let query = supabase
    .from(REGISTRATION_TABLE)
    .select('staff_id, first_name, middle_name, last_name, rank_id')
    .order('first_name', { ascending: true })
    .order('last_name', { ascending: true });
  if (rankIds) query = query.in('rank_id', rankIds.flatMap(id => [id, String(id)]));
  if (shiftId !== null && shiftId !== undefined) query = query.eq('operational_shift_id', shiftId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(toRoleMember).filter((member: any) => member.full_name);
}

async function fetchCrewMembers(shiftId: any) {
  const { data, error } = await supabase.from('02_admin_staff_9_ranks').select('id, code').in('code', ['FF', 'AA']);
  if (error) throw error;
  if (!data || data.length !== 2) throw new Error('Firefighter and ambulance attendant ranks could not be found');
  return fetchRoleMembers(shiftId, data.map(rank => rank.id));
}

async function fetchStaffMembers(shiftId: any) {
  let staffQuery = supabase
    .from('staff_basic_info')
    .select('staff_id, employee_number, first_name, middle_name, last_name, rank_id, fire_station_id, operational_shift_id')
    .order('employee_number', { ascending: true });
  if (shiftId !== null && shiftId !== undefined) staffQuery = staffQuery.eq('operational_shift_id', shiftId);
  const { data: staffRows, error: staffErr } = await staffQuery;

  if (staffErr) console.warn('staff_basic_info unavailable, using registration table:', staffErr.message);
  let rows: any[] = staffErr ? [] : (staffRows || []);
  if (rows.length === 0) {
    let fallbackQuery = supabase
      .from(REGISTRATION_TABLE)
      .select('staff_id, first_name, middle_name, last_name, rank_id')
      .order('first_name', { ascending: true })
      .order('last_name', { ascending: true });
    if (shiftId !== null && shiftId !== undefined) fallbackQuery = fallbackQuery.eq('operational_shift_id', shiftId);
    const { data: fallbackRows, error: fallbackErr } = await fallbackQuery;
    if (fallbackErr) throw fallbackErr;
    rows = (fallbackRows || []).map((r: any) => ({ ...r, employee_number: '', fire_station_id: null, operational_shift_id: null }));
  }

  const rankIds = Array.from(new Set(rows.map(r => r.rank_id).filter(v => v !== null && v !== undefined)));
  const stationIds = Array.from(new Set(rows.map(r => r.fire_station_id).filter(v => v !== null && v !== undefined)));
  const rankMap = new Map<string, string>();
  const stationMap = new Map<number, string>();

  if (rankIds.length > 0) {
    const { data, error } = await supabase.from('ranks').select('id, name').in('id', rankIds as string[]);
    if (error) console.warn(`Rank lookup unavailable: ${error.message}`);
    (data || []).forEach((r: any) => rankMap.set(r.id, r.name));
  }
  if (stationIds.length > 0) {
    const { data, error } = await supabase.from('fire_stations_vfh').select('id, fire_station_name').in('id', stationIds as number[]);
    if (error) console.warn(`Staff station lookup unavailable: ${error.message}`);
    (data || []).forEach((s: any) => stationMap.set(s.id, s.fire_station_name));
  }

  const transformed = rows.map((row: any) => ({
    staff_id: row.staff_id,
    employee_number: row.employee_number,
    rank_name: formatRankName(row.rank_id ? (rankMap.get(row.rank_id) || '-') : '-'),
    fire_station_name: row.fire_station_id ? (stationMap.get(row.fire_station_id) || '-') : '-',
    rank_id: row.rank_id,
    full_name: `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()
  })).filter(member => member.full_name);

  transformed.sort((a, b) => {
    const sa = getStationIndex(a.fire_station_name);
    const sb = getStationIndex(b.fire_station_name);
    if (sa !== sb) return sa - sb;
    const ra = getRoleIndex(a.rank_name);
    const rb = getRoleIndex(b.rank_name);
    if (ra !== rb) return ra - rb;
    return (a.employee_number || '').localeCompare(b.employee_number || '');
  });
  return transformed;
}

type Mode = 'view' | 'add' | 'edit';

const errorText = (error: any) => error?.message || String(error);

export const DutyRosterCapturing: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('duty-roster-capturing', '/images/ControlRoom.png');
  const { role, loading: roleLoading, error: roleError, refreshing: roleRefreshing } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, roleLoading || roleRefreshing, roleError);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedFireStation, setSelectedFireStation] = useState<string>(ALL_STATIONS);
  const [selectedShift, setSelectedShift] = useState<string>(ALL_SHIFTS);
  const [fireStations, setFireStations] = useState<string[]>([]);
  const [operationalShifts, setOperationalShifts] = useState<string[]>([]);
  const [vehicles, setVehicles] = useState<Array<{ call_sign: string; vehicle_type: string; fire_station: string }>>([]);
  const [vehicleLoadMessage, setVehicleLoadMessage] = useState('');
  const [lookupErrors, setLookupErrors] = useState<string[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<LookupStatus>('loading');
  const [staffStatus, setStaffStatus] = useState<{ shift: string; status: LookupStatus }>({ shift: '', status: 'loading' });
  const [vehicleStatus, setVehicleStatus] = useState<{ date: string; status: LookupStatus }>({ date: '', status: 'loading' });
  const [staffMembers, setStaffMembers] = useState<any[]>([]);
  const [oicMembers, setOICMembers] = useState<any[]>([]);
  const [driverMembers, setDriverMembers] = useState<any[]>([]);
  const [crewMembers, setCrewMembers] = useState<any[]>([]);

  const [assignments, setAssignments] = useState<RosterAssignment[]>([]);
  const [rosterStarted, setRosterStarted] = useState(false);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState<RosterDraft>(emptyDraft());
  const [editingBase, setEditingBase] = useState<RosterAssignment | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RosterAssignment | null>(null);

  const dateRef = useRef(selectedDate);
  dateRef.current = selectedDate;
  const loadToken = useRef(0);

  useEffect(() => {
    if (!readOnly) return;
    setMode('view');
    setDraft(emptyDraft());
    setEditingBase(null);
    setDeleteTarget(null);
    setFormErrors([]);
  }, [readOnly]);

  const context: RosterContext = useMemo(
    () => ({ date: selectedDate, shift: selectedShift, station: selectedFireStation }),
    [selectedDate, selectedShift, selectedFireStation]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const errors: string[] = [];
      const [stations, shifts] = await Promise.all([
        supabase.from('02_admin_register_fd3_stations').select('id, fire_station_name').eq('department_id', 8).order('fire_station_name', { ascending: true }),
        supabase.from(SHIFTS_TABLE).select('shift_name').order('shift_name', { ascending: true })
      ]);
      if (cancelled) return;
      if (stations.error) errors.push(`Fire stations failed to load: ${stations.error.message}`);
      if (shifts.error) errors.push(`Shifts failed to load: ${shifts.error.message}`);
      setCatalogStatus(errors.length ? 'error' : 'ready');
      setFireStations(Array.from(new Set((stations.data || []).map((r: any) => String(r?.fire_station_name ?? '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b)));
      setOperationalShifts(Array.from(new Set((shifts.data || []).map((r: any) => String(r?.shift_name ?? '').trim()).filter(Boolean))));
      if (errors.length) setLookupErrors(previous => [...previous, ...errors]);
    })().catch(error => { if (!cancelled) { setCatalogStatus('error'); setLookupErrors(previous => [...previous, `Lookups failed to load: ${errorText(error)}`]); } });
    return () => { cancelled = true; };
  }, []);

  // Staff lists depend on the shift; the cancel flag drops results from superseded shift selections.
  useEffect(() => {
    let cancelled = false;
    setStaffStatus({ shift: selectedShift, status: 'loading' });
    (async () => {
      const errors: string[] = [];
      let shiftId: any = null;
      let shiftFailed = false;
      if (selectedShift !== ALL_SHIFTS) {
        const { data, error } = await supabase.from(SHIFTS_TABLE).select('id').eq('shift_name', selectedShift).limit(1);
        if (cancelled) return;
        if (error || !data || data.length === 0 || data[0].id === null || data[0].id === undefined) {
          shiftFailed = true;
          errors.push(`Staff could not be loaded for shift ${selectedShift}${error ? `: ${error.message}` : ' (shift not found or missing its ID)'}`);
        } else {
          shiftId = data[0].id;
        }
      }
      const guard = async (label: string, work: () => Promise<any[]>) => {
        if (shiftFailed) return [];
        try { return await work(); } catch (error) { errors.push(`${label} failed to load: ${errorText(error)}`); return []; }
      };
      const [oic, drivers, crew, staff] = await Promise.all([
        guard('Officers', () => fetchRoleMembers(shiftId, null)),
        guard('Drivers', () => fetchRoleMembers(shiftId, [51])),
        guard('Crew', () => fetchCrewMembers(shiftId)),
        guard('Staff', () => fetchStaffMembers(shiftId))
      ]);
      if (cancelled) return;
      setOICMembers(oic);
      setDriverMembers(drivers);
      setCrewMembers(crew);
      setStaffMembers(staff);
      setStaffStatus({ shift: selectedShift, status: errors.length ? 'error' : 'ready' });
      setLookupErrors(previous => [...previous.filter(item => !/^(Staff|Officers|Drivers|Crew)\b/.test(item)), ...errors]);
    })().catch(error => {
      if (!cancelled) {
        setStaffStatus({ shift: selectedShift, status: 'error' });
        setLookupErrors(previous => [...previous.filter(item => !/^(Staff|Officers|Drivers|Crew)\b/.test(item)), `Staff lookup failed: ${errorText(error)}`]);
      }
    });
    return () => { cancelled = true; };
  }, [selectedShift]);

  useEffect(() => {
    let cancelled = false;
    setVehicles([]);
    setVehicleStatus({ date: selectedDate, status: 'loading' });
    if (!selectedDate) {
      setVehicleLoadMessage('Select a date to load vehicles');
      return;
    }
    setVehicleLoadMessage('Loading vehicles...');
    (async () => {
      const { data, error } = await supabase
        .from('03_ecc_02_duty_roster_01_station_assignments')
        .select('call_sign, vehicle_type, station_assignment')
        .eq('assignment_date', selectedDate)
        .eq('status', 'In Service')
        .order('call_sign', { ascending: true });
      if (cancelled) return;
      if (error) {
        setVehicleStatus({ date: selectedDate, status: 'error' });
        setVehicleLoadMessage(`Failed to load vehicle assignments: ${error.message}`);
        return;
      }
      setVehicleStatus({ date: selectedDate, status: 'ready' });
      const rows = data || [];
      setVehicles(rows.map((v: any) => ({ call_sign: v.call_sign, vehicle_type: v.vehicle_type, fire_station: v.station_assignment || 'Unassigned' })));
      setVehicleLoadMessage(rows.length === 0 ? 'No vehicles in service for the selected date' : '');
    })().catch(error => { if (!cancelled) { setVehicleStatus({ date: selectedDate, status: 'error' }); setVehicleLoadMessage(`Failed to load vehicle assignments: ${errorText(error)}`); } });
    return () => { cancelled = true; };
  }, [selectedDate]);

  // Newest request wins, so a slow earlier response can never overwrite a later date, edit, save or delete.
  const loadAssignments = useCallback(async (date: string) => {
    const token = ++loadToken.current;
    if (!date) {
      setAssignments([]);
      setAssignmentsLoading(false);
      setListError('');
      return;
    }
    setAssignmentsLoading(true);
    try {
      const { data, error } = await supabase.from('duty_roster_assignments').select(ASSIGNMENT_COLUMNS).eq('roster_date', date);
      if (token !== loadToken.current) return;
      if (error) {
        setAssignments([]);
        setListError(`Saved assignments could not be loaded: ${describeSaveError(error)}`);
      } else {
        setAssignments(sortAssignments((data || []).map(normalizeAssignment).filter(Boolean) as RosterAssignment[]));
        setListError('');
      }
    } catch (error) {
      if (token !== loadToken.current) return;
      setAssignments([]);
      setListError(`Saved assignments could not be loaded: ${errorText(error)}`);
    } finally {
      if (token === loadToken.current) setAssignmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    setAssignments([]);
    loadAssignments(selectedDate);
  }, [selectedDate, loadAssignments]);

  const visibleAssignments = useMemo(() => filterAssignments(assignments, { ...context, station: ALL_STATIONS }), [assignments, context]);
    const stationGroups = useMemo(() => {
      const groups = new Map<string, RosterAssignment[]>();
      visibleAssignments.forEach(row => groups.set(row.station_name, [...(groups.get(row.station_name) || []), row]));
      return Array.from(groups.entries());
    }, [visibleAssignments]);
  const selectedRow = visibleAssignments.find(row => row.id === selectedId) || null;
  const peers = useMemo(
    () => getPeerAssignments(assignments, context, mode === 'edit' ? editingBase?.id ?? null : null),
    [assignments, context, mode, editingBase]
  );
  const usedVehicles = useMemo(() => getUsedVehicles(peers), [peers]);

  const staffStationNameMap = useMemo(() => {
    const map = new Map<string, string>();
    staffMembers.forEach((s: any) => map.set(String(s.staff_id || ''), String(s.fire_station_name || '')));
    return map;
  }, [staffMembers]);

  const staffSelections = useMemo(() => buildStaffSelections(draft, peers), [draft, peers]);

  const staffSource = (field: StaffField) => {
    if (field === 'officer') return oicMembers;
    const roleMembers = field === 'driver' ? driverMembers : crewMembers;
    if (roleMembers.length > 0 || field === 'crew1' || field === 'crew2') return roleMembers;
    return staffMembers;
  };

  const getStaffOptions = (field: StaffField) => {
    const seen = new Set<string>();
    const options = getRosterStaffOptions(staffSource(field), selectedFireStation, staffStationNameMap, staffSelections, field)
      .filter(member => !seen.has(member.full_name) && seen.add(member.full_name))
      .map(member => ({ value: member.full_name, disabled: member.disabled }));
    return withSavedOption(options, draft[field], mode === 'edit' ? editingBase?.[field] : undefined);
  };

  const getVehicleOptions = () => {
    const seen = new Set<string>();
    const options = vehicles
      .filter(v => selectedFireStation === ALL_STATIONS || v.fire_station === selectedFireStation)
      .map(v => `${v.call_sign} ${v.vehicle_type}`)
      .filter(value => !seen.has(value) && seen.add(value))
      .map(value => ({ value, disabled: usedVehicles.has(value.toLowerCase()) && value !== draft.vehicle }));
    return withSavedOption(options, draft.vehicle, mode === 'edit' ? editingBase?.vehicle : undefined);
  };

  const lookupStatuses: LookupStatus[] = [
    catalogStatus,
    staffStatus.shift === selectedShift ? staffStatus.status : 'loading',
    vehicleStatus.date === selectedDate ? vehicleStatus.status : 'loading'
  ];
  const lookupProblems = validateLookups(lookupStatuses);
  const editable = !readOnly && mode !== 'view' && !busy;
  const lockedContext = mode === 'edit' || (!rosterStarted && !readOnly) || busy;

  const updateDraft = (field: keyof RosterDraft, value: string) => {
    if (readOnly) return;
    setDraft(previous => ({ ...previous, [field]: value }));
    setFormErrors([]);
  };

  const confirmDiscard = () => !isDraftDirty(mode, draft, editingBase) || window.confirm('Discard your unsaved assignment changes?');

  const changeContext = (field: 'date' | 'shift' | 'station', value: string) => {
    if (context[field] === value) return;
    if (mode === 'add') {
      const next = resetDraftForContext(draft, field);
      if (Object.keys(draft).some(key => draft[key as keyof RosterDraft] !== next[key as keyof RosterDraft]) &&
          !window.confirm('Changing this selection clears the affected vehicle or staff entries. Continue?')) return;
      setDraft(next);
      setFormErrors([]);
    }
    setSelectedId(null);
    setDeleteTarget(null);
    setStatus('');
    if (field === 'date') setSelectedDate(value);
    else if (field === 'shift') setSelectedShift(value);
    else setSelectedFireStation(value);
  };

  const handleAdd = () => {
    if (readOnly || !confirmDiscard()) return;
    setMode('add');
    setDraft(emptyDraft());
    setEditingBase(null);
    setSelectedId(null);
    setFormErrors([]);
    setStatus('');
    setDeleteTarget(null);
  };

  const handleEdit = () => {
    if (readOnly || !selectedRow || !confirmDiscard()) return;
    setMode('edit');
    setEditingBase(selectedRow);
    setDraft(toDraft(selectedRow));
    setSelectedDate(selectedRow.roster_date);
    setSelectedShift(selectedRow.shift_name);
    setSelectedFireStation(selectedRow.station_name);
    setFormErrors([]);
    setStatus('');
    setDeleteTarget(null);
  };

  const resetMissingContext = () => {
    if (selectedShift !== ALL_SHIFTS && !operationalShifts.includes(selectedShift)) setSelectedShift(ALL_SHIFTS);
    if (selectedFireStation !== ALL_STATIONS && !fireStations.includes(selectedFireStation)) setSelectedFireStation(ALL_STATIONS);
  };

  const handleCancel = () => {
    if (!confirmDiscard()) return;
    if (mode === 'edit') resetMissingContext();
    setMode('view');
    setDraft(emptyDraft());
    setEditingBase(null);
    setFormErrors([]);
  };

  const handleSave = async () => {
    if (readOnly || busy || mode === 'view') return;
    const saveContext = { ...context };
    setFormErrors([]);
    setStatus('');

    const original = mode === 'edit' ? editingBase : null;
    const basicErrors = [
      ...validateAssignment(saveContext, draft, peers),
      ...lookupProblems,
      ...validateAvailableSelections(draft, original, {
        vehicle: getVehicleOptions().filter(option => !('unavailable' in option)).map(option => option.value),
        officer: getStaffOptions('officer').filter(option => !('unavailable' in option)).map(option => option.value),
        driver: getStaffOptions('driver').filter(option => !('unavailable' in option)).map(option => option.value),
        crew1: getStaffOptions('crew1').filter(option => !('unavailable' in option)).map(option => option.value),
        crew2: getStaffOptions('crew2').filter(option => !('unavailable' in option)).map(option => option.value)
      })
    ];
    if (mode === 'add' && (!operationalShifts.includes(saveContext.shift) || !fireStations.includes(saveContext.station))) {
      basicErrors.push('Select a currently available shift and station.');
    }
    if (basicErrors.length) {
      setFormErrors(basicErrors);
      return;
    }
    if (mode === 'edit' && (!editingBase || !editingBase.updated_at)) {
      setFormErrors(['This record has no loaded version stamp, so it cannot be safely updated. Cancel and reload it.']);
      return;
    }

    setBusy(true);
    try {
      // Re-check against the database so assignments saved by others since the last load are respected.
      const { data: fresh, error: freshError } = await supabase
        .from('duty_roster_assignments').select(ASSIGNMENT_COLUMNS).eq('roster_date', saveContext.date);
      if (freshError) {
        setFormErrors([`Could not verify existing assignments: ${describeSaveError(freshError)}`]);
        return;
      }
      const freshRows = (fresh || []).map(normalizeAssignment).filter(Boolean) as RosterAssignment[];
      const freshErrors = validateAssignment(saveContext, draft, getPeerAssignments(freshRows, saveContext, editingBase?.id ?? null));
      if (freshErrors.length) {
        setFormErrors(freshErrors);
        setAssignments(sortAssignments(freshRows));
        return;
      }

      const payload = buildPayload(saveContext, draft);
      const result = mode === 'edit' && editingBase
        ? await supabase.from('duty_roster_assignments').update(payload).eq('id', editingBase.id).eq('updated_at', editingBase.updated_at).select(ASSIGNMENT_COLUMNS)
        : await supabase.from('duty_roster_assignments').insert(payload).select(ASSIGNMENT_COLUMNS);

      if (result.error) {
        setFormErrors([`Save failed: ${describeSaveError(result.error)}`]);
        return;
      }
      const saved = normalizeAssignment(Array.isArray(result.data) ? result.data[0] : result.data);
      if (!saved) {
        if (mode === 'edit') {
          setFormErrors(['No record was updated: it was changed or deleted by someone else (or you lack permission). Your entries are kept; cancel, reload and re-apply them.']);
          loadAssignments(dateRef.current);
        } else {
          setFormErrors(['The database did not return the saved row, so the save could not be confirmed. Your entries are kept.']);
        }
        return;
      }

      if (saved.roster_date === dateRef.current) setAssignments(previous => upsertAssignment(previous, saved));
      setSelectedId(saved.id);
      if (mode === 'edit') resetMissingContext();
      setMode('view');
      setDraft(emptyDraft());
      setEditingBase(null);
      setStatus(`Saved ${saved.vehicle} for ${saved.shift_name}, ${saved.station_name} on ${saved.roster_date}.`);
      loadAssignments(dateRef.current);
    } catch (error) {
      setFormErrors([`Save failed: ${errorText(error)}`]);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    const target = deleteTarget;
    if (readOnly || !target || busy) return;
    setBusy(true);
    setFormErrors([]);
    setStatus('');
    try {
      if (!target.updated_at) {
        setListError('This record has no loaded version stamp, so it cannot be safely deleted. Reload the list.');
        return;
      }
      const { data, error } = await supabase
        .from('duty_roster_assignments').delete().eq('id', target.id).eq('updated_at', target.updated_at).select('id');
      if (error) {
        setListError(`Delete failed: ${describeSaveError(error)}`);
        return;
      }
      if (!data || data.length === 0) {
        setListError('Nothing was deleted: the record was changed or already deleted by someone else (or you lack permission). The list has been reloaded.');
        loadAssignments(dateRef.current);
        return;
      }
      setListError('');
      setAssignments(previous => removeAssignment(previous, target.id));
      if (selectedId === target.id) setSelectedId(null);
      setStatus(`Deleted ${target.vehicle} (${target.shift_name}, ${target.station_name}).`);
      loadAssignments(dateRef.current);
    } catch (error) {
      setListError(`Delete failed: ${errorText(error)}`);
    } finally {
      setDeleteTarget(null);
      setBusy(false);
    }
  };

  const shiftOptions = withSavedOption(operationalShifts.map(value => ({ value })), selectedShift, mode === 'edit' ? editingBase?.shift_name : undefined);
  const stationOptions = withSavedOption(fireStations.map(value => ({ value })), selectedFireStation, mode === 'edit' ? editingBase?.station_name : undefined);
  const renderOptions = (options: Array<{ value: string; disabled?: boolean; unavailable?: boolean }>) =>
    options.map(option => (
      <option key={option.value} value={option.value} disabled={option.disabled}>
        {option.unavailable ? `${option.value} (not currently available)` : option.disabled ? `Already assigned: ${option.value}` : option.value}
      </option>
    ));

  const modeLabel = mode === 'add' ? 'Adding a new assignment' : mode === 'edit' ? `Editing ${editingBase?.vehicle ?? ''}` : '';

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="capturing-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column>
              <Title id="capturing-title">Duty Roster Capturing</Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                The Duty Roster system provides a comprehensive view of daily personnel duty assignments across operational shifts and fire stations. This platform displays current staff assignments, shift rotations, and role allocations while maintaining accurate records of personnel availability, deployment status, and operational coverage to ensure optimal emergency response capability and workforce management.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage
                  src={imageUrl}
                  alt="Duty Roster Capturing"
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }}
                />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      <Section aria-labelledby="roster-form-title">
        <FormPanel>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14, paddingBottom: 10, borderBottom: '2px solid #FF9900' }}>
            <FormSectionTitle id="roster-form-title" style={{ margin: 0, padding: 0, border: 'none' }}>Shift and Station Assignment</FormSectionTitle>
            {!readOnly && <FormButton type="button" $variant="secondary" onClick={() => setRosterStarted(true)} disabled={busy || rosterStarted}>Add New Duty Roster</FormButton>}
          </div>
          {readOnly && <Message $tone="info" role="status">Read-only access: saved duty rosters can be viewed, but cannot be changed.</Message>}
          {lookupErrors.map(item => <Message key={item} $tone="error" role="alert">{item}</Message>)}

          <FormGrid $columns={3}>
            <FormField>
              <FormLabel htmlFor="capture-shift">Select Your Shift</FormLabel>
              <FormSelect id="capture-shift" value={selectedShift} onChange={(e) => changeContext('shift', e.target.value)} disabled={lockedContext}>
                <option value={ALL_SHIFTS} disabled hidden>Select...</option>
                {renderOptions(shiftOptions)}
              </FormSelect>
            </FormField>
            <FormField>
              <FormLabel htmlFor="capture-station">Select Your Fire Station</FormLabel>
              <FormSelect id="capture-station" value={selectedFireStation} onChange={(e) => changeContext('station', e.target.value)} disabled={lockedContext}>
                <option value={ALL_STATIONS} disabled hidden>Select...</option>
                {renderOptions(stationOptions)}
              </FormSelect>
            </FormField>
            <FormField>
              <FormLabel htmlFor="capture-date">Select You Roster Date</FormLabel>
              <FormInput id="capture-date" type="date" value={selectedDate} onChange={(e) => changeContext('date', e.target.value)} disabled={lockedContext} />
            </FormField>
          </FormGrid>
          {mode === 'edit' && <p>Date, shift and station are locked while editing. Cancel to change them.</p>}
          {vehicleLoadMessage && <Message $tone={vehicleStatus.status === 'error' ? 'error' : 'info'} role={vehicleStatus.status === 'error' ? 'alert' : 'status'}>{vehicleLoadMessage}</Message>}
          {mode !== 'view' && lookupProblems.map(problem => <Message key={problem} $tone="info" role="status">{problem}</Message>)}

          <FormSectionTitle>Vehicle and Staff Assignment</FormSectionTitle>
          {mode !== 'view' && <p><strong>Status:</strong> {modeLabel}</p>}
          <FormGrid $columns={3}>
            <FormField>
              <FormLabel htmlFor="capture-vehicle">Response Vehicle *</FormLabel>
              <FormSelect id="capture-vehicle" value={draft.vehicle} onChange={(e) => updateDraft('vehicle', e.target.value)} disabled={!editable || vehicleStatus.date !== selectedDate || vehicleStatus.status !== 'ready'}>
                <option value="">Select Vehicle</option>
                {renderOptions(getVehicleOptions())}
              </FormSelect>
            </FormField>
            {STAFF_FIELDS.map(field => (
              <FormField key={field}>
                <FormLabel htmlFor={`capture-${field}`}>{STAFF_FIELD_LABELS[field]}</FormLabel>
                <FormSelect id={`capture-${field}`} value={draft[field]} onChange={(e) => updateDraft(field, e.target.value)} disabled={!editable || staffStatus.shift !== selectedShift || staffStatus.status !== 'ready'}>
                  <option value="">Select {STAFF_FIELD_LABELS[field]}</option>
                  {renderOptions(getStaffOptions(field))}
                </FormSelect>
              </FormField>
            ))}
            <FormField>
              <FormLabel htmlFor="capture-duty">Daily Duty</FormLabel>
              <FormInput id="capture-duty" value={draft.dailyDuty} onChange={(e) => updateDraft('dailyDuty', e.target.value)} placeholder="Enter duty status" disabled={!editable} />
            </FormField>
          </FormGrid>

          {formErrors.length > 0 && (
            <Message $tone="error" role="alert">
              {formErrors.map(item => <span key={item} style={{ display: 'block' }}>{item}</span>)}
            </Message>
          )}
          {status && <Message $tone="success" role="status">{status}</Message>}

          {!readOnly && <FormActions>
            <FormButton type="button" $variant="secondary" onClick={handleAdd} disabled={busy || !rosterStarted}>Add New Vehicle Assignment</FormButton>
            <FormButton type="button" $variant="secondary" onClick={handleEdit} disabled={busy || !selectedRow}>Edit</FormButton>
            <FormButton type="button" $variant="danger" onClick={() => selectedRow && setDeleteTarget(selectedRow)} disabled={busy || !selectedRow || mode !== 'view'}>Delete</FormButton>
            {mode !== 'view' && <FormButton type="button" $variant="secondary" onClick={handleCancel} disabled={busy}>Cancel</FormButton>}
            <FormButton type="button" $variant="success" onClick={handleSave} disabled={mode === 'view' || busy || lookupProblems.length > 0}>{busy ? 'Working...' : 'Save'}</FormButton>
          </FormActions>}

          {deleteTarget && !readOnly && (
            <Message $tone="error" role="alertdialog" aria-label="Confirm delete">
              Delete the assignment for <strong>{deleteTarget.vehicle}</strong> ({deleteTarget.shift_name}, {deleteTarget.station_name}, {deleteTarget.roster_date})? This cannot be undone.
              <span style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <FormButton type="button" $variant="danger" onClick={confirmDelete} disabled={busy}>Confirm Delete</FormButton>
                <FormButton type="button" $variant="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>Keep</FormButton>
              </span>
            </Message>
          )}
        </FormPanel>
      </Section>

      <Section aria-labelledby="saved-assignments-title">
        <FormPanel>
          <FormSectionTitle id="saved-assignments-title">Saved Duty Rosters</FormSectionTitle>
          <ContextRow role="status" style={{ color: shiftColourCss(visibleAssignments[0]?.shift_name || selectedShift), borderBottom: `4px solid ${shiftColourCss(visibleAssignments[0]?.shift_name || selectedShift)}`, paddingBottom: 8 }}>
            <span><strong>Duty Roster Date:</strong> {selectedDate || '-'}</span>
            <span />
            <span><strong>Shift:</strong> {visibleAssignments[0]?.shift_name || (selectedShift === ALL_SHIFTS ? '-' : selectedShift)}</span>
          </ContextRow>
          {assignmentsLoading && <p>Loading saved assignments...</p>}
          {listError && <Message $tone="error" role="alert">{listError}</Message>}
          {!assignmentsLoading && !listError && visibleAssignments.length === 0 && <p>No saved assignments match the current filters.</p>}
          {visibleAssignments.length > 0 && (
            <ListWrapper>
              {stationGroups.map(([stationName, rows]) => (
              <RosterTable key={stationName} style={{ marginBottom: 40 }}>
                <caption style={{ padding: '8px 0 6px' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}><strong style={{ fontSize: '1.2rem', color: shiftColourCss(visibleAssignments[0]?.shift_name || selectedShift) }}>{stationName}</strong><span style={{ fontWeight: 400, fontSize: '1.05rem' }}>Select a row, then use Edit or Delete.</span></div></caption>
                <thead>
                  <tr>
                    <th scope="col">Select</th>
                    <th scope="col">Vehicle</th>
                    {STAFF_FIELDS.map(field => <th scope="col" key={field}>{STAFF_FIELD_LABELS[field]}</th>)}
                    <th scope="col">Daily Duty</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(row => {
                    const isSelected = row.id === selectedId;
                    const isEditing = mode === 'edit' && editingBase?.id === row.id;
                    return (
                      <RosterRow key={row.id} $selected={isSelected} aria-selected={isSelected} onClick={() => setSelectedId(row.id)}>
                        <td data-label="Select">
                          <input type="radio" name="selected-assignment" checked={isSelected} onChange={() => setSelectedId(row.id)} aria-label={`Select ${row.vehicle}`} />
                          {isSelected && <> <Badge>Selected</Badge></>}
                          {isEditing && <> <Badge $editing>Editing</Badge></>}
                        </td>
                        <td data-label="Vehicle">{row.vehicle}</td>
                        {STAFF_FIELDS.map(field => <td key={field} data-label={STAFF_FIELD_LABELS[field]}>{row[field] || '-'}</td>)}
                        <td data-label="Daily Duty">{row.daily_duty || '-'}</td>
                      </RosterRow>
                    );
                  })}
                </tbody>
              </RosterTable>
              ))}
            </ListWrapper>
          )}
        </FormPanel>
      </Section>
    </MainContent>
  );
};
