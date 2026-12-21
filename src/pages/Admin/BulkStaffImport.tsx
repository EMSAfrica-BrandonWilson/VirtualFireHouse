import React, { useState } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../hooks/usePageImage';
import { supabase } from '../../lib/supabase';
import { getStaffImportErrorMessage } from './Register/staffImportError';
import { parseStaffImport } from './Register/staffImportFile';
import { FormActions, FormButton, FormField, FormLabel, FormPanel, FormSectionTitle } from '../../components/forms/FormDesignSystem';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;

const Section = styled.section`
  margin-bottom: 2rem;
`;

const FlexRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
  
  @media (max-width: 768px) {
    flex-direction: column;
  }
`;

const Column = styled.div<{ $width?: string }>`
  width: ${props => props.$width || '48%'};
  vertical-align: top;
  text-align: left;
  
  @media (max-width: 768px) {
    width: 100% !important;
  }
`;

const ImageColumn = styled.div`
  width: 200px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  
  @media (max-width: 768px) {
    width: 100% !important;
    justify-content: center;
    margin-top: 20px;
  }
`;

const Title = styled.h1`
  font-size: 2.2rem;
  color: #FF9900;
  font-weight: bold;
  margin-bottom: 10px;
`;

const SubTitle = styled.h2`
  font-size: 1.5rem;
  color: #1177BB;
  font-weight: bold;
  margin-bottom: 15px;
`;

const InstructionHeading = styled.h3`
  font-size: 1.5rem;
  color: #1177BB;
  margin: 20px 0 8px;
`;

const ImportFormSectionTitle = styled(FormSectionTitle)`
  font-size: 1.5rem;
`;

const Divider = styled.hr`
  width: 100%;
  border: 5px solid #FF9900;
  border-radius: 3px;
  margin: 15px 0;
`;

const Paragraph = styled.p`
  font-size: 125%;
  letter-spacing: 1.25px;
  line-height: 25px;
  text-align: justify;
  margin-bottom: 15px;

  code {
    overflow-wrap: anywhere;
  }
`;

const HeaderImage = styled.img`
  width: 200px;
  height: auto;
  max-width: 200px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const ImagePlaceholder = styled.div`
  width: 200px;
  height: 160px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

// Bulk import UI styles
const FileInput = styled.input`
  display: block;
  max-width: 100%;
  padding: 10px 12px;
  border: 2px solid #e0e0e0;
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  background-color: white;
`;

const ErrorMessage = styled.div`
  color: #e74c3c;
  background-color: #fdecea;
  border: 1px solid #f5c6cb;
  padding: 10px 12px;
  border-radius: 6px;
  margin: 10px 0;
`;

const SuccessMessage = styled.div`
  color: #2e7d32;
  background-color: #e8f5e9;
  border: 1px solid #c8e6c9;
  padding: 10px 12px;
  border-radius: 6px;
  margin: 10px 0;
