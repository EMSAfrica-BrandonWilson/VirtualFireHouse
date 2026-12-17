import { Country, State } from 'country-state-city';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getDocumentExpiryDate, getDocumentExpiryStatus, getDocumentFieldType, getDocumentKeyDetails } from './documentTypeDetails';
import type { DocumentDetails, DocumentTypeOption } from './documentTypeDetails';
import type { StaffCvSection } from './staffCvPdf';
import type { StaffEquipmentType } from './staffEquipmentOptions';

export type StaffCvSectionKey = 'basic' | 'address' | 'documents' | 'training' | 'achievements' | 'disciplinary' | 'contacts' | 'equipment';

export const staffCvSectionOptions: { key: StaffCvSectionKey; label: string }[] = [
  { key: 'basic', label: 'Basic Registration Info' },
  { key: 'address', label: 'Staff Address Information' },
  { key: 'documents', label: 'Document Expiry Tracking' },
  { key: 'training', label: 'Training Records' },
  { key: 'achievements', label: 'Achievement Records' },
  { key: 'disciplinary', label: 'Disciplinary Records' },
  { key: 'contacts', label: 'Emergency Contact Information' },
  { key: 'equipment', label: 'Equipment Issued' }
];

type Scalar = string | number | null | undefined;
export type CvRow = Record<string, Scalar>;
type Field = readonly [key: string, label: string];
type CvRecord = StaffCvSection['records'][number];

const display = (value: Scalar): string => value == null || String(value).trim() === '' ? 'N/A' : String(value);
const fields = (row: CvRow, specs: readonly Field[]): CvRecord => specs.map(([key, label]) => ({ label, value: display(row[key]) }));

const basicFields: Field[] = [
  ['employee_number', 'Employee Number'], ['national_id_number', 'National ID Number'],
  ['first_name', 'First Name'], ['middle_name', 'Middle Name'], ['last_name', 'Last Name'],
  ['date_of_birth', 'Date of Birth'], ['age', 'Age'], ['gender', 'Gender'], ['nationality', 'Nationality'],
  ['telephone_number', 'Telephone Number'], ['email_address', 'Email Address'],
  ['employment_start_date', 'Employment Start Date'], ['service_duration', 'Service Duration'],
  ['department', 'Department'], ['station', 'Station'], ['shift', 'Operational Shift'], ['rank', 'Rank']
];

