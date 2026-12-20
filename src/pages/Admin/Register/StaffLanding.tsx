import React, { useState } from 'react';
import styled from 'styled-components';
import { usePageImage } from '../../../hooks/usePageImage';
import { supabase } from '../../../lib/supabase';
import { getStaffImportErrorMessage } from './staffImportError';
import { parseStaffImport } from './staffImportFile';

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
  padding: 10px 12px;
  border: 2px solid #e0e0e0;
  border-radius: 6px;
  font-size: 14px;
  font-family: inherit;
  background-color: white;
`;

const SubmitButton = styled.button`
  background-color: #FF9900;
  color: white;
  border: none;
  padding: 10px 16px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.3s ease;
  margin-top: 10px;
  &:hover {
    background-color: #f57c00;
  }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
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

export const StaffLanding: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');

  // Bulk import state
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
                Staff Registration
              </Title>
              <Divider aria-hidden="true" />
              <Paragraph>
                Staff registration maintains comprehensive personnel records for all emergency services personnel at King Fahd International Airport. This critical system captures essential employee information, qualifications, certifications, training records, and operational assignments to ensure appropriate staffing levels, regulatory compliance, and effective emergency response capabilities.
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
        <p><strong>Required columns:</strong> <code>EmployeeNumber</code>, either <code>DepartmentId</code> or <code>DepartmentName</code>, and either <code>FireStationId</code>, <code>StationName</code> or <code>FireStationName</code>.</p>
        <p><strong>Optional columns:</strong> <code>FirstName</code>, <code>MiddleName</code>, <code>LastName</code>, <code>NationalIdNumber</code> (or <code>IdNumber</code>), <code>DateOfBirth</code>, <code>Gender</code>, <code>Nationality</code>, <code>TelephoneNumber</code> (or <code>PhoneNumber</code>), <code>EmailAddress</code> (or <code>Email</code>), and <code>EmploymentStartDate</code> (or <code>HireDate</code>).</p>
        <p><strong>Optional assignment:</strong> <code>OperationalShiftId</code>, <code>OperationalShiftName</code> or <code>ShiftName</code>. Rank and position information is not imported. Existing staff ranks remain unchanged; new staff will have no rank assigned.</p>
        <p>Use existing numeric IDs or matching names for departments, stations and shifts. Names are case-insensitive; a station must belong to the selected department. Unknown or ambiguous assignments cause the import to fail. Enter dates as <code>YYYY-MM-DD</code> and keep employee and ID numbers as text to preserve leading zeroes.</p>
        <p>Matching employee numbers are updated and new employee numbers are created. Blank optional fields leave existing values unchanged. Staff not in the file are not deleted. If any row fails, no rows are saved.</p>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {success && <SuccessMessage>{success}</SuccessMessage>}
        <FlexRow>
          <Column $width="48%">
            <label htmlFor="staffImportFile" style={{ fontWeight: 600, color: '#1177BB', fontSize: '14px', marginBottom: '5px' }}>Select Excel/CSV file</label>
            <FileInput
              type="file"
              id="staffImportFile"
              name="staffImportFile"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportFileChange}
            />
            {importFileName && (
              <small style={{ color: '#1177BB' }}>Selected: {importFileName}</small>
            )}
            <SubmitButton type="button" disabled={importing || !selectedImportFile} onClick={startImport}>
              {importing ? 'Importing...' : 'Start Import'}
            </SubmitButton>
            <div style={{ marginTop: '10px' }}>
              <SubmitButton type="button" disabled={deduping} onClick={runDedupe}>
                {deduping ? 'Deduping...' : 'Delete Duplicate Basic Info Records'}
              </SubmitButton>
            </div>
            {(importing || importProgress.total > 0) && (
              <div style={{ marginTop: '10px', color: '#1177BB' }}>
                Progress: {importProgress.success} succeeded, {importProgress.failed} failed of {importProgress.total}
              </div>
            )}
          </Column>
        </FlexRow>
      </Section>

      {/* Personnel Information Section */}
      <Section aria-labelledby="personnel-info">
        <FlexRow>
          <Column $width="48%">
            <SubTitle id="personnel-info">
              Personnel Identity and Contact
            </SubTitle>
            <Paragraph>
              Staff registration documents complete personnel details including full name, employee identification number, contact information, emergency contacts, and demographic data. This foundational information supports personnel management, emergency notifications, and administrative coordination across all operational activities.
            </Paragraph>
          </Column>
          <Column $width="48%">
            <SubTitle>
              Qualifications and Certifications
            </SubTitle>
            <Paragraph>
              The system maintains detailed records of professional qualifications, certifications, medical fitness status, specialised training, and licensure information. This comprehensive certification tracking ensures compliance with ICAO standards, GACAR regulations, and operational readiness requirements for all personnel.
            </Paragraph>
          </Column>
        </FlexRow>
      </Section>

      {/* Assignment and Development Section */}
      <Section aria-labelledby="assignment-development">
        <SubTitle id="assignment-development">
          Operational Assignment and Professional Development
        </SubTitle>
        <Paragraph>
          Staff registration integrates with shift scheduling, station assignments, and equipment allocations to provide real-time visibility into personnel deployment and operational capabilities. The system tracks career progression, training completion, performance evaluations, and professional development milestones to support continuous improvement and maintain the highest standards of emergency response professionalism at King Fahd International Airport.
        </Paragraph>
      </Section>
    </MainContent>
  );
};
