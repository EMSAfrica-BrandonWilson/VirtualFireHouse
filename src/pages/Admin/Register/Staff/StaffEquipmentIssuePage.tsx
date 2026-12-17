import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { usePageImage } from '../../../../hooks/usePageImage';
import { useAuth } from '../../../../contexts/AuthContext';
import { supabase } from '../../../../lib/supabase';
import { getPDFLogo } from '../../../../utils/companyLogo';
import { createEquipmentIssuedPdf } from './equipmentIssuedPdf';
import { loadStaffHeadingInfo } from './loadStaffHeadingInfo';
import { StaffEquipmentOptionsModal } from './StaffEquipmentOptionsModal';
import { type StaffEquipmentOption, type StaffEquipmentType } from './staffEquipmentOptions';

const Main = styled.main`margin: 10px; font-family: 'Segoe UI Variable Display', 'Poppins', Arial, sans-serif; font-size: 112.5%;`;
const Header = styled.div`display: flex; flex-wrap: wrap; align-items: flex-start; gap: 20px; margin-bottom: 2rem;`;
const HeaderText = styled.div`flex: 1; min-width: min(100%, 300px);`;
const Title = styled.h1`font-size: 2.2rem; color: #ff9900; font-weight: bold; margin-bottom: 10px;`;
const Divider = styled.hr`width: 100%; border: 5px solid #ff9900; border-radius: 3px; margin: 15px 0;`;
const Paragraph = styled.p`font-size: 125%; letter-spacing: 1.25px; line-height: 1.4; margin-bottom: 15px;`;
const Image = styled.img`width: 200px; max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 2px 8px #0002;`;
const Placeholder = styled.div`width: 200px; height: 160px; background: #f5f5f5; border-radius: 8px; display: grid; place-items: center; color: #666;`;
const Panel = styled.section`margin-bottom: 2rem; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px; background: #fafafa;`;
const Section = styled.section`background: white; border: 1px solid #ddd; border-radius: 8px; padding: 20px; margin: 24px 0;`;
const Heading = styled.h2`font-size: 1.3rem; color: #1177bb; border-bottom: 2px solid #ff9900; padding-bottom: 10px;`;
const SectionHeading = styled.div`display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; h3 { color: #1177bb; margin: 0; font-size: 1.25rem; }`;
const LinkButton = styled.button`padding: 4px; border: 0; background: none; font: inherit; color: #925600; text-decoration: underline; cursor: pointer;`;
const ItemList = styled.div`overflow-x: auto; margin-top: 12px;`;
const itemColumns = `display: grid; grid-template-columns: minmax(160px, 1fr) minmax(130px, 1fr) minmax(120px, 1fr) minmax(180px, 1.5fr); align-items: center; gap: 12px; min-width: 650px; box-sizing: border-box;`;
const ItemHeadings = styled.div`${itemColumns} padding: 0 9px 6px; color: #1177bb; font-weight: 600;`;
const Item = styled.div`${itemColumns} background: #f9f9f9; border: 1px solid #ddd; border-radius: 6px; padding: 5px 8px; margin: 4px 0;`;
const ItemLabel = styled.label`display: flex; align-items: center; gap: 10px; font-size: 1.12rem; font-weight: 600; color: #333; overflow-wrap: anywhere; input { width: 20px; height: 20px; flex: none; }`;
const controlStyles = `box-sizing: border-box; width: 100%; min-width: 0; padding: 5px 8px; border: 2px solid #ccc; border-radius: 6px; font: inherit; color: #222; background: white; &:disabled { background: #eee; color: #666; } &:focus-visible { outline: 3px solid #1177bb; outline-offset: 1px; }`;
const Input = styled.input`${controlStyles}`;
const Select = styled.select`${controlStyles}`;
const TextArea = styled.textarea`${controlStyles} min-height: 36px; resize: vertical;`;
const Actions = styled.div`display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px;`;
const Button = styled.button`padding: 10px 18px; border: 0; border-radius: 6px; font: inherit; font-weight: 600; background: #1177bb; color: white; cursor: pointer; &:disabled { background: #777; cursor: not-allowed; }`;
const SecondaryButton = styled(Button)`background: #555;`;
const Message = styled.div<{ $error?: boolean }>`padding: 12px; margin: 12px 0; border-radius: 6px; background: ${p => p.$error ? '#fee' : '#eef8ee'}; color: ${p => p.$error ? '#922' : '#235c28'};`;
const Warning = styled.div`background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; color: #664d03;`;
const HistoryItem = styled.li`padding: 12px; margin: 10px 0; background: white; border: 1px solid #ddd; border-radius: 6px; overflow-wrap: anywhere; p { margin: 5px 0; }`;
const EventGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(200px, 20% - 9.6px)), 1fr));
  gap: 12px;
  padding: 0;
  list-style: none;
  ${HistoryItem} { margin: 0; min-width: 0; }
