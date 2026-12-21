const today = new Date().toISOString().slice(0, 10);
let saved = false;
export const mock = {
  assignmentQueries: 0,
  writes: 0,
  withSavedRecord() { saved = true; }
};

const assignment = {
  id: 1, assignment_date: today, call_sign: 'F1', status: 'Out of Service', is_workshop: false,
  vehicle_type: 'Fire', readiness: 'At Station', station_assignment: 'Station 1',
  crew_members: '', vehicle_make: '', vehicle_model: '', notes: 'Newly unavailable'
};
const savedVehicle = {
  id: '1', vehicle_number: 'F1', call_sign: 'F1', vehicle_type: 'Fire', status: 'Out of Service',
  readiness: 'At Station', assigned_station: 'Station 1', reason_text: 'Saved maintenance reason',
  maintenance_type: 'Corrective Maintenance', out_of_service_date: `${today}T00:00:00`
};

export const supabase = {
  from(table) {
    let date;
    const query = {
      select() { return this; },
      eq(_column, value) { date = value; return this; },
      order() { return this; },
      insert() { mock.writes++; throw new Error('Unexpected database write'); },
      update() { mock.writes++; throw new Error('Unexpected database write'); },
      single() {
        return Promise.resolve(saved && date === today
          ? { data: { id: 1, record_date: today, vehicles_data: [savedVehicle] }, error: null }
          : { data: null, error: { code: 'PGRST116' } });
      },
      maybeSingle() { return Promise.resolve({ data: null, error: null }); },
      then(resolve) {
        if (table !== '03_ecc_02_duty_roster_01_station_assignments') throw new Error(`Unexpected query: ${table}`);
        mock.assignmentQueries++;
        return Promise.resolve({ data: [assignment], error: null }).then(resolve);
      }
    };
    return query;
  }
};
