import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { useAccountRole } from '../../hooks/useAccountRole';
import { isIncidentWorkflowReadOnly } from '../../lib/accountAccess';
import { DropdownOptionsModal } from '../../components/UI/DropdownOptionsModal';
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
const PropertyLayout = styled(FormGrid)`
  input, select { box-sizing: border-box; }
`;

const SelectInline = styled.div`
  display: flex;
  gap: 8px;
  align-items: center;
  select { min-width: 0; }
`;

const PropertiesList = styled.ul`
  display: grid;
  gap: 12px;
  list-style: none;
  padding: 0;
  margin: 0;
`;

const PropertyItem = styled.li`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px;
  border: 1px solid #eee;
  border-radius: 6px;
  overflow-wrap: anywhere;
`;

type PropertyRecord = { owner_name: string | null; owner_contact: string | null; occupant_name: string | null; occupant_contact: string | null; legal_description: string | null; property_type: string | null };
const propertyColumns = ['owner_name', 'owner_contact', 'occupant_name', 'occupant_contact', 'legal_description', 'property_type'] as const;
const validProperty = (value: unknown): value is PropertyRecord => {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return propertyColumns.every(column => row[column] === null || typeof row[column] === 'string');
};

const GuestPropertyInformation: React.FC<{ canRead: boolean }> = ({ canRead }) => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-property-information', '/images/ControlRoom.png');
  const navigate = useNavigate();
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [result, setResult] = useState<{ parent: PropertyRecord | null; items: PropertyRecord[]; error: boolean } | null>(null);

  useEffect(() => {
    if (!canRead || !incidentNumber) return;
    let active = true;
    const load = async () => {
      const columns = propertyColumns.join(', ');
      const [parent, items] = await Promise.all([
        supabase.from('03_ecc_03_08_Property_Information').select(columns).eq('incident_number', incidentNumber).maybeSingle(),
        supabase.from('03_ecc_03_08_Property_Information_Items').select(columns).eq('incident_number', incidentNumber),
      ]);
      if (parent.error || items.error) throw parent.error || items.error;
      const parentData: unknown = parent.data;
      const itemData: unknown = items.data;
      if ((parentData !== null && !validProperty(parentData)) || !Array.isArray(itemData) || !itemData.every(validProperty)) {
        throw new Error('Invalid property information response');
      }
      return { parent: parentData as PropertyRecord | null, items: itemData as PropertyRecord[], error: false };
    };
    load().then(data => { if (active) setResult(data); }).catch((error: unknown) => {
      console.error('Failed to load property information:', error);
      if (active) setResult({ parent: null, items: [], error: true });
    });
    return () => { active = false; };
  }, [canRead, incidentNumber]);

  const renderRecord = (record: PropertyRecord) => <div style={{ overflowWrap: 'anywhere' }}>
    <div><strong>Owner:</strong> {record.owner_name || '—'}</div>
    <div><strong>Owner contact:</strong> {record.owner_contact || '—'}</div>
    <div><strong>Occupant:</strong> {record.occupant_name || '—'}</div>
    <div><strong>Occupant contact:</strong> {record.occupant_contact || '—'}</div>
    <div><strong>Legal:</strong> {record.legal_description || '—'}</div>
    <div><strong>Type:</strong> {record.property_type || '—'}</div>
  </div>;
  return <MainContent aria-label="Main content"><Section aria-labelledby="property-title">
    <FlexRow><Column style={{ flex: '1', minWidth: '0' }}><IncidentTitleRow incidentNumber={incidentNumber}><Title id="property-title">Property Information</Title></IncidentTitleRow><Divider aria-hidden="true" /><Paragraph>View property details involved in the incident.</Paragraph></Column>
      <ImageColumn>{imageLoading ? <ImagePlaceholder>Loading image...</ImagePlaceholder> : imageUrl ? <HeaderImage src={imageUrl} alt="Property Information" /> : <ImagePlaceholder>No image available</ImagePlaceholder>}</ImageColumn>
    </FlexRow>
    <FormPanel><p role="status">This account has read-only access to property information.</p>
      {canRead && (!incidentNumber ? <p>Select an incident to view property information.</p> : !result ? <p role="status">Loading property information...</p> : result.error ? <p role="alert">Unable to load property information. Please try again later.</p> :
        <PropertyLayout><div><FormSectionTitle>Property Details</FormSectionTitle>{result.parent ? renderRecord(result.parent) : <p>No saved property details.</p>}</div>
          <Section aria-labelledby="guest-properties-added"><FormSectionTitle as="h3" id="guest-properties-added">Properties Added</FormSectionTitle>{result.items.length ? <PropertiesList>{result.items.map((item, index) => <PropertyItem key={index}>{renderRecord(item)}</PropertyItem>)}</PropertiesList> : <p>No saved properties.</p>}</Section></PropertyLayout>)}
      <FormActions><FormButton type="button" $variant="secondary" onClick={() => navigate('/control/emergency-incident-logging/damage-loss')}>View Damage / Loss Reporting</FormButton></FormActions>
    </FormPanel>
  </Section></MainContent>;
};

