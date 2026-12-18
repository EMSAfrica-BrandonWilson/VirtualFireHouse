import type { SupabaseClient } from '@supabase/supabase-js';

export interface EditableEDOBFields {
  incident_type: string;
  location: string;
  description: string;
  action_taken: string;
}

const table = '03_ecc_01_edob_01_entries';

export async function updateEDOBEntry(client: SupabaseClient, id: string, fields: EditableEDOBFields): Promise<void> {
  const { data, error } = await client.from(table).update({
    incident_type: fields.incident_type,
    location: fields.location,
    description: fields.description,
    action_taken: fields.action_taken
  }).eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length !== 1) throw new Error('The entry was not updated. It may have been removed or you may not have permission to change it.');
}

export async function deleteEDOBEntry(client: SupabaseClient, id: string): Promise<void> {
  const { data, error } = await client.from(table).delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data || data.length !== 1) throw new Error('The entry was not deleted. It may have been removed or you may not have permission to delete it.');
}
