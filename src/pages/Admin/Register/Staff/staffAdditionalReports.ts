export interface AchievementReportRecord {
  achievement_type: string | null;
  achievement_date: string | null;
  description: string | null;
  recognition_details: string | null;
}
export interface DisciplinaryReportRecord {
  incident_date: string | null;
  incident_type: string | null;
  description: string | null;
  action_taken: string | null;
  resolution_status: string | null;
}
export interface EmergencyContactReportRecord {
  contact_name: string | null;
  relationship: string | null;
  phone_number: string | null;
  email: string | null;
}

export const achievementReport = (records: AchievementReportRecord[]) => ({
  columns: ['Achievement Type', 'Date', 'Description', 'Recognition Details'],
  rows: records.map(item => [item.achievement_type || 'N/A', item.achievement_date ? new Date(item.achievement_date).toLocaleDateString() : 'N/A', item.description || 'N/A', item.recognition_details || 'N/A'])
});
export const disciplinaryReport = (records: DisciplinaryReportRecord[]) => ({
  columns: ['Incident Date', 'Incident Type', 'Description', 'Action Taken', 'Status'],
  rows: records.map(item => [item.incident_date || 'N/A', item.incident_type || 'N/A', item.description || 'N/A', item.action_taken || 'N/A', item.resolution_status || 'N/A'])
});
export const emergencyContactReport = (records: EmergencyContactReportRecord[]) => ({
  columns: ['Contact Name', 'Relationship', 'Phone Number', 'Email'],
  rows: records.map(item => [item.contact_name || 'N/A', item.relationship || 'N/A', item.phone_number || 'N/A', item.email || 'N/A'])
});
