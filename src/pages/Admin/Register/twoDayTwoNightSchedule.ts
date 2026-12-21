export const TWO_DAY_TWO_NIGHT_48_OFF = '(2x12hrs) Day / (2x12hrs) Night / 48hrs Off]';

export function twoDayTwoNightAssignments(daysFromStart: number): { day: number; night: number; off: number } {
  const phase = ((daysFromStart % 6) + 6) % 6;
  const block = Math.floor(phase / 2);
  return { day: (3 - block) % 3, night: (4 - block) % 3, off: (5 - block) % 3 };
}

export function shiftTimes(startTime: string): { day: string; night: string } | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(startTime);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return { day: `${match[1]}:${match[2]}`, night: `${String((hours + 12) % 24).padStart(2, '0')}:${match[2]}` };
}
