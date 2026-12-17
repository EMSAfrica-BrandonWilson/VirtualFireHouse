import { Country, State } from 'country-state-city';
import { createStaffRecordsPdf } from './staffRecordsPdf';
import type { StaffReportUser } from './staffRecordsPdf';

export interface AddressReportData {
  currentCountry: string;
  currentState: string;
  currentCity: string;
  currentSuburb: string;
  currentPostalCode: string;
  currentStreetAddress: string;
  permanentCountry: string;
  permanentState: string;
  permanentCity: string;
  permanentSuburb: string;
  permanentPostalCode: string;
  permanentStreetAddress: string;
}

export const createAddressInfoPdf = (
  address: AddressReportData,
  staff: { name: string; employeeNumber: string },
  logoBase64: string,
  currentUser: StaffReportUser
) => {
  const countryName = (code: string) => Country.getCountryByCode(code)?.name || code || 'N/A';
  const stateName = (country: string, code: string) => State.getStateByCodeAndCountry(code, country)?.name || code || 'N/A';
  return createStaffRecordsPdf({
    title: 'Staff Address Information',
    summary: 'Current and Permanent Address',
    staff,
    logoBase64,
    currentUser,
    columns: ['Address Field', 'Current Address', 'Permanent Address'],
    rows: [
      ['Country', countryName(address.currentCountry), countryName(address.permanentCountry)],
      ['State/Province', stateName(address.currentCountry, address.currentState), stateName(address.permanentCountry, address.permanentState)],
      ['City', address.currentCity || 'N/A', address.permanentCity || 'N/A'],
      ['Suburb', address.currentSuburb || 'N/A', address.permanentSuburb || 'N/A'],
      ['Postal Code', address.currentPostalCode || 'N/A', address.permanentPostalCode || 'N/A'],
      ['Street Address', address.currentStreetAddress || 'N/A', address.permanentStreetAddress || 'N/A']
    ]
  });
};
