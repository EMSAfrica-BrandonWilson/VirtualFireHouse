export type StaffEquipmentType = 'uniform' | 'ppe' | 'equipment';

export interface StaffEquipmentOption {
  id: number;
  item_type: StaffEquipmentType;
  name: string;
}

export function hasUnmatchedIssuedEquipment(
  options: StaffEquipmentOption[],
  uniformIds: string[],
  ppeIds: string[],
  equipmentIds: string[]
): boolean {
  const available = new Set(options.map(option => `${option.item_type}:${option.id}`));
  return uniformIds.some(id => !available.has(`uniform:${id}`)) ||
    ppeIds.some(id => !available.has(`ppe:${id}`)) ||
    equipmentIds.some(id => !available.has(`equipment:${id}`));
}
