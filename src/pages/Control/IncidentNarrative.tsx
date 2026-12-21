import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormTextarea } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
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

export const IncidentNarrative: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-narrative', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [incidentNumber, setIncidentNumber] = useState('');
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
    if (inc) {
      try {
        const saved = localStorage.getItem(storageKey(inc));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setMessages(parsed);
        }
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
      try {
        const oicSaved = localStorage.getItem(oicKey(inc));
        if (oicSaved) setOicName(oicSaved);
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, []);

  useEffect(() => {
    if (incidentNumber) {
      try { localStorage.setItem(storageKey(incidentNumber), JSON.stringify(messages)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, [messages, incidentNumber]);

  useEffect(() => {
    if (incidentNumber) {
      try { localStorage.setItem(oicKey(incidentNumber), oicName); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, [oicName, incidentNumber]);

  const addMessage = () => {
    if (!incidentNumber || !oicName.trim() || !messageText.trim()) return;
    const entry = { oic: oicName.trim(), text: messageText.trim(), time: getTimeStr() };
    setMessages(prev => [...prev, entry]);
    setMessageText('');
    try { localStorage.setItem(oicKey(incidentNumber), oicName.trim()); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  };

  const removeMessage = (idx: number) => {
    setMessages(prev => prev.filter((_, i) => i !== idx));
  };

  const onSave = async () => {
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
            <NarrativeLayout>
              <div aria-label="Narrative fields">
                <FormSectionTitle>Narrative Details</FormSectionTitle>
                <FormField>
                  <Label htmlFor="oicName" className="required">Officer in Charge</Label>
                  <FormInput id="oicName" name="oicName" value={oicName} onChange={(e) => setOicName(e.target.value)} placeholder="Enter OIC name" required />
                </FormField>
                <FormField>
                  <Label htmlFor="messageText" className="required">Message</Label>
                  <FormTextarea id="messageText" name="messageText" value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Enter message to control centre" required />
                </FormField>
                <FormButton type="button" onClick={addMessage} disabled={!oicName.trim() || !messageText.trim()}>Add Message</FormButton>
              </div>
              <Section aria-labelledby="narrative-messages-title">
              <FormSectionTitle as="h3" id="narrative-messages-title">Messages from OIC</FormSectionTitle>
              {messages.length === 0 ? (
                <p style={{ color: '#666' }}>No messages captured yet.</p>
              ) : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {messages.map((m, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '8px', border: '1px solid #eee', borderRadius: '6px' }}>
                      <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeMessage(idx)}>Remove</FormButton>
                      <span style={{ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}><strong>{m.oic}</strong> — {m.text} <em style={{ color: '#666' }}>at {m.time}</em></span>
                    </li>
                  ))}
                </ul>
              )}
                      </Section>
                    </NarrativeLayout>
                    <FormActions>
                      <FormButton type="button" onClick={onSave}>Save & Continue to Casualties & Fatalities</FormButton>
                    </FormActions>
                  </FormPanel>
                </div>
              </Section>
            </MainContent>
  );
};
