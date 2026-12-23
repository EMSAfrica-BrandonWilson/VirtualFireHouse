import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { supabase } from '../../lib/supabase';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { findWeatherLocations, getAirQuality, getCurrentConditions, weatherLocationLabel } from './incidentWeatherService';
import type { WeatherLocation } from './incidentWeatherService';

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
  width: ${p => p.$width || '48%'};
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
  box-shadow: 0 2px 8px rgba(0,0,0,.1);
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
  box-shadow: 0 2px 8px rgba(0,0,0,.1);
`;


const InfoBanner = styled.div`
  background: #e3f2fd;
  color: #0d47a1;
  padding: 12px;
  border-radius: 4px;
  font-size: 0.9rem;
  margin-bottom: 20px;
`;

const FIRE_RISK_EXPLANATIONS: Record<string, string> = {
  'Moderate': 'Fuels are drying; small fires start easily.',
  'High': 'Fine fuels ignite readily; faster spread.',
  'Very High': 'Fast spread with torching; escalate dispatch.',
  'Extreme': 'Rapid growth; direct control difficult.',
  'Catastrophic': 'Explosive behavior; possible evacuations.'
};

function normalizeRiskLevel(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (s.includes('catastrophic')) return 'Catastrophic';
  if (s.includes('extreme')) return 'Extreme';
  if (s.includes('very high')) return 'Very High';
  if (s === '6' || s.includes('6')) return 'Very High';
  if (s.includes('high')) return 'High';
  if (s === '5' || s.includes('5')) return 'High';
  if (s.includes('moderate')) return 'Moderate';
  if (s === '4' || s.includes('4')) return 'Moderate';
  return undefined;
}

const WeatherGrid = styled(FormGrid)`
  input, select { box-sizing: border-box; }
`;

const WeatherOverview = styled(WeatherGrid)`
  margin-bottom: 24px;
