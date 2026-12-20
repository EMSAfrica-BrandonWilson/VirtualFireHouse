import styled, { createGlobalStyle } from 'styled-components';

const formColors = {
  blue: '#1177BB',
  darkBlue: '#0D659F',
  orange: '#FF9900',
  panel: '#F8F9FC',
  border: '#C9D7E5',
  controlBorder: '#9CB8CF',
  text: '#222222',
  muted: '#666666',
  danger: '#DC3545',
  secondary: '#666666'
} as const;

export const FormGlobalStyles = createGlobalStyle`
  form:not(.no-form-design) input:not([type='checkbox']):not([type='radio']):not([type='file']):not([type='submit']):not([type='button']),
  form:not(.no-form-design) select,
  form:not(.no-form-design) textarea,
  .form-design input:not([type='checkbox']):not([type='radio']):not([type='file']):not([type='submit']):not([type='button']),
  .form-design select,
  .form-design textarea {
    width: 100%;
    min-height: 40px;
    padding: 8px 12px;
    border: 1px solid ${formColors.controlBorder};
    border-radius: 3px;
    background: white;
    color: ${formColors.text};
  }

  form:not(.no-form-design) input:focus,
  form:not(.no-form-design) select:focus,
  form:not(.no-form-design) textarea:focus,
  .form-design input:focus,
  .form-design select:focus,
  .form-design textarea:focus {
    border-color: ${formColors.blue};
    outline: none;
    box-shadow: 0 0 0 2px rgba(17, 119, 187, 0.16);
  }

  form:not(.no-form-design) label,
  .form-design label {
    color: ${formColors.blue};
  }

  /* Form controls also occur outside form elements in existing pages and dialogs. */
  label, legend, input:not([type='checkbox']):not([type='radio']):not([type='range']):not([type='color']):not([type='file']):not([type='button']):not([type='submit']):not([type='reset']),
  select, textarea, form p, .form-design p {
    font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif !important;
    font-size: 1.40625rem !important;
    letter-spacing: 1.25px !important;
    line-height: 25px !important;
  }

  label {
    font-weight: normal !important;
  }

  form:not(.no-form-design) fieldset {
    margin: 0 0 20px;
    padding: 20px;
    border: 1px solid ${formColors.border};
    border-radius: 3px;
    background: ${formColors.panel};
  }

  form:not(.no-form-design) button:not(.custom-styled):not(.dx-button):not(.no-global-styles):not(.danger-action):not(.success-action):not(.warning-action):not(.secondary-action),
  .form-design button:not(.custom-styled):not(.dx-button):not(.no-global-styles):not(.danger-action):not(.success-action):not(.warning-action):not(.secondary-action) {
    border: 1px solid ${formColors.blue} !important;
    border-radius: 3px !important;
    background: ${formColors.blue} !important;
    color: white !important;
    padding: 8px 16px !important;
    font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif !important;
    font-size: 14px !important;
    font-weight: bold !important;
  }

  form:not(.no-form-design) button:hover:not(:disabled):not(.dx-button):not(.danger-action):not(.success-action):not(.warning-action):not(.secondary-action),
  .form-design button:hover:not(:disabled):not(.dx-button):not(.danger-action):not(.success-action):not(.warning-action):not(.secondary-action) {
    background: ${formColors.darkBlue} !important;
  }
`;

export const FormPanel = styled.div.attrs({ className: 'form-design' })`
  margin: 15px 0 28px;
  padding: 20px;
  border: 1px solid ${formColors.border};
  border-radius: 4px;
  background: ${formColors.panel};
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
`;

export const FormSectionTitle = styled.h2`
  margin: 0 0 14px;
  padding-bottom: 10px;
  border-bottom: 2px solid ${formColors.orange};
  color: ${formColors.blue};
  font-size: 1.25rem;
  font-weight: bold;
`;

export const FormGrid = styled.div<{ $columns?: number }>`
  display: grid;
  grid-template-columns: repeat(${props => props.$columns || 2}, minmax(0, 1fr));
  align-items: start;
  gap: 24px;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

export const FormField = styled.div`
  margin-bottom: 20px;

  &:last-child {
    margin-bottom: 0;
  }
`;

export const FormLabel = styled.label`
  display: block;
  margin-bottom: 8px;
  color: ${formColors.blue};
`;

const controlStyles = `
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 1px solid ${formColors.controlBorder};
  border-radius: 3px;
  background: white;
  color: ${formColors.text};

  &:focus {
    border-color: ${formColors.blue};
    outline: none;
    box-shadow: 0 0 0 2px rgba(17, 119, 187, 0.16);
  }

  &:disabled {
    background: #f1f3f5;
    color: ${formColors.muted};
  }
`;

export const FormInput = styled.input`${controlStyles}`;
export const FormSelect = styled.select`${controlStyles}`;
export const FormTextarea = styled.textarea`${controlStyles}; min-height: 100px; resize: vertical;`;

export const FormActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
  padding-top: 15px;
  border-top: 2px solid ${formColors.blue};
`;

export const FormButton = styled.button<{ $variant?: 'primary' | 'secondary' | 'danger' | 'success' }>`
  padding: 8px 16px;
  border: 1px solid ${props => {
    switch (props.$variant) {
      case 'secondary': return formColors.secondary;
      case 'danger': return formColors.danger;
      case 'success': return '#28A745';
      default: return formColors.blue;
    }
  }};
  border-radius: 3px;
  background: ${props => {
    switch (props.$variant) {
      case 'secondary': return formColors.secondary;
      case 'danger': return formColors.danger;
      case 'success': return '#28A745';
      default: return formColors.blue;
    }
  }};
  color: white;
  cursor: pointer;
  font-size: 14px;
  font-weight: bold;
  transition: background-color 0.2s;

  &:hover:not(:disabled) {
    filter: brightness(0.9);
  }

  &:disabled {
    border-color: #999999;
    background: #CCCCCC;
    color: #666666;
    cursor: not-allowed;
  }
`;
