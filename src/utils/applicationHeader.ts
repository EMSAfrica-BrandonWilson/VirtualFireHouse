export interface ApplicationHeaderState {
  departmentName: string;
  departmentType: string;
  logoUrl: string;
}

export const DEFAULT_APPLICATION_HEADER_NAME = 'Airport Rescue & FireFighting Services';

export const getApplicationHeaderName = (state: Pick<ApplicationHeaderState, 'departmentName'>): string =>
  state.departmentName && state.departmentName.trim().length > 0 ? state.departmentName : DEFAULT_APPLICATION_HEADER_NAME;

export const getApplicationHeaderSubtitle = (state: Pick<ApplicationHeaderState, 'departmentName'> & Partial<Pick<ApplicationHeaderState, 'departmentType'>>): string => {
  if (!state.departmentName || !state.departmentName.trim()) return 'King Fahd International Airport';
  return state.departmentType && state.departmentType.trim() ? state.departmentType : 'Fire & Rescue Services';
};

let activeHeaderName = DEFAULT_APPLICATION_HEADER_NAME;
let activeHeaderSubtitle = getApplicationHeaderSubtitle({ departmentName: '' });

export const setActiveApplicationHeaderName = (state: Pick<ApplicationHeaderState, 'departmentName'> & Partial<Pick<ApplicationHeaderState, 'departmentType'>>): void => {
  activeHeaderName = getApplicationHeaderName(state);
  activeHeaderSubtitle = getApplicationHeaderSubtitle(state);
};

export const getActiveApplicationHeaderName = (): string => activeHeaderName;
export const getActiveApplicationHeaderSubtitle = (): string => activeHeaderSubtitle;