export const IncidentPropertyInformation: React.FC = () => {
  const { role, loading, error } = useAccountRole();
  const readOnly = isIncidentWorkflowReadOnly(role, loading, error);
  const canRead = role === 'guest' && !loading && !error;
  return readOnly ? <GuestPropertyInformation key={canRead ? 'guest' : 'unresolved'} canRead={canRead} /> : <PropertyInformationEditor />;
};

const PropertyInformationEditor: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-property-information', '/images/ControlRoom.png');
  const [incidentNumber] = useState(() => localStorage.getItem('vfh_current_incident_number') || '');
  const [hydratedIncident, setHydratedIncident] = useState<string | null>(null);
  const snapshotReady = useRef(false);
  const listReady = useRef(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerContact, setOwnerContact] = useState('');
  const [occupantName, setOccupantName] = useState('');
  const [occupantContact, setOccupantContact] = useState('');
  const [legalDescription, setLegalDescription] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [legalOptions, setLegalOptions] = useState<string[]>(['Lot/Block', 'Erf Parcel Number']);
  const [typeOptions, setTypeOptions] = useState<string[]>(['Single-Family Dwelling', 'Commercial Warehouse', 'Apartment Building']);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [_newLegalOption, _setNewLegalOption] = useState('');
  const [_newTypeOption, _setNewTypeOption] = useState('');
  const [properties, setProperties] = useState<Array<{
    ownerName: string;
    ownerContact: string;
    occupantName: string;
    occupantContact: string;
    legalDescription: string;
    propertyType: string;
  }>>([]);
  const navigate = useNavigate();
  useEffect(() => {
    if (!incidentNumber) return;
    try {
      const saved = localStorage.getItem(`vfh_property_info:${incidentNumber}`);
      if (saved) {
        const p = JSON.parse(saved);
        setOwnerName(p.ownerName || '');
        setOwnerContact(p.ownerContact || '');
        setOccupantName(p.occupantName || '');
        setOccupantContact(p.occupantContact || '');
        setLegalDescription(p.legalDescription || '');
        setPropertyType(p.propertyType || '');
        if (Array.isArray(p.legalOptions)) setLegalOptions(p.legalOptions);
        if (Array.isArray(p.typeOptions)) setTypeOptions(p.typeOptions);
      }
      const savedList = localStorage.getItem(`vfh_property_info_list:${incidentNumber}`);
      if (savedList) {
        const arr = JSON.parse(savedList);
        if (Array.isArray(arr)) setProperties(arr);
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
    setHydratedIncident(incidentNumber);
  }, [incidentNumber]);
  useEffect(() => {
    if (!incidentNumber || hydratedIncident !== incidentNumber) return;
    if (!snapshotReady.current) { snapshotReady.current = true; return; }
    const snapshot = {
      ownerName, ownerContact, occupantName, occupantContact,
      legalDescription, propertyType,
      legalOptions, typeOptions
    };
    try { localStorage.setItem(`vfh_property_info:${incidentNumber}`, JSON.stringify(snapshot)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, ownerName, ownerContact, occupantName, occupantContact, legalDescription, propertyType, legalOptions, typeOptions, hydratedIncident]);
  useEffect(() => {
    if (!incidentNumber || hydratedIncident !== incidentNumber) return;
    if (!listReady.current) { listReady.current = true; return; }
    try { localStorage.setItem(`vfh_property_info_list:${incidentNumber}`, JSON.stringify(properties)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, properties, hydratedIncident]);
  
  
  
  
  const addProperty = () => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    const record = {
      ownerName: ownerName || '',
      ownerContact: ownerContact || '',
      occupantName: occupantName || '',
      occupantContact: occupantContact || '',
      legalDescription: legalDescription || '',
      propertyType: propertyType || ''
    };
    setProperties(prev => [...prev, record]);
    setOwnerName('');
    setOwnerContact('');
    setOccupantName('');
    setOccupantContact('');
    setLegalDescription('');
    setPropertyType('');
  };
  const removeProperty = (idx: number) => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    setProperties(prev => prev.filter((_, i) => i !== idx));
  };
  const handleSaveAndContinue = async () => {
    if (incidentNumber && hydratedIncident !== incidentNumber) return;
    try {
      const parent = {
        incident_number: incidentNumber || '',
        owner_name: ownerName || '',
        owner_contact: ownerContact || '',
        occupant_name: occupantName || '',
        occupant_contact: occupantContact || '',
        legal_description: legalDescription || '',
        property_type: propertyType || ''
      };
      const { error: upsertErr } = await supabase
        .from('03_ecc_03_08_Property_Information')
        .upsert([parent], { onConflict: 'incident_number' });
      if (upsertErr) {
        console.warn('Save Property Information failed:', upsertErr.message || upsertErr);
      }
      if (incidentNumber) {
        const { error: delItemsErr } = await supabase
          .from('03_ecc_03_08_Property_Information_Items')
          .delete()
          .eq('incident_number', incidentNumber);
        if (delItemsErr) {
          console.warn('Delete existing property items failed:', delItemsErr.message || delItemsErr);
        }
        const items = properties.map(p => ({
          incident_number: incidentNumber,
          owner_name: p.ownerName || '',
          owner_contact: p.ownerContact || '',
          occupant_name: p.occupantName || '',
          occupant_contact: p.occupantContact || '',
          legal_description: p.legalDescription || '',
          property_type: p.propertyType || ''
        }));
        if (items.length > 0) {
          const { error: insertItemsErr } = await supabase
            .from('03_ecc_03_08_Property_Information_Items')
            .insert(items);
          if (insertItemsErr) {
            console.warn('Insert property items failed:', insertItemsErr.message || insertItemsErr);
          }
        }
        const { error: delLegalErr } = await supabase
          .from('03_ecc_03_08_Property_Information_Legal_Options')
          .delete()
          .eq('incident_number', incidentNumber);
        if (delLegalErr) {
          console.warn('Delete legal options failed:', delLegalErr.message || delLegalErr);
        }
        const legalRows = legalOptions.map(opt => ({
          incident_number: incidentNumber,
          option_text: opt
        }));
        if (legalRows.length > 0) {
          const { error: insertLegalErr } = await supabase
            .from('03_ecc_03_08_Property_Information_Legal_Options')
            .insert(legalRows);
          if (insertLegalErr) {
            console.warn('Insert legal options failed:', insertLegalErr.message || insertLegalErr);
          }
        }
        const { error: delTypeErr } = await supabase
          .from('03_ecc_03_08_Property_Information_Type_Options')
          .delete()
          .eq('incident_number', incidentNumber);
        if (delTypeErr) {
          console.warn('Delete type options failed:', delTypeErr.message || delTypeErr);
        }
        const typeRows = typeOptions.map(opt => ({
          incident_number: incidentNumber,
          option_text: opt
        }));
        if (typeRows.length > 0) {
          const { error: insertTypeErr } = await supabase
            .from('03_ecc_03_08_Property_Information_Type_Options')
            .insert(typeRows);
          if (insertTypeErr) {
            console.warn('Insert type options failed:', insertTypeErr.message || insertTypeErr);
          }
        }
      }
    } catch (e: any) {
      console.warn('Unexpected error saving Property Information:', e?.message || e);
    } finally {
      navigate('/control/emergency-incident-logging/damage-loss');
    }
  };
  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="property-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="property-title">Property Information</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Record the property details involved in the incident. The incident number is shown for context.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Property Information" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            {incidentNumber && hydratedIncident !== incidentNumber && <p role="status">Loading property draft...</p>}
            {(!incidentNumber || hydratedIncident === incidentNumber) && <PropertyLayout>
              <div aria-label="Property fields">
                <FormSectionTitle>Property Details</FormSectionTitle>
                <FormField>
                  <FormLabel htmlFor="ownerName">Property Owner's Name</FormLabel>
                  <FormInput id="ownerName" name="ownerName" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Owner name" />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="ownerContact">Owner's Contact Information</FormLabel>
                  <FormInput id="ownerContact" name="ownerContact" value={ownerContact} onChange={(e) => setOwnerContact(e.target.value)} placeholder="Phone / Email" />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="occupantName">Occupant's Name (if different from owner)</FormLabel>
                  <FormInput id="occupantName" name="occupantName" value={occupantName} onChange={(e) => setOccupantName(e.target.value)} placeholder="Occupant name" />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="occupantContact">Occupant's Contact Information</FormLabel>
                  <FormInput id="occupantContact" name="occupantContact" value={occupantContact} onChange={(e) => setOccupantContact(e.target.value)} placeholder="Phone / Email" />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="legalDescription">Legal Description of the Property</FormLabel>
                  <SelectInline>
                    <FormSelect id="legalDescription" name="legalDescription" value={legalDescription} onChange={(e) => setLegalDescription(e.target.value)}>
                      <option value="">Select...</option>
                      {legalOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </FormSelect>
                    <FormButton type="button" onClick={() => setShowLegalModal(true)}>Options</FormButton>
                  </SelectInline>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="propertyType">Type of Property</FormLabel>
                  <SelectInline>
                    <FormSelect id="propertyType" name="propertyType" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
                      <option value="">Select...</option>
                      {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </FormSelect>
                    <FormButton type="button" onClick={() => setShowTypeModal(true)}>Options</FormButton>
                  </SelectInline>
                </FormField>
                <FormButton type="button" onClick={addProperty}>Add Property</FormButton>
              </div>
              <Section aria-labelledby="properties-added">
                <FormSectionTitle as="h3" id="properties-added">Properties Added</FormSectionTitle>
                {properties.length === 0 ? (
                  <p style={{ color: '#666' }}>No properties added yet.</p>
                ) : (
                  <PropertiesList>
                    {properties.map((p, idx) => (
                      <PropertyItem key={idx}>
                        <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeProperty(idx)}>Remove</FormButton>
                        <div style={{ minWidth: 0 }}>
                          <div><strong>Owner:</strong> {p.ownerName || '—'}</div>
                          <div><strong>Type:</strong> {p.propertyType || '—'}</div>
                          <div><strong>Legal:</strong> {p.legalDescription || '—'}</div>
                        </div>
                      </PropertyItem>
                    ))}
                  </PropertiesList>
                )}
              </Section>
            </PropertyLayout>}
            <FormActions>
              <FormButton type="button" onClick={handleSaveAndContinue} disabled={!!incidentNumber && hydratedIncident !== incidentNumber}>Save & Continue to Damage / Loss Reporting</FormButton>
            </FormActions>
          </FormPanel>
            <DropdownOptionsModal
              isOpen={showLegalModal}
              title="Manage Legal Description Options"
              options={legalOptions}
              onClose={() => setShowLegalModal(false)}
              onUpdate={(next) => setLegalOptions(next)}
            />
            <DropdownOptionsModal
              isOpen={showTypeModal}
              title="Manage Property Type Options"
              options={typeOptions}
              onClose={() => setShowTypeModal(false)}
              onUpdate={(next) => setTypeOptions(next)}
            />
                </div>
              </Section>
            </MainContent>
  );
};
