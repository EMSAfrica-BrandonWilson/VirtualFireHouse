import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { DirectorImageContainer, AdvertiseImageContainer } from '../DevExpressStyles';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatDateTime } from '../../lib/utils';
import { buildIncidentGroups, type EdobIncidentEntry, type IncidentCancellationRecord, type IncidentNumberRecord, type IncidentSummary, type IncidentTypeClassification } from '../../lib/incidentQueue';

interface SectionHead {
  id: number;
  department_id: number;
  name: string;
  title: string;
  image_url?: string;
  bio?: string;
}

interface Advertiser {
  id: number;
  department_id: number;
  name: string;
  content_url?: string;
  description?: string;
}

interface VisitorStats {
  totalVisitors: number;
  todayVisitors: number;
  lastUpdated: string;
}

async function loadAllRows<T>(name: string, fetchPage: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await fetchPage(start, start + pageSize - 1);
    if (error) throw new Error(`${name}: ${error.message}`);
    if (!data) throw new Error(`${name}: no data was returned.`);
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

interface IncidentStatusSectionProps {
  title: string;
  incidents: IncidentSummary[];
  status: 'loading' | 'error' | 'ready';
  equalSize?: boolean;
  onSelect?: (incident: IncidentSummary) => void;
}

const IncidentStatusSection: React.FC<IncidentStatusSectionProps> = ({ title, incidents, status, equalSize, onSelect }) => (
  <section style={{ display: 'flex', flexDirection: 'column', flex: equalSize ? '1 1 0' : '0 0 170px', minHeight: equalSize ? '120px' : '170px', marginBottom: '5px' }} aria-label={title}>
    <h2 style={{
      background: '#FF9900',
      color: 'white',
      padding: '8px 16px',
      margin: '0',
      fontFamily: 'Verdana, Arial, sans-serif',
      fontSize: '11px',
      fontWeight: 'bold',
      textAlign: 'center',
      border: '1px solid #E68900',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.2)'
    }}>
      {title} {status === 'ready' && <span aria-label={`${incidents.length} incidents`}>({incidents.length})</span>}
    </h2>
    <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', background: '#4682B4', color: 'white', padding: '10px', border: '1px solid #36678F', fontFamily: 'Verdana, Arial, sans-serif' }}>
      {status !== 'ready' ? (
        <p style={{ margin: '4px 0', fontSize: '11px', textAlign: 'center' }}>{status === 'loading' ? 'Loading...' : 'Unavailable'}</p>
      ) : incidents.length === 0 ? (
        <p style={{ margin: '4px 0', fontSize: '11px', textAlign: 'center' }}>No incidents</p>
      ) : incidents.map((incident) => (
        <article key={incident.incident_number} style={{
          padding: onSelect ? '12px 0' : '6px 0',
          borderBottom: '1px solid rgba(255,255,255,0.35)',
          fontSize: '10px',
          overflowWrap: 'anywhere'
        }}>
          {onSelect ? (
            <Link to="/control/emergency-incident-logging/call-taking" onClick={(event) => { event.preventDefault(); onSelect(incident); }} style={{ color: 'white', fontWeight: 'bold', textDecoration: 'none', overflowWrap: 'anywhere' }}>
              {incident.incident_number}
            </Link>
          ) : <strong>{incident.incident_number}</strong>}
          {!onSelect && <div>{incident.incident_category || incident.incident_sub_category || 'Incident'}</div>}
          {(incident.street_name || incident.suburb) && (
            <div>{[incident.street_name, incident.suburb].filter(Boolean).join(', ')}</div>
          )}
        </article>
      ))}
    </div>
  </section>
);

