import React, { useState } from 'react';
import styled from 'styled-components';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { supabase } from '../../lib/supabase';
import { callTakingDraftKey, clearIncidentDrafts } from '../../lib/incidentDrafts';
import { DELAY_RESPONSE_REASON } from '../../lib/incidentCancellation';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';

// Styled Components Definitions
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
  margin-bottom: 0;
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







const FormGroup = styled.div`
  margin-bottom: 15px;
  display: flex;
  flex-direction: column;
  width: 100%;
`;



const Label = styled.label`
  font-weight: bold;
  font-size: 12px;
  margin-bottom: 5px;
  color: #444;
  &.required::after {
    content: ' *';
    color: #dc3545;
  }
`;

const Input = styled.input`
  width: 100%;
  padding: 8px;
  border: 1px solid #ccc;
  border-radius: 3px;
  font-size: 13px;
  &:focus {
    border-color: #1177BB;
    outline: none;
  }
`;

const Select = styled.select`
  width: 100%;
  padding: 8px;
  border: 1px solid #ccc;
  border-radius: 3px;
  font-size: 13px;
  background-color: white;
  &:focus {
    border-color: #1177BB;
    outline: none;
  }
`;



// removed ButtonContainer (no longer used)

// removed ActionButton (no longer used)

const ButtonRow = styled.div`
  display: flex;
  gap: 12px;
  justify-content: flex-start;
  margin-top: 16px;
`;

