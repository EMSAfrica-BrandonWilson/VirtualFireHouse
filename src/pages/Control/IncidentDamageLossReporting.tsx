import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormTextarea } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { supabase } from '../../lib/supabase';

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

const LossLayout = styled(FormGrid)`
  input, textarea { box-sizing: border-box; }
`;
const ReadOnlyInput = styled(FormInput)`
  background-color: #f3f3f3;
  color: #333;
`;
const ReadOnlyMemo = styled(FormTextarea)`
  background-color: #f3f3f3;
  color: #333;
  min-height: 160px;
`;
const RecordsList = styled.ul`
  display: grid;
  gap: 12px;
  list-style: none;
  padding: 0;
  margin: 0;
`;
const RecordItem = styled.li`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px;
  border: 1px solid #eee;
  border-radius: 6px;
  overflow-wrap: anywhere;
`;

type LossRow = { structure_loss: number | string | null; contents_loss: number | string | null; other_loss: number | string | null; salvage_value: number | string | null; possible_cause: string | null; area_of_origin: string | null };
const lossColumns = ['structure_loss', 'contents_loss', 'other_loss', 'salvage_value', 'possible_cause', 'area_of_origin'] as const;
const validLoss = (value: unknown): value is LossRow => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return lossColumns.slice(0, 4).every(column => row[column] === null || (typeof row[column] === 'number' && Number.isFinite(row[column])) || (typeof row[column] === 'string' && row[column].trim() !== '' && Number.isFinite(Number(row[column]))))
    && ['possible_cause', 'area_of_origin'].every(column => row[column] === null || typeof row[column] === 'string');
};

const GuestDamageLoss: React.FC<{ canRead: boolean }> = ({ canRead }) => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-damage-loss', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [result, setResult] = useState<{ records: LossRow[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!canRead || !incidentNumber) return;
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_06_Damage_Loss_Reporting_Items')
        .select(lossColumns.join(', ')).eq('incident_number', incidentNumber);
      if (error) throw error;
      const rows: unknown = data;
      if (!Array.isArray(rows) || !rows.every(validLoss)) throw new Error('Invalid damage/loss records');
      return rows as LossRow[];
    };
    load().then(records => { if (active) setResult({ records, error: false }); }).catch((error: unknown) => {
      console.error('Failed to load damage/loss records:', error);
      if (active) setResult({ records: [], error: true });
    });
    return () => { active = false; };
  }, [canRead, incidentNumber]);
  return <MainContent aria-label="Main content"><Section aria-labelledby="damage-loss-title">
    <FlexRow><Column style={{ flex: '1', minWidth: '0' }}><IncidentTitleRow incidentNumber={incidentNumber}><Title id="damage-loss-title">Damage / Loss Reporting</Title></IncidentTitleRow><Divider aria-hidden="true" /><Paragraph>View property damage and loss for the incident.</Paragraph></Column>
      <ImageColumn>{imageLoading ? <ImagePlaceholder>Loading image...</ImagePlaceholder> : imageUrl ? <HeaderImage src={imageUrl} alt="Damage / Loss Reporting" /> : <ImagePlaceholder>No image available</ImagePlaceholder>}</ImageColumn>
    </FlexRow>
    <FormPanel><p role="status">This account has read-only access to damage and loss records.</p>
      {canRead && (!incidentNumber ? <p>Select an incident to view damage and loss records.</p> : !result ? <p role="status">Loading damage and loss records...</p> : result.error ? <p role="alert">Unable to load damage and loss records. Please try again later.</p> :
        <Section aria-labelledby="guest-loss-records"><FormSectionTitle as="h3" id="guest-loss-records">Records Added</FormSectionTitle>{result.records.length ? <RecordsList>{result.records.map((record, index) => <RecordItem key={index}><div>
          <div><strong>Structure:</strong> {record.structure_loss ?? '—'}</div><div><strong>Contents:</strong> {record.contents_loss ?? '—'}</div><div><strong>Other:</strong> {record.other_loss ?? '—'}</div><div><strong>Salvage:</strong> {record.salvage_value ?? '—'}</div>
          <div><strong>Estimated:</strong> {(Number(record.structure_loss || 0) + Number(record.contents_loss || 0) + Number(record.other_loss || 0) - Number(record.salvage_value || 0)).toFixed(2)}</div>
          <div><strong>Possible cause:</strong> {record.possible_cause || '—'}</div><div><strong>Area of origin:</strong> {record.area_of_origin || '—'}</div>
        </div></RecordItem>)}</RecordsList> : <p>No saved damage or loss records.</p>}</Section>)}
      <FormActions><FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/equipment-used')}>View Equipment Used</FormButton></FormActions>
    </FormPanel>
  </Section></MainContent>;
};

export const IncidentDamageLossReporting: React.FC = () => {
  const { role, loading, error } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, loading, error);
  const canRead = role === 'guest' && !loading && !error;
  return readOnly ? <GuestDamageLoss key={canRead ? 'guest' : 'unresolved'} canRead={canRead} /> : <DamageLossEditor />;
};

