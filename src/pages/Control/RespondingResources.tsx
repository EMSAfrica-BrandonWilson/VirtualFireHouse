import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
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

const ResourceLayout = styled(FormGrid)`
  select { box-sizing: border-box; }
`;

type RespondingVehicle = { station_id: string; station_name: string; vehicle_value: string; vehicle_label: string; time?: string };
class InvalidRespondingResources extends Error {}

const GuestRespondingVehicles: React.FC<{ incidentNumber: string }> = ({ incidentNumber }) => {
  const [result, setResult] = useState<{ incidentNumber: string; vehicles: RespondingVehicle[]; error: string | null } | null>(null);

  useEffect(() => {
    if (!incidentNumber) return;
    let active = true;
    setResult(null);
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_03_Responding_Resources')
        .select('responding_vehicles').eq('incident_number', incidentNumber).maybeSingle();
      if (error) throw error;
      if (!data) return [];
      if (!Array.isArray(data.responding_vehicles) || data.responding_vehicles.some((item: unknown) => {
        if (!item || typeof item !== 'object') return true;
        const record = item as Record<string, unknown>;
        return typeof record.station_id !== 'string' || typeof record.station_name !== 'string'
          || typeof record.vehicle_value !== 'string' || typeof record.vehicle_label !== 'string'
          || (record.time !== undefined && typeof record.time !== 'string');
      })) throw new InvalidRespondingResources('Responding resource records have an unexpected format.');
      return data.responding_vehicles as RespondingVehicle[];
    };
    load().then(vehicles => { if (active) setResult({ incidentNumber, vehicles, error: null }); }).catch((error: unknown) => {
      console.error('Failed to load responding resources:', error);
      if (active) setResult({ incidentNumber, vehicles: [], error: error instanceof InvalidRespondingResources
        ? 'Saved responding resources have an unexpected format.'
        : 'Unable to load responding resources. Please try again later.' });
    });
    return () => { active = false; };
  }, [incidentNumber]);

  if (!incidentNumber) return <p>Select an incident to view responding resources.</p>;
  if (!result || result.incidentNumber !== incidentNumber) return <p role="status">Loading responding resources...</p>;
  if (result.error) return <p role="alert">{result.error}</p>;
  return <RespondingVehicles vehicles={result.vehicles} />;
};

