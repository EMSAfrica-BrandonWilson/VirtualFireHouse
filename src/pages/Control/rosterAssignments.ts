export const ALL_SHIFTS = 'All Shifts';
export const ALL_STATIONS = 'All Stations';

export type RGB = [number, number, number];
const SHIFT_COLOURS: Record<string, RGB> = {
  blue: [17, 119, 187], green: [34, 139, 34], red: [200, 30, 30], yellow: [204, 170, 0],
  white: [120, 120, 120], orange: [255, 153, 0], black: [40, 40, 40], purple: [128, 60, 160]
};
// Colour is taken from the first word of the shift name (e.g. "Blue Shift"); unknown names use the standard blue.
export const shiftColour = (shiftName: string): RGB =>
  SHIFT_COLOURS[shiftName.trim().split(/\s+/)[0]?.toLowerCase()] || [17, 119, 187];
export const shiftColourCss = (shiftName: string): string => `rgb(${shiftColour(shiftName).join(',')})`;

export interface RosterAssignment {
  id: string;
  roster_date: string;
  shift_name: string;
  station_name: string;
  vehicle: string;
  officer: string;
  driver: string;
  crew1: string;
  crew2: string;
  daily_duty: string;
  updated_at: string;
}

export interface RosterDraft {
  vehicle: string;
  officer: string;
  driver: string;
  crew1: string;
  crew2: string;
  dailyDuty: string;
}

export interface RosterContext {
  date: string;
  shift: string;
  station: string;
}

export const STAFF_FIELDS = ['officer', 'driver', 'crew1', 'crew2'] as const;
export type StaffField = typeof STAFF_FIELDS[number];

export const STAFF_FIELD_LABELS: Record<StaffField, string> = {
  officer: 'Officer In Charge',
  driver: 'Driver/Operator',
  crew1: 'Fire Crew 1',
  crew2: 'Fire Crew 2'
};

export const ASSIGNMENT_COLUMNS = 'id, roster_date, shift_name, station_name, vehicle, officer, driver, crew1, crew2, daily_duty, updated_at';

export const emptyDraft = (): RosterDraft => ({ vehicle: '', officer: '', driver: '', crew1: '', crew2: '', dailyDuty: '' });

export type LookupStatus = 'loading' | 'ready' | 'error';
export type DraftMode = 'view' | 'add' | 'edit';

export function resetDraftForContext(draft: RosterDraft, changed: 'date' | 'station' | 'shift'): RosterDraft {
  if (changed === 'date') return { ...draft, vehicle: '' };
  if (changed === 'shift') return { ...draft, officer: '', driver: '', crew1: '', crew2: '' };
  return { ...emptyDraft(), dailyDuty: draft.dailyDuty };
}

export function isDraftDirty(mode: DraftMode, draft: RosterDraft, original: RosterAssignment | null): boolean {
  if (mode === 'view') return false;
  const baseline = mode === 'edit' && original ? toDraft(original) : emptyDraft();
  return (Object.keys(baseline) as Array<keyof RosterDraft>).some(field => draft[field] !== baseline[field]);
}

export function validateLookups(statuses: LookupStatus[]): string[] {
  if (statuses.includes('error')) return ['Cannot save because required lookup data failed to load. Reload the page and try again.'];
  if (statuses.includes('loading')) return ['Wait for lookup data to finish loading before saving.'];
  return [];
}

export function validateAvailableSelections(draft: RosterDraft, original: RosterAssignment | null, options: Record<'vehicle' | StaffField, string[]>): string[] {
  return (['vehicle', ...STAFF_FIELDS] as const).flatMap(field => {
    const value = draft[field];
    if (!value || options[field].includes(value) || (original && original[field] === value)) return [];
    return [`${field === 'vehicle' ? 'Response Vehicle' : STAFF_FIELD_LABELS[field]} is not available in the current selection. Choose another option.`];
  });
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim());
const key = (value: string) => text(value).toLowerCase();

export function normalizeAssignment(raw: any): RosterAssignment | null {
  if (!raw || !raw.id) return null;
  return {
    id: String(raw.id),
    roster_date: text(raw.roster_date).slice(0, 10),
    shift_name: text(raw.shift_name),
    station_name: text(raw.station_name),
    vehicle: text(raw.vehicle),
    officer: text(raw.officer),
    driver: text(raw.driver),
    crew1: text(raw.crew1),
    crew2: text(raw.crew2),
    daily_duty: text(raw.daily_duty),
    updated_at: text(raw.updated_at)
  };
}

export function toDraft(row: RosterAssignment): RosterDraft {
  return {
    vehicle: row.vehicle,
    officer: row.officer,
    driver: row.driver,
    crew1: row.crew1,
    crew2: row.crew2,
    dailyDuty: row.daily_duty
  };
}