`;

export const BulkStaffImport: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ total: number; success: number; failed: number }>({ total: 0, success: 0, failed: 0 });
  const [selectedImportFile, setSelectedImportFile] = useState<File | null>(null);
  const [importFileName, setImportFileName] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [deduping, setDeduping] = useState(false);

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedImportFile(file);
    setImportFileName(file ? file.name : '');
  };

  const startImport = async () => {
    if (!selectedImportFile) {
      setError('Please select an Excel/CSV file to import.');
      return;
    }
    setImportProgress({ total: 0, success: 0, failed: 0 });
    setSuccess('');
    setError('');
    setImporting(true);
    try {
      const extension = selectedImportFile.name.split('.').pop()?.toLowerCase() || '';
      const data = extension === 'csv' ? await selectedImportFile.text() : await selectedImportFile.arrayBuffer();
      const rows = parseStaffImport(data, extension);
      const { data: processed, error: importError } = await supabase.rpc('import_staff_basic_info', { import_rows: rows });
      if (importError) throw new Error(importError.message);
      if (processed !== rows.length) throw new Error('The server returned an unexpected import count. Verify the records before retrying.');
      setImportProgress({ total: rows.length, success: processed, failed: 0 });
      setSuccess(`Import complete. ${processed} staff records created or updated; ranks were not imported and no staff were deleted.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to import staff basic info';
      setError(`${message.replace(/[.!?]+$/, '')}. No rows were saved if the import was rejected by the server.`);
    } finally {
      setImporting(false);
    }
  };

  const runDedupe = async () => {
    setError('');
    setSuccess('');
    const confirmed = window.confirm('This will delete duplicate Basic Info records by Employee Number, keeping the oldest entry. Continue?');
    if (!confirmed) return;
    setDeduping(true);
    try {
      const { data, error } = await supabase.functions.invoke('dedupe-staff-basic-info', {
        method: 'POST',
        body: { dryRun: false }
      });
      if (!error && data?.data) {
        const result = data?.data;
        const deleted = result?.deleted_count ?? 0;
        const groups = result?.duplicate_groups ?? 0;
        setSuccess(`Deduplication complete. Deleted ${deleted} duplicates across ${groups} groups.`);
      } else {
        // Fallback: do client-side discovery and delete via staff-multi-form-crud
        const { data: rows, error: listErr } = await supabase
          .from('02_admin_staff_1_registration')
          .select('staff_id, employee_number, created_at')
          .order('employee_number', { ascending: true })
          .order('created_at', { ascending: true });

        if (listErr) {
          const msg = await getStaffImportErrorMessage(listErr, null) || 'Failed to list staff records for fallback dedupe';
          throw new Error(msg);
        }

        const groupsMap = new Map<string, Array<{ staff_id: number; created_at?: string }>>();
        for (const r of rows || []) {
          const key = String(r.employee_number || '').trim();
          if (!key) continue;
          const arr = groupsMap.get(key) || [];
          arr.push({ staff_id: r.staff_id, created_at: r.created_at });
          groupsMap.set(key, arr);
        }

        let deletedCount = 0;
        let groupCount = 0;
        for (const arr of groupsMap.values()) {
          if (arr.length <= 1) continue;
          groupCount++;
          const sorted = arr.slice().sort((a, b) => (new Date(a.created_at || 0).getTime()) - (new Date(b.created_at || 0).getTime()));
          const toDelete = sorted.slice(1);
          for (const del of toDelete) {
            const { error: delErr } = await supabase.functions.invoke('staff-multi-form-crud', {
              method: 'DELETE',
              body: { table: '02_admin_staff_1_registration', id: del.staff_id, idColumn: 'staff_id' }
            });
            if (delErr) {
              const msg = await getStaffImportErrorMessage(delErr, null) || `Failed to delete staff_id=${del.staff_id}`;
              throw new Error(msg);
            }
            deletedCount++;
          }
        }

        setSuccess(`Deduplication complete. Deleted ${deletedCount} duplicates across ${groupCount} groups.`);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to delete duplicates');
    } finally {
      setDeduping(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      {/* Header Section */}
      <Section aria-labelledby="staff-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <Title id="staff-title">
                Bulk Staff Import
              </Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Import staff basic information from an Excel or CSV file and manage duplicate basic information records.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>
                  Loading image...
                </ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage 
                  src={imageUrl} 
                  alt="Staff Registration" 
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    e.currentTarget.src = '/images/staff.png';
                  }}
                />
              ) : (
                <ImagePlaceholder>
                  No image available
                </ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
        </div>
      </Section>

      {/* Bulk Staff Import */}
      <Section aria-labelledby="bulk-import">
        <SubTitle id="bulk-import">Bulk Staff Import (Excel/CSV)</SubTitle>
        <Paragraph>
          Import staff Basic Info from an Excel (.xlsx/.xls) or CSV file. Put column headers in the first row and one staff member on each following row. For Excel files, only the first worksheet is imported.
        </Paragraph>
        <FlexRow>
          <Column $width="calc((100% - 20px) / 2)">
            <InstructionHeading>Required Columns</InstructionHeading>
            <Paragraph><code>EmployeeNumber</code>, either <code>DepartmentId</code> or <code>DepartmentName</code>, and either <code>FireStationId</code>, <code>StationName</code> or <code>FireStationName</code>.</Paragraph>
          </Column>
          <Column $width="calc((100% - 20px) / 2)">
            <InstructionHeading>Optional Columns</InstructionHeading>
            <Paragraph><code>FirstName</code>, <code>MiddleName</code>, <code>LastName</code>, <code>NationalIdNumber</code> (or <code>IdNumber</code>), <code>DateOfBirth</code>, <code>Gender</code>, <code>Nationality</code>, <code>TelephoneNumber</code> (or <code>PhoneNumber</code>), <code>EmailAddress</code> (or <code>Email</code>), and <code>EmploymentStartDate</code> (or <code>HireDate</code>).</Paragraph>
          </Column>
        </FlexRow>
        <InstructionHeading>Optional Assignment</InstructionHeading>
        <Paragraph><code>OperationalShiftId</code>, <code>OperationalShiftName</code> or <code>ShiftName</code>. Rank and position information is not imported. Existing staff ranks remain unchanged; new staff will have no rank assigned.</Paragraph>
        <Paragraph>Use existing numeric IDs or matching names for departments, stations and shifts. Names are case-insensitive; a station must belong to the selected department. Unknown or ambiguous assignments cause the import to fail. Enter dates as <code>YYYY-MM-DD</code> and keep employee and ID numbers as text to preserve leading zeroes.</Paragraph>
        <Paragraph>Matching employee numbers are updated and new employee numbers are created. Blank optional fields leave existing values unchanged. Staff not in the file are not deleted. If any row fails, no rows are saved.</Paragraph>
        {error && <ErrorMessage role="alert">{error}</ErrorMessage>}
        {success && <SuccessMessage role="status">{success}</SuccessMessage>}
        <FormPanel>
          <ImportFormSectionTitle>Import staff</ImportFormSectionTitle>
          <form onSubmit={event => { event.preventDefault(); void startImport(); }}>
            <FormField>
              <FormLabel htmlFor="staffImportFile">Select Excel/CSV file</FormLabel>
              <FileInput
                type="file"
                id="staffImportFile"
                name="staffImportFile"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportFileChange}
              />
              {importFileName && <small style={{ color: '#1177BB' }}>Selected: {importFileName}</small>}
            </FormField>
            {(importing || importProgress.total > 0) && (
              <div role="status" style={{ marginTop: '10px', color: '#1177BB' }}>
                Progress: {importProgress.success} succeeded, {importProgress.failed} failed of {importProgress.total}
              </div>
            )}
            <FormActions>
              <FormButton type="submit" disabled={importing || !selectedImportFile}>
                {importing ? 'Importing...' : 'Start Import'}
              </FormButton>
            </FormActions>
          </form>
        </FormPanel>
        <FormPanel>
          <ImportFormSectionTitle>Duplicate basic information records</ImportFormSectionTitle>
          <FormActions>
            <FormButton className="danger-action" $variant="danger" type="button" disabled={deduping} onClick={runDedupe}>
              {deduping ? 'Deduping...' : 'Delete Duplicate Basic Info Records'}
            </FormButton>
          </FormActions>
        </FormPanel>
      </Section>

      </MainContent>
  );
};
