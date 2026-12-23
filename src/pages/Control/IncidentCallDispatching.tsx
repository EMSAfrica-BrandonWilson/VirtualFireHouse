import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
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

const Label = styled(FormLabel)`
  &.required::after { content: ' *'; color: #dc3545; }
`;

const DispatchLayout = styled(FormGrid)`
  input, select { box-sizing: border-box; }
`;

export const IncidentCallDispatching: React.FC = () => {
  const navigate = useNavigate();
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = roleLoading || !!roleError || !role || role === 'guest' || role === 'pending';
  const { imageUrl, loading: imageLoading } = usePageImage('incident-call-dispatching', '/images/ControlRoom.png');
  const [isActive, setIsActive] = useState(false);
  const [activationError, setActivationError] = useState('');
  const [dispatcherOptions, setDispatcherOptions] = useState<{ staff_id: string; full_name: string }[]>([]);
  const [stationOptions, setStationOptions] = useState<{ id: string; name: string }[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<{ value: string; label: string; stationName: string }[]>([]);
  const [dispatched, setDispatched] = useState<Array<{ id: string; name: string; time: string }>>([]);

  const [form, setForm] = useState(() => {
    const localShift = localStorage.getItem('vfh_shift_on_duty') || '';
    const localDispatcher = localStorage.getItem('vfh_dispatcher_id') || localStorage.getItem('vfh_call_taker_id') || '';
    return {
      shiftOnDuty: localShift,
      dispatcher: localDispatcher,
      dispatchDate: '',
      dispatchTime: '',
      incidentNumber: '',
      assignedStation: '',
      assignedVehicle: '',
      selectedVehicleCallSign: '',
      primaryResource: '',
      secondaryResource: '',
      assignedStation2: '',
      assignedVehicle2: '',
      primaryResource2: '',
      secondaryResource2: '',
      assignedStation3: '',
      assignedVehicle3: '',
      assignedStation4: '',
      assignedVehicle4: '',
      primaryResource3: '',
      secondaryResource3: '',
      incidentCategory: '',
      incidentSubCategory: '',
      streetNo: '',
      streetName: '',
      suburb: ''
    };
  });

  useEffect(() => {
    const loadDispatchers = async () => {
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
      setDispatcherOptions(options);
    };
    loadDispatchers();
  }, []);

  useEffect(() => {
    if (!readOnly && !form.dispatcher) {
      const override = localStorage.getItem('vfh_dispatcher_user_override');
      const callTaker = localStorage.getItem('vfh_call_taker_id') || '';
      if (override !== '1' && callTaker) {
        setForm(prev => ({ ...prev, dispatcher: callTaker }));
        try { localStorage.setItem('vfh_dispatcher_id', callTaker); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
      }
    }
  }, [form.dispatcher, readOnly]);

  useEffect(() => {
    const loadStations = async () => {
      let defaultDeptId: number | null = null;
      const { data: deptData } = await supabase
        .from('02_admin_register_fd1_departments')
        .select('id, is_default')
        .eq('is_default', true)
        .limit(1);
      if (Array.isArray(deptData) && deptData.length > 0) {
        defaultDeptId = Number(deptData[0].id);
      }

      let query = supabase
        .from('02_admin_register_fd3_stations')
        .select('id, fire_station_name')
        .order('fire_station_name', { ascending: true });
      if (defaultDeptId) {
        query = query.eq('department_id', defaultDeptId);
      }
      const { data } = await query;
      const rows = Array.isArray(data) ? data : [];
      setStationOptions(rows.map((r: any) => ({ id: String(r.id), name: r.fire_station_name })));
    };
    loadStations();
  }, []);

  useEffect(() => {
    const loadInServiceVehicles = async () => {
      try {
        const today = new Date().toISOString().split('T')[0];
        const { data } = await supabase
          .from('03_ecc_02_duty_roster_01_station_assignments')
          .select('call_sign, vehicle_type, status, station_assignment')
          .eq('assignment_date', today)
          .eq('status', 'In Service')
          .order('call_sign', { ascending: true });
        const rows = Array.isArray(data) ? data : [];
        const deduped = rows.filter((item, idx, arr) => {
          const key = (item.call_sign || '').toString().trim().toUpperCase();
          return arr.findIndex(x => (x.call_sign || '').toString().trim().toUpperCase() === key) === idx;
        });
        setVehicleOptions(deduped.map((r: any) => ({
          value: String(r.call_sign || ''),
          label: `${r.call_sign || ''} ${r.vehicle_type || ''}`.trim(),
          stationName: String(r.station_assignment || '')
        })));
      } catch {
        setVehicleOptions([]);
      }
    };
    loadInServiceVehicles();
  }, []);

  useEffect(() => {
    const carried = localStorage.getItem('vfh_current_incident_number');
    if (carried) {
      setForm(prev => ({ ...prev, incidentNumber: carried }));
    }
  }, []);

  useEffect(() => {
    const persisted = localStorage.getItem('vfh_call_taking_form');
    if (persisted) {
      try {
        const parsed = JSON.parse(persisted);
        if (parsed && parsed.shiftOnDuty) {
          setForm(prev => ({ ...prev, shiftOnDuty: parsed.shiftOnDuty }));
        }
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'shiftOnDuty') localStorage.setItem('vfh_shift_on_duty', value);
    if (name === 'dispatcher') {
      localStorage.setItem('vfh_dispatcher_id', value); // Keeping key for compatibility, storing name
      localStorage.setItem('vfh_dispatcher_user_override', '1');
    }
    setForm(prev => {
      const next = { ...prev, [name]: value } as any;
      const now = getTimeStr();
      if (name === 'assignedStation') next.assignedVehicle = now;
      // Additional rows removed in favor of dynamic list
      return next;
    });
  };

  const addDispatch = () => {
    if (!form.assignedStation || !form.assignedVehicle || !form.selectedVehicleCallSign) return;
    const exists = dispatched.some(d => d.id === form.assignedStation);
    if (exists) return;
    const station = stationOptions.find(s => s.id === form.assignedStation);
    const name = station?.name || form.assignedStation;
    setDispatched(prev => [...prev, { id: form.assignedStation, name, time: form.assignedVehicle, vehicle: form.selectedVehicleCallSign }]);
    setForm(prev => ({ ...prev, assignedStation: '', assignedVehicle: '', selectedVehicleCallSign: '' }));
  };

  const removeDispatch = (id: string) => {
    setDispatched(prev => prev.filter(d => d.id !== id));
  };

  const storageKey = (inc: string) => `vfh_dispatched_stations:${inc}`;
  const storageFormKey = (inc: string) => `vfh_dispatching_form:${inc}`;

  useEffect(() => {
    const inc = form.incidentNumber;
    if (!inc || roleLoading) return;
    let active = true;
    setIsActive(false);
    setActivationError('');

    const activate = async () => {
      try {
        const { data, error } = await supabase
          .from('03_ecc_03_01_Incident_Call_Taking')
          .select('incident_number')
          .eq('incident_number', inc)
          .limit(1);
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error('Invalid call-taking response');
        if (!data.length) {
          if (active) setActivationError('Complete and dispatch the incident from call taking before entering dispatch details.');
          return;
        }
        const saved = readOnly ? null : localStorage.getItem(storageKey(inc));
        const savedForm = readOnly ? null : localStorage.getItem(storageFormKey(inc));
        const parsed = saved ? JSON.parse(saved) : [];
        const parsedForm = savedForm ? JSON.parse(savedForm) : {};
        if (!Array.isArray(parsed) || !parsedForm || typeof parsedForm !== 'object' || Array.isArray(parsedForm)) {
          throw new Error('The saved dispatch draft is invalid.');
        }
        const { data: dispatchRows, error: dispatchError } = await supabase
          .from('03_ecc_03_02_Incident_Call_Dispatching')
          .select('dispatch_date, dispatch_time, dispatcher_name, dispatched_stations')
          .eq('incident_number', inc)
          .limit(1);
        if (dispatchError) throw dispatchError;
        if (!Array.isArray(dispatchRows)) throw new Error('Invalid dispatch response');
        if (!active) return;
        const row = dispatchRows[0];
        const list = row && Array.isArray(row.dispatched_stations) ? row.dispatched_stations.map((x: any) => ({
          id: String(x.station_id ?? x.id ?? ''),
          name: String(x.station_name ?? x.name ?? x.fire_station_name ?? ''),
          time: String(x.dispatched_time ?? x.time ?? x.dispatchedTime ?? ''),
          vehicle: String(x.vehicle_call_sign ?? x.call_sign ?? x.vehicle ?? '')
        })).filter((item: { id: string }) => item.id) : parsed;
        setDispatched(list);
        setForm(prev => ({
          ...prev,
          ...parsedForm,
          incidentNumber: inc,
          dispatchDate: String(row?.dispatch_date || parsedForm.dispatchDate || (readOnly ? '' : getDateStr())),
          dispatchTime: String(row?.dispatch_time || parsedForm.dispatchTime || (readOnly ? '' : getTimeStr())),
          dispatcher: String(row?.dispatcher_name || parsedForm.dispatcher || (readOnly ? '' : prev.dispatcher))
        }));
        setIsActive(true);
      } catch (error) {
        console.error('Failed to activate incident dispatch:', error);
        if (active) setActivationError('Unable to load dispatch details. Please reload the page and try again.');
      }
    };
    void activate();
    return () => { active = false; };
  }, [form.incidentNumber, roleLoading, readOnly]);

  useEffect(() => {
    const inc = form.incidentNumber;
    if (inc && isActive && !readOnly) {
      try {
        localStorage.setItem(storageKey(inc), JSON.stringify(dispatched));
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, [dispatched, form.incidentNumber, isActive, readOnly]);

  useEffect(() => {
    const inc = form.incidentNumber;
    if (inc && isActive && !readOnly) {
      const snapshot = {
        shiftOnDuty: form.shiftOnDuty,
        dispatcher: form.dispatcher,
        dispatchDate: form.dispatchDate,
        dispatchTime: form.dispatchTime,
        assignedStation: form.assignedStation,
        assignedVehicle: form.assignedVehicle,
        selectedVehicleCallSign: form.selectedVehicleCallSign,
        assignedStation2: form.assignedStation2,
        assignedVehicle2: form.assignedVehicle2,
        assignedStation3: form.assignedStation3,
        assignedVehicle3: form.assignedVehicle3,
        assignedStation4: form.assignedStation4,
        assignedVehicle4: form.assignedVehicle4,
        primaryResource: form.primaryResource,
        secondaryResource: form.secondaryResource,
        primaryResource2: form.primaryResource2,
        secondaryResource2: form.secondaryResource2,
        primaryResource3: form.primaryResource3,
        secondaryResource3: form.secondaryResource3,
        incidentCategory: form.incidentCategory,
        incidentSubCategory: form.incidentSubCategory,
        streetNo: form.streetNo,
        streetName: form.streetName,
        suburb: form.suburb
      };
      try {
        localStorage.setItem(storageFormKey(inc), JSON.stringify(snapshot));
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  }, [form, isActive, readOnly]);

  const getDateStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getTimeStr = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  

  

  const onDispatch = async () => {
    if (readOnly) return;
    const dispatchedStations = dispatched.map(d => ({ station_id: d.id, station_name: d.name, dispatched_time: d.time, vehicle_call_sign: (d as any).vehicle || null }));
    const directPayload: any = {
      incident_number: form.incidentNumber,
      dispatch_date: form.dispatchDate,
      dispatch_time: form.dispatchTime,
      dispatcher_name: form.dispatcher || null,
      dispatched_stations: dispatchedStations
    };
    try {
      const { error } = await supabase.functions.invoke('call-dispatching-crud', { body: { action: 'upsert', ...directPayload } });
      if (error) {
        alert(`Failed to save dispatching: ${error.message}`);
        return;
      }
      const inc = form.incidentNumber || '';
      if (inc) {
        localStorage.setItem('vfh_current_incident_number', inc);
        try { localStorage.setItem(storageKey(inc), JSON.stringify(dispatched)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
        try {
          const snapshot = {
            shiftOnDuty: form.shiftOnDuty,
            dispatcher: form.dispatcher,
            dispatchDate: form.dispatchDate,
            dispatchTime: form.dispatchTime
          };
          localStorage.setItem(storageFormKey(inc), JSON.stringify(snapshot));
        } catch { /* Best-effort operation; errors are intentionally ignored. */ }
      }
      alert('Dispatching saved');
      navigate('/control/emergency-incident-logging/resources');
    } catch (e: any) {
      alert(`Unexpected error saving dispatching: ${e?.message || e}`);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="dispatching-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={form.incidentNumber}>
                <Title id="dispatching-title">Incident Call Dispatching</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              
              <Paragraph>
                Coordinate and record dispatch actions for emergency incidents, including resource assignment, timing, and category classification. Dispatch fields activate when an incident is dispatched from call taking.
              </Paragraph>
              

            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Incident Call Dispatching" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {activationError && <p role="alert" style={{ color: '#dc3545' }}>{activationError}</p>}
            {!form.incidentNumber && <p>Select and dispatch an incident from call taking to activate this form.</p>}
            {readOnly && <p role="status">This account has read-only access to dispatch information.</p>}

          <DispatchLayout>
            <div aria-label="Dispatch fields">
              <FormSectionTitle>Dispatch Details</FormSectionTitle>
              <FormField>
                <Label htmlFor="dispatcher" className="required">Dispatcher</Label>
                <FormSelect id="dispatcher" name="dispatcher" value={form.dispatcher} onChange={handleChange} required disabled={!isActive || readOnly}>
                  <option value="">Select Dispatcher...</option>
                  {dispatcherOptions.map(opt => (
                    <option key={opt.staff_id} value={opt.full_name}>{opt.full_name}</option>
                  ))}
                </FormSelect>
              </FormField>
              <FormField>
                <Label htmlFor="assignedStation" className="required">Responding Fire Stations</Label>
                <FormSelect id="assignedStation" name="assignedStation" value={form.assignedStation} onChange={handleChange} disabled={!isActive || readOnly} required>
                  <option value="">Select a fire station...</option>
                  {stationOptions.map(st => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </FormSelect>
              </FormField>
              <FormField>
                <Label htmlFor="selectedVehicleCallSign" className="required">Dispatched Vehicle</Label>
                <FormSelect id="selectedVehicleCallSign" name="selectedVehicleCallSign" value={form.selectedVehicleCallSign} onChange={handleChange} disabled={!isActive || readOnly} required>
                  <option value="">Select a vehicle...</option>
                  {(() => {
                    const selectedStation = stationOptions.find(s => s.id === form.assignedStation)?.name || '';
                    const norm = (s: string) => s.toString().trim().toLowerCase();
                    return vehicleOptions
                      .filter(v => !selectedStation || norm(v.stationName) === norm(selectedStation))
                      .map(v => (
                        <option key={v.value} value={v.value}>{v.label}</option>
                      ));
                  })()}
                </FormSelect>
              </FormField>
              <FormField>
                <Label htmlFor="assignedVehicle" style={{ whiteSpace: 'nowrap' }}>Dispatched Time</Label>
                <FormInput id="assignedVehicle" name="assignedVehicle" value={form.assignedVehicle} onChange={handleChange} disabled={!isActive} readOnly placeholder="hh:mm" />
              </FormField>
              {!readOnly && <FormButton type="button" onClick={addDispatch} disabled={!isActive || !form.assignedStation || !form.assignedVehicle || !form.selectedVehicleCallSign}>Add Dispatch</FormButton>}
            </div>

            <Section aria-labelledby="dispatched-stations-title">
              <FormSectionTitle as="h3" id="dispatched-stations-title">Dispatched Stations</FormSectionTitle>
              {dispatched.length === 0 ? (
                <p style={{ color: '#666' }}>No stations dispatched yet.</p>
              ) : (
                <ul style={{ display: 'grid', gap: '12px', padding: 0, margin: 0 }}>
                  {dispatched.map(d => (
                    <li
                      key={d.id}
                      style={{
                        listStyle: 'none',
                        padding: '8px',
                        border: '1px solid #eee',
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px'
                      }}
                    >
                      {!readOnly && <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeDispatch(d.id)} disabled={!isActive}>Remove</FormButton>}
                      <div>
                        <div style={{ fontWeight: 600 }}>{d.name}</div>
                        <div style={{ color: '#555' }}>
                          {(d as any).vehicle ? `Vehicle: ${(d as any).vehicle}` : ''}
                          {((d as any).vehicle && d.time) ? ' — ' : ''}
                          {d.time ? `Dispatched at ${d.time}` : ''}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </DispatchLayout>
          <FormActions>
            {readOnly ? <FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/resources')}>View Responding Resources</FormButton> :
              <FormButton type="button" onClick={onDispatch} disabled={!isActive || dispatched.length === 0}>Proceed to Responding Resources</FormButton>}
          </FormActions>
          </FormPanel>
        </div>
      </Section>
    </MainContent>
  );
};
