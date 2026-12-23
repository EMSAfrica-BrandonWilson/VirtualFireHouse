import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { supabase } from '../../lib/supabase';

const MainContent = styled.main`
  margin: 10px;
  font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif;
  font-size: 112.5%;
`;
const Section = styled.section` margin-bottom: 2rem;`;
const FlexRow = styled.div`
  display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px;
  @media (max-width: 768px) { flex-direction: column; }
`;
const Column = styled.div<{ $width?: string }>`
  width: ${p => p.$width || '48%'}; vertical-align: top; text-align: left;
  @media (max-width: 768px) { width: 100% !important; }
`;
const ImageColumn = styled.div`
  width: 240px; display: flex; justify-content: center; align-items: flex-start;
  @media (max-width: 768px) { width: 100% !important; justify-content: center; margin-top: 20px; }
`;
const Title = styled.h1` font-size: 2.2rem; color: #FF9900; font-weight: bold; margin-bottom: 10px;`;
const Divider = styled.hr` width: 100%; border: 5px solid #FF9900; border-radius: 3px; margin: 15px 0;`;
const Paragraph = styled.p` font-size: 125%; letter-spacing: 1.25px; line-height: 25px; text-align: justify; margin-bottom: 15px;`;
const HeaderImage = styled.img` width: 224px; height: auto; max-width: 224px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.1);`;
const ImagePlaceholder = styled.div` width: 224px; height: 160px; background: #f5f5f5; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #666; box-shadow: 0 2px 8px rgba(0,0,0,.1);`;
const RouteLayout = styled(FormGrid)`
  input { box-sizing: border-box; }
`;
const DirectionsList = styled.ol`
  margin: 0;
  padding-left: 18px;
  line-height: 1.6;
`;
const DirectionsItem = styled.li`
  margin-bottom: 6px;
`;
const ModalOverlay = styled.div<{ $open: boolean }>`
  display: ${p => p.$open ? 'flex' : 'none'};
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,.7);
  z-index: 4000;
  align-items: center;
  justify-content: center;
`;
const ModalCard = styled.div`
  width: 520px;
  max-width: 92vw;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 6px 18px rgba(0,0,0,.25);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;
const ModalTitle = styled.h3`
  margin: 0;
  font-size: 1.1rem;
  color: #dc3545;
`;
const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`;
const SavedRoutesContainer = styled.div`
  margin-top: 16px;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 12px;
  background: #fafafa;
`;
const SavedRoutesList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
const SavedRouteItem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 6px;
  padding: 8px;
  border-radius: 6px;
  background: #fff;
  border: 1px solid #eee;
`;
const SuggestionList = styled.div`
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0,0,0,.12);
  margin-top: 6px;
  z-index: 2000;
  max-height: 240px;
  overflow: auto;
