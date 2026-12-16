import { createStaffRecordsPdf } from './staffRecordsPdf';
import type { StaffReportUser } from './staffRecordsPdf';

export interface TrainingReportRecord {
  course_name: string | null;
  training_provider: string | null;
  start_date: string | null;
  end_date: string | null;
  certification_obtained: string | null;
  certificate_number: string | null;
}

export const createTrainingRecordsPdf = (
  records: TrainingReportRecord[],
  staff: { name: string; employeeNumber: string },
  logoBase64: string,
  currentUser: StaffReportUser
) => createStaffRecordsPdf({
  title: 'Staff Training Records',
  summary: `Total Training Records: ${records.length}`,
  staff,
  logoBase64,
  currentUser,
  orientation: 'landscape',
  columns: ['Course Name', 'Provider', 'Start Date', 'End Date', 'Certification', 'Certificate Number'],
  rows: records.map(record => [
    record.course_name || 'N/A',
    record.training_provider || 'N/A',
    record.start_date || 'N/A',
    record.end_date || 'N/A',
    record.certification_obtained || 'N/A',
    record.certificate_number || 'N/A'
  ])
});
