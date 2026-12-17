import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../contexts/AuthContext';
import { useAdminCheck } from '../../../../hooks/useAdminCheck';
import { usePageImage } from '../../../../hooks/usePageImage';
import { supabase } from '../../../../lib/supabase';
import { getPDFLogo } from '../../../../utils/companyLogo';
import { formatStaffHeadingInfo } from './loadStaffHeadingInfo';
import { loadStaffCvSections, staffCvSectionOptions, type StaffCvSectionKey } from './staffCvData';
import { createStaffCvPdf } from './staffCvPdf';
import { storeStaffCvPdf } from './staffCvStorage';

const Main = styled.main`margin: 10px; font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif; font-size: 112.5%;`;
const Header = styled.div`display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px; margin-bottom: 2rem;`;
const HeaderText = styled.div`flex: 1; min-width: min(100%, 300px);`;
const Title = styled.h1`font-size: 2.2rem; color: #ff9900; font-weight: bold; margin-bottom: 10px;`;
const Divider = styled.hr`width: 100%; border: 5px solid #ff9900; border-radius: 3px; margin: 15px 0;`;
const Paragraph = styled.p`font-size: 125%; letter-spacing: 1.25px; line-height: 1.4; margin-bottom: 15px;`;
const Image = styled.img`width: 200px; max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 2px 8px #0002;`;
const Placeholder = styled.div`width: 200px; height: 160px; background: #f5f5f5; border-radius: 8px; display: grid; place-items: center; color: #666;`;
const ErrorMessage = styled.div`background-color: #fee; color: #c33; padding: 10px; border-radius: 6px; border: 1px solid #fcc; margin-bottom: 15px; font-size: 14px;`;
const WarningBox = styled.div`background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin-bottom: 20px; border-radius: 4px; font-size: 14px; color: #856404;`;
const FormSection = styled.section`margin-bottom: 3rem; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background-color: #fafafa;`;
const FormHeading = styled.h2`font-size: 1.3rem; color: #1177BB; font-weight: 600; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #FF9900;`;
const FormContainer = styled.form`display: flex; flex-direction: column; gap: 15px; margin-top: 15px;`;
const Fieldset = styled.fieldset`border: 0; padding: 0; margin: 0; min-width: 0; legend { padding: 0; font-weight: 600; color: #1177BB; font-size: 14px; margin-bottom: 5px; }`;
const SectionGrid = styled.div`
  display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(4, auto); grid-auto-flow: column; column-gap: 30px; margin-top: 10px;
  @media (max-width: 1024px) { grid-template-columns: 1fr; grid-template-rows: none; grid-auto-flow: row; }
`;
const CheckLabel = styled.label`display: flex; align-items: flex-start; gap: 10px; margin: 8px 0; input { width: 20px; height: 20px; flex: none; }`;
const SelectAllLabel = styled(CheckLabel)`padding-bottom: 10px; border-bottom: 1px solid #e0e0e0; margin-bottom: 4px;`;
const Actions = styled.div`display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px;`;
const SubmitButton = styled.button`
  background-color: #1177BB; color: white; padding: 12px 24px; border: none; border-radius: 6px; font-size: 16px; font-weight: 600; font-family: inherit; cursor: pointer; transition: background-color 0.3s ease;
  &:hover { background-color: #0f5c99; }
  &:disabled { background-color: #cccccc; cursor: not-allowed; }
`;

