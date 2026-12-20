export type SearchableStaff = {
  employee_number: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
};

export const parseStaffSearch = (search: string): string[] =>
  search.split(',').map(term => term.trim().toLowerCase()).filter(Boolean);

export function matchesStaffSearch(person: SearchableStaff, terms: string[]): boolean {
  if (!terms.length) return true;
  const nameParts = [person.first_name, person.middle_name, person.last_name].filter(Boolean);
  const fields = [person.employee_number, ...nameParts, nameParts.join(' ')].filter((value): value is string => value != null)
    .map(value => value.toLowerCase());
  return terms.some(term => fields.some(value => value.includes(term)));
}