`;

type WeatherFields = {
  temperature: string; risk: string; aqi: string; pollutants: string;
  humidity: string; windSpeed: string; windDirection: string; windGusts: string; precipitation: string;
};

const emptyFields: WeatherFields = { temperature: '', risk: '', aqi: '', pollutants: '', humidity: '', windSpeed: '', windDirection: '', windGusts: '', precipitation: '' };
const displayNumber = (value: number | null) => value === null ? '' : String(value);

type SavedWeather = { created_at: string; weather_jsonb: Record<string, unknown> | null; temperature: string | null; fire_risk_index: string | null; air_quality_index: string | null; pollutants_forecast: string | null; weather_text: string | null; fire_risk_explanation: string | null };
const isSavedWeather = (value: unknown): value is SavedWeather => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  if (typeof row.created_at !== 'string' || ['temperature', 'fire_risk_index', 'air_quality_index', 'pollutants_forecast', 'weather_text', 'fire_risk_explanation'].some(key => row[key] !== null && typeof row[key] !== 'string')) return false;
  if (row.weather_jsonb === null) return true;
  if (!row.weather_jsonb || typeof row.weather_jsonb !== 'object' || Array.isArray(row.weather_jsonb)) return false;
  const details = row.weather_jsonb as Record<string, unknown>;
  const scalar = (item: unknown) => item == null || typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item));
  if (['temperature_raw', 'fire_risk_raw', 'air_quality_raw', 'pollutants_raw', 'humidity_percent', 'wind_speed_kmh', 'wind_direction_degrees', 'wind_gusts_kmh', 'precipitation_mm', 'weather_time_utc', 'air_quality_time_utc', 'weather_interval_seconds', 'source', 'aqi_standard'].some(key => !scalar(details[key]))) return false;
  if (details.location != null && (typeof details.location !== 'object' || Array.isArray(details.location) || !scalar((details.location as Record<string, unknown>).name))) return false;
  if (details.extracted != null && (typeof details.extracted !== 'object' || Array.isArray(details.extracted) || Object.values(details.extracted).some(item => !scalar(item)))) return false;
  return details.edited_fields == null || (Array.isArray(details.edited_fields) && details.edited_fields.every(item => typeof item === 'string'));
};

const GuestWeather: React.FC<{ canRead: boolean; incidentNumber: string }> = ({ canRead, incidentNumber }) => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-weather-information', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [result, setResult] = useState<{ row: SavedWeather | null; error: boolean } | null>(null);
  const [query, setQuery] = useState('');
  const [locations, setLocations] = useState<WeatherLocation[]>([]);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [live, setLive] = useState('');
  const lookup = React.useRef<AbortController | null>(null);
  useEffect(() => () => { lookup.current?.abort(); }, []);
  useEffect(() => {
    if (!canRead || !incidentNumber) return;
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.from('03_ecc_03_10_Weather_Information')
        .select('created_at, weather_jsonb, temperature, fire_risk_index, air_quality_index, pollutants_forecast, weather_text, fire_risk_explanation')
        .eq('incident_number', incidentNumber).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      const row: unknown = data;
      if (row !== null && !isSavedWeather(row)) throw new Error('Invalid saved weather');
      return row as SavedWeather | null;
    };
    load().then(row => { if (active) setResult({ row, error: false }); }).catch((error: unknown) => {
      console.error('Failed to load saved weather:', error);
      if (active) setResult({ row: null, error: true });
    });
    return () => { active = false; };
  }, [canRead, incidentNumber]);
  const findLocation = async () => {
    lookup.current?.abort();
    const controller = new AbortController(); lookup.current = controller;
    setLookupBusy(true); setLookupError(''); setLocations([]); setLocation(null); setLive('');
    try {
      const found = await findWeatherLocations(query.trim(), controller.signal);
      if (!found.length) throw new Error('No matching location');
      if (!controller.signal.aborted) { setLocations(found); setLocation(found[0]); }
    } catch (error) {
      if (!controller.signal.aborted) { console.error('Weather location lookup failed:', error); setLookupError('Unable to find a weather location. Please try again.'); }
    } finally { if (!controller.signal.aborted) setLookupBusy(false); }
  };
  const refresh = async () => {
    if (!location) return;
    lookup.current?.abort();
    const controller = new AbortController(); lookup.current = controller;
    setLookupBusy(true); setLookupError(''); setLive('');
    try {
      const [weather, air] = await Promise.allSettled([getCurrentConditions(location, controller.signal), getAirQuality(location, controller.signal)]);
      if (controller.signal.aborted) return;
      const values: string[] = [];
      const errors: string[] = [];
      if (weather.status === 'fulfilled') {
        const data = weather.value;
        values.push(`Temperature: ${data.temperature ?? '—'} °C; humidity: ${data.humidity ?? '—'}%; wind: ${data.windSpeed ?? '—'} km/h; direction: ${data.windDirection ?? '—'}°; gusts: ${data.windGusts ?? '—'} km/h; precipitation: ${data.precipitation ?? '—'} mm over ${data.intervalSeconds ?? '—'} seconds. Weather model time: ${data.time || '—'}.`);
      } else errors.push('Current weather could not be loaded.');
      if (air.status === 'fulfilled') {
        const data = air.value;
        values.push(`US AQI: ${data.aqi ?? '—'}; PM2.5: ${data.pm25 ?? '—'}; PM10: ${data.pm10 ?? '—'}; ozone: ${data.ozone ?? '—'} µg/m³. Air quality model time: ${data.time || '—'}.`);
      } else errors.push('Current air quality could not be loaded.');
      setLive(values.join(' '));
      setLookupError(errors.join(' '));
    } finally { if (!controller.signal.aborted) setLookupBusy(false); }
  };
  const row = result?.row;
  const details = row?.weather_jsonb || {};
  const extracted = (details.extracted || {}) as Record<string, unknown>;
  const locationName = ((details.location || {}) as Record<string, unknown>).name;
  const display = (value: unknown) => value === null || value === undefined || value === '' ? '—' : String(value);
  const firstValue = (...values: unknown[]) => values.find(value => value !== null && value !== undefined && value !== '');
  return <MainContent aria-label="Main content"><Section aria-labelledby="weather-info-title">
    <FlexRow><Column style={{ flex: '1', minWidth: '0' }}><IncidentTitleRow incidentNumber={incidentNumber}><Title id="weather-info-title">Weather Information</Title></IncidentTitleRow><Divider aria-hidden="true" /><Paragraph>View saved incident weather or look up current modeled conditions. Verify conditions with local observations and official sources.</Paragraph></Column>
      <ImageColumn>{imageLoading ? <ImagePlaceholder>Loading image...</ImagePlaceholder> : imageUrl ? <HeaderImage src={imageUrl} alt="Weather Information" /> : <ImagePlaceholder>No image available</ImagePlaceholder>}</ImageColumn></FlexRow>
    <FormPanel><p role="status">This account has read-only access to incident weather.</p>
      {canRead && (!incidentNumber ? <p>Select an incident to view saved weather.</p> : !result ? <p role="status">Loading saved weather...</p> : result.error ? <p role="alert">Unable to load saved weather. Please try again later.</p> : !row ? <p>No saved weather information.</p> : <section aria-label="Saved incident weather"><FormSectionTitle>Saved Incident Weather</FormSectionTitle>
        <p><strong>Saved at:</strong> {row.created_at}</p><p><strong>Temperature:</strong> {display(firstValue(details.temperature_raw, row.temperature, extracted.temperature))}</p><p><strong>Fire risk:</strong> {display(firstValue(details.fire_risk_raw, row.fire_risk_index, extracted.fire_risk_index))}</p><p><strong>Air quality:</strong> {display(firstValue(details.air_quality_raw, row.air_quality_index, extracted.air_quality_index))} {display(details.aqi_standard) !== '—' ? display(details.aqi_standard) : ''}</p><p><strong>Pollutants:</strong> {display(firstValue(details.pollutants_raw, row.pollutants_forecast, extracted.pollutants))}</p>
        {([['Location', locationName], ['Humidity (%)', details.humidity_percent], ['Wind speed (km/h)', details.wind_speed_kmh], ['Wind direction (degrees)', details.wind_direction_degrees], ['Wind gusts (km/h)', details.wind_gusts_kmh], ['Precipitation (mm)', details.precipitation_mm], ['Weather model time (UTC)', details.weather_time_utc], ['Air quality model time (UTC)', details.air_quality_time_utc], ['Model interval (seconds)', details.weather_interval_seconds], ['Source', details.source], ['Fire risk explanation', row.fire_risk_explanation], ['Weather notes', row.weather_text]] as [string, unknown][]).map(([label, value]) => value !== null && value !== undefined && value !== '' && <p key={label}><strong>{label}:</strong> {display(value)}</p>)}
        {Array.isArray(details.edited_fields) && details.edited_fields.length > 0 && <p><strong>Manually edited fields:</strong> {details.edited_fields.join(', ')}</p>}
      </section>)}
      {canRead && <section aria-label="Current weather lookup"><FormSectionTitle>Find Current Weather</FormSectionTitle><p><a href="https://open-meteo.com/">Open-Meteo</a> modeled data (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), not on-scene measurements. Only the location you enter is sent for lookup.</p>
        <FormField><FormLabel htmlFor="guest-weather-search">Suburb or city</FormLabel><FormInput id="guest-weather-search" value={query} onChange={event => setQuery(event.target.value)} /><FormButton type="button" disabled={lookupBusy || query.trim().length < 2} onClick={findLocation}>Find Weather Location</FormButton></FormField>
        {location && <FormField><FormLabel htmlFor="guest-weather-location">Approximate weather location</FormLabel><FormSelect id="guest-weather-location" value={location.id} disabled={lookupBusy} onChange={event => { setLocation(locations.find(item => String(item.id) === event.target.value) || null); setLive(''); }}>
          {locations.map(item => <option key={item.id} value={item.id}>{weatherLocationLabel(item)}</option>)}</FormSelect>{locations.length > 1 && <p>Multiple matches found. Confirm the correct location.</p>}<FormButton type="button" disabled={lookupBusy} onClick={refresh}>Refresh Current Conditions</FormButton></FormField>}
        {lookupBusy && <p role="status">Loading current conditions...</p>}{lookupError && <p role="alert">{lookupError}</p>}{live && <p>{live}</p>}
      </section>}
      <FormActions><FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/media')}>View Multimedia Files</FormButton></FormActions>
    </FormPanel></Section></MainContent>;
};

export const IncidentWeatherInformation: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-weather-information', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const { role, loading: roleLoading, error: roleError } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, roleLoading, roleError);
  const canRead = role === 'guest' && !roleLoading && !roleError;
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [weatherSaving, setWeatherSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [fields, setFields] = useState<WeatherFields>(emptyFields);
  const editedFields = React.useRef(new Set<keyof WeatherFields>());
  const [locations, setLocations] = useState<WeatherLocation[]>([]);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [locationQuery, setLocationQuery] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchVersion, setSearchVersion] = useState(0);
  const locationEdited = React.useRef(false);
  const [findingLocation, setFindingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [weatherError, setWeatherError] = useState('');
  const [airError, setAirError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [weatherTime, setWeatherTime] = useState('');
  const [weatherInterval, setWeatherInterval] = useState<number | null>(null);
  const [airTime, setAirTime] = useState('');

  const updateField = (field: keyof WeatherFields, value: string) => {
    editedFields.current.add(field);
    setFields(previous => ({ ...previous, [field]: value }));
  };

  useEffect(() => {
    const controller = new AbortController();
    if (readOnly) return () => controller.abort();
    if (!incidentNumber) {
      setLocationError('No active incident was found. Enter weather information manually.');
      return () => controller.abort();
    }
    const loadLocation = async () => {
      try {
        const { data, error } = await supabase.from('03_ecc_03_01_Incident_Call_Taking')
          .select('suburb').eq('incident_number', incidentNumber).limit(1);
        if (error) throw error;
        if (controller.signal.aborted) return;
        const suburb = data?.[0]?.suburb?.trim();
        if (!suburb || suburb.length < 2) throw new Error('The incident has no usable suburb');
        if (!locationEdited.current) {
          setLocationQuery(suburb);
          setSearchTerm(suburb);
        }
      } catch (error) {
        if (!controller.signal.aborted && !locationEdited.current) {
          console.error('Unable to find incident suburb:', error);
          setLocationError('Unable to load the incident suburb. Search for a nearby locality or enter conditions manually.');
        }
      }
    };
    void loadLocation();
    return () => controller.abort();
  }, [incidentNumber, readOnly]);

  useEffect(() => {
    if (readOnly || !searchTerm) return;
    const controller = new AbortController();
    setFindingLocation(true);
    setLocationError('');
    setLocation(null);
    setLocations([]);
    setWeatherTime('');
    setAirTime('');
    setLoading(false);
    setFields(previous => {
      const next = { ...previous };
      for (const key of ['temperature', 'humidity', 'windSpeed', 'windDirection', 'windGusts', 'precipitation', 'aqi', 'pollutants'] as (keyof WeatherFields)[]) {
        if (!editedFields.current.has(key)) next[key] = '';
      }
      return next;
    });
    findWeatherLocations(searchTerm, controller.signal).then(results => {
      if (controller.signal.aborted) return;
      if (!results.length) throw new Error('No matching locality');
      setLocations(results);
      setLocation(results[0]);
    }).catch(error => {
      if (!controller.signal.aborted) {
        console.error('Weather location lookup failed:', error);
        setLocationError('No matching weather location could be loaded. Search for a nearby locality or enter conditions manually.');
      }
    }).finally(() => { if (!controller.signal.aborted) setFindingLocation(false); });
    return () => controller.abort();
  }, [searchTerm, searchVersion, readOnly]);

  useEffect(() => {
    if (readOnly || !location) return;
    const controller = new AbortController();
    setLoading(true);
    setWeatherError('');
    setAirError('');
    setWeatherTime('');
    setWeatherInterval(null);
    setAirTime('');
    const apply = (values: Partial<WeatherFields>) => {
      setFields(previous => {
        const next = { ...previous };
        for (const key of Object.keys(values) as (keyof WeatherFields)[]) {
          if (!editedFields.current.has(key)) next[key] = values[key] || '';
        }
        return next;
      });
    };
    apply({ temperature: '', humidity: '', windSpeed: '', windDirection: '', windGusts: '', precipitation: '', aqi: '', pollutants: '' });
    const load = async () => {
      await Promise.all([
        getCurrentConditions(location, controller.signal).then(data => {
          if (controller.signal.aborted) return;
          apply({ temperature: displayNumber(data.temperature), humidity: displayNumber(data.humidity), windSpeed: displayNumber(data.windSpeed), windDirection: displayNumber(data.windDirection), windGusts: displayNumber(data.windGusts), precipitation: displayNumber(data.precipitation) });
          setWeatherTime(data.time);
          setWeatherInterval(data.intervalSeconds);
        }).catch(error => {
          if (!controller.signal.aborted) { console.error('Weather lookup failed:', error); setWeatherError('Current weather could not be loaded. Enter it manually or retry.'); }
        }),
        getAirQuality(location, controller.signal).then(data => {
          if (controller.signal.aborted) return;
          const pollutants = [["PM2.5", data.pm25], ["PM10", data.pm10], ["Ozone", data.ozone]].filter(([, value]) => value !== null).map(([name, value]) => `${name}: ${value} µg/m³`).join('; ');
          apply({ aqi: displayNumber(data.aqi), pollutants });
          setAirTime(data.time);
        }).catch(error => {
          if (!controller.signal.aborted) { console.error('Air quality lookup failed:', error); setAirError('Current air quality could not be loaded. Enter it manually or retry.'); }
        })
      ]);
      if (!controller.signal.aborted) setLoading(false);
    };
    void load();
    return () => controller.abort();
  }, [location, refresh, readOnly]);

  useEffect(() => {
    if (readOnly || !incidentNumber) return;
    (async () => {
      try {
        const { data } = await supabase
          .from('03_ecc_03_10_Weather_Information')
          .select('created_at, weather_jsonb')
          .eq('incident_number', incidentNumber)
          .order('created_at', { ascending: false })
          .limit(1);
          
        if (data && data.length > 0) {
          setLastSavedAt(data[0].created_at);
        }
      } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    })();
  }, [incidentNumber, readOnly]);

  const handleSaveWeather = async () => {
    if (readOnly || !incidentNumber) return;
    setWeatherSaving(true);
    try {
      if (Object.values(fields).every(value => !value.trim())) {
        if (!window.confirm('Weather fields are empty. Save empty data anyway?')) return;
      }

      const tempVal = fields.temperature.replace(/[^0-9.-]/g, '');
      const riskVal = fields.risk === 'Low' ? 'Low' : normalizeRiskLevel(fields.risk);
      const aqiVal = fields.aqi.replace(/[^0-9]/g, '');

      const weatherData = {
        temperature_raw: fields.temperature,
        fire_risk_raw: fields.risk,
        air_quality_raw: fields.aqi,
        pollutants_raw: fields.pollutants,
        source: weatherTime || airTime ? 'Open-Meteo (https://open-meteo.com/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); modeled data, manually edited fields may differ' : 'Manual entry',
        location: location ? { name: weatherLocationLabel(location), latitude: location.latitude, longitude: location.longitude } : null,
        weather_time_utc: weatherTime || null,
        air_quality_time_utc: airTime || null,
        humidity_percent: fields.humidity,
        wind_speed_kmh: fields.windSpeed,
        wind_direction_degrees: fields.windDirection,
        wind_gusts_kmh: fields.windGusts,
        precipitation_mm: fields.precipitation,
        weather_interval_seconds: weatherTime ? weatherInterval : null,
        aqi_standard: 'US AQI',
        edited_fields: Array.from(editedFields.current),
        extracted: {
          temperature: tempVal,
          fire_risk_index: riskVal,
          air_quality_index: aqiVal,
          pollutants: fields.pollutants
        }
      };

      const payload = {
        incident_number: incidentNumber,
        location_id: location ? String(location.id) : null,
        weather_text: [tempVal ? `Temp: ${tempVal}°C` : '', riskVal ? `Fire Risk: ${riskVal}` : ''].filter(Boolean).join(' · '),
        weather_jsonb: weatherData,
        fire_risk_explanation: riskVal ? FIRE_RISK_EXPLANATIONS[riskVal] || null : null,
        temperature: tempVal ? `${tempVal}°C` : null,
        fire_risk_index: riskVal,
        air_quality_index: aqiVal,
        pollutants_forecast: fields.pollutants,
        created_at: new Date().toISOString()
      };

      const { error } = await supabase.from('03_ecc_03_10_Weather_Information').insert([payload]);
      if (error) throw error;
      
      setLastSavedAt(payload.created_at);
      alert('Weather information saved successfully.');
      navigate('/control/emergency-incident-logging/media');
    } catch (err: any) {
      alert('Failed to save weather: ' + err.message);
    } finally {
      setWeatherSaving(false);
    }
  };

  if (readOnly) return <GuestWeather key={canRead ? 'guest' : 'unresolved'} canRead={canRead} incidentNumber={incidentNumber} />;

  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="weather-info-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="weather-info-title">Weather Information</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Current modeled conditions are loaded for an approximate match to the incident suburb. Confirm the location and verify conditions with local observations and official sources before operational use. The fire risk index must be entered from an authoritative source.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Weather Information" onError={(e: any) => { e.target.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>

          {lastSavedAt && <InfoBanner>Last saved: {new Date(lastSavedAt).toLocaleString()}</InfoBanner>}
          <FormPanel>
            <WeatherOverview aria-label="Current weather location search">
              <div>
                <FormSectionTitle>Current Incident Weather</FormSectionTitle>
                <p>Source: <a href="https://open-meteo.com/">Open-Meteo</a> model data (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), not on-scene measurements. Values may be manually modified. Only the incident suburb is sent for location lookup. Blank fields may be unavailable. Edits are retained on refresh.</p>
                {loading && <p role="status">Loading current conditions...</p>}
                {weatherError && <p role="alert">{weatherError}</p>}
                {weatherTime && <p>Weather model time: {new Date(weatherTime).toLocaleString()}. Model interval: {weatherInterval ? `${weatherInterval / 60} minutes` : 'unavailable'}; precipitation is accumulated over that interval.</p>}
                {airError && <p role="alert">{airError}</p>}
                {airTime && <p>Air quality model time: {new Date(airTime).toLocaleString()}. US AQI and pollutants are modeled, not a local smoke measurement.</p>}
              </div>
              <div aria-labelledby="weather-search-title">
                <FormSectionTitle id="weather-search-title">Find a nearby Suburb or City</FormSectionTitle>
                <FormField>
                  <FormInput id="weather-search" aria-labelledby="weather-search-title" value={locationQuery} onChange={e => { locationEdited.current = true; setLocationQuery(e.target.value); }} />
                  <FormButton type="button" style={{ marginTop: '10px' }} disabled={findingLocation || locationQuery.trim().length < 2} onClick={() => { setSearchTerm(locationQuery.trim()); setSearchVersion(value => value + 1); }}>Find Weather Location</FormButton>
                  {findingLocation && <p role="status">Finding weather location...</p>}
                  {locationError && <p role="alert">{locationError}</p>}
                </FormField>
                {location && <FormField>
                  <FormLabel htmlFor="weather-location">Approximate weather location (confirm match)</FormLabel>
                  <FormSelect id="weather-location" value={location.id} onChange={e => setLocation(locations.find(item => String(item.id) === e.target.value) || null)}>
                    {locations.map(item => <option key={item.id} value={item.id}>{weatherLocationLabel(item)}</option>)}
                  </FormSelect>
                  {locations.length > 1 && <div>Multiple matches found. Confirm the correct location before use.</div>}
                </FormField>}
                {location && <FormButton type="button" disabled={loading} onClick={() => setRefresh(value => value + 1)}>Refresh Current Conditions</FormButton>}
              </div>
            </WeatherOverview>
            <WeatherGrid aria-label="Current incident weather columns">
              <div aria-labelledby="weather-conditions-title">
                <FormSectionTitle id="weather-conditions-title">Weather Conditions</FormSectionTitle>
                {([
                  ['temperature', 'Temperature (°C)'], ['humidity', 'Relative Humidity (%)'],
                  ['windSpeed', 'Wind Speed (km/h)'], ['windDirection', 'Wind Direction (degrees, from)'],
                  ['windGusts', 'Wind Gusts (km/h)']
                ] as [keyof WeatherFields, string][]).map(([key, label]) => <FormField key={key}>
                  <FormLabel htmlFor={`weather-${key}`}>{label}</FormLabel>
                  <FormInput id={`weather-${key}`} value={fields[key]} onChange={e => updateField(key, e.target.value)} />
                </FormField>)}
              </div>
              <div aria-labelledby="fire-air-quality-title">
                <FormSectionTitle id="fire-air-quality-title">Fire and Air Quality</FormSectionTitle>
                <FormField>
                  <FormLabel htmlFor="weather-precipitation">Precipitation, model interval (mm)</FormLabel>
                  <FormInput id="weather-precipitation" value={fields.precipitation} onChange={e => updateField('precipitation', e.target.value)} />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="weather-risk">Fire Risk Index (manual)</FormLabel>
                  <FormSelect id="weather-risk" value={fields.risk} onChange={e => updateField('risk', e.target.value)}>
                    <option value="">Select Risk...</option>
                    {['Low', 'Moderate', 'High', 'Very High', 'Extreme', 'Catastrophic'].map(risk => <option key={risk} value={risk}>{risk}</option>)}
                  </FormSelect>
                </FormField>
                <FormField><FormLabel htmlFor="weather-aqi">Air Quality Index (US AQI)</FormLabel><FormInput id="weather-aqi" value={fields.aqi} onChange={e => updateField('aqi', e.target.value)} /></FormField>
                <FormField><FormLabel htmlFor="weather-pollutants">Pollutants (µg/m³)</FormLabel><FormInput id="weather-pollutants" value={fields.pollutants} onChange={e => updateField('pollutants', e.target.value)} /></FormField>
              </div>
            </WeatherGrid>
            <FormActions><FormButton type="button" onClick={handleSaveWeather} disabled={weatherSaving || loading || findingLocation || !incidentNumber}>{weatherSaving ? 'Saving...' : 'Save & Continue'}</FormButton></FormActions>
          </FormPanel>

        </div>
      </Section>
    </MainContent>
  );
};