export function mapBasicRecord(row: CvRow, names: { department?: string; station?: string; shift?: string; rank?: string }, today = new Date()): CvRecord {
  const elapsed = (value: Scalar): { years: number; months: number } | null => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date > today) return null;
    let years = today.getFullYear() - year;
    let months = today.getMonth() - (month - 1);
    if (months < 0) { years--; months += 12; }
    if (today.getDate() < day) { months--; if (months < 0) { years--; months += 12; } }
    return { years, months };
  };
  const age = elapsed(row.date_of_birth);
  const service = elapsed(row.employment_start_date);
  const duration = service ? [service.years ? `${service.years} year${service.years === 1 ? '' : 's'}` : '', service.months ? `${service.months} month${service.months === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ') || 'Less than 1 month' : '';
  return fields({ ...row, ...names, age: age?.years, service_duration: duration }, basicFields);
}

export function mapAddressRecord(row: CvRow): CvRecord {
  const values: CvRow = { ...row };
  for (const prefix of ['current', 'permanent']) {
    const country = typeof row[`${prefix}_country`] === 'string' ? String(row[`${prefix}_country`]) : '';
    const state = typeof row[`${prefix}_state`] === 'string' ? String(row[`${prefix}_state`]) : '';
    values[`${prefix}_country`] = Country.getCountryByCode(country)?.name || country;
    values[`${prefix}_state`] = State.getStateByCodeAndCountry(state, country)?.name || state;
  }
  const addressFields: Field[] = [
    ['country', 'Country'], ['state', 'State/Province'], ['city', 'City'],
    ['suburb', 'Suburb'], ['postal_code', 'Postal Code'], ['street_address', 'Street Address']
  ];
  return fields(values, addressFields.flatMap(([key, label]) => [
    [`current_${key}`, `Current ${label}`] as Field,
    [`permanent_${key}`, `Permanent ${label}`] as Field
  ]));
}

export function mapDocumentRecord(row: CvRow, types: DocumentTypeOption[]): CvRecord {
  const document = row as unknown as DocumentDetails;
  const fieldType = getDocumentFieldType(types, document.document_type);
  let relevantFields: Field[];
  switch (fieldType) {
    case 'Passport':
      relevantFields = [['passport_number', 'Passport Number']];
      break;
    case 'Visa':
      relevantFields = [['document_number', 'Document Number'], ['visa_type', 'Visa Type']];
      break;
    case "Driver's License":
      relevantFields = [['document_number', 'Document Number'], ['driving_license_type', 'Driving License Type']];
      break;
    case "Aerodrome Driver's Permit":
      relevantFields = [['aerodrome_permit_number', 'Permit Number']];
      break;
    default:
      relevantFields = [['document_number', 'Document Number']];
  }
  const expiry = getDocumentExpiryDate(types, document);
  return [...fields(row, [['document_type', 'Document Type'], ...relevantFields]),
    { label: 'Key Details', value: display(getDocumentKeyDetails(types, document)) },
    { label: 'Expiry Date', value: expiry ? new Date(expiry).toLocaleDateString() : 'N/A' },
    { label: 'Expiry Status', value: getDocumentExpiryStatus(expiry || '').status }];
}

const recordFields: Record<'training' | 'achievements' | 'disciplinary' | 'contacts', Field[]> = {
  training: [['course_name', 'Course Name'], ['training_provider', 'Training Provider'], ['start_date', 'Start Date'], ['end_date', 'End Date'], ['certification_obtained', 'Certification Obtained'], ['certificate_number', 'Certificate Number']],
  achievements: [['achievement_type', 'Achievement Type'], ['achievement_date', 'Achievement Date'], ['description', 'Description'], ['recognition_details', 'Recognition Details']],
  disciplinary: [['incident_date', 'Incident Date'], ['incident_type', 'Incident Type'], ['description', 'Description'], ['action_taken', 'Action Taken'], ['resolution_status', 'Resolution Status']],
  contacts: [['contact_name', 'Contact Name'], ['relationship', 'Relationship'], ['phone_number', 'Phone Number'], ['email', 'Email']]
};
export function mapStaffRecord(key: keyof typeof recordFields, row: CvRow): CvRecord { return fields(row, recordFields[key]); }

// Plain dates are kept as saved; timestamps are shown as their local calendar date.
const dateOnly = (value: Scalar): Scalar => {
  if (typeof value !== 'string' || /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
};

export function mapEquipmentEvent(row: CvRow): CvRecord {
  return fields({ ...row, issued_at: dateOnly(row.issued_at) }, [['item_name', 'Item'], ['issued_at', 'Issued'], ['condition', 'Condition'], ['size', 'Size'], ['comments', 'Comments']]);
}
export function mapLegacyEquipment(row: CvRow, itemName: string): CvRecord {
  return fields({ ...row, item_name: itemName, issue_date: dateOnly(row.issue_date) }, [['item_name', 'Item'], ['issue_date', 'Issued'], ['quantity', 'Quantity'], ['condition', 'Condition'], ['description', 'Description']]);
}

const equipmentHeadings: { type: StaffEquipmentType; title: string }[] = [
  { type: 'uniform', title: 'Uniform Issued' },
  { type: 'ppe', title: 'Personal Protective Equipment Issued' },
  { type: 'equipment', title: 'Other Equipment Issued' }
];

function equipmentType(row: CvRow): StaffEquipmentType {
  if (row.item_type === 'uniform' || row.item_type === 'ppe' || row.item_type === 'equipment') return row.item_type;
  throw new Error(`Unable to classify issued equipment: unrecognized category ${display(row.item_type)}.`);
}

const pageSize = 500;
async function readRows(client: SupabaseClient, table: string, columns: string, order: string, staffId?: number): Promise<CvRow[]> {
  const rows: CvRow[] = [];
  for (;;) {
    let query = client.from(table).select(columns, { count: 'exact' });
    if (staffId !== undefined) query = query.eq('staff_id', staffId);
    const { data, error, count } = await query.order(order, { ascending: true }).range(rows.length, rows.length + pageSize - 1);
    if (error) throw new Error(`Unable to read ${table}: ${error.message}`);
    if (!Array.isArray(data) || count === null) throw new Error(`Unable to read ${table}: incomplete response`);
    rows.push(...data as unknown as CvRow[]);
    if (rows.length === count) return rows;
    if (!data.length || rows.length > count) throw new Error(`Unable to read ${table}: pagination incomplete or records changed`);
  }
}

async function lookupName(client: SupabaseClient, table: string, column: string, id: Scalar): Promise<string | undefined> {
  if (id == null || id === '') return undefined;
  const { data, error } = await client.from(table).select(column).eq('id', id).maybeSingle();
  if (error) throw new Error(`Unable to look up ${table}: ${error.message}`);
  const row = data as unknown as CvRow | null;
  if (!row || !row[column]) throw new Error(`Unable to look up ${table}: referenced value not found or access denied`);
  return String(row[column]);
}

async function requireDisciplinaryAccess(client: SupabaseClient): Promise<void> {
  const { data, error } = await client.auth.getUser();
  if (error) throw new Error(`Unable to verify disciplinary access: ${error.message}`);
  if (!data.user) throw new Error('Disciplinary records require an authenticated administrator');
  const roles = await client.from('user_roles').select('role_name').eq('user_id', data.user.id).in('role_name', ['administrator', 'system_admin']).limit(1);
  if (roles.error) throw new Error(`Unable to verify disciplinary access: ${roles.error.message}`);
  if (!Array.isArray(roles.data)) throw new Error('Unable to verify disciplinary access: role lookup returned no result');
  if (roles.data.length === 0) throw new Error('Disciplinary records require an administrator or system administrator role');
}

const configs = {
  address: ['02_admin_staff_2_address', 'address_id', 'address_id,current_country,current_state,current_city,current_suburb,current_postal_code,current_street_address,permanent_country,permanent_state,permanent_city,permanent_suburb,permanent_postal_code,permanent_street_address'],
  documents: ['02_admin_staff_3_permits', 'document_id', 'document_id,document_type,document_number,passport_number,passport_expiry_date,visa_type,visa_expiry_date,national_id_expiry_date,driving_license_type,driving_license_expiry_date,security_access_permit_expiry_date,aerodrome_driving_permit_expiry_date,aerodrome_permit_number,medical_fitness_expiry_date,other_expiry_date'],
  training: ['02_admin_staff_4_certification', 'training_id', 'training_id,course_name,training_provider,start_date,end_date,certification_obtained,certificate_number'],
  achievements: ['02_admin_staff_5_achievements', 'achievement_id', 'achievement_id,achievement_type,achievement_date,description,recognition_details'],
  disciplinary: ['02_admin_staff_6_disciplinary_records', 'disciplinary_id', 'disciplinary_id,incident_date,incident_type,description,action_taken,resolution_status'],
  contacts: ['02_admin_staff_7_emergency_contacts', 'contact_id', 'contact_id,contact_name,relationship,phone_number,email']
} as const;

export async function loadStaffCvSectionsWithClient(client: SupabaseClient, staffId: number, selected: StaffCvSectionKey[]): Promise<StaffCvSection[]> {
  if (!Number.isSafeInteger(staffId) || staffId <= 0) throw new Error('A valid staff ID is required');
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw new Error(`Unable to verify authentication: ${authError.message}`);
  if (!auth.user) throw new Error('An authenticated user is required to load staff records');
  const profile = await readRows(client, '02_admin_staff_1_registration', 'staff_id,employee_number,national_id_number,first_name,middle_name,last_name,date_of_birth,gender,nationality,telephone_number,email_address,employment_start_date,fire_dept_id,fire_station_id,operational_shift_id,rank_id', 'staff_id', staffId);
  if (profile.length !== 1) throw new Error('Staff registration not found or access denied');
  const selectedSet = new Set(selected);
  const sections: StaffCvSection[] = [];
  for (const { key, label } of staffCvSectionOptions) {
    if (!selectedSet.has(key)) continue;
    let records: CvRecord[];
    let subsections: StaffCvSection['subsections'];
    if (key === 'basic') {
      const p = profile[0];
      const [department, station, shift, rank] = await Promise.all([
        lookupName(client, '02_admin_register_fd1_departments', 'dept_name', p.fire_dept_id),
        lookupName(client, '02_admin_register_fd3_stations', 'fire_station_name', p.fire_station_id),
        lookupName(client, '02_admin_register_fd2_operational_shifts', 'shift_name', p.operational_shift_id),
        lookupName(client, '02_admin_staff_9_ranks', 'name', p.rank_id)
      ]);
      records = [mapBasicRecord(p, { department, station, shift, rank })];
    } else if (key === 'equipment') {
      const [events, legacy] = await Promise.all([
        readRows(client, 'staff_equipment_issue_events', 'id,item_type,item_name,condition,size,comments,issued_at', 'id', staffId),
        readRows(client, '02_admin_staff_8_equipment_issued', 'id,item_type,item_id,quantity,condition,description,issue_date', 'id', staffId)
      ]);
      const options = legacy.length ? await readRows(client, 'staff_equipment_options', 'id,item_type,name', 'id') : [];
      const grouped: Record<StaffEquipmentType, CvRecord[]> = { uniform: [], ppe: [], equipment: [] };
      for (const row of events) grouped[equipmentType(row)].push(mapEquipmentEvent(row));
      for (const row of legacy) {
        const type = equipmentType(row);
        const option = options.find(item => item.id === row.item_id && item.item_type === type);
        grouped[type].push(mapLegacyEquipment(row, option?.name ? String(option.name) : `Unknown item #${display(row.item_id)}`));
      }
      records = [];
      subsections = equipmentHeadings.map(({ type, title }) => ({ title, records: grouped[type] }));
    } else {
      if (key === 'disciplinary') await requireDisciplinaryAccess(client);
      const [table, order, columns] = configs[key];
      const rows = await readRows(client, table, columns, order, staffId);
      if (key === 'training') {
        rows.sort((a, b) => {
          const first = typeof a.course_name === 'string' ? a.course_name.trim() : '';
          const second = typeof b.course_name === 'string' ? b.course_name.trim() : '';
          if (!first || !second) return Number(!first) - Number(!second);
          return first.localeCompare(second, undefined, { sensitivity: 'base', numeric: true });
        });
      }
      if (key === 'address') records = rows.map(mapAddressRecord);
      else if (key === 'documents') {
        const types = rows.length ? await readRows(client, 'staff_document_types', 'id,name,field_type', 'id') as unknown as DocumentTypeOption[] : [];
        records = rows.map(row => {
          if (!types.some(type => type.name === row.document_type)) throw new Error('Unable to look up document type: referenced value not found or access denied');
          return mapDocumentRecord(row, types);
        });
        records.sort((a, b) => a[0].value.localeCompare(b[0].value, undefined, { sensitivity: 'base', numeric: true }));
      } else records = rows.map(row => mapStaffRecord(key, row));
    }
    sections.push({
      title: label,
      records,
      ...(subsections ? { subsections } : {}),
      ...(key === 'documents' ? { pageBreakBefore: true } : {}),
      ...(key === 'address' && selectedSet.has('basic') ? { spaceBefore: 10 } : {})
    });
  }
  return sections;
}

export async function loadStaffCvSections(staffId: number, selected: StaffCvSectionKey[]): Promise<StaffCvSection[]> {
  const { supabase } = await import('../../../../lib/supabase');
  return loadStaffCvSectionsWithClient(supabase, staffId, selected);
}
