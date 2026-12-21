export const callTakingDraftKey = (incidentNumber: string) => `vfh_call_taking_form:${incidentNumber}`;

const incidentDraftPrefixes = [
  'vfh_call_taking_form:',
  'vfh_dispatching_form:',
  'vfh_dispatched_stations:',
  'vfh_responding_vehicles:',
  'vfh_incident_narrative:',
  'vfh_incident_narrative_oic:',
  'vfh_casualties:',
  'vfh_property_info:',
  'vfh_property_info_list:',
  'vfh_damage_loss:',
  'vfh_damage_loss_list:',
  'vfh_equipment_used:',
  'vfh_route_directions_',
  'vfh_route_favorites_',
  'vfh_lock_status_'
];

export function clearIncidentDrafts(storage: Pick<Storage, 'removeItem'>, incidentNumber: string): void {
  for (const prefix of incidentDraftPrefixes) {
    storage.removeItem(`${prefix}${incidentNumber}`);
  }
  storage.removeItem('vfh_call_taking_form');
  storage.removeItem('vfh_current_incident_number');
}