export const StaffPrintRecord: React.FC = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { isAdmin, loading: roleLoading, error: roleError } = useAdminCheck();
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [staff, setStaff] = useState<{ name: string; employeeNumber: string } | null>(null);
  const [staffError, setStaffError] = useState('');
  const [selected, setSelected] = useState<StaffCvSectionKey[]>([]);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const stored = sessionStorage.getItem('current_staff_id');
    const id = stored ? Number(stored) : NaN;
    if (!Number.isSafeInteger(id) || id <= 0) {
      setStaffError('No staff member is selected. Select a staff member from Staff Registration first.');
      return;
    }
    setStaffId(id);
    let cancelled = false;
    const loadStaff = async () => {
      try {
        const { data, error } = await supabase.from('02_admin_staff_1_registration')
          .select('first_name, middle_name, last_name, employee_number').eq('staff_id', id).single();
        if (error) throw error;
        if (!data) throw new Error('Staff registration not found');
        if (!cancelled) setStaff(formatStaffHeadingInfo(data));
      } catch (error) {
        console.error('Error loading staff information:', error);
        if (!cancelled) setStaffError('Unable to load the selected staff member. Check access and try again.');
      }
    };
    void loadStaff();
    return () => { cancelled = true; };
  }, []);

  const available = staffCvSectionOptions.filter(option => option.key !== 'disciplinary' || isAdmin);
  const allSelected = available.length > 0 && available.every(option => selected.includes(option.key));

  const print = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!staffId || !staff || printing || roleLoading || roleError || !selected.length) return;
    if (selected.includes('disciplinary') && !isAdmin) {
      setError('Only administrators can print disciplinary records.');
      return;
    }
    setPrinting(true);
    setError('');
    try {
      const sections = await loadStaffCvSections(staffId, selected);
      const logo = await getPDFLogo();
      const doc = createStaffCvPdf(sections, staff, logo, { profile: userProfile });
      const key = `pdf_Staff_Record_${Date.now()}`;
      storeStaffCvPdf(doc.output('blob'), key);
      navigate(`/pdf-viewer/${key}`);
    } catch (error) {
      console.error('Error generating staff record:', error);
      setError(error instanceof Error ? error.message : 'Unable to load or generate the staff record. Please try again.');
    } finally { setPrinting(false); }
  };

  return <Main aria-label="Main content">
    <Header>
      <HeaderText>
        <Title>Print Staff Record</Title>
        <Divider aria-hidden="true" />
        <Paragraph>
          Create a personal data report from the selected staff member's saved information.{' '}
          {staff ? `Choose sections for ${staff.name} (${staff.employeeNumber}).` : !staffError && 'Loading staff information...'}
          <br />Only saved information is included. Document attachments are not included in the PDF.
        </Paragraph>
      </HeaderText>
      {imageLoading ? <Placeholder>Loading image...</Placeholder> : imageUrl ? <Image src={imageUrl} alt="Staff Registration" onError={event => { event.currentTarget.src = '/images/Staff.png'; }} /> : <Placeholder>No image available</Placeholder>}
    </Header>
    {staffError && <ErrorMessage role="alert">{staffError}</ErrorMessage>}
    <FormSection aria-label="Select sections to print">
      {staff && <FormHeading>Print Staff Record For: {staff.name} {staff.employeeNumber}</FormHeading>}
      {roleLoading && <p>Checking permissions...</p>}
      {roleError && <ErrorMessage role="alert">Unable to verify your role. Please reload this page and try again.</ErrorMessage>}
      {!roleLoading && !roleError && !isAdmin && <WarningBox>Disciplinary records require administrator access and are not included.</WarningBox>}
      {error && <ErrorMessage role="alert">{error}</ErrorMessage>}
      <FormContainer onSubmit={print}>
        <Fieldset disabled={printing || roleLoading || !!roleError}>
          <legend>Sections to include</legend>
          <SelectAllLabel><input type="checkbox" checked={allSelected} onChange={event => setSelected(event.target.checked ? available.map(option => option.key) : [])} />{isAdmin ? 'Select entire report' : 'Select all available sections'}</SelectAllLabel>
          <SectionGrid>
            {staffCvSectionOptions.map(option => <CheckLabel key={option.key}>
              <input type="checkbox" checked={selected.includes(option.key) && (option.key !== 'disciplinary' || isAdmin)} disabled={option.key === 'disciplinary' && !isAdmin} onChange={event => setSelected(previous => event.target.checked ? [...previous, option.key] : previous.filter(key => key !== option.key))} />
              {option.label}{option.key === 'disciplinary' && !isAdmin ? ' (administrators only)' : ''}
            </CheckLabel>)}
          </SectionGrid>
        </Fieldset>
        <Actions>
          <SubmitButton type="submit" disabled={!staff || !staffId || printing || roleLoading || !!roleError || !selected.length}>{printing ? 'Generating PDF...' : 'Print to PDF'}</SubmitButton>
        </Actions>
      </FormContainer>
    </FormSection>
  </Main>;
};