const RespondingVehicles: React.FC<{ vehicles: RespondingVehicle[]; onRemove?: (value: string) => void; active?: boolean }> = ({ vehicles, onRemove, active }) => (
  vehicles.length === 0 ? <p style={{ color: '#666' }}>No responding vehicles added yet.</p> :
    <ul style={{ display: 'grid', gap: '12px', padding: 0, margin: 0 }}>
      {vehicles.map(rv => (
        <li key={rv.vehicle_value} style={{ listStyle: 'none', padding: '8px', border: '1px solid #eee', borderRadius: '6px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          {onRemove && <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => onRemove(rv.vehicle_value)} disabled={!active}>Remove</FormButton>}
          <div>
            <div style={{ fontWeight: 600 }}>{rv.vehicle_label}</div>
            <div style={{ color: '#555' }}>{rv.station_name ? `From ${rv.station_name}` : ''}{rv.station_name && rv.time ? ' \u2014 ' : ''}{rv.time ? `At ${rv.time}` : ''}</div>
          </div>
        </li>
      ))}
    </ul>
);

export const RespondingResources: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('responding-resources', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, roleLoading, roleError);
  const [isActive, setIsActive] = useState(false);
  const [activationError, setActivationError] = useState('');
  const [stationOptions, setStationOptions] = useState<{ id: string; name: string }[]>([]);
  const [vehicleOptions, setVehicleOptions] = useState<{ value: string; label: string; station: string }[]>([]);
  const [responding, setResponding] = useState<{ station_id: string; station_name: string; vehicle_value: string; vehicle_label: string; time?: string }[]>([]);

  const [form, setForm] = useState(() => ({
    incidentNumber: localStorage.getItem('vfh_current_incident_number') || '',
    assignedStation: '',
    assignedVehicle: '',
    primaryResource: '',
    secondaryResource: '',
    assignedStation2: '',
    assignedVehicle2: '',
    primaryResource2: '',
    secondaryResource2: '',
    assignedStation3: '',
    assignedVehicle3: '',
    primaryResource3: '',
    secondaryResource3: ''
  }));

  
  const filteredVehicleOptions = React.useMemo(() => {
    const selectedStation = stationOptions.find(s => s.id === form.assignedStation)?.name || '';
    if (!selectedStation) return vehicleOptions;
    const key = selectedStation.toString().trim().toLowerCase();
    return vehicleOptions.filter(v => (v.station || '').toString().trim().toLowerCase() === key);
  }, [vehicleOptions, stationOptions, form.assignedStation]);

  const storageVehiclesKey = (inc: string) => `vfh_responding_vehicles:${inc}`;

  const getTimeStr = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  useEffect(() => {
    const inc = form.incidentNumber;
    let current = true;
    setIsActive(false);
    setActivationError('');
    setStationOptions([]);
    if (!inc) return () => { current = false; };

    const loadDispatchedStations = async () => {
      try {
        const { data, error } = await supabase
          .from('03_ecc_03_02_Incident_Call_Dispatching')
          .select('dispatched_stations')
          .eq('incident_number', inc)
          .limit(1);
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error('Invalid dispatch response');
        if (!data.length) {
          if (current) setActivationError('Save the incident dispatch before assigning responding resources.');
          return;
        }
        const saved = readOnly ? null : localStorage.getItem(`vfh_dispatched_stations:${inc}`);
        const list = saved ? JSON.parse(saved) : data[0].dispatched_stations;
        if (!Array.isArray(list)) throw new Error('Invalid dispatched stations');
        const options = list.map((item: any) => ({
          id: String(item.station_id || item.id || ''),
          name: String(item.station_name || item.name || '')
        })).filter(option => option.id && option.name);
        if (current) {
          setStationOptions(options);
          setIsActive(true);
        }
      } catch (error) {
        console.error('Failed to activate responding resources:', error);
        if (current) setActivationError('Unable to load dispatch details. Please reload the page and try again.');
      }
    };
    void loadDispatchedStations();
    return () => { current = false; };
  }, [form.incidentNumber, readOnly]);

  useEffect(() => {
    if (readOnly) return;
    const inc = localStorage.getItem('vfh_current_incident_number') || form.incidentNumber || '';
    if (!inc) return;
    try {
      const saved = localStorage.getItem(storageVehiclesKey(inc));
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setResponding(parsed);
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [form.incidentNumber, readOnly]);

  useEffect(() => {
    if (readOnly) return;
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
          station: String(r.station_assignment || '')
        })));
      } catch {
        setVehicleOptions([]);
      }
    };
    loadInServiceVehicles();
  }, [readOnly]);

  useEffect(() => {
    const carried = localStorage.getItem('vfh_current_incident_number');
    if (carried) setForm(prev => ({ ...prev, incidentNumber: carried }));
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (readOnly) return;
    const { name, value } = e.target;
    setForm(prev => {
      const next = { ...prev, [name]: value } as any;
      if (name === 'assignedStation') next.assignedVehicle = '';
      return next;
    });
  };

  const getSelectedStationIds = (): Set<string> => {
    return new Set([
      form.assignedStation,
      form.assignedStation2,
      form.assignedStation3
    ].filter(Boolean) as string[]);
  };

  const getSelectedVehicleValues = (): Set<string> => {
    const existing = responding.map(r => r.vehicle_value);
    return new Set([form.assignedVehicle, ...existing].filter(Boolean) as string[]);
  };

  const addRespondingVehicle = () => {
    if (readOnly) return;
    const inc = localStorage.getItem('vfh_current_incident_number') || form.incidentNumber || '';
    if (!inc || !form.assignedStation || !form.assignedVehicle) return;
    const station = stationOptions.find(s => s.id === form.assignedStation);
    const vehicle = vehicleOptions.find(v => v.value === form.assignedVehicle);
    if (!station || !vehicle) return;
    const exists = responding.some(r => r.vehicle_value === vehicle.value);
    if (exists) return;
    const entry = {
      station_id: station.id,
      station_name: station.name,
      vehicle_value: vehicle.value,
      vehicle_label: vehicle.label,
      time: getTimeStr()
    };
    const next = [...responding, entry];
    setResponding(next);
    try { localStorage.setItem(storageVehiclesKey(inc), JSON.stringify(next)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    setForm(prev => ({ ...prev, assignedVehicle: '' }));
  };

  const removeRespondingVehicle = (vehicleValue: string) => {
    if (readOnly) return;
    const inc = localStorage.getItem('vfh_current_incident_number') || form.incidentNumber || '';
    const next = responding.filter(r => r.vehicle_value !== vehicleValue);
    setResponding(next);
    if (inc) {
      try { localStorage.setItem(storageVehiclesKey(inc), JSON.stringify(next)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  };

  const onDispatch = async () => {
    if (readOnly) return;
    const inc = localStorage.getItem('vfh_current_incident_number') || form.incidentNumber || '';
    if (!inc || responding.length === 0) return;
    const payload = {
      incident_number: inc,
      responding_vehicles: responding
    } as any;
    try {
      const { error } = await supabase
        .from('03_ecc_03_03_Responding_Resources')
        .upsert([payload], { onConflict: 'incident_number' });
      if (error) {
        alert(`Failed to save responding resources: ${error.message}`);
        return;
      }
      navigate('/control/emergency-incident-logging/narrative');
    } catch (e: any) {
      alert(`Unexpected error saving resources: ${e?.message || e}`);
    }
  };

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="resources-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={form.incidentNumber}>
                <Title id="resources-title">Responding Resources</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              
              <Paragraph>
                Allocate responding stations and vehicles for the active incident. Resource fields activate after the incident dispatch is saved.
              </Paragraph>


            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Responding Resources" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {readOnly && <p role="status">This account has read-only access to responding resources.</p>}
            {activationError && <p role="alert" style={{ color: '#dc3545' }}>{activationError}</p>}
            {!form.incidentNumber && <p>Select and dispatch an incident before assigning responding resources.</p>}
            <ResourceLayout>
              {!readOnly && <div aria-label="Resource fields">
                <FormSectionTitle>Resource Details</FormSectionTitle>
                <FormField>
                <FormLabel htmlFor="assignedStation">Responding Fire Station/s</FormLabel>
                <FormSelect id="assignedStation" name="assignedStation" value={form.assignedStation} onChange={handleChange} disabled={!isActive}>
                  <option value="">Select a fire station...</option>
                  {stationOptions.map(st => {
                    const selected = getSelectedStationIds();
                    const isDisabled = selected.has(st.id) && form.assignedStation !== st.id;
                    return (
                      <option key={st.id} value={st.id} disabled={isDisabled}>{st.name}</option>
                    );
                  })}
                </FormSelect>
                </FormField>
                <FormField>
                <FormLabel htmlFor="assignedVehicle">Responding Fire Vehicle/s</FormLabel>
                <FormSelect id="assignedVehicle" name="assignedVehicle" value={form.assignedVehicle} onChange={handleChange} disabled={!isActive}>
                  <option value="">Select vehicle...</option>
                  {filteredVehicleOptions.map(v => {
                    const selected = getSelectedVehicleValues();
                    const isDisabled = selected.has(v.value) && form.assignedVehicle !== v.value;
                    return (
                      <option key={v.value} value={v.value} disabled={isDisabled}>{v.label}</option>
                    );
                  })}
                </FormSelect>
                </FormField>
                <FormButton type="button" onClick={addRespondingVehicle} disabled={!isActive || !form.assignedStation || !form.assignedVehicle}>Add Responding Vehicle</FormButton>
              </div>}

            <Section aria-labelledby="responding-vehicles-title">
              <FormSectionTitle as="h3" id="responding-vehicles-title">Responding Vehicles</FormSectionTitle>
              {readOnly ? (role === 'guest' && !roleLoading && !roleError ? <GuestRespondingVehicles incidentNumber={form.incidentNumber} /> : null) :
                <RespondingVehicles vehicles={responding} onRemove={removeRespondingVehicle} active={isActive} />}
            </Section>
            </ResourceLayout>
            <FormActions>
              {readOnly ? <FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/narrative')}>View Incident Narrative</FormButton> :
                <FormButton type="button" onClick={onDispatch} disabled={!isActive || responding.length === 0}>Save &amp; Continue to Incident Narrative</FormButton>}
            </FormActions>
          </FormPanel>
        </div>
      </Section>
    </MainContent>
  );
};
