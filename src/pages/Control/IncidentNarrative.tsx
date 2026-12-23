import React, { useState, useEffect } from 'react';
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
  overflow-x: hidden;
  contain: layout paint;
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
    width: 95% !important;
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

const Label = styled(FormLabel)`
  &.required::after { content: ' *'; color: #dc3545; }
`;

const NarrativeLayout = styled(FormGrid)`
  input, textarea { box-sizing: border-box; }
`;

type NarrativeMessage = { oic: string; text: string; time: string };

const GuestNarrativeMessages: React.FC<{ incidentNumber: string }> = ({ incidentNumber }) => {
  const [result, setResult] = useState<{ incidentNumber: string; oicName: string; messages: NarrativeMessage[]; error: boolean } | null>(null);

  useEffect(() => {
    if (!incidentNumber) return;
    let active = true;
    setResult(null);
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_04_Incident_Narrative')
        .select('oic_name, messages').eq('incident_number', incidentNumber).maybeSingle();
      if (error) throw error;
      if (!data) return { oicName: '', messages: [] };
      if (!Array.isArray(data.messages) || data.messages.some((item: unknown) => {
        if (!item || typeof item !== 'object') return true;
        const message = item as Record<string, unknown>;
        return typeof message.oic !== 'string' || typeof message.text !== 'string' || typeof message.time !== 'string';
      })) throw new Error('Narrative records have an unexpected format.');
      return { oicName: typeof data.oic_name === 'string' ? data.oic_name : '', messages: data.messages as NarrativeMessage[] };
    };
    load().then(data => { if (active) setResult({ incidentNumber, ...data, error: false }); }).catch((error: unknown) => {
      console.error('Failed to load incident narrative:', error);
      if (active) setResult({ incidentNumber, oicName: '', messages: [], error: true });
    });
    return () => { active = false; };
  }, [incidentNumber]);

  if (!incidentNumber) return <p>Select an incident to view its narrative.</p>;
  if (!result || result.incidentNumber !== incidentNumber) return <p role="status">Loading incident narrative...</p>;
  if (result.error) return <p role="alert">Unable to load the incident narrative. Please try again later.</p>;
  return <>{result.oicName && <p><strong>Officer in Charge:</strong> {result.oicName}</p>}<NarrativeMessages messages={result.messages} /></>;
};

const NarrativeMessages: React.FC<{ messages: NarrativeMessage[]; onRemove?: (index: number) => void }> = ({ messages, onRemove }) => (
  messages.length === 0 ? <p style={{ color: '#666' }}>No messages captured yet.</p> :
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {messages.map((m, idx) => (
        <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '8px', border: '1px solid #eee', borderRadius: '6px' }}>
          {onRemove && <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => onRemove(idx)}>Remove</FormButton>}
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}><strong>{m.oic}</strong> &mdash; {m.text} <em style={{ color: '#666' }}>at {m.time}</em></span>
        </li>
      ))}
    </ul>
);

