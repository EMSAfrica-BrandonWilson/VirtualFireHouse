export type CheckType = 'daily' | 'monthly';

export function isChecklistOperatorRank(rank: { name: string | null; code: string | null }): boolean {
  const normalize = (value: string | null) => (value || '').trim().toLowerCase().replace(/[_\s-]+/g, ' ');
  const eligible = new Set(['aro', 'aro supervisor', 'alarm room operator', 'alarm room operator supervisor']);
  return eligible.has(normalize(rank.name)) || eligible.has(normalize(rank.code));
}

export const dailyChecks = [
  { id: 'door_operation', label: 'Verify all bay doors open and close smoothly without obstruction' },
  { id: 'tracks_hardware', label: 'Inspect door tracks, rollers, and mounting hardware for wear or damage' },
  { id: 'opener_release', label: 'Check door opener mechanisms and emergency release systems' },
  { id: 'safety_sensors', label: 'Test door safety sensors and automatic stop mechanisms' },
  { id: 'door_seals', label: 'Check door seals and weather stripping for proper condition' },
  { id: 'backup_power', label: 'Test emergency power backup systems for door operations' },
  { id: 'warning_alarms', label: 'Inspect warning lights and audible alarms for door movement' },
  { id: 'door_locks', label: 'Verify door locking mechanisms and security features' },
  { id: 'document_checks', label: 'Document all checks and report any deficiencies immediately' },
  { id: 'manual_override', label: 'Verify manual override controls are operational' }
] as const;

export const monthlyChecks = [
  { id: 'lubrication', label: 'Lubricate all moving parts, tracks, and hinges' },
  { id: 'mounting_bolts', label: 'Inspect and tighten all mounting bolts and hardware' },
  { id: 'balance_springs', label: 'Test door balance and spring tension' },
  { id: 'clean_tracks', label: 'Clean door tracks and remove any debris or obstructions' },
  { id: 'electrical_controls', label: 'Verify electrical connections and control panel functions' },
  { id: 'professional_inspection', label: 'Schedule professional inspection if issues are identified' }
] as const;

export type CheckId = (typeof dailyChecks)[number]['id'] | (typeof monthlyChecks)[number]['id'];
export type CheckState = Record<CheckId, { checked: boolean; reason: string }>;

export function initialCheckState(): CheckState {
  return Object.fromEntries([...dailyChecks, ...monthlyChecks].map(item => [item.id, { checked: true, reason: '' }])) as CheckState;
}

export function checklistResults(type: CheckType, state: CheckState) {
  const checks = type === 'monthly' ? [...dailyChecks, ...monthlyChecks] : [...dailyChecks];
  return checks.map(item => ({
    id: item.id,
    label: item.label,
    checked: state[item.id].checked,
    reason: state[item.id].checked ? null : state[item.id].reason.trim()
  }));
}

export function thirdTuesday(year: number, month: number): number {
  const firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((2 - firstDay + 7) % 7) + 14;
}

export function defaultChecklist(date: Date): CheckType {
  return date.getDate() === thirdTuesday(date.getFullYear(), date.getMonth() + 1) ? 'monthly' : 'daily';
}
