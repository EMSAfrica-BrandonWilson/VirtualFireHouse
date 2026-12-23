import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormLabel, FormPanel, FormSectionTitle, FormSelect, FormTextarea } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { supabase } from '../../lib/supabase';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
  overflow-x: hidden;
`;

const Section = styled.section`
  margin-bottom: 2rem;
`;

const FlexRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
  @media (max-width: 768px) { flex-direction: column; }
`;

const Column = styled.div<{ $width?: string }>`
  width: ${props => props.$width || '48%'};
  vertical-align: top;
  text-align: left;
  @media (max-width: 768px) { width: 100% !important; }
`;

const ImageColumn = styled.div`
  width: 240px;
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
  width: 224px;
  height: auto;
  max-width: 224px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const ImagePlaceholder = styled.div`
  width: 224px;
  height: 160px;
  background: #f5f5f5;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;


const CasualtiesLayout = styled(FormGrid)`
  select, textarea { box-sizing: border-box; }
`;

export const IncidentCasualtiesAndFatalities: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-casualties-fatalities', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = roleLoading || !!roleError || !role || role === 'guest' || role === 'pending';
  const [readError, setReadError] = useState('');
  const [incidentNumber, setIncidentNumber] = useState('');
  const [entry, setEntry] = useState({ type: '', gender: '', ageGroup: '', description: '' });
  const [records, setRecords] = useState<Array<{ type: string; gender: string; ageGroup: string; description: string }>>([]);

  useEffect(() => {
    const inc = localStorage.getItem('vfh_current_incident_number') || '';
    setIncidentNumber(inc);
  }, []);

  useEffect(() => {
    if (!incidentNumber || readOnly) return;
    try {
      const saved = localStorage.getItem(`vfh_casualties:${incidentNumber}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRecords(parsed);
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, readOnly]);

  useEffect(() => {
    if (!incidentNumber || readOnly) return;
    try { localStorage.setItem(`vfh_casualties:${incidentNumber}`, JSON.stringify(records)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [records, incidentNumber, readOnly]);

  useEffect(() => {
    if (role !== 'guest' || !incidentNumber) return;
    let active = true;
    setRecords([]);
    setReadError('');
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_05_Casualties_&_Fatalities')
        .select('entries').eq('incident_number', incidentNumber).maybeSingle();
      if (error) throw error;
      if (!data) return [];
      if (!Array.isArray(data.entries) || data.entries.some((item: unknown) => !item || typeof item !== 'object'
        || !('type' in item) || typeof item.type !== 'string' || !('gender' in item) || typeof item.gender !== 'string'
        || !('ageGroup' in item) || typeof item.ageGroup !== 'string' || !('description' in item) || typeof item.description !== 'string')) {
        throw new Error('Casualty records have an unexpected format.');
      }
      return data.entries as Array<{ type: string; gender: string; ageGroup: string; description: string }>;
    };
    load().then(items => { if (active) setRecords(items); }).catch((error: unknown) => {
      console.error('Failed to load casualty records:', error);
      if (active) setReadError('Unable to load casualty records. Please try again later.');
    });
    return () => { active = false; };
  }, [incidentNumber, role]);

  const onEntryChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setEntry(prev => ({ ...prev, [name]: value }));
  };

  const addRecord = () => {
    if (!entry.type || !entry.gender || !entry.ageGroup || !entry.description.trim()) return;
    setRecords(prev => [...prev, { ...entry }]);
    setEntry({ type: '', gender: '', ageGroup: '', description: '' });
  };

  const removeRecord = (idx: number) => {
    setRecords(prev => prev.filter((_, i) => i !== idx));
  };

  const onSave = async () => {
    if (readOnly) return;
    try {
      const directPayload: any = {
        incident_number: incidentNumber,
        entries: records
      };
      const { error } = await supabase.functions.invoke('casualties-crud', { body: { action: 'upsert', ...directPayload } });
      if (error) {
        alert(`Failed to save casualties: ${error.message}`);
        return;
      }
      navigate('/control/emergency-incident-logging/property-information');
    } catch (e: any) {
      alert(`Unexpected error saving casualties: ${e?.message || e}`);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="casualties-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="casualties-title">Incident Casualties and Fatalities</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Record casualties and fatalities associated with the incident. The incident number is shown for context.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Incident Casualties and Fatalities" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {readOnly && <p role="status">This account has read-only access to casualty records.</p>}
            {readError && <p role="alert">{readError}</p>}
            <CasualtiesLayout>
              {!readOnly && <div aria-label="Casualty fields">
                <FormSectionTitle>Casualty and Fatality Details</FormSectionTitle>
                <FormField>
                  <FormLabel htmlFor="type">Casualty / Fatality</FormLabel>
                  <FormSelect id="type" name="type" value={entry.type} onChange={onEntryChange}>
                    <option value="">Select...</option>
                    <option value="Casualty">Casualty</option>
                    <option value="Fatality">Fatality</option>
                  </FormSelect>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="gender">Gender</FormLabel>
                  <FormSelect id="gender" name="gender" value={entry.gender} onChange={onEntryChange}>
                    <option value="">Select...</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </FormSelect>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="ageGroup">Age Group</FormLabel>
                  <FormSelect id="ageGroup" name="ageGroup" value={entry.ageGroup} onChange={onEntryChange}>
                    <option value="">Select...</option>
                    <option value="Adult">Adult</option>
                    <option value="Child">Child</option>
                  </FormSelect>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="description">Description</FormLabel>
                  <FormTextarea id="description" name="description" value={entry.description} onChange={onEntryChange} placeholder="Enter details" />
                </FormField>
                <FormButton type="button" onClick={addRecord}>Add</FormButton>
              </div>}
              <Section aria-labelledby="casualty-records-title">
                <FormSectionTitle as="h3" id="casualty-records-title">Casualties and Fatalities</FormSectionTitle>
              {records.length === 0 ? (
                <p style={{ color: '#666' }}>No casualties or fatalities added yet.</p>
              ) : (
                <RecordsList>
                  {records.map((r, idx) => (
                    <RecordItem key={idx}>
                      {!readOnly && <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeRecord(idx)}>Remove</FormButton>}
                      <div style={{ minWidth: 0 }}>
                        <div><strong>{r.type}</strong> — {r.gender}, {r.ageGroup}</div>
                        <RecordDesc>{r.description}</RecordDesc>
                      </div>
                    </RecordItem>
                  ))}
                </RecordsList>
              )}
                          </Section>
                        </CasualtiesLayout>
                        <FormActions>
                          {readOnly ? <FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/property-information')}>View Property Information</FormButton> :
                            <FormButton type="button" onClick={onSave}>Save & Continue to Property Information</FormButton>}
                        </FormActions>
                      </FormPanel>
                    </div>
                  </Section>
                </MainContent>
              );
            };

            const RecordsList = styled.ul`
              display: grid;
              gap: 12px;
              list-style: none;
              padding: 0;
              margin: 0;
            `;

            const RecordItem = styled.li`
              display: flex;
              align-items: flex-start;
              gap: 12px;
              padding: 8px;
              border: 1px solid #eee;
              border-radius: 6px;
            `;

            const RecordDesc = styled.div`
              color: #333;
              overflow-wrap: anywhere;
              white-space: pre-wrap;
            `;
