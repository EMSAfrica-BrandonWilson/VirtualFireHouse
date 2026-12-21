import type { SupabaseClient } from '@supabase/supabase-js';

export async function deleteShiftSystem(client: SupabaseClient, id: string | number): Promise<void> {
  const { data, error } = await client
    .from('02_admin_shift_system_definitions')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data || data.length !== 1) {
    throw new Error('The shift system was not deleted or its deletion could not be verified. Refresh the list and try again.');
  }
}
