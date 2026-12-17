export function isStationQuotaReached(
  stationLimit: number,
  stationCount: number,
  selectedDepartmentId: string,
  originalDepartmentId: string | null
): boolean {
  return selectedDepartmentId !== originalDepartmentId && stationCount >= stationLimit;
}

export function areStationFieldsDisabled(quotaReady: boolean, quotaReached: boolean): boolean {
  return !quotaReady || quotaReached;
}