export const IncidentNarrative: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-narrative', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, roleLoading, roleError);
  const [incidentNumber, setIncidentNumber] = useState('');
  const [hydratedIncident, setHydratedIncident] = useState<string | null>(null);
  const draftReady = !readOnly && hydratedIncident === incidentNumber;
  const [oicName, setOicName] = useState('');
  const [messageText, setMessageText] = useState('');
  const [messages, setMessages] = useState<{ oic: string; text: string; time: string }[]>([]);

  const storageKey = (inc: string) => `vfh_incident_narrative:${inc}`;
  const oicKey = (inc: string) => `vfh_incident_narrative_oic:${inc}`;
  const getTimeStr = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  useEffect(() => {
    const inc = localStorage.getItem('vfh_current_incident_number') || '';
    setIncidentNumber(inc);
    if (readOnly) {
      setHydratedIncident(null);
      return;
    }
    if (inc) {
      try {
        const saved = localStorage.getItem(storageKey(inc));
        const parsed = saved ? JSON.parse(saved) : [];
        setMessages(Array.isArray(parsed) ? parsed : []);
      } catch { setMessages([]); }
      try {
        setOicName(localStorage.getItem(oicKey(inc)) || '');
      } catch { setOicName(''); }
    }
    setHydratedIncident(inc);
  }, [readOnly]);

  const addMessage = () => {
    if (!draftReady) return;
    if (!incidentNumber || !oicName.trim() || !messageText.trim()) return;
    const entry = { oic: oicName.trim(), text: messageText.trim(), time: getTimeStr() };
    const next = [...messages, entry];
    setMessages(next);
    try { localStorage.setItem(storageKey(incidentNumber), JSON.stringify(next)); } catch { /* Best effort. */ }
    setMessageText('');
    try { localStorage.setItem(oicKey(incidentNumber), oicName.trim()); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  };

  const removeMessage = (idx: number) => {
    if (!draftReady) return;
    const next = messages.filter((_, i) => i !== idx);
    setMessages(next);
    if (incidentNumber) {
      try { localStorage.setItem(storageKey(incidentNumber), JSON.stringify(next)); } catch { /* Best effort. */ }
    }
  };

  const onSave = async () => {
    if (!draftReady) return;
    try {
      const payload: any = {
        incident_number: incidentNumber,
        oic_name: oicName.trim(),
        messages: messages
      };
      const { error } = await supabase
        .from('03_ecc_03_04_Incident_Narrative')
        .upsert([payload], { onConflict: 'incident_number' });
      if (error) {
        alert(`Failed to save narrative: ${error.message}`);
        return;
      }
      navigate('/control/emergency-incident-logging/casualties');
    } catch (e: any) {
      alert(`Unexpected error saving narrative: ${e?.message || e}`);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="narrative-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="narrative-title">Incident Narrative</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Capture the narrative and detailed account of the incident. The incident number is shown for context. Record Officer in Charge messages and operational updates throughout the incident lifecycle.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Incident Narrative" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {readOnly && <p role="status">This account has read-only access to the incident narrative.</p>}
            {!readOnly && !draftReady && <p role="status">Loading narrative draft...</p>}
            <NarrativeLayout>
              {draftReady && <div aria-label="Narrative fields">
                <FormSectionTitle>Narrative Details</FormSectionTitle>
                <FormField>
                  <Label htmlFor="oicName" className="required">Officer in Charge</Label>
                  <FormInput id="oicName" name="oicName" value={oicName} onChange={(e) => {
                    const value = e.target.value;
                    setOicName(value);
                    if (incidentNumber && !readOnly) {
                      try { localStorage.setItem(oicKey(incidentNumber), value); } catch { /* Best effort. */ }
                    }
                  }} placeholder="Enter OIC name" required />
                </FormField>
                <FormField>
                  <Label htmlFor="messageText" className="required">Message</Label>
                  <FormTextarea id="messageText" name="messageText" value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Enter message to control centre" required />
                </FormField>
                <FormButton type="button" onClick={addMessage} disabled={!oicName.trim() || !messageText.trim()}>Add Message</FormButton>
              </div>}
              <Section aria-labelledby="narrative-messages-title">
              <FormSectionTitle as="h3" id="narrative-messages-title">Messages from OIC</FormSectionTitle>
              {readOnly ? (role === 'guest' && !roleLoading && !roleError ? <GuestNarrativeMessages incidentNumber={incidentNumber} /> : null) :
                draftReady && <NarrativeMessages messages={messages} onRemove={removeMessage} />}
                      </Section>
                    </NarrativeLayout>
                    <FormActions>
                      {readOnly ? <FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/casualties')}>View Casualties &amp; Fatalities</FormButton> :
                        <FormButton type="button" onClick={onSave} disabled={!draftReady}>Save &amp; Continue to Casualties &amp; Fatalities</FormButton>}
                    </FormActions>
                  </FormPanel>
                </div>
              </Section>
            </MainContent>
  );
};