`;
const SuggestionItem = styled.button`
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  background: transparent;
  border: 0;
  cursor: pointer;
  font-size: 13px;
  color: #333;
  &:hover { background: #f2f8fc; }
`;

const SecondaryButton = styled.button`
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
`;

type SavedRoute = { id: string | number; address_from: string | null; address_to: string | null; directions: { text: string; distance: string; duration: string }[] | null; route_distance: string | null; route_duration: string | null; created_at: string; is_favorite: boolean | null };
const isSavedRoute = (value: unknown): value is SavedRoute => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (typeof row.id === 'number' || typeof row.id === 'string') && (row.address_from === null || typeof row.address_from === 'string') && (row.address_to === null || typeof row.address_to === 'string')
    && typeof row.created_at === 'string' && (row.route_distance === null || typeof row.route_distance === 'string')
    && (row.route_duration === null || typeof row.route_duration === 'string') && (row.is_favorite === null || typeof row.is_favorite === 'boolean')
    && (row.directions === null || (Array.isArray(row.directions) && row.directions.every((item: unknown) => {
      if (!item || typeof item !== 'object') return false;
      const step = item as Record<string, unknown>;
      return typeof step.text === 'string' && typeof step.distance === 'string' && typeof step.duration === 'string';
    })));
};

const GuestRouteFinder: React.FC<{ canRead: boolean; incidentNumber: string }> = ({ canRead, incidentNumber }) => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-route-finder', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [result, setResult] = useState<{ routes: SavedRoute[]; error: boolean } | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [directions, setDirections] = useState<{ text: string; distance: string; duration: string }[]>([]);
  const [summary, setSummary] = useState('');
  const [routeError, setRouteError] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState<'from' | 'to' | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const request = React.useRef<AbortController | null>(null);
  useEffect(() => () => { request.current?.abort(); }, []);
  useEffect(() => {
    if (!canRead || !incidentNumber) return;
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_09_Incident_Route_Finder')
        .select('id,address_from,address_to,directions,route_distance,route_duration,created_at,is_favorite')
        .eq('incident_number', incidentNumber).order('created_at', { ascending: false });
      if (error) throw error;
      const rows: unknown = data;
      if (!Array.isArray(rows) || !rows.every(isSavedRoute)) throw new Error('Invalid saved routes');
      return rows as SavedRoute[];
    };
    load().then(routes => { if (active) setResult({ routes, error: false }); }).catch((error: unknown) => {
      console.error('Failed to load saved routes:', error);
      if (active) setResult({ routes: [], error: true });
    });
    return () => { active = false; };
  }, [canRead, incidentNumber]);
  useEffect(() => {
    const text = focused === 'from' ? from : focused === 'to' ? to : '';
    if (!focused || text.trim().length < 3) { setSuggestions([]); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(text.trim())}&limit=7&countrycodes=za&addressdetails=1`, { headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!response.ok) throw new Error('Address lookup failed');
        const data = await response.json();
        if (!controller.signal.aborted) setSuggestions(Array.isArray(data) ? data.map(item => item.display_name).filter((name: unknown): name is string => typeof name === 'string') : []);
      } catch { if (!controller.signal.aborted) setSuggestions([]); }
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [focused, from, to]);
  const findRoute = async () => {
    if (!from.trim() || !to.trim()) { setRouteError('Please enter both addresses'); return; }
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setRouteError(''); setDirections([]); setSummary('');
    try {
      const geocode = async (address: string) => {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`, { headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!response.ok) throw new Error('Address lookup failed');
        const data = await response.json();
        if (!Array.isArray(data) || !data.length) throw new Error('Address not found');
        const lat = Number(data[0].lat), lon = Number(data[0].lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Invalid address location');
        return { lat, lon };
      };
      const [origin, destination] = await Promise.all([geocode(from), geocode(to)]);
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false&alternatives=false&steps=true`, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error('Route lookup failed');
      const json = await response.json();
      const route = json?.routes?.[0];
      if (json?.code !== 'Ok' || !route || !Array.isArray(route.legs?.[0]?.steps)) throw new Error('Route not found');
      const distance = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)} km` : `${Math.round(n)} m`;
      const duration = (n: number) => { const minutes = Math.round(n / 60); return minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `${minutes} min`; };
      const actions: Record<string, string> = { depart: 'Start', arrive: 'Arrive at destination', turn: 'Turn', merge: 'Merge', 'on ramp': 'Take ramp', 'off ramp': 'Exit ramp', fork: 'Keep', roundabout: 'Enter roundabout', rotary: 'Enter rotary', 'end of road': 'Turn at end of road', continue: 'Continue', 'new name': 'Continue onto' };
      const items = route.legs[0].steps.map((step: any) => ({ text: `${actions[step.maneuver?.type] || 'Continue'}${step.maneuver?.modifier ? ` ${String(step.maneuver.modifier).replace('_', ' ')}` : ''}${step.name ? ` onto ${step.name}` : ''}`, distance: distance(step.distance || 0), duration: duration(step.duration || 0) }));
      if (!controller.signal.aborted) { setDirections(items); setSummary(`${distance(route.distance || 0)} · ${duration(route.duration || 0)}`); }
    } catch (error) {
      if (!controller.signal.aborted) setRouteError(error instanceof Error ? error.message : 'Unable to load directions.');
    } finally { if (!controller.signal.aborted) setBusy(false); }
  };
  const selectRoute = (route: SavedRoute) => {
    request.current?.abort(); setBusy(false); setRouteError(''); setFrom(route.address_from || ''); setTo(route.address_to || '');
    setDirections(route.directions || []); setSummary(`${route.route_distance || ''} · ${route.route_duration || ''}`);
  };
  return <MainContent aria-label="Main content"><Section aria-labelledby="route-finder-title"><FlexRow><Column style={{ flex: '1', minWidth: '0' }}><IncidentTitleRow incidentNumber={incidentNumber}><Title id="route-finder-title">Incident Route Finder</Title></IncidentTitleRow><Divider aria-hidden="true" /><Paragraph>View saved routes or find directions without saving them.</Paragraph></Column><ImageColumn>{imageLoading ? <ImagePlaceholder>Loading image...</ImagePlaceholder> : imageUrl ? <HeaderImage src={imageUrl} alt="Incident Route Finder" /> : <ImagePlaceholder>No image available</ImagePlaceholder>}</ImageColumn></FlexRow>
    <FormPanel><p role="status">This account has read-only access to incident routes.</p>
      {canRead && <><RouteLayout><div><FormSectionTitle>Route Details</FormSectionTitle>{(['from', 'to'] as const).map(field => <FormField key={field} style={{ position: 'relative' }}><FormLabel htmlFor={`guest-${field}-address`}>Address {field === 'from' ? 'From' : 'To'}</FormLabel><FormInput id={`guest-${field}-address`} value={field === 'from' ? from : to} onChange={event => field === 'from' ? setFrom(event.target.value) : setTo(event.target.value)} onFocus={() => setFocused(field)} onBlur={() => setFocused(null)} />{focused === field && suggestions.length > 0 && <SuggestionList>{suggestions.map((label, index) => <SuggestionItem key={`${label}-${index}`} type="button" onMouseDown={event => { event.preventDefault(); if (field === 'from') setFrom(label); else setTo(label); setFocused(null); setSuggestions([]); }}>{label}</SuggestionItem>)}</SuggestionList>}</FormField>)}<FormButton type="button" disabled={busy} onClick={findRoute}>Find Quickest Route</FormButton></div>
      <section><FormSectionTitle>Turn-by-Turn Directions</FormSectionTitle>{busy && <p role="status">Loading directions...</p>}{routeError && <p role="alert">{routeError}</p>}{!busy && !routeError && <>{summary && <p>Total: {summary}</p>}{directions.length ? <DirectionsList>{directions.map((step, index) => <DirectionsItem key={index}>{step.text} ({step.distance}, {step.duration})</DirectionsItem>)}</DirectionsList> : <p>No directions to display</p>}</>}</section></RouteLayout>
      <SavedRoutesContainer><FormSectionTitle>Saved Routes for This Incident</FormSectionTitle>{!incidentNumber ? <p>Select an incident to view saved routes.</p> : !result ? <p role="status">Loading saved routes...</p> : result.error ? <p role="alert">Unable to load saved routes. Please try again later.</p> : result.routes.length ? <SavedRoutesList>{result.routes.map(route => <SavedRouteItem key={route.id}><div><strong>{route.address_from}</strong> to <strong>{route.address_to}</strong><div>{route.route_distance} · {route.route_duration} {route.is_favorite && '★ Favorite'}</div></div><SecondaryButton type="button" onClick={() => selectRoute(route)}>Load</SecondaryButton></SavedRouteItem>)}</SavedRoutesList> : <p>No saved routes</p>}</SavedRoutesContainer></>}
      <FormActions><FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/weather')}>View Weather Information</FormButton></FormActions>
    </FormPanel></Section></MainContent>;
};

export const IncidentRouteFinder: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-route-finder', '/images/ControlRoom.png');
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, roleLoading, roleError);
  const canRead = role === 'guest' && !roleLoading && !roleError;
  const readOnlyRef = React.useRef(readOnly);
  const roleEpoch = React.useRef(0);
  if (readOnlyRef.current !== readOnly) roleEpoch.current += 1;
  readOnlyRef.current = readOnly;
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [fromAddress, setFromAddress] = useState('');
  const [originNotice, setOriginNotice] = useState('');
  const fromAddressEdited = React.useRef(false);
  const originInitialized = React.useRef(false);
  const [toAddress, setToAddress] = useState('');
  const [directions, setDirections] = useState<{ text: string; distance: string; duration: string }[]>([]);
  const [routeSummary, setRouteSummary] = useState<{ distance: string; duration: string } | null>(null);
  const [dirLoading, setDirLoading] = useState(false);
  const [dirError, setDirError] = useState<string | null>(null);
  const [fromSuggestions, setFromSuggestions] = useState<{ label: string }[]>([]);
  const [toSuggestions, setToSuggestions] = useState<{ label: string }[]>([]);
  const [_autoLoading, setAutoLoading] = useState(false);
  const fromDebounceRef = React.useRef<number | null>(null);
  const toDebounceRef = React.useRef<number | null>(null);
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState<any[]>([]);
  const [savedRoutesLoading, setSavedRoutesLoading] = useState(false);
  const [savedRoutesError, setSavedRoutesError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [localFavs, setLocalFavs] = useState<Record<string, boolean>>({});
  const [updatingRouteId, setUpdatingRouteId] = useState<string | null>(null);
  const [deletingRouteId, setDeletingRouteId] = useState<string | null>(null);
  const navigate = useNavigate();
  const storageKey = (inc: string) => `vfh_route_directions_${inc}`;
  const formatDistance = (m: number) => {
    if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
    return `${Math.round(m)} m`;
  };
  const formatDuration = (s: number) => {
    const mins = Math.round(s / 60);
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m ? `${h} h ${m} min` : `${h} h`;
    }
    return `${mins} min`;
  };
  const actionText = (type?: string, modifier?: string) => {
    const mod = modifier ? modifier.replace('_', ' ') : '';
    switch (type) {
      case 'depart': return 'Start';
      case 'arrive': return 'Arrive at destination';
      case 'turn': return `Turn ${mod}`.trim();
      case 'merge': return 'Merge';
      case 'on ramp': return 'Take ramp';
      case 'off ramp': return 'Exit ramp';
      case 'fork': return `Keep ${mod}`.trim();
      case 'roundabout': return 'Enter roundabout';
      case 'rotary': return 'Enter rotary';
      case 'end of road': return `Turn ${mod} at end of road`.trim();
      case 'continue': return 'Continue';
      case 'new name': return 'Continue onto';
      default: return 'Continue';
    }
  };
  const fetchTurnByTurn = async (from: string, to: string) => {
    if (readOnlyRef.current) return;
    const epoch = roleEpoch.current;
    try {
      setDirLoading(true);
      setDirError(null);
      setDirections([]);
      setRouteSummary(null);
      const geocode = async (q: string) => {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`, { headers: { Accept: 'application/json' } });
        const data = await res.json();
        if (!Array.isArray(data) || data.length === 0) throw new Error('Address not found');
        const item = data[0];
        return { lat: parseFloat(item.lat), lon: parseFloat(item.lon) };
      };
      const [fromPt, toPt] = await Promise.all([geocode(from), geocode(to)]);
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${fromPt.lon},${fromPt.lat};${toPt.lon},${toPt.lat}?overview=false&alternatives=false&steps=true`;
      const rRes = await fetch(routeUrl, { headers: { Accept: 'application/json' } });
      const rJson = await rRes.json();
      if (rJson.code !== 'Ok' || !rJson.routes || rJson.routes.length === 0) throw new Error('Route not found');
      const route = rJson.routes[0];
      const leg = route.legs?.[0];
      const steps = Array.isArray(leg?.steps) ? leg.steps : [];
      const items = steps.map((st: any) => {
        const act = actionText(st.maneuver?.type, st.maneuver?.modifier);
        const road = st.name ? ` onto ${st.name}` : '';
        return {
          text: `${act}${road}`.trim(),
          distance: formatDistance(st.distance || 0),
          duration: formatDuration(st.duration || 0)
        };
      });
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      setDirections(items);
      setRouteSummary({ distance: formatDistance(route.distance || 0), duration: formatDuration(route.duration || 0) });
      try {
        const inc = incidentNumber || '';
        if (inc) {
          const payload = { fromAddress: from, toAddress: to, directions: items, routeSummary: { distance: formatDistance(route.distance || 0), duration: formatDuration(route.duration || 0) } };
          localStorage.setItem(storageKey(inc), JSON.stringify(payload));
        }
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
      try {
        const inc = incidentNumber || '';
        if (inc && !readOnlyRef.current) {
          const dbPayload: any = {
            incident_number: inc,
            address_from: from,
            address_to: to,
            directions: items,
            route_distance: formatDistance(route.distance || 0),
            route_duration: formatDuration(route.duration || 0)
          };
          await supabase
            .from('03_ecc_03_09_Incident_Route_Finder')
            .insert([dbPayload]);
        }
      } catch (e) {
        // Non-fatal: keep UI state even if DB insert fails
        console.warn('Failed to save route directions to database:', (e as any)?.message || e);
      }
    } catch (e: any) {
      setDirError(e?.message || 'Failed to load directions');
    } finally {
      setDirLoading(false);
    }
  };
  const fetchAddressSuggestions = async (q: string) => {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=7&countrycodes=za&addressdetails=1`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.map((it: any) => ({ label: it.display_name as string }));
  };
  useEffect(() => {
    if (fromDebounceRef.current) window.clearTimeout(fromDebounceRef.current);
    if (readOnly) return;
    if (!fromFocused || !fromAddress || fromAddress.trim().length < 3) {
      setFromSuggestions([]);
      return;
    }
    const epoch = roleEpoch.current;
    fromDebounceRef.current = window.setTimeout(async () => {
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      try {
        setAutoLoading(true);
        const items = await fetchAddressSuggestions(fromAddress.trim());
        if (!readOnlyRef.current && epoch === roleEpoch.current) setFromSuggestions(items);
      } catch {
        if (!readOnlyRef.current && epoch === roleEpoch.current) setFromSuggestions([]);
      } finally {
        setAutoLoading(false);
      }
    }, 250);
    return () => {
      if (fromDebounceRef.current) window.clearTimeout(fromDebounceRef.current);
    };
  }, [fromAddress, fromFocused, readOnly]);
  useEffect(() => {
    if (toDebounceRef.current) window.clearTimeout(toDebounceRef.current);
    if (readOnly) return;
    if (!toFocused || !toAddress || toAddress.trim().length < 3) {
      setToSuggestions([]);
      return;
    }
    const epoch = roleEpoch.current;
    toDebounceRef.current = window.setTimeout(async () => {
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      try {
        setAutoLoading(true);
        const items = await fetchAddressSuggestions(toAddress.trim());
        if (!readOnlyRef.current && epoch === roleEpoch.current) setToSuggestions(items);
      } catch {
        if (!readOnlyRef.current && epoch === roleEpoch.current) setToSuggestions([]);
      } finally {
        setAutoLoading(false);
      }
    }, 250);
    return () => {
      if (toDebounceRef.current) window.clearTimeout(toDebounceRef.current);
    };
  }, [toAddress, toFocused, readOnly]);
  const selectFromSuggestion = (label: string) => {
    fromAddressEdited.current = true;
    setFromAddress(label);
    setOriginNotice('');
    setFromSuggestions([]);
  };
  const selectToSuggestion = (label: string) => {
    setToAddress(label);
    setToSuggestions([]);
  };
  const handleFindRoute = () => {
    if (!fromAddress || !toAddress) {
      setDirections([]);
      setRouteSummary(null);
      setDirError('Please enter both addresses');
      return;
    }
    fetchTurnByTurn(fromAddress, toAddress);
  };
  useEffect(() => {
    const inc = incidentNumber;
    let active = true;
    if (readOnly || originInitialized.current) return () => { active = false; };
    if (!inc) {
      setOriginNotice('No active incident was found. Enter the origin address manually.');
      return () => { active = false; };
    }

    const loadOrigin = async () => {
      try {
        const raw = localStorage.getItem(storageKey(inc));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.directions)) {
            if (!fromAddressEdited.current) setFromAddress(parsed.fromAddress || '');
            setToAddress(parsed.toAddress || '');
            setDirections(parsed.directions);
            setRouteSummary(parsed.routeSummary || null);
            if (parsed.fromAddress) { originInitialized.current = true; return; }
          }
        } else {
          const { data, error } = await supabase
            .from('03_ecc_03_09_Incident_Route_Finder')
            .select('address_from,address_to,directions,route_distance,route_duration,created_at')
            .eq('incident_number', inc)
            .order('created_at', { ascending: false })
            .limit(1);
          if (error) throw error;
          if (!active) return;
          if (data && data.length > 0) {
            const row = data[0];
            const items = Array.isArray(row.directions) ? row.directions : [];
            const summary = { distance: row.route_distance || '', duration: row.route_duration || '' };
            if (!fromAddressEdited.current) setFromAddress(row.address_from || '');
            setToAddress(row.address_to || '');
            setDirections(items);
            setRouteSummary(summary);
            try {
              localStorage.setItem(storageKey(inc), JSON.stringify({ fromAddress: row.address_from || '', toAddress: row.address_to || '', directions: items, routeSummary: summary }));
            } catch { /* Best-effort operation; errors are intentionally ignored. */ }
            if (row.address_from) { originInitialized.current = true; return; }
          }
        }
        const { data: resources, error: resourcesError } = await supabase
          .from('03_ecc_03_03_Responding_Resources')
          .select('responding_vehicles')
          .eq('incident_number', inc)
          .limit(1);
        if (resourcesError) throw resourcesError;
        const vehicles = resources?.[0]?.responding_vehicles;
        const stationId = Array.isArray(vehicles) ? vehicles.find(vehicle => vehicle?.station_id)?.station_id : null;
        if (!stationId) {
          if (active) {
            originInitialized.current = true;
            if (!fromAddressEdited.current) setOriginNotice('No responding station was found. Enter the origin address manually.');
          }
          return;
        }
        const { data: stations, error: stationError } = await supabase
          .from('02_admin_register_fd3_stations')
          .select('fire_station_name, fire_station_building_number, fire_station_street_name, fire_station_suburb, fire_station_city')
          .eq('id', stationId)
          .limit(1);
        if (stationError) throw stationError;
        if (!active) return;
        originInitialized.current = true;
        if (fromAddressEdited.current) return;
        const station = stations?.[0];
        if (!station) throw new Error('Responding station not found');
        const street = station.fire_station_street_name ? [station.fire_station_building_number, station.fire_station_street_name].filter(Boolean).join(' ') : '';
        const address = [street || station.fire_station_name, station.fire_station_suburb, station.fire_station_city].filter(Boolean).join(', ');
        if (!address) throw new Error('Responding station has no location');
        setFromAddress(address);
        setOriginNotice(street ? `Origin defaults to the first responding station: ${station.fire_station_name}.` : `No street address is registered for ${station.fire_station_name}. Verify the station location before finding a route.`);
      } catch (error) {
        console.error('Failed to load route origin:', error);
        if (active) {
          originInitialized.current = true;
          if (!fromAddressEdited.current) setOriginNotice('Unable to load the responding station location. Enter the origin address manually.');
        }
      }
    };
    void loadOrigin();
    return () => { active = false; };
  }, [incidentNumber, readOnly]);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!readOnlyRef.current && e.key === 'vfh_current_incident_number') {
        const inc = e.newValue || '';
        if (!inc) {
          setDirections([]);
          setRouteSummary(null);
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    if (readOnly) return;
    let active = true;
    const inc = localStorage.getItem('vfh_current_incident_number') || '';
    if (!inc) {
      setSavedRoutes([]);
      return;
    }
    (async () => {
      try {
        setSavedRoutesLoading(true);
        setSavedRoutesError(null);
        const { data, error } = await supabase
          .from('03_ecc_03_09_Incident_Route_Finder')
          .select('id,address_from,address_to,directions,route_distance,route_duration,created_at,is_favorite')
          .eq('incident_number', inc)
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (active) setSavedRoutes(Array.isArray(data) ? data : []);
      } catch (e: any) {
        if (!active) return;
        setSavedRoutes([]);
        setSavedRoutesError(e?.message || 'Failed to load saved routes');
      } finally {
        if (active) setSavedRoutesLoading(false);
      }
    })();
    try {
      const rawFavs = localStorage.getItem(`vfh_route_favorites_${inc}`);
      if (rawFavs) {
        const parsed = JSON.parse(rawFavs);
        if (parsed && typeof parsed === 'object') setLocalFavs(parsed);
      } else {
        setLocalFavs({});
      }
    } catch {
      setLocalFavs({});
    }
    return () => { active = false; };
  }, [incidentNumber, readOnly]);
  const loadSavedRoute = (row: any) => {
    if (readOnlyRef.current) return;
    const items = Array.isArray(row?.directions) ? row.directions : [];
    const summary = { distance: row?.route_distance || '', duration: row?.route_duration || '' };
    fromAddressEdited.current = true;
    setOriginNotice('');
    setFromAddress(row?.address_from || '');
    setToAddress(row?.address_to || '');
    setDirections(items);
    setRouteSummary(summary);
    const inc = incidentNumber || '';
    if (inc) {
      try {
        const payload = { fromAddress: row?.address_from || '', toAddress: row?.address_to || '', directions: items, routeSummary: summary };
        localStorage.setItem(storageKey(inc), JSON.stringify(payload));
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    }
  };
  const isFavorite = (row: any) => {
    if (row?.is_favorite === true) return true;
    const id = String(row?.id || '');
    return !!(id && localFavs[id]);
  };
  const toggleFavorite = async (row: any) => {
    if (readOnlyRef.current) return;
    const epoch = roleEpoch.current;
    const id = String(row?.id || '');
    if (!id) return;
    try {
      setUpdatingRouteId(id);
      const next = !isFavorite(row);
      const { error } = await supabase
        .from('03_ecc_03_09_Incident_Route_Finder')
        .update({ is_favorite: next })
        .eq('id', id);
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      if (error) {
        const inc = incidentNumber || '';
        const updated = { ...localFavs, [id]: next };
        setLocalFavs(updated);
        if (inc) {
          try { localStorage.setItem(`vfh_route_favorites_${inc}`, JSON.stringify(updated)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
        }
      } else {
        setSavedRoutes(prev => prev.map(r => (String(r.id) === id ? { ...r, is_favorite: next } : r)));
      }
    } catch (e: any) {
      setSaveError(e?.message || 'Failed to update favorite status.');
      setSaveModalOpen(true);
    } finally {
      setUpdatingRouteId(null);
    }
  };
  const deleteRoute = async (row: any) => {
    if (readOnlyRef.current) return;
    const epoch = roleEpoch.current;
    const id = String(row?.id || '');
    if (!id) return;
    try {
      setDeletingRouteId(id);
      const { error } = await supabase
        .from('03_ecc_03_09_Incident_Route_Finder')
        .delete()
        .eq('id', id);
      if (error) {
        setSaveError(error.message || 'Failed to delete route.');
        setSaveModalOpen(true);
        return;
      }
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      setSavedRoutes(prev => prev.filter(r => String(r.id) !== id));
      setLocalFavs(prev => {
        const next = { ...prev };
        delete next[id];
        const inc = incidentNumber || '';
        if (inc) {
          try { localStorage.setItem(`vfh_route_favorites_${inc}`, JSON.stringify(next)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
        }
        return next;
      });
      const inc = incidentNumber || '';
      if (inc) {
        try {
          const raw = localStorage.getItem(storageKey(inc));
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.id && String(parsed.id) === id) {
              localStorage.removeItem(storageKey(inc));
            }
          }
        } catch { /* Best-effort operation; errors are intentionally ignored. */ }
      }
    } catch (e: any) {
      setSaveError(e?.message || 'Failed to delete route.');
      setSaveModalOpen(true);
    } finally {
      setDeletingRouteId(null);
    }
  };
  const handleSaveAndContinue = async () => {
    if (readOnlyRef.current) return;
    const epoch = roleEpoch.current;
    try {
      setSaving(true);
      setSaveError(null);
      const inc = incidentNumber || '';
      if (!inc) {
        setSaveError('Incident number is missing.');
        setSaveModalOpen(true);
        return;
      }
      if (!fromAddress || !toAddress || directions.length === 0) {
        setSaveError('Please find a route and load directions before saving.');
        setSaveModalOpen(true);
        return;
      }
      const dist = routeSummary?.distance || '';
      const dur = routeSummary?.duration || '';
      try {
        const { data: existing } = await supabase
          .from('03_ecc_03_09_Incident_Route_Finder')
          .select('id')
          .eq('incident_number', inc)
          .eq('address_from', fromAddress || '')
          .eq('address_to', toAddress || '')
          .eq('route_distance', dist)
          .eq('route_duration', dur)
          .limit(1);
        if (existing && existing.length > 0) {
          setSaveError('This route has already been saved for this incident.');
          setSaveModalOpen(true);
          return;
        }
      } catch  {
        // If duplicate check fails, proceed to save but surface error later if save fails
      }
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      const payload: any = {
        incident_number: inc,
        address_from: fromAddress || '',
        address_to: toAddress || '',
        directions,
        route_distance: dist,
        route_duration: dur
      };
      const { error } = await supabase
        .from('03_ecc_03_09_Incident_Route_Finder')
        .insert([payload]);
      if (error) {
        setSaveError(error.message || 'Failed to save route.');
        setSaveModalOpen(true);
        return;
      }
      if (readOnlyRef.current || epoch !== roleEpoch.current) return;
      navigate('/control/emergency-incident-logging/weather');
    } catch (e: any) {
      setSaveError(e?.message || 'Failed to save route.');
      setSaveModalOpen(true);
    } finally {
      setSaving(false);
    }
  };
  if (readOnly) return <GuestRouteFinder key={canRead ? 'guest' : 'unresolved'} canRead={canRead} incidentNumber={incidentNumber} />;

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="route-finder-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="route-finder-title">Incident Route Finder</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Enter the origin and destination to generate turn‑by‑turn directions for the active incident. While typing, address suggestions help you pick accurate locations; once a route is found, the directions are kept on the page and can be saved to the incident record. Use the Saved Routes panel to load previous routes, mark favorites, or delete entries. The latest route auto‑restores when you return to this page, and saving is validated to prevent duplicate entries.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Incident Route Finder" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            <RouteLayout>
              <div aria-label="Route fields">
                <FormSectionTitle>Route Details</FormSectionTitle>
            <FormField style={{ position: 'relative' }}>
              <FormLabel htmlFor="fromAddress">Address From</FormLabel>
              <FormInput id="fromAddress" name="fromAddress" type="text" placeholder="e.g., Fire Station HQ" value={fromAddress} onChange={(e) => { fromAddressEdited.current = true; setOriginNotice(''); setFromAddress(e.target.value); }} onFocus={() => setFromFocused(true)} onBlur={() => { setFromFocused(false); setTimeout(() => setFromSuggestions([]), 150); }} aria-describedby={originNotice ? 'origin-notice' : undefined} />
              {originNotice && <div id="origin-notice" role="status">{originNotice}</div>}
              {fromSuggestions.length > 0 && (
                <SuggestionList>
                  {fromSuggestions.map((s, idx) => (
                    <SuggestionItem className="secondary-action" key={`${s.label}-${idx}`} type="button" onMouseDown={() => selectFromSuggestion(s.label)}>
                      {s.label}
                    </SuggestionItem>
                  ))}
                </SuggestionList>
              )}
            </FormField>
            <FormField style={{ position: 'relative' }}>
              <FormLabel htmlFor="toAddress">Address To</FormLabel>
              <FormInput id="toAddress" name="toAddress" type="text" placeholder="e.g., Incident Location" value={toAddress} onChange={(e) => setToAddress(e.target.value)} onFocus={() => setToFocused(true)} onBlur={() => { setToFocused(false); setTimeout(() => setToSuggestions([]), 150); }} />
              {toSuggestions.length > 0 && (
                <SuggestionList>
                  {toSuggestions.map((s, idx) => (
                    <SuggestionItem className="secondary-action" key={`${s.label}-${idx}`} type="button" onMouseDown={() => selectToSuggestion(s.label)}>
                      {s.label}
                    </SuggestionItem>
                  ))}
                </SuggestionList>
              )}
            </FormField>
            <FormButton type="button" onClick={handleFindRoute}>Find Quickest Route</FormButton>
              </div>
              <section aria-labelledby="route-directions-title">
                <FormSectionTitle as="h3" id="route-directions-title">Turn-by-Turn Directions</FormSectionTitle>
                {dirLoading && <div>Loading directions...</div>}
                {dirError && <div style={{ color: '#dc3545' }}>{dirError}</div>}
                {!dirLoading && !dirError && directions.length === 0 && <div>No directions to display</div>}
                {!dirLoading && !dirError && directions.length > 0 && (
                  <>
                    {routeSummary && (
                      <div style={{ marginBottom: '8px', color: '#555' }}>
                        Total: {routeSummary.distance} · {routeSummary.duration}
                      </div>
                    )}
                    <DirectionsList>
                      {directions.map((d, i) => (
                        <DirectionsItem key={i}>
                          {d.text} ({d.distance}, {d.duration})
                        </DirectionsItem>
                      ))}
                    </DirectionsList>
                  </>
                )}
              </section>
            </RouteLayout>
              <SavedRoutesContainer>
                <FormSectionTitle>Saved Routes for This Incident</FormSectionTitle>
                {savedRoutesLoading && <div>Loading saved routes...</div>}
                {savedRoutesError && <div style={{ color: '#dc3545' }}>{savedRoutesError}</div>}
                {!savedRoutesLoading && !savedRoutesError && savedRoutes.length === 0 && <div>No saved routes</div>}
                {!savedRoutesLoading && !savedRoutesError && savedRoutes.length > 0 && (
                  <SavedRoutesList>
                    {savedRoutes.map((r) => (
                      <SavedRouteItem key={r.id}>
                        <div>
                          <div><strong>{r.address_from}</strong></div>
                          <div><strong>{r.address_to}</strong></div>
                          <div style={{ marginTop: '4px' }}>
                            <span style={{ color: '#555' }}>{r.route_distance} · {r.route_duration}</span>
                            <span style={{ marginLeft: '8px', color: '#777' }}>{new Date(r.created_at).toLocaleString()}</span>
                            {isFavorite(r) && <span style={{ marginLeft: '8px', color: '#e0a800' }}>★ Favorite</span>}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                          <SecondaryButton className="secondary-action" type="button" onClick={() => loadSavedRoute(r)}>Load</SecondaryButton>
                          <SecondaryButton className="secondary-action" type="button" disabled={updatingRouteId === String(r.id)} onClick={() => toggleFavorite(r)}>
                            {isFavorite(r) ? 'Unfavorite' : 'Favorite'}
                          </SecondaryButton>
                          <SecondaryButton className="secondary-action" type="button" disabled={deletingRouteId === String(r.id)} onClick={() => deleteRoute(r)}>
                            Delete
                          </SecondaryButton>
                        </div>
                      </SavedRouteItem>
                    ))}
                  </SavedRoutesList>
                )}
              </SavedRoutesContainer>
            <FormActions>
              <FormButton type="button" disabled={saving} onClick={handleSaveAndContinue}>Save & Continue to Weather Information</FormButton>
            </FormActions>
          </FormPanel>
        </div>
      </Section>
      <ModalOverlay $open={saveModalOpen}>
        <ModalCard role="dialog" aria-modal="true" aria-labelledby="save-error-title">
          <ModalTitle id="save-error-title">Action Failed</ModalTitle>
          <div style={{ color: '#333' }}>{saveError || 'An unexpected error occurred while saving.'}</div>
          <ModalActions>
            <SecondaryButton type="button" onClick={() => setSaveModalOpen(false)}>Close</SecondaryButton>
          </ModalActions>
        </ModalCard>
      </ModalOverlay>
    </MainContent>
  );
};