const CancelButton = styled.button`
  padding: 10px 18px;
  border: none;
  border-radius: 6px;
  font-weight: bold;
  cursor: pointer;
  font-size: 14px;
  background-color: #6c757d;
  color: white;
  transition: background-color 0.2s ease, transform 0.1s ease;
  &:hover { background-color: #5a6268; }
  &:active { transform: translateY(1px); }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const DispatchButton = styled.button`
  padding: 10px 18px;
  border: none;
  border-radius: 6px;
  font-weight: bold;
  cursor: pointer;
  font-size: 14px;
  background-color: #FF9900;
  color: white;
  transition: background-color 0.2s ease, transform 0.1s ease;
  &:hover { background-color: #FFB533; }
  &:active { transform: translateY(1px); }
  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const InlineFormGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  max-width: 1360px;
  margin: 12px auto 0;
  align-items: start;
  justify-items: stretch;
  @media (max-width: 1200px) { grid-template-columns: repeat(2, 1fr); }
  @media (max-width: 640px) { grid-template-columns: 1fr; }
`;







const callFields = [
  ['incident_date', 'Incident Date'], ['incident_time', 'Incident Time'], ['shift_on_duty', 'Shift on Duty'],
  ['call_taker_name', 'Call Taker'], ['caller_name', 'Caller Name'], ['caller_number', 'Caller Number'],
  ['second_caller_name', '2nd Caller Name'], ['second_caller_number', '2nd Caller Number'],
  ['incident_category', 'Incident Category'], ['incident_sub_category', 'Incident Sub-Category'],
  ['street_no', 'Street No'], ['street_name', 'Street Name'], ['suburb', 'Suburb']
] as const;

const GuestCallTaking: React.FC<{ canRead: boolean; incidentNumber: string }> = ({ canRead, incidentNumber }) => {
  const navigate = useNavigate();
  const [result, setResult] = useState<{ incidentNumber: string; row: Record<string, string | null> | null; error: boolean } | null>(null);
  React.useEffect(() => {
    if (!canRead || !incidentNumber) return;
    let active = true;
    setResult(null);
    (async () => {
      const { data, error } = await supabase.from('03_ecc_03_01_Incident_Call_Taking')
        .select('incident_number,incident_date,incident_time,shift_on_duty,call_taker_name,caller_name,caller_number,second_caller_name,second_caller_number,incident_category,incident_sub_category,street_no,street_name,suburb').eq('incident_number', incidentNumber).maybeSingle();
      if (error) throw error;
      if (data && (data.incident_number !== incidentNumber || callFields.some(([key]) => data[key] !== null && typeof data[key] !== 'string'))) throw new Error('Invalid call-taking record');
      if (active) setResult({ incidentNumber, row: data, error: false });
    })().catch(() => { if (active) setResult({ incidentNumber, row: null, error: true }); });
    return () => { active = false; };
  }, [canRead, incidentNumber]);
  return <MainContent aria-label="Main content"><Section><IncidentTitleRow incidentNumber={canRead ? incidentNumber : ''}><Title>Incident Call Taking</Title></IncidentTitleRow><Divider />
    {!canRead ? <p role="status">Checking read-only access...</p> : !incidentNumber ? <p>Select an incident to view its call details.</p> : !result || result.incidentNumber !== incidentNumber ? <p role="status">Loading call details...</p> : result.error ? <p role="alert">Unable to load call details. Please try again later.</p> : !result.row ? <p>No saved call details for this incident.</p> : <dl>{callFields.map(([key, label]) => <div key={key}><dt><strong>{label}</strong></dt><dd>{result.row?.[key] || 'Not recorded'}</dd></div>)}</dl>}
    {canRead && incidentNumber && <DispatchButton type="button" onClick={() => navigate('/control/emergency-incident-logging/dispatching')}>View Incident Dispatching</DispatchButton>}
  </Section></MainContent>;
};

export const IncidentCallTaking: React.FC = () => {
  const { role, loading, error } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, loading, error);
  const access = React.useRef({ readOnly, epoch: 0 });
  if (access.current.readOnly !== readOnly) access.current.epoch += 1;
  access.current.readOnly = readOnly;
  const location = useLocation();
  const navigate = useNavigate();
  const canRead = role === 'guest' && !loading && !error;
  const selected = location.state?.selectedIncident?.incidentNumber;
  const incidentNumber = typeof selected === 'string' && selected ? selected : localStorage.getItem('vfh_current_incident_number') || '';
  React.useEffect(() => {
    if (canRead && typeof selected === 'string' && selected) {
      localStorage.setItem('vfh_current_incident_number', selected);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [canRead, selected, location.pathname, navigate]);
  if (readOnly) return <GuestCallTaking key={canRead ? incidentNumber : 'unresolved'} canRead={canRead} incidentNumber={incidentNumber} />;
  return <CallTakingEditor access={access} />;
};

const CallTakingEditor: React.FC<{ access: React.MutableRefObject<{ readOnly: boolean; epoch: number }> }> = ({ access }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { imageUrl, loading: imageLoading } = usePageImage('incident-call-taking', '/images/ControlRoom.png');
  const [formData, setFormData] = useState(() => {
    const persisted = localStorage.getItem('vfh_call_taking_form');
    if (persisted) {
      try {
        const parsed = JSON.parse(persisted);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
    const localShift = localStorage.getItem('vfh_shift_on_duty') || '';
    const localCallTaker = localStorage.getItem('vfh_call_taker_id') || '';
    return {
      callerName: '',
      callerPhone: '',
      incidentType: '',
      location: '',
      description: '',
      priority: 'Medium',
      dateTime: new Date().toISOString().slice(0, 16),
      shiftOnDuty: localShift,
      callTaker: localCallTaker,
      incidentDate: new Date().toISOString().split('T')[0],
      incidentTime: `${String(new Date().getHours()).padStart(2,'0')}:${String(new Date().getMinutes()).padStart(2,'0')}`,
      incidentNumber: '',
      callName: '',
      callerNumber: '',
      secondCaller: '',
      secondCallerNumber: '',
      incidentCategory: '',
      incidentSubCategory: '',
      streetNo: '',
      streetName: '',
      suburb: ''
    };
  });
  const [isActiveIncident, setIsActiveIncident] = useState(false);
  const [otherActivatedLocal, setOtherActivatedLocal] = useState(false);
  const [cancellationStatus, setCancellationStatus] = useState<{ incidentNumber: string; pending: boolean; blocked: boolean; error?: string } | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [dispatching, setDispatching] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [callTakerOptions, setCallTakerOptions] = useState<{ staff_id: string; full_name: string }[]>([]);

  React.useEffect(() => {
    const loadCallTakers = async () => {
      const { data } = await supabase
        .from('02_admin_staff_1_registration')
        .select('staff_id, first_name, middle_name, last_name, rank_id')
        .in('rank_id', [6, '6'])
        .order('first_name', { ascending: true })
        .order('last_name', { ascending: true });
      const rows = Array.isArray(data) ? data : [];
      const options = rows.map((r: any) => ({
        staff_id: String(r?.staff_id ?? ''),
        full_name: [r?.first_name, r?.middle_name, r?.last_name].filter(Boolean).join(' ').trim()
      })).filter(o => o.staff_id && o.full_name);
      setCallTakerOptions(options);
    };
    loadCallTakers();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'shiftOnDuty') {
      localStorage.setItem('vfh_shift_on_duty', value);
    }
    if (name === 'callTaker') {
      localStorage.setItem('vfh_call_taker_id', value);
      const override = localStorage.getItem('vfh_dispatcher_user_override');
      if (override !== '1') {
        localStorage.setItem('vfh_dispatcher_id', value);
      }
    }
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      localStorage.setItem('vfh_call_taking_form', JSON.stringify(next));
      return next;
    });
  };

  const cancelIncident = () => {
    const cleared = {
      callerName: '',
      callerPhone: '',
      incidentType: '',
      location: '',
      description: '',
      priority: 'Medium',
      dateTime: '',
      shiftOnDuty: '',
      callTaker: '',
      incidentDate: '',
      incidentTime: '',
      incidentNumber: '',
      callName: '',
      callerNumber: '',
      secondCaller: '',
      secondCallerNumber: '',
      incidentCategory: '',
      incidentSubCategory: '',
      streetNo: '',
      streetName: '',
      suburb: ''
    };
    setFormData(cleared);
    setIsActiveIncident(false);
  };

  const dispatchIncident = async () => {
    if (dispatching || access.current.readOnly) return;
    const epoch = access.current.epoch;
    const requiredFields = [formData.incidentNumber, formData.incidentDate, formData.incidentTime, formData.shiftOnDuty, formData.callTaker, formData.callName, formData.callerNumber, formData.incidentCategory, formData.streetName, formData.suburb];
    if (requiredFields.some((value) => !value || !String(value).trim())) {
      alert('Complete all required call-taking fields before dispatching the incident.');
      return;
    }

    setDispatching(true);
    try {
      const payload = {
        incident_number: formData.incidentNumber,
        incident_date: formData.incidentDate,
        incident_time: formData.incidentTime,
        shift_on_duty: formData.shiftOnDuty || null,
        call_taker_name: formData.callTaker || null,
        caller_name: formData.callName || null,
        caller_number: formData.callerNumber || null,
        second_caller_name: formData.secondCaller || null,
        second_caller_number: formData.secondCallerNumber || null,
        incident_category: formData.incidentCategory || null,
        incident_sub_category: formData.incidentSubCategory || null,
        street_no: formData.streetNo || null,
        street_name: formData.streetName || null,
        suburb: formData.suburb || null
      };

      const { error } = await supabase
        .from('03_ecc_03_01_Incident_Call_Taking')
        .insert([payload]);

      if (access.current.readOnly || epoch !== access.current.epoch) return;
      if (error) {
        alert(`Failed to save incident: ${error.message}`);
        return;
      }

      localStorage.setItem('vfh_current_incident_number', formData.incidentNumber);
      localStorage.setItem('vfh_call_taking_form', JSON.stringify(formData));
      localStorage.removeItem(callTakingDraftKey(formData.incidentNumber));
      window.dispatchEvent(new Event('vfh-incident-status-changed'));
      navigate('/control/emergency-incident-logging/dispatching');
    } catch (e: any) {
      if (!access.current.readOnly && epoch === access.current.epoch) alert(`Unexpected error saving incident: ${e?.message || e}`);
    } finally {
      setDispatching(false);
    }
  };

  React.useEffect(() => {
    if (formData.incidentNumber) {
      setIsActiveIncident(true);
    }
  }, [formData.incidentNumber]);
  
  React.useEffect(() => {
    const selected = location.state?.selectedIncident;
    if (!selected || typeof selected.incidentNumber !== 'string' || typeof selected.incidentDate !== 'string' || typeof selected.incidentTime !== 'string') return;

    let delayedDraft: typeof formData | null = null;
    try {
      const saved = localStorage.getItem(callTakingDraftKey(selected.incidentNumber));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed || typeof parsed !== 'object' || parsed.incidentNumber !== selected.incidentNumber) throw new Error('Invalid saved call-taking draft');
        delayedDraft = parsed;
      }
    } catch (error) {
      console.error('Failed to restore delayed incident draft:', error);
      alert('The saved incident draft could not be restored. The incident has not been selected.');
      return;
    }

    setFormData((previous: typeof formData) => {
      const next = previous.incidentNumber === selected.incidentNumber ? previous : delayedDraft || {
        ...previous,
        callerName: '', callerPhone: '', incidentType: '', location: '', description: '',
        priority: 'Medium', dateTime: `${selected.incidentDate}T${selected.incidentTime}`,
        incidentNumber: selected.incidentNumber, incidentDate: selected.incidentDate,
        incidentTime: selected.incidentTime, source: 'edob', callName: '', callerNumber: '', secondCaller: '',
        secondCallerNumber: '', incidentCategory: 'Emergency', incidentSubCategory: '',
        streetNo: '', streetName: '', suburb: ''
      };
      localStorage.setItem('vfh_call_taking_form', JSON.stringify(next));
      return next;
    });
    localStorage.setItem('vfh_current_incident_number', selected.incidentNumber);
    setIsActiveIncident(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  React.useEffect(() => {
    const inc = formData.incidentNumber || localStorage.getItem('vfh_current_incident_number') || '';
    if (!inc) { setOtherActivatedLocal(false); return; }
    let activated = false;
    try {
      const df = localStorage.getItem(`vfh_dispatching_form:${inc}`);
      if (df) {
        const parsed = JSON.parse(df);
        if (parsed && (parsed.dispatchDate || parsed.dispatchTime || parsed.dispatcher)) activated = true;
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    try {
      const ds = localStorage.getItem(`vfh_dispatched_stations:${inc}`);
      if (ds) {
        const parsed = JSON.parse(ds);
        if (Array.isArray(parsed) && parsed.length > 0) activated = true;
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    try {
      const rv = localStorage.getItem(`vfh_responding_vehicles:${inc}`);
      if (rv) {
        const parsed = JSON.parse(rv);
        if (Array.isArray(parsed) && parsed.length > 0) activated = true;
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    try {
      const narr = localStorage.getItem(`vfh_incident_narrative:${inc}`);
      if (narr) {
        const parsed = JSON.parse(narr);
        if (Array.isArray(parsed) && parsed.length > 0) activated = true;
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    try {
      const oic = localStorage.getItem(`vfh_incident_narrative_oic:${inc}`) || '';
      if (oic && oic.trim()) activated = true;
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    setOtherActivatedLocal(activated);
  }, [formData.incidentNumber, isActiveIncident]);
  
  React.useEffect(() => {
    const incidentNumber = formData.incidentNumber;
    if (!incidentNumber) return;
    let active = true;
    setCancellationStatus(null);

    const checkRemote = async () => {
      try {
        const tables = [
          '03_ecc_03_01_Incident_Call_Taking',
          '03_ecc_03_02_Incident_Call_Dispatching',
          '03_ecc_03_03_Responding_Resources',
          '03_ecc_03_04_Incident_Narrative',
          '03_ecc_03_05_Incident_Cancellations'
        ];
        const results = await Promise.all(tables.map(table => {
          let query = supabase.from(table).select('incident_number').eq('incident_number', incidentNumber);
          if (table === '03_ecc_03_05_Incident_Cancellations') query = query.neq('cancel_reason', DELAY_RESPONSE_REASON);
          return query.limit(1);
        }));
        const failure = results.find(result => result.error);
        if (failure?.error) throw failure.error;
        if (results.some(result => !Array.isArray(result.data))) throw new Error('Invalid incident status response');
        if (active) setCancellationStatus({
          incidentNumber,
          pending: results[0].data?.length === 0,
          blocked: results.slice(1).some(result => (result.data?.length ?? 0) > 0)
        });
      } catch (error) {
        console.error('Failed to check incident cancellation status:', error);
        if (active) setCancellationStatus({ incidentNumber, pending: false, blocked: true, error: 'Could not verify incident status. Reload the page to try again.' });
      }
    };
    void checkRemote();
    return () => { active = false; };
  }, [formData.incidentNumber]);

  const canCancelIncident = isActiveIncident && cancellationStatus?.incidentNumber === formData.incidentNumber &&
    !cancellationStatus.blocked && (cancellationStatus.pending || !otherActivatedLocal);

  const openCancelModal = () => {
    if (!canCancelIncident) return;
    setCancelReason('');
    setShowCancelModal(true);
  };
  
  const confirmCancellation = async () => {
    const inc = formData.incidentNumber || localStorage.getItem('vfh_current_incident_number') || '';
    if (!inc || !cancelReason || cancelling || access.current.readOnly) return;
    const epoch = access.current.epoch;
    setCancelling(true);
    try {
      const payload = {
        incident_number: inc,
        cancel_reason: cancelReason,
        cancelled_at: new Date().toISOString(),
        shift_on_duty: formData.shiftOnDuty || null,
        call_taker_name: formData.callTaker || null
      };
      const { error } = await supabase
        .from('03_ecc_03_05_Incident_Cancellations')
        .insert([payload]);
      if (access.current.readOnly || epoch !== access.current.epoch) return;
      if (error) {
        alert(`Failed to record incident decision: ${error.message}`);
        return;
      }
      if (cancelReason === DELAY_RESPONSE_REASON) {
        try {
          localStorage.setItem(callTakingDraftKey(inc), JSON.stringify(formData));
          localStorage.removeItem('vfh_call_taking_form');
          localStorage.removeItem('vfh_current_incident_number');
        } catch (error) {
          console.error('Failed to deactivate delayed incident:', error);
          setShowCancelModal(false);
          alert('The response delay was recorded, but the incident could not be deactivated. Please try again.');
          return;
        }
        cancelIncident();
        setShowCancelModal(false);
        window.dispatchEvent(new Event('vfh-incident-status-changed'));
        alert('Response delay recorded. The incident remains in the dispatch list.');
        return;
      }
      cancelIncident();
      setShowCancelModal(false);
      window.dispatchEvent(new Event('vfh-incident-status-changed'));
      try {
        clearIncidentDrafts(localStorage, inc);
      } catch (error) {
        console.error('Failed to clear incident drafts:', error);
        alert('The incident was cancelled, but its local form drafts could not all be cleared.');
        return;
      }
      alert('Incident cancelled and recorded');
    } catch (error) {
      if (!access.current.readOnly && epoch === access.current.epoch) alert(`Unexpected error recording cancellation: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <MainContent aria-label="Main content">
      {/* Header Section - match EmergencyIncidentLogging */}
      <Section aria-labelledby="call-taking-title">
        <div style={{ marginTop: '10px' }}>
          {showCancelModal && (
            <div style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex',
              justifyContent: 'center', alignItems: 'center', zIndex: 10000
            }}>
              <div style={{
                background: 'white', padding: '24px', borderRadius: '12px',
                width: '92%', maxWidth: '520px', borderLeft: '5px solid #dc3545'
              }}>
                <h3 style={{ color: '#dc3545', marginTop: 0, marginBottom: '16px' }}>
                  Cancel Incident
                </h3>
                <p style={{ color: '#333', marginBottom: '16px' }}>
                  {cancelReason === DELAY_RESPONSE_REASON
                    ? `Delay response for incident ${formData.incidentNumber}? The form will be deactivated, and the incident and its form drafts will remain available in the dispatch list.`
                    : `Cancel incident ${formData.incidentNumber}? Confirming will clear its form drafts and remove the incident number from the status list. Select Delay Response to keep the incident available.`}
                </p>
                <div role="group" aria-label="Cancellation reason" style={{ display: 'grid', gap: '8px', marginBottom: '18px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="radio"
                      name="cancelReason"
                      value="Operator Error"
                      checked={cancelReason === 'Operator Error'}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <span>Operator Error</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="radio"
                      name="cancelReason"
                      value="False Alarm Malicious"
                      checked={cancelReason === 'False Alarm Malicious'}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <span>False Alarm Malicious</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="radio"
                      name="cancelReason"
                      value="False Alarm Good Intent"
                      checked={cancelReason === 'False Alarm Good Intent'}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <span>False Alarm with Good Intent</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="radio"
                      name="cancelReason"
                      value={DELAY_RESPONSE_REASON}
                      checked={cancelReason === DELAY_RESPONSE_REASON}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <span>Delay Response</span>
                  </label>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setShowCancelModal(false)}
                    disabled={cancelling}
                    style={{ padding: '10px 18px', border: 'none', borderRadius: '6px', fontWeight: 'bold', backgroundColor: '#6c757d', color: 'white' }}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={confirmCancellation}
                    disabled={!cancelReason || cancelling}
                    style={{ padding: '10px 18px', border: 'none', borderRadius: '6px', fontWeight: 'bold', backgroundColor: '#dc3545', color: 'white', opacity: cancelReason && !cancelling ? 1 : 0.6, cursor: cancelReason && !cancelling ? 'pointer' : 'not-allowed' }}
                  >
                    {cancelling ? 'Recording...' : cancelReason === DELAY_RESPONSE_REASON ? 'Confirm Delay' : 'Confirm Cancellation'}
                  </button>
                </div>
              </div>
            </div>
          )}
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={formData.incidentNumber}>
                <Title id="call-taking-title">Incident Call Taking</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />

              <Paragraph>
                Record initial incident call details including caller information, incident type, location and a concise description. This initiates the incident lifecycle and ensures accurate data capture for dispatch and subsequent operational tracking. Ensure the incident number is captured immediately and shown for context across call taking, dispatching, and responding resources.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage 
                  src={imageUrl} 
                  alt="Incident Call Taking" 
                  onError={(e: React.SyntheticEvent<HTMLImageElement>) => {
                    e.currentTarget.src = '/images/ControlRoom.png';
                  }}
                />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>

          <div id="callTakingDataSection">
          <div style={{ marginTop: '12px' }}>
            <InlineFormGrid>
              <FormGroup>
                <Label htmlFor="shiftOnDuty" className="required">Shift on Duty</Label>
                <Select id="shiftOnDuty" name="shiftOnDuty" value={formData.shiftOnDuty} onChange={handleInputChange} required disabled={!isActiveIncident}>
                  <option value="">Select Shift...</option>
                  <option value="Blue">Blue Shift</option>
                  <option value="Green">Green Shift</option>
                  <option value="Red">Red Shift</option>
                </Select>
              </FormGroup>
              <FormGroup>
                <Label htmlFor="callTaker" className="required">Call Taker</Label>
                <Select id="callTaker" name="callTaker" value={formData.callTaker} onChange={handleInputChange} required disabled={!isActiveIncident}>
                  <option value="">Select Call Taker...</option>
                  {callTakerOptions.map(opt => (<option key={opt.staff_id} value={opt.full_name}>{opt.full_name}</option>))}
                </Select>
              </FormGroup>
              <FormGroup>
                <Label htmlFor="incidentDate" className="required">Incident Date</Label>
                <Input type="date" id="incidentDate" name="incidentDate" value={formData.incidentDate} onChange={handleInputChange} required disabled />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="incidentTime" className="required">Incident Time</Label>
                <Input type="time" id="incidentTime" name="incidentTime" value={formData.incidentTime} onChange={handleInputChange} required disabled />
              </FormGroup>
            </InlineFormGrid>
          </div>

          <div style={{ marginTop: '12px' }}>
            <InlineFormGrid>
              <FormGroup>
                <Label htmlFor="callName" className="required">Caller Name</Label>
                <Input id="callName" name="callName" value={formData.callName} onChange={handleInputChange} required placeholder="Enter caller name" disabled={!isActiveIncident} />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="callerNumber" className="required">Caller Number</Label>
                <Input type="tel" id="callerNumber" name="callerNumber" value={formData.callerNumber} onChange={handleInputChange} required placeholder="e.g., +966-XX-XXXXXXX" disabled={!isActiveIncident} />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="secondCaller">2nd Caller Name</Label>
                <Input id="secondCaller" name="secondCaller" value={formData.secondCaller} onChange={handleInputChange} placeholder="Enter 2nd caller name" disabled={!isActiveIncident} />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="secondCallerNumber">2nd Caller Number</Label>
                <Input type="tel" id="secondCallerNumber" name="secondCallerNumber" value={formData.secondCallerNumber} onChange={handleInputChange} placeholder="e.g., +966-XX-XXXXXXX" disabled={!isActiveIncident} />
              </FormGroup>
            </InlineFormGrid>
          </div>

          <div style={{ marginTop: '12px' }}>
            <InlineFormGrid>
              <FormGroup>
                <Label htmlFor="incidentCategory" className="required">Incident Category</Label>
                <Select id="incidentCategory" name="incidentCategory" value={formData.incidentCategory} onChange={handleInputChange} required disabled={!isActiveIncident}>
                  <option value="">Select Incident Category...</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Incident">Incident</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Training">Training</option>
                  <option value="Routine">Routine</option>
                </Select>
              </FormGroup>
              <FormGroup>
                <Label htmlFor="incidentSubCategory">Incident Sub-Category</Label>
                <Select id="incidentSubCategory" name="incidentSubCategory" value={formData.incidentSubCategory} onChange={handleInputChange} disabled={!isActiveIncident}>
                  <option value="">Select Sub-Category...</option>
                  <option value="Fire">Fire</option>
                  <option value="Medical">Medical</option>
                  <option value="Rescue">Rescue</option>
                  <option value="HazMat">Hazardous Materials</option>
                  <option value="Other">Other</option>
                </Select>
              </FormGroup>
            </InlineFormGrid>
          </div>

          <div style={{ marginTop: '12px' }}>
            <InlineFormGrid>
              <FormGroup>
                <Label htmlFor="streetNo">Street No</Label>
                <Input id="streetNo" name="streetNo" value={formData.streetNo} onChange={handleInputChange} placeholder="e.g., 123" disabled={!isActiveIncident} />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="streetName" className="required">Street Name</Label>
                <Input id="streetName" name="streetName" value={formData.streetName} onChange={handleInputChange} required placeholder="e.g., King Fahd Road" disabled={!isActiveIncident} />
              </FormGroup>
              <FormGroup>
                <Label htmlFor="suburb" className="required">Suburb</Label>
                <Input id="suburb" name="suburb" value={formData.suburb} onChange={handleInputChange} required placeholder="e.g., Dammam" disabled={!isActiveIncident} />
              </FormGroup>
            </InlineFormGrid>
          </div>
          </div>
          
        </div>
      </Section>
      <ButtonRow>
        <CancelButton onClick={openCancelModal} disabled={dispatching || !canCancelIncident}>Cancel Incident</CancelButton>
        <DispatchButton onClick={dispatchIncident} disabled={dispatching || !isActiveIncident}>{dispatching ? 'Dispatching...' : 'Dispatch Incident'}</DispatchButton>
      </ButtonRow>
      {cancellationStatus?.incidentNumber === formData.incidentNumber && cancellationStatus.error && (
        <p role="alert" style={{ color: '#dc3545' }}>{cancellationStatus.error}</p>
      )}
      {cancellationStatus?.incidentNumber === formData.incidentNumber && !cancellationStatus.error &&
        (cancellationStatus.blocked || (!cancellationStatus.pending && otherActivatedLocal)) && (
          <p>Cancellation is unavailable because this incident has progressed or has already been cancelled.</p>
        )}
    </MainContent>
  );
};