`;

interface Draft { selected: boolean; condition: 'New' | 'Used'; size: string; comments: string }
interface IssueEvent { id: number; staff_id: number; item_type: string; item_id: number; item_name: string; condition: string; size: string | null; comments: string | null; issued_at: string }
interface LegacyIssue { id: number | string; item_type: string; item_id: number; quantity: number | null; condition: string | null; description: string | null; issue_date: string | null }
type Drafts = Record<StaffEquipmentType, Record<number, Draft>>;
type Uncertain = Record<StaffEquipmentType, 'none' | 'refresh' | 'review'>;
const types: StaffEquipmentType[] = ['uniform', 'ppe', 'equipment'];
const labels: Record<StaffEquipmentType, string> = { uniform: 'Uniform', ppe: 'PPE', equipment: 'Equipment' };
const blankDraft = (): Draft => ({ selected: false, condition: 'New', size: '', comments: '' });
const blankDrafts = (): Drafts => ({ uniform: {}, ppe: {}, equipment: {} });
const initialUncertain = (): Uncertain => ({ uniform: 'none', ppe: 'none', equipment: 'none' });

export const StaffEquipmentIssuePage: React.FC = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { imageUrl, loading: imageLoading } = usePageImage('staff', '/images/Staff.png');
  const [staffId, setStaffId] = useState<number | null>(null);
  const [basicInfoCompleted, setBasicInfoCompleted] = useState(false);
  const [staffInfo, setStaffInfo] = useState<{ name: string; employeeNumber: string } | null>(null);
  const [staffInfoError, setStaffInfoError] = useState('');
  const [options, setOptions] = useState<StaffEquipmentOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [optionType, setOptionType] = useState<StaffEquipmentType | null>(null);
  const [drafts, setDrafts] = useState<Drafts>(blankDrafts);
  const [events, setEvents] = useState<IssueEvent[]>([]);
  const [legacy, setLegacy] = useState<LegacyIssue[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [legacyError, setLegacyError] = useState('');
  const [saving, setSaving] = useState<StaffEquipmentType | null>(null);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [uncertain, setUncertain] = useState<Uncertain>(initialUncertain);
  const [confirmed, setConfirmed] = useState<Record<StaffEquipmentType, boolean>>({ uniform: false, ppe: false, equipment: false });
  const [messages, setMessages] = useState<Partial<Record<StaffEquipmentType, { error: boolean; text: string }>>>({});
  const busy = useRef(false);
  const refreshing = useRef(false);
  const hasDrafts = types.some(type => Object.keys(drafts[type]).length > 0);

  const loadOptions = async () => {
    setOptionsLoading(true);
    setOptionsError('');
    try {
      const { data, error } = await supabase.from('staff_equipment_options').select('id, item_type, name').order('name');
      if (error) throw error;
      setOptions(data || []);
    } catch (error) {
      console.error('Error loading equipment options:', error);
      setOptionsError('Unable to load equipment options. Please check the database setup and try again.');
    } finally { setOptionsLoading(false); }
  };

  const refreshHistory = async (id: number) => {
    if (busy.current || refreshing.current) return;
    refreshing.current = true;
    setHistoryLoading(true);
    setEventsError('');
    setLegacyError('');
    const loadEvents = async (): Promise<IssueEvent[]> => {
      const rows: IssueEvent[] = [];
      for (;;) {
        const { data, error, count } = await supabase.from('staff_equipment_issue_events')
          .select('id, staff_id, item_type, item_id, item_name, condition, size, comments, issued_at', { count: 'exact' })
          .eq('staff_id', id).order('issued_at', { ascending: false }).order('id', { ascending: false })
          .range(rows.length, rows.length + 499);
        if (error) throw error;
        if (!data || count === null) throw new Error('Issue history count unavailable');
        rows.push(...data);
        if (rows.length >= count) break;
        if (!data.length) throw new Error('Issue history pagination incomplete');
      }
      return Array.from(new Map(rows.map(row => [row.id, row])).values());
    };
    const loadLegacy = async (): Promise<LegacyIssue[]> => {
      const rows: LegacyIssue[] = [];
      for (;;) {
        const { data, error, count } = await supabase.from('02_admin_staff_8_equipment_issued')
          .select('id, item_type, item_id, quantity, condition, description, issue_date', { count: 'exact' })
          .eq('staff_id', id).order('issue_date', { ascending: false }).order('id', { ascending: false })
          .range(rows.length, rows.length + 499);
        if (error) throw error;
        if (!data || count === null) throw new Error('Legacy history count unavailable');
        rows.push(...data);
        if (rows.length >= count) break;
        if (!data.length) throw new Error('Legacy history pagination incomplete');
      }
      return Array.from(new Map(rows.map(row => [row.id, row])).values());
    };
    const [eventResult, legacyResult] = await Promise.allSettled([loadEvents(), loadLegacy()]);
    if (eventResult.status === 'fulfilled') {
      setEvents(eventResult.value);
      setEventsLoaded(true);
      setUncertain(previous => ({ uniform: previous.uniform === 'refresh' ? 'review' : previous.uniform, ppe: previous.ppe === 'refresh' ? 'review' : previous.ppe, equipment: previous.equipment === 'refresh' ? 'review' : previous.equipment }));
      setConfirmed({ uniform: false, ppe: false, equipment: false });
    } else {
      console.error('Error loading issue history:', eventResult.reason);
      setEventsError('Unable to refresh issue history. The displayed events may be out of date; refresh before submitting or retrying.');
    }
    if (legacyResult.status === 'fulfilled') setLegacy(legacyResult.value);
    else {
      console.error('Error loading legacy issue history:', legacyResult.reason);
      setLegacyError('Unable to load legacy issue history. Retry refresh to see older records.');
    }
    refreshing.current = false;
    setHistoryLoading(false);
  };

  useEffect(() => {
    void loadOptions();
    const completed = sessionStorage.getItem('basic_info_completed') === 'true';
    setBasicInfoCompleted(completed);
    const stored = sessionStorage.getItem('current_staff_id');
    const id = stored ? Number(stored) : NaN;
    if (!Number.isInteger(id) || id <= 0) {
      if (completed) setStaffInfoError('No staff member is selected. Please select a staff member and try again.');
      return;
    }
    setStaffId(id);
    void loadStaffHeadingInfo(id).then(setStaffInfo).catch(error => {
      console.error('Error loading staff info:', error);
      setStaffInfoError('Unable to load staff information. Please check the selected staff member and try again.');
    });
    void refreshHistory(id);
  }, []);

  const updateDraft = (type: StaffEquipmentType, id: number, patch: Partial<Draft>) => {
    setDrafts(previous => ({ ...previous, [type]: { ...previous[type], [id]: { ...blankDraft(), ...previous[type][id], ...patch } } }));
  };

  const submit = async (type: StaffEquipmentType) => {
    if (!staffId || !staffInfo || !basicInfoCompleted || busy.current || refreshing.current || printingPdf || !eventsLoaded || eventsError || optionsLoading || optionsError || uncertain[type] === 'refresh' || (uncertain[type] === 'review' && !confirmed[type])) return;
    const selected = Object.entries(drafts[type]).filter(([, draft]) => draft.selected);
    if (!selected.length) {
      setMessages(previous => ({ ...previous, [type]: { error: true, text: 'Select at least one item to submit.' } }));
      return;
    }
    busy.current = true;
    setSaving(type);
    setMessages(previous => ({ ...previous, [type]: undefined }));
    try {
      const { data, error } = await supabase.rpc('append_staff_equipment_issues', {
        target_staff_id: staffId,
        target_item_type: type,
        issued_items: selected.map(([id, draft]) => ({ item_id: Number(id), condition: draft.condition, size: draft.size.trim() || null, comments: draft.comments.trim() || null }))
      });
      if (error) throw error;
      if (!Array.isArray(data) || data.length !== selected.length || data.some(row => row.id == null || !row.issued_at)) throw new Error('The saved issue events were not returned.');
      setEvents(previous => {
        const ids = new Set(data.map(row => row.id));
        return [...data, ...previous.filter(row => !ids.has(row.id))].sort((a, b) => b.issued_at.localeCompare(a.issued_at) || b.id - a.id);
      });
      setDrafts(previous => ({ ...previous, [type]: {} }));
      setUncertain(previous => ({ ...previous, [type]: 'none' }));
      setConfirmed(previous => ({ ...previous, [type]: false }));
      setMessages(previous => ({ ...previous, [type]: { error: false, text: `${labels[type]} issued successfully.` } }));
    } catch (error) {
      console.error('Error issuing equipment:', error);
      setUncertain(previous => ({ ...previous, [type]: 'refresh' }));
      setConfirmed(previous => ({ ...previous, [type]: false }));
      setMessages(previous => ({ ...previous, [type]: { error: true, text: 'The result could not be confirmed. Your selections are unchanged. Refresh history and check whether these items were saved before retrying; a network error may have occurred after saving.' } }));
    } finally { busy.current = false; setSaving(null); }
  };

  const handlePrintPdf = async () => {
    if (!staffInfo || historyLoading || saving || printingPdf || hasDrafts || !eventsLoaded || eventsError || legacyError || optionsLoading || optionsError || types.some(type => uncertain[type] === 'refresh') || (!events.length && !legacy.length)) return;
    setPrintingPdf(true);
    setPdfError('');
    try {
      const rows = [
        ...events.map(event => ({ itemName: event.item_name, category: event.item_type, issued: new Date(event.issued_at).toLocaleString(), condition: event.condition, size: event.size, quantity: null, comments: event.comments })),
        ...legacy.map(item => ({ itemName: options.find(option => option.id === item.item_id && option.item_type === item.item_type)?.name || `Unknown item #${item.item_id}`, category: item.item_type, issued: item.issue_date || '', condition: item.condition, size: null, quantity: item.quantity, comments: item.description }))
      ];
      const logo = await getPDFLogo();
      const doc = createEquipmentIssuedPdf(rows, staffInfo, logo, { profile: userProfile });
      const pdfKey = `pdf_Staff_Equipment_Issued_${Date.now()}`;
      sessionStorage.setItem(pdfKey, doc.output('datauristring'));
      sessionStorage.setItem('pdf_source_section', '/admin/register/staff/equipment-issued');
      sessionStorage.setItem('pdf_source_path', '/admin/register/staff/equipment-issued');
      navigate(`/pdf-viewer/${pdfKey}`);
    } catch (error) {
      console.error('Error generating staff equipment issued PDF:', error);
      setPdfError('Unable to generate the equipment issued PDF. Please try again.');
    } finally {
      setPrintingPdf(false);
    }
  };

  return <Main aria-label="Main content">
    <Header>
      <HeaderText><Title>Staff Equipment Issued</Title><Divider aria-hidden="true" /><Paragraph>Track and manage uniforms, PPE (Personal Protective Equipment), and other equipment issued to staff members. Select items and provide their condition, size, and comments.</Paragraph></HeaderText>
      {imageLoading ? <Placeholder>Loading image...</Placeholder> : imageUrl ? <Image src={imageUrl} alt="Staff Registration" onError={event => { event.currentTarget.src = '/images/Staff.png'; }} /> : <Placeholder>No image available</Placeholder>}
    </Header>
    <Panel aria-label="Issue equipment">
      {staffInfo && <Heading>Equipment Issued For: {staffInfo.name} {staffInfo.employeeNumber}</Heading>}
      {staffInfoError && <Message $error role="alert">{staffInfoError}</Message>}
      {!basicInfoCompleted && <Warning><strong>⚠️ Notice:</strong> Please complete the Basic Information form first before entering data on this page.</Warning>}
      {optionsError && <Message $error role="alert">{optionsError} <LinkButton type="button" onClick={loadOptions}>Retry options</LinkButton></Message>}
      <StaffEquipmentOptionsModal type={optionType} options={options.filter(item => item.item_type === optionType)} loading={optionsLoading} loadError={optionsError} onClose={() => setOptionType(null)} onAdded={item => setOptions(previous => [...previous, item].sort((a, b) => a.name.localeCompare(b.name)))} onRetry={loadOptions} />
      {types.map(type => <Section key={type} aria-labelledby={`${type}-heading`}>
        <SectionHeading><h3 id={`${type}-heading`}>{labels[type]} Issued</h3><LinkButton type="button" onClick={() => setOptionType(type)}>Update {labels[type]} Options</LinkButton></SectionHeading>
        {messages[type] && <Message $error={messages[type]?.error} role={messages[type]?.error ? 'alert' : 'status'}>{messages[type]?.text}</Message>}
        {uncertain[type] === 'refresh' && <Warning>Refresh issue history before submitting this section again, even if you cancel or change the selection.</Warning>}
        <form onSubmit={event => { event.preventDefault(); void submit(type); }}>
          {optionsLoading ? <p>Loading options...</p> : options.filter(item => item.item_type === type).length === 0 ? <p>No {labels[type]} options available.</p> : <ItemList role="region" aria-label={`${labels[type]} items; scroll horizontally to view all fields`} tabIndex={0}>
            <ItemHeadings aria-hidden="true"><span>Item</span><span>Item Condition</span><span>Item Size</span><span>Item Comments</span></ItemHeadings>
            {options.filter(item => item.item_type === type).map(item => {
              const draft = drafts[type][item.id] || blankDraft();
              const disabled = !draft.selected || !basicInfoCompleted || !staffId || !staffInfo || !!saving || printingPdf;
              return <Item key={item.id}>
                <ItemLabel><input type="checkbox" checked={draft.selected} disabled={!basicInfoCompleted || !staffId || !staffInfo || !!saving || printingPdf} onChange={event => updateDraft(type, item.id, { selected: event.target.checked })} />{item.name}</ItemLabel>
                <Select aria-label={`Item condition for ${item.name}`} value={draft.condition} disabled={disabled} onChange={event => updateDraft(type, item.id, { condition: event.target.value as Draft['condition'] })}><option value="New">New</option><option value="Used">Used</option></Select>
                <Input aria-label={`Item size for ${item.name}`} maxLength={100} value={draft.size} disabled={disabled} onChange={event => updateDraft(type, item.id, { size: event.target.value })} />
                <TextArea aria-label={`Item comments for ${item.name}`} maxLength={2000} rows={1} value={draft.comments} disabled={disabled} onChange={event => updateDraft(type, item.id, { comments: event.target.value })} />
              </Item>;
            })}
          </ItemList>}
          {uncertain[type] === 'review' && <ItemLabel><input type="checkbox" checked={confirmed[type]} onChange={event => setConfirmed(previous => ({ ...previous, [type]: event.target.checked }))} />I reviewed the refreshed history and want to retry this {labels[type]} submission.</ItemLabel>}
          <Actions><Button type="submit" disabled={!basicInfoCompleted || !staffId || !staffInfo || !!saving || printingPdf || historyLoading || !eventsLoaded || !!eventsError || optionsLoading || !!optionsError || uncertain[type] === 'refresh' || (uncertain[type] === 'review' && !confirmed[type])}>{saving === type ? 'Submitting...' : `Submit ${labels[type]}`}</Button><SecondaryButton type="button" disabled={!!saving || printingPdf} onClick={() => { setDrafts(previous => ({ ...previous, [type]: {} })); setMessages(previous => ({ ...previous, [type]: undefined })); setConfirmed(previous => ({ ...previous, [type]: false })); }}>Cancel {labels[type]}</SecondaryButton></Actions>
        </form>
      </Section>)}
    </Panel>
    <Panel aria-labelledby="history-heading">
      <Heading id="history-heading">Issue History</Heading>
      <Button type="button" disabled={!staffId || historyLoading || !!saving || printingPdf} onClick={() => { if (staffId) void refreshHistory(staffId); }}>{historyLoading ? 'Refreshing...' : 'Refresh History'}</Button>
      {eventsError && <Message $error role="alert">{eventsError}</Message>}
      {legacyError && <Message $error role="alert">{legacyError}</Message>}
      <h3>Recent issue events</h3>
      {events.length ? <EventGrid>{events.map(event => <HistoryItem key={event.id}><strong>{event.item_name}</strong> ({event.item_type})<p>Issued: {new Date(event.issued_at).toLocaleString()}</p><p>Condition: {event.condition} · Size: {event.size || '—'}</p><p>Comments: {event.comments || '—'}</p></HistoryItem>)}</EventGrid> : <p>{historyLoading ? 'Loading issue events...' : eventsError ? 'Issue events could not be loaded.' : 'No issue events recorded.'}</p>}
      {pdfError && <Message $error role="alert">{pdfError}</Message>}
      <Button type="button" onClick={handlePrintPdf} disabled={!staffInfo || historyLoading || !!saving || printingPdf || hasDrafts || !eventsLoaded || !!eventsError || !!legacyError || optionsLoading || !!optionsError || types.some(type => uncertain[type] === 'refresh') || (!events.length && !legacy.length)}>{printingPdf ? 'Generating PDF...' : 'Print Issued Items to PDF'}</Button>
      <p>The report includes recent issue events and legacy records.{hasDrafts && ' Submit or cancel your item selections before printing.'}</p>
      <h3>Legacy records</h3><p>Legacy records have an issue date but no timestamp.</p>
      {legacy.length ? <ul>{legacy.map((item, index) => <HistoryItem key={`${item.id}-${index}`}><strong>{options.find(option => option.id === item.item_id && option.item_type === item.item_type)?.name || `Unknown item #${item.item_id}`}</strong> ({item.item_type})<p>Issue date: {item.issue_date || '—'}</p><p>Condition: {item.condition || '—'} · Quantity: {item.quantity ?? '—'}</p><p>Description: {item.description || '—'}</p></HistoryItem>)}</ul> : <p>{historyLoading ? 'Loading legacy records...' : legacyError ? 'Legacy records could not be loaded.' : 'No legacy records.'}</p>}
    </Panel>
  </Main>;
};