export const EnhancedRightPane: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const showIncidentStatus = /^\/control\/emergency-incident-logging\/[^/]/i.test(location.pathname);
  const [sectionHead, setSectionHead] = useState<SectionHead | null>(null);
  const [advertiser, setAdvertiser] = useState<Advertiser | null>(null);
  const [visitorStats, setVisitorStats] = useState<VisitorStats | null>(null);
  const [incidentGroups, setIncidentGroups] = useState<{ toDispatch: IncidentSummary[]; inProgress: IncidentSummary[]; completed: IncidentSummary[] }>({ toDispatch: [], inProgress: [], completed: [] });
  const [incidentError, setIncidentError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const incidentRequest = useRef(0);

  const loadRightPaneData = async () => {
    try {
      // Load section head data (default to first available)
      const { data: sectionHeadData } = await supabase
        .from('section_heads')
        .select('*')
        .eq('is_active', true)
        .order('id')
        .maybeSingle();
      
      if (sectionHeadData) {
        setSectionHead(sectionHeadData);
      }

      // Load advertiser data (default to first available)
      const { data: advertiserData } = await supabase
        .from('advertisers')
        .select('*')
        .eq('is_active', true)
        .order('display_order')
        .maybeSingle();
      
      if (advertiserData) {
        setAdvertiser(advertiserData);
      }

      const { data: statsData, error: statsError } = await supabase
        .from('visitor_statistics')
        .select('session_id, timestamp')
        .order('timestamp', { ascending: false })
        .limit(10000);

      if (statsError) {
        throw statsError;
      }

      const records = statsData || [];
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      setVisitorStats({
        totalVisitors: new Set(records.map(record => record.session_id).filter(Boolean)).size,
        todayVisitors: new Set(records
          .filter(record => record.timestamp && new Date(record.timestamp) >= startOfToday)
          .map(record => record.session_id)
          .filter(Boolean)).size,
        lastUpdated: records[0]?.timestamp || ''
      });
    } catch (error) {
      console.error('Error loading right pane data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadIncidentData = async (background = false) => {
    const request = ++incidentRequest.current;
    if (!background) setLoading(true);

    try {
      const [entries, types, calls, completions, cancellations] = await Promise.all([
        loadAllRows<EdobIncidentEntry>('eDOB entries', (start, end) => supabase
          .from('03_ecc_01_edob_01_entries').select('id, edob_entry_number, emergency_incident_number, incident_type, incident_date, incident_time, created_at')
          .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, end)),
        loadAllRows<IncidentTypeClassification>('incident types', (start, end) => supabase
          .from('03_ecc_01_edob_02_incident_types').select('name, display_name, incident_types')
          .order('id').range(start, end)),
        loadAllRows<IncidentSummary>('call-taking records', (start, end) => supabase
          .from('03_ecc_03_01_Incident_Call_Taking')
          .select('incident_number, incident_date, incident_time, incident_category, incident_sub_category, street_name, suburb')
          .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, end)),
        loadAllRows<IncidentNumberRecord>('completed records', (start, end) => supabase
          .from('03_ecc_03_13_Record_Lock_Status').select('incident_number').order('id').range(start, end)),
        loadAllRows<IncidentCancellationRecord>('cancellations', (start, end) => supabase
          .from('03_ecc_03_05_Incident_Cancellations').select('incident_number, cancel_reason').order('id').range(start, end))
      ]);

      const groups = buildIncidentGroups(entries, types, calls, completions, cancellations);
      if (request === incidentRequest.current) {
        setIncidentGroups(groups);
        setIncidentError(null);
      }
    } catch (error) {
      console.error('Error loading incident status lists:', error);
      if (request === incidentRequest.current) {
        setIncidentError(error instanceof Error ? error.message : 'Incident status lists could not be loaded. Check the browser console for details.');
      }
    } finally {
      if (request === incidentRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const requestRef = incidentRequest;
    const initializeRightPane = async () => {
      await trackPageVisit();
      if (!active) return;
      if (showIncidentStatus) {
        await loadIncidentData();
      } else {
        await loadRightPaneData();
      }
    };

    setLoading(true);
    initializeRightPane();
    if (!showIncidentStatus) return () => { active = false; };

    const refresh = () => { void loadIncidentData(true); };
    window.addEventListener('vfh-incident-status-changed', refresh);
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      active = false;
      requestRef.current++;
      window.removeEventListener('vfh-incident-status-changed', refresh);
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [location.pathname, showIncidentStatus]);

  const trackPageVisit = async () => {
    try {
      const sessionId = sessionStorage.getItem('virtual_firehouse_session_id') || crypto.randomUUID();
      sessionStorage.setItem('virtual_firehouse_session_id', sessionId);

      const trackingKey = `virtual_firehouse_tracked:${sessionId}:${window.location.pathname}`;
      if (sessionStorage.getItem(trackingKey)) {
        return;
      }

      const { error } = await supabase
        .from('visitor_statistics')
        .insert({
          page_url: window.location.pathname,
          ip_address: 'Unknown',
          user_agent: navigator.userAgent,
          session_id: sessionId,
          referrer: document.referrer
        });

      if (error) {
        throw error;
      }

      sessionStorage.setItem(trackingKey, 'true');
    } catch (error) {
      console.error('Error tracking page visit:', error);
    }
  };

  const handleVisitorStatsClick = () => {
    navigate('/visitor-statistics');
  };

  const selectPendingIncident = (incident: IncidentSummary) => {
    if (!incident.incident_date || !incident.incident_time) {
      setIncidentError('The selected incident is missing its date or time.');
      return;
    }
    const current = localStorage.getItem('vfh_current_incident_number');
    if (current && current !== incident.incident_number && localStorage.getItem('vfh_call_taking_form') &&
      !window.confirm('Switch incidents? Unsaved call-taking details for the current incident will be replaced.')) return;
    navigate('/control/emergency-incident-logging/call-taking', {
      state: { selectedIncident: { incidentNumber: incident.incident_number, incidentDate: incident.incident_date, incidentTime: incident.incident_time } }
    });
  };

  if (showIncidentStatus) {
    const status = loading ? 'loading' : incidentError ? 'error' : 'ready';
    return (
      <div style={{ background: '#E1E1E1', padding: '5px', borderLeft: '1px solid #CCCCCC', height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {incidentError && !loading && (
          <div role="alert" style={{ color: '#842029', fontSize: '12px', textAlign: 'center' }}>
            <p>{incidentError}</p>
            <button type="button" onClick={() => loadIncidentData()}>Retry</button>
          </div>
        )}
        <IncidentStatusSection title="Incidents to Dispatched" incidents={incidentGroups.toDispatch} status={status} onSelect={selectPendingIncident} />
        <IncidentStatusSection title="Incidents in Progress" incidents={incidentGroups.inProgress} status={status} equalSize />
        <IncidentStatusSection title="Completed Incidents" incidents={incidentGroups.completed} status={status} equalSize />
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: '10px', textAlign: 'center' }}>
        Loading...
      </div>
    );
  }

  return (
    <div style={{ background: '#E1E1E1', padding: '5px', borderLeft: '1px solid #CCCCCC', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Row 1: Section Head Title - aligned to top */}
      <div style={{
        background: '#FF9900',
        color: 'white',
        padding: '8px 16px',
        fontFamily: 'Verdana, Arial, sans-serif',
        fontSize: '11px',
        fontWeight: 'bold',
        textAlign: 'center',
        border: '1px solid #E68900',
        borderRadius: '0',
        width: '100%',
        marginBottom: '0',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.2)',
        cursor: 'default'
      }}>
        {sectionHead?.title || 'Section Head'}
      </div>
      
      {/* Row 2: Section Head Picture - no space between row 1 and 2 */}
      <DirectorImageContainer style={{ marginTop: '0', marginBottom: '5px' }}>
        <img 
          src={sectionHead?.image_url || '/images/Director.png'} 
          alt={sectionHead?.name || 'Section Head'}
          title={sectionHead?.name || 'Section Head'}
        />
      </DirectorImageContainer>
      
      {/* Row 3: Advertiser Name - spacing added between row 2 and 3 */}
      <div style={{
        background: '#FF9900',
        color: 'white',
        padding: '8px 16px',
        fontFamily: 'Verdana, Arial, sans-serif',
        fontSize: '11px',
        fontWeight: 'bold',
        textAlign: 'center',
        border: '1px solid #E68900',
        borderRadius: '0',
        width: '100%',
        marginTop: '0',
        marginBottom: '0',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.2)',
        cursor: 'default'
      }}>
        {advertiser?.name || 'Advertise Here'}
      </div>
      
      {/* Row 4: Advertising Space - bigger spacing allocation */}
      <AdvertiseImageContainer style={{ flex: '1', display: 'flex', alignItems: 'center', marginTop: '0', marginBottom: '5px' }}>
        <img 
          src={advertiser?.content_url || '/images/AdvertiseHere.png'} 
          alt={advertiser?.name || 'Advertise Here'}
          style={{ width: '100%', height: 'auto', maxHeight: '100%', objectFit: 'contain' }}
        />
      </AdvertiseImageContainer>
      
      {/* Spacer to push visitor stats to bottom */}
      <div style={{ flex: '0 0 auto' }}></div>
      
      {/* Row 5: Visitor Stats Title - spacing added between row 4 and 5 */}
      <div style={{
        background: '#FF9900',
        color: 'white',
        padding: '8px 16px',
        fontFamily: 'Verdana, Arial, sans-serif',
        fontSize: '11px',
        fontWeight: 'bold',
        textAlign: 'center',
        border: '1px solid #E68900',
        borderRadius: '0',
        width: '100%',
        marginTop: '0',
        marginBottom: '0',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2), inset 0 -1px 0 rgba(0,0,0,0.2)',
        cursor: 'default'
      }}>
        Visitor Stats
      </div>
      
      {/* Row 6: Visitor Statistics Counter - aligned to bottom */}
      <div 
        style={{ 
          background: '#4682B4', 
          color: 'white', 
          padding: '10px', 
          textAlign: 'center', 
          cursor: 'pointer',
          border: '1px solid #36678F',
          fontSize: '12px',
          fontWeight: 'bold',
          marginTop: '0'
        }}
        onClick={handleVisitorStatsClick}
        title="Click for detailed visitor statistics"
      >
        <div>Total Visitors: {visitorStats?.totalVisitors || 0}</div>
        <div>Today: {visitorStats?.todayVisitors || 0}</div>
        <div style={{ fontSize: '10px', marginTop: '5px', opacity: 0.8 }}>
          Last Updated: {visitorStats?.lastUpdated ? formatDateTime(visitorStats.lastUpdated) : 'N/A'}
        </div>
      </div>
    </div>
  );
};