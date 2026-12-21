export interface OutOfServiceVehicle {
  id: string;
  vehicle_number: string;
  vehicle_type: string;
  status: string;
  readiness: string;
  assigned_station: string;
  driver_name?: string;
  crew_members?: string;
  call_sign?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  out_of_service_reason?: string;
  out_of_service_date?: string;
  in_service_date?: string;
  estimated_return_date?: string;
  maintenance_notes?: string;
  maintenance_type?: 'Corrective Maintenance' | 'Planned Maintenance';
  reason_text?: string;
  created_at?: string;
  updated_at?: string;
}

export interface VehicleAssignment {
  id: string | number;
  assignment_date: string;
  call_sign: string | null;
  status: string | null;
  is_workshop: boolean | null;
  vehicle_type: string | null;
  readiness: string | null;
  station_assignment: string | null;
  crew_members: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  notes: string | null;
}

const vehicleKey = (name: string | null | undefined) => (name || '').trim().toUpperCase();

export function reconcileOutOfServiceVehicles(assignments: VehicleAssignment[], saved: OutOfServiceVehicle[], previous: OutOfServiceVehicle[]): OutOfServiceVehicle[] {
  const savedByCallSign = new Map(saved.map(vehicle => [vehicleKey(vehicle.call_sign || vehicle.vehicle_number), vehicle]));
  const previousByCallSign = new Map(previous.map(vehicle => [vehicleKey(vehicle.call_sign || vehicle.vehicle_number), vehicle]));
  return assignments.filter(assignment =>
    assignment.status === 'Out of Service' || assignment.status === 'Workshop' || assignment.is_workshop === true ||
    (assignment.status !== 'In Service' && assignment.status !== 'Available')
  ).map(assignment => {
    const key = vehicleKey(assignment.call_sign);
    const current = key ? savedByCallSign.get(key) : undefined;
    const earlier = key ? previousByCallSign.get(key) : undefined;
    return {
      ...current,
      id: String(assignment.id),
      vehicle_number: assignment.call_sign || 'N/A',
      vehicle_type: assignment.vehicle_type || 'N/A',
      status: assignment.status || 'Out of Service',
      readiness: assignment.readiness || 'N/A',
      assigned_station: assignment.station_assignment || 'Unassigned',
      driver_name: assignment.crew_members || '',
      crew_members: assignment.crew_members || '',
      call_sign: assignment.call_sign || '',
      vehicle_make: assignment.vehicle_make || '',
      vehicle_model: assignment.vehicle_model || '',
      out_of_service_reason: assignment.notes || '',
      out_of_service_date: current?.out_of_service_date || earlier?.out_of_service_date || `${assignment.assignment_date}T00:00:00`,
      reason_text: current?.reason_text ?? (assignment.notes || earlier?.reason_text || ''),
      maintenance_type: current?.maintenance_type || earlier?.maintenance_type || 'Planned Maintenance',
      created_at: current?.created_at || new Date().toISOString(),
      updated_at: current?.updated_at || new Date().toISOString()
    };
  });
}
