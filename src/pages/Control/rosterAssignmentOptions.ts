export interface RosterStaffOption {
  staff_id: string | number;
  full_name: string;
}

export function getRosterStaffOptions<T extends RosterStaffOption>(
  source: T[],
  station: string,
  stationNames: ReadonlyMap<string, string>,
  selections: Readonly<Record<string, string>>,
  currentField: string
): Array<T & { disabled: boolean }> {
  const canonicalStation = (name: string) => name.toLowerCase().trim();
  const stationFilter = station === 'All Stations' ? '' : canonicalStation(station);
  const matches = stationFilter
    ? source.filter(member => canonicalStation(stationNames.get(String(member.staff_id)) || '') === stationFilter)
    : source;
  const available = stationFilter && matches.length === 0 ? source : matches;
  const selectedElsewhere = new Set(
    Object.entries(selections)
      .filter(([key, value]) => key !== currentField && value)
      .map(([, value]) => value)
  );
  return available.map(member => ({ ...member, disabled: selectedElsewhere.has(member.full_name) }));
}