const DamageLossEditor: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-damage-loss', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [hydratedIncident, setHydratedIncident] = useState<string | null>(null);
  const snapshotReady = useRef(false);
  const listReady = useRef(false);
  const [structureLoss, setStructureLoss] = useState<string>('');
  const [contentsLoss, setContentsLoss] = useState<string>('');
  const [otherLoss, setOtherLoss] = useState<string>('');
  const [salvageValue, setSalvageValue] = useState<string>('');
  const [possibleCause, setPossibleCause] = useState<string>('');
  const [areaOfOrigin, setAreaOfOrigin] = useState<string>('');
  const [records, setRecords] = useState<Array<{
    structureLoss: string;
    contentsLoss: string;
    otherLoss: string;
    salvageValue: string;
    possibleCause: string;
    areaOfOrigin: string;
  }>>([]);
  const disclaimerText = "Loss estimates provided herein are the opinion of the Fire Department based on observation at the time of inspection. They are for informational and statistical purposes only. These figures are NOT intended to represent a claim settlement amount. Final determination of loss value is the responsibility of the property owner and their insurance company.";

  useEffect(() => {
    const inc = incidentNumber;
    if (!inc) return;
    try {
      const saved = localStorage.getItem(`vfh_damage_loss:${inc}`);
      if (saved) {
        const p = JSON.parse(saved);
        setStructureLoss(p.structureLoss || '');
        setContentsLoss(p.contentsLoss || '');
        setOtherLoss(p.otherLoss || '');
        setSalvageValue(p.salvageValue || '');
        setPossibleCause(p.possibleCause || '');
        setAreaOfOrigin(p.areaOfOrigin || '');
      }
      const savedList = localStorage.getItem(`vfh_damage_loss_list:${inc}`);
      if (savedList) {
        const arr = JSON.parse(savedList);
        if (Array.isArray(arr)) setRecords(arr);
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    setHydratedIncident(inc);
  }, [incidentNumber]);
  useEffect(() => {
    if (!incidentNumber || hydratedIncident !== incidentNumber) return;
    if (!snapshotReady.current) { snapshotReady.current = true; return; }
    const snapshot = {
      structureLoss, contentsLoss, otherLoss, salvageValue,
      possibleCause, areaOfOrigin
    };
    try { localStorage.setItem(`vfh_damage_loss:${incidentNumber}`, JSON.stringify(snapshot)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, structureLoss, contentsLoss, otherLoss, salvageValue, possibleCause, areaOfOrigin, hydratedIncident]);
  useEffect(() => {
    if (!incidentNumber || hydratedIncident !== incidentNumber) return;
    if (!listReady.current) { listReady.current = true; return; }
    try { localStorage.setItem(`vfh_damage_loss_list:${incidentNumber}`, JSON.stringify(records)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, records, hydratedIncident]);

  const addRecord = () => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    const rec = {
      structureLoss: structureLoss || '',
      contentsLoss: contentsLoss || '',
      otherLoss: otherLoss || '',
      salvageValue: salvageValue || '',
      possibleCause: possibleCause || '',
      areaOfOrigin: areaOfOrigin || ''
    };
    setRecords(prev => [...prev, rec]);
    setStructureLoss('');
    setContentsLoss('');
    setOtherLoss('');
    setSalvageValue('');
    setPossibleCause('');
    setAreaOfOrigin('');
  };
  const removeRecord = (idx: number) => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    setRecords(prev => prev.filter((_, i) => i !== idx));
  };
  const handleSaveAndContinue = async () => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    try {
      if (incidentNumber) {
        const parent = { incident_number: incidentNumber };
        const { error: upsertErr } = await supabase
          .from('03_ecc_03_06_Damage_Loss_Reporting')
          .upsert([parent], { onConflict: 'incident_number' });
        if (upsertErr) {
          console.warn('Save Damage/Loss parent failed:', upsertErr.message || upsertErr);
        }
        const { error: delErr } = await supabase
          .from('03_ecc_03_06_Damage_Loss_Reporting_Items')
          .delete()
          .eq('incident_number', incidentNumber);
        if (delErr) {
          console.warn('Delete existing Damage/Loss items failed:', delErr.message || delErr);
        }
        const items = records.map(r => ({
          incident_number: incidentNumber,
          structure_loss: r.structureLoss ? parseFloat(r.structureLoss) : null,
          contents_loss: r.contentsLoss ? parseFloat(r.contentsLoss) : null,
          other_loss: r.otherLoss ? parseFloat(r.otherLoss) : null,
          salvage_value: r.salvageValue ? parseFloat(r.salvageValue) : null,
          possible_cause: r.possibleCause || null,
          area_of_origin: r.areaOfOrigin || null
        }));
        if (items.length > 0) {
          const { error: insertErr } = await supabase
            .from('03_ecc_03_06_Damage_Loss_Reporting_Items')
            .insert(items);
          if (insertErr) {
            console.warn('Insert Damage/Loss items failed:', insertErr.message || insertErr);
          }
        }
      }
    } catch (e: any) {
      console.warn('Unexpected error saving Damage/Loss items:', e?.message || e);
    } finally {
      navigate('/control/emergency-incident-logging/equipment-used');
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="damage-loss-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="damage-loss-title">Damage / Loss Reporting</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Capture property damage, asset loss and related financial impacts for the incident. The incident number is shown for context.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Damage / Loss Reporting" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {incidentNumber && hydratedIncident !== incidentNumber && <p role="status">Loading damage and loss draft...</p>}
            {(!incidentNumber || hydratedIncident === incidentNumber) && <LossLayout>
              <div aria-label="Damage and loss fields">
                <FormSectionTitle>Damage / Loss Details</FormSectionTitle>
              <FormField>
                <FormLabel htmlFor="structureLoss">Structure/Building Loss</FormLabel>
                <FormInput
                  id="structureLoss"
                  name="structureLoss"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={structureLoss}
                  onChange={(e) => setStructureLoss(e.target.value)}
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="contentsLoss">Contents/Personal Property Loss</FormLabel>
                <FormInput
                  id="contentsLoss"
                  name="contentsLoss"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={contentsLoss}
                  onChange={(e) => setContentsLoss(e.target.value)}
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="otherLoss">Other Property Loss</FormLabel>
                <FormInput
                  id="otherLoss"
                  name="otherLoss"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={otherLoss}
                  onChange={(e) => setOtherLoss(e.target.value)}
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="salvageValue">Salvage Value</FormLabel>
                <FormInput
                  id="salvageValue"
                  name="salvageValue"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={salvageValue}
                  onChange={(e) => setSalvageValue(e.target.value)}
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="totalEstimatedLoss">Total Estimated Loss</FormLabel>
                <ReadOnlyInput
                  id="totalEstimatedLoss"
                  name="totalEstimatedLoss"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  readOnly
                  value={(() => {
                    const s = parseFloat(structureLoss || '0') || 0;
                    const c = parseFloat(contentsLoss || '0') || 0;
                    const o = parseFloat(otherLoss || '0') || 0;
                    const v = parseFloat(salvageValue || '0') || 0;
                    const total = s + c + o - v;
                    return Number.isFinite(total) ? total.toFixed(2) : '';
                  })()}
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="possibleCause">Possible Cause of Fire</FormLabel>
                <FormTextarea
                  id="possibleCause"
                  name="possibleCause"
                  value={possibleCause}
                  onChange={(e) => setPossibleCause(e.target.value)}
                  placeholder="Enter possible cause details"
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="areaOfOrigin">Area of Origin</FormLabel>
                <FormTextarea
                  id="areaOfOrigin"
                  name="areaOfOrigin"
                  value={areaOfOrigin}
                  onChange={(e) => setAreaOfOrigin(e.target.value)}
                  placeholder="Enter area of origin"
                />
              </FormField>
              <FormField>
                <FormLabel htmlFor="disclaimer">Disclaimer</FormLabel>
                <ReadOnlyMemo
                  id="disclaimer"
                  name="disclaimer"
                  readOnly
                  value={disclaimerText}
                />
              </FormField>
                <FormButton type="button" onClick={addRecord}>Add Record</FormButton>
              </div>
              <Section aria-labelledby="records-added">
                <FormSectionTitle as="h3" id="records-added">Records Added</FormSectionTitle>
          {records.length === 0 ? (
            <p style={{ color: '#666' }}>No records added yet.</p>
          ) : (
              <RecordsList>
                {records.map((r, idx) => (
                  <RecordItem key={idx}>
                    <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeRecord(idx)}>Remove</FormButton>
                    <div style={{ minWidth: 0 }}>
                    <div><strong>Structure:</strong> {r.structureLoss || '—'}</div>
                    <div><strong>Contents:</strong> {r.contentsLoss || '—'}</div>
                    <div><strong>Other:</strong> {r.otherLoss || '—'}</div>
                    <div><strong>Salvage:</strong> {r.salvageValue || '—'}</div>
                    <div>
                      <strong>Estimated:</strong>{' '}
                      {(() => {
                        const s = parseFloat(r.structureLoss || '0') || 0;
                        const c = parseFloat(r.contentsLoss || '0') || 0;
                        const o = parseFloat(r.otherLoss || '0') || 0;
                        const v = parseFloat(r.salvageValue || '0') || 0;
                        const total = s + c + o - v;
                        return Number.isFinite(total) ? total.toFixed(2) : '—';
                      })()}
                    </div>
                    </div>
                  </RecordItem>
                ))}
              </RecordsList>
          )}
              </Section>
            </LossLayout>}
            <FormActions>
              <FormButton type="button" onClick={handleSaveAndContinue} disabled={!!incidentNumber && hydratedIncident !== incidentNumber}>Save & Continue to Equipment Used</FormButton>
            </FormActions>
          </FormPanel>
        </div>
      </Section>
    </MainContent>
  );
};
