import { supabase } from '../../../../lib/supabase';

interface StaffHeadingDetails {
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  employee_number?: string | null;
}

export const formatStaffHeadingInfo = (basicInfo: StaffHeadingDetails): { name: string; employeeNumber: string } => {
  const fullName = `${basicInfo.first_name || ''} ${basicInfo.middle_name || ''} ${basicInfo.last_name || ''}`.replace(/\s+/g, ' ').trim();
  return {
    name: fullName || 'Unknown',
    employeeNumber: basicInfo.employee_number || 'N/A'
  };
};

export const loadStaffHeadingInfo = async (staffId: number): Promise<{ name: string; employeeNumber: string }> => {
  const { data, error } = await supabase.functions.invoke('staff-multi-form-crud', {
    method: 'POST',
    body: {
      action: 'read',
      table: '02_admin_staff_1_registration',
      staff_id: staffId
    }
  });

  if (error) throw error;
  if (!data?.data) throw new Error('Staff registration not found');

  return formatStaffHeadingInfo(data.data);
};
