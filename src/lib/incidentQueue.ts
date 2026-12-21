import { formatIncidentTagFromEntry } from './utils';
import { DELAY_RESPONSE_REASON } from './incidentCancellation';

export interface EdobIncidentEntry {
  id: number | string;
  edob_entry_number: number | string;
  emergency_incident_number: string | null;
  incident_type: string | null;
  incident_date: string | null;
  incident_time: string | null;
  created_at: string | null;
}

export interface IncidentTypeClassification {
  name: string | null;
  display_name: string | null;
  incident_types: string | null;
}

export interface IncidentSummary {
  incident_number: string;
  incident_date?: string | null;
  incident_time?: string | null;
  incident_category?: string | null;
  incident_sub_category?: string | null;
  street_name?: string | null;
  suburb?: string | null;
}

export interface IncidentNumberRecord {
  incident_number: string;
}

export interface IncidentCancellationRecord extends IncidentNumberRecord {
  cancel_reason: string;
}

const normalized = (value: string | null | undefined) => (value || '').trim().toLowerCase();
const isEmergency = (value: string | null | undefined) => /^emergenc(?:y|ies)(?:\s+incidents?)?$/.test(normalized(value));

export function getEdobIncidentTag(entry: EdobIncidentEntry): string {
  if (entry.emergency_incident_number) return entry.emergency_incident_number;
  const number = Number(entry.edob_entry_number);
  if (!Number.isSafeInteger(number) || number < 1 || (!entry.created_at && (!entry.incident_date || !entry.incident_time))) {
    throw new Error('An eDOB entry has no valid incident number or date and time.');
  }
  return formatIncidentTagFromEntry(entry, number, true);
}

export function buildIncidentGroups(
  entries: EdobIncidentEntry[],
  types: IncidentTypeClassification[],
  calls: IncidentSummary[],
  completions: IncidentNumberRecord[],
  cancellations: IncidentCancellationRecord[]
) {
  const emergencyTypes = new Set(types.filter(type => isEmergency(type.incident_types))
    .flatMap(type => [normalized(type.name), normalized(type.display_name)]).filter(Boolean));
  const callsByNumber = new Map(calls.map(call => [call.incident_number, call]));
  const completed = new Set(completions.map(item => item.incident_number));
  const cancelled = new Set(cancellations.filter(item => item.cancel_reason !== DELAY_RESPONSE_REASON).map(item => item.incident_number));
  const emergencyNumbers = new Set<string>();
  const displayNumbers = new Map<string, string>();
  const toDispatch: IncidentSummary[] = [];

  for (const entry of entries) {
    if (!isEmergency(entry.incident_type) && !emergencyTypes.has(normalized(entry.incident_type))) continue;
    const number = entry.emergency_incident_number;
    if (!number || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} \d{4,}$/.test(number)) {
      throw new Error('An emergency eDOB entry has no valid emergency incident number.');
    }
    const [date, time] = number.split(' ');
    const oldNumber = formatIncidentTagFromEntry(entry, Number(entry.edob_entry_number), true).split('<br />')[2];
    emergencyNumbers.add(number);
    emergencyNumbers.add(oldNumber);
    displayNumbers.set(oldNumber, number);
    if (!callsByNumber.has(number) && !callsByNumber.has(oldNumber) && !cancelled.has(number) && !cancelled.has(oldNumber)) {
      toDispatch.push({ incident_number: number, incident_date: date, incident_time: time, incident_category: entry.incident_type });
    }
  }

  const activeCalls = calls.filter(call => !cancelled.has(call.incident_number) &&
    (emergencyNumbers.has(call.incident_number) || isEmergency(call.incident_category)));
  const displayCall = (call: IncidentSummary) => ({ ...call, incident_number: displayNumbers.get(call.incident_number) || call.incident_number });
  return {
    toDispatch,
    inProgress: activeCalls.filter(call => !completed.has(call.incident_number)).map(displayCall),
    completed: activeCalls.filter(call => completed.has(call.incident_number)).map(displayCall)
  };
}