export function buildPayload(context: RosterContext, draft: RosterDraft) {
  return {
    roster_date: context.date,
    shift_name: context.shift,
    station_name: context.station,
    vehicle: text(draft.vehicle),
    officer: text(draft.officer),
    driver: text(draft.driver),
    crew1: text(draft.crew1),
    crew2: text(draft.crew2),
    daily_duty: text(draft.dailyDuty)
  };
}

// Rows that share the draft's date and shift, excluding the record being edited.
export function getPeerAssignments(rows: RosterAssignment[], context: RosterContext, editingId: string | null) {
  return rows.filter(row =>
    row.id !== editingId && row.roster_date === context.date && key(row.shift_name) === key(context.shift));
}

export function getUsedVehicles(peers: RosterAssignment[]): Set<string> {
  return new Set(peers.map(row => key(row.vehicle)).filter(Boolean));
}

export function getUsedStaff(peers: RosterAssignment[]): Set<string> {
  const used = new Set<string>();
  peers.forEach(row => STAFF_FIELDS.forEach(field => { if (row[field]) used.add(key(row[field])); }));
  return used;
}

export function validateAssignment(context: RosterContext, draft: RosterDraft, peers: RosterAssignment[]): string[] {
  const errors: string[] = [];
  if (!text(context.date)) errors.push('Select a date.');
  if (!text(context.shift) || context.shift === ALL_SHIFTS) errors.push('Select a specific shift (not "All Shifts").');
  if (!text(context.station) || context.station === ALL_STATIONS) errors.push('Select a specific fire station (not "All Stations").');
  if (!text(draft.vehicle)) errors.push('Select a response vehicle.');

  const seen = new Map<string, StaffField>();
  const usedStaff = getUsedStaff(peers);
  STAFF_FIELDS.forEach(field => {
    const name = text(draft[field]);
    if (!name) return;
    const first = seen.get(key(name));
    if (first) {
      errors.push(`${name} is selected for both ${STAFF_FIELD_LABELS[first]} and ${STAFF_FIELD_LABELS[field]}.`);
    } else {
      seen.set(key(name), field);
    }
    if (usedStaff.has(key(name))) errors.push(`${name} is already assigned on another vehicle for this date and shift.`);
  });

  if (text(draft.vehicle) && getUsedVehicles(peers).has(key(draft.vehicle))) {
    errors.push(`${draft.vehicle} is already assigned for this date and shift.`);
  }
  return errors;
}

// Staff selections of the draft (except the current field) plus staff already assigned elsewhere, for option disabling.
export function buildStaffSelections(draft: RosterDraft, peers: RosterAssignment[]): Record<string, string> {
  const selections: Record<string, string> = {};
  STAFF_FIELDS.forEach(field => { selections[field] = draft[field]; });
  peers.forEach(row => STAFF_FIELDS.forEach(field => { if (row[field]) selections[`saved-${row.id}-${field}`] = row[field]; }));
  return selections;
}

export function filterAssignments(rows: RosterAssignment[], context: RosterContext): RosterAssignment[] {
  return rows.filter(row =>
    row.roster_date === context.date &&
    (context.shift === ALL_SHIFTS || key(row.shift_name) === key(context.shift)) &&
    (context.station === ALL_STATIONS || key(row.station_name) === key(context.station)));
}

export function sortAssignments(rows: RosterAssignment[]): RosterAssignment[] {
  return [...rows].sort((a, b) =>
    a.shift_name.localeCompare(b.shift_name) ||
    a.station_name.localeCompare(b.station_name) ||
    a.vehicle.localeCompare(b.vehicle));
}

export function upsertAssignment(rows: RosterAssignment[], row: RosterAssignment): RosterAssignment[] {
  const exists = rows.some(item => item.id === row.id);
  return sortAssignments(exists ? rows.map(item => (item.id === row.id ? row : item)) : [...rows, row]);
}

export function removeAssignment(rows: RosterAssignment[], id: string): RosterAssignment[] {
  return rows.filter(row => row.id !== id);
}

// Keeps a saved value selectable even when the current option lists no longer contain it.
export function withSavedOption<T extends { value: string }>(options: T[], value: string, originalValue?: string): Array<T | { value: string; unavailable: true }> {
  if (!value || value !== originalValue || options.some(option => option.value === value)) return options;
  return [{ value, unavailable: true }, ...options];
}

export function describeSaveError(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return 'Unknown error.';
  if (error.code === '23505') return 'An assignment for this date, shift and vehicle already exists.';
  if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message || '')) {
    return 'The duty roster assignments table is not available in the database yet (migration not deployed).';
  }
  return error.message || 'Unknown error.';
}
