import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { IncidentTitleRow } from '../../components/UI/IncidentTitleRow';
import { FormActions, FormButton, FormField, FormGrid, FormInput, FormLabel, FormPanel, FormSectionTitle, FormSelect } from '../../components/forms/FormDesignSystem';
import { usePageImage } from '../../hooks/usePageImage';
import { supabase } from '../../lib/supabase';
import { DropdownOptionsModal } from '../../components/UI/DropdownOptionsModal';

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
const EquipmentLayout = styled(FormGrid)`
  input, select { box-sizing: border-box; }
`;

const SelectInline = styled.div`
  display: flex;
  gap: 8px;
  align-items: center;
  select { min-width: 0; }
`;

const ItemList = styled.ul`
  display: grid;
  gap: 12px;
  list-style: none;
  padding: 0;
  margin: 0;
`;

const Item = styled.li`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 8px;
  border: 1px solid #eee;
  border-radius: 6px;
  overflow-wrap: anywhere;
`;

export const IncidentEquipmentUsed: React.FC = () => {
  const { imageUrl, loading: imageLoading } = usePageImage('incident-equipment-used', '/images/ControlRoom.png');
  const [incidentNumber, setIncidentNumber] = useState('');
  const [equipmentUsed, setEquipmentUsed] = useState('');
  const [equipmentOptions, setEquipmentOptions] = useState<string[]>(['Fire Engine', 'Rescue Saw', 'Thermal Camera']);
  const [showEquipModal, setShowEquipModal] = useState(false);
  const [vehiclesUsed, setVehiclesUsed] = useState('');
  const [vehiclesOptions, setVehiclesOptions] = useState<string[]>(['Engine 1', 'Rescue 2', 'Ladder 1', 'Tender 3']);
  const [quantity, setQuantity] = useState('');
  const [timeUsed, setTimeUsed] = useState('');
  const [perUnitRate, setPerUnitRate] = useState('');
  const [costOfUse, setCostOfUse] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const navigate = useNavigate();
  useEffect(() => {
    const inc = localStorage.getItem('vfh_current_incident_number') || '';
    setIncidentNumber(inc);
    if (!inc) return;
    try {
      const saved = localStorage.getItem(`vfh_equipment_used:${inc}`);
      if (saved) {
        const p = JSON.parse(saved);
        setEquipmentUsed(p.equipmentUsed || '');
        if (Array.isArray(p.equipmentOptions)) setEquipmentOptions(p.equipmentOptions);
        setVehiclesUsed(p.vehiclesUsed || '');
        if (Array.isArray(p.vehiclesOptions)) setVehiclesOptions(p.vehiclesOptions);
        setQuantity(p.quantity || '');
        setTimeUsed(p.timeUsed || '');
        setPerUnitRate(p.perUnitRate || '');
        setCostOfUse(p.costOfUse || '');
        if (Array.isArray(p.items)) setItems(p.items);
      }
    } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, []);
  useEffect(() => {
    if (!incidentNumber) return;
    const snapshot = { equipmentUsed, equipmentOptions, vehiclesUsed, vehiclesOptions, quantity, timeUsed, perUnitRate, costOfUse, items };
    try { localStorage.setItem(`vfh_equipment_used:${incidentNumber}`, JSON.stringify(snapshot)); } catch { /* Best-effort operation; errors are intentionally ignored. */ }
  }, [incidentNumber, equipmentUsed, equipmentOptions, vehiclesUsed, vehiclesOptions, quantity, timeUsed, perUnitRate, costOfUse, items]);
  useEffect(() => {
    const q = parseFloat(quantity || '0') || 0;
    const r = parseFloat(perUnitRate || '0') || 0;
    const c = q * r;
    setCostOfUse(Number.isFinite(c) ? c.toFixed(2) : '');
  }, [quantity, perUnitRate]);
  const totalCost = (() => {
    const sum = items.reduce((acc, it) => {
      if (it.type === 'Equipment') {
        const v = parseFloat(it.costOfUse || '0') || 0;
        return acc + v;
      }
      return acc;
    }, 0);
    return Number.isFinite(sum) ? sum.toFixed(2) : '';
  })();
  const handleSaveAndContinue = async () => {
    try {
      if (!incidentNumber) {
        navigate('/control/emergency-incident-logging/route-finder');
        return;
      }
      const { error: delErr } = await supabase
        .from('03_ecc_03_07_Equipment_Used')
        .delete()
        .eq('incident_number', incidentNumber);
      if (delErr) {
        console.warn('Delete existing Equipment Used items failed:', delErr.message || delErr);
      }
      const rows = items.map(it => ({
        incident_number: incidentNumber,
        item_type: it.type,
        item_name: it.name,
        quantity: it.type === 'Equipment' ? ((it.quantity && it.quantity !== '') ? parseFloat(it.quantity) : null) : null,
        time_used: it.type === 'Equipment' ? (it.timeUsed || null) : null,
        per_unit_rate: it.type === 'Equipment' ? ((it.perUnitRate && it.perUnitRate !== '') ? parseFloat(it.perUnitRate) : null) : null
      }));
      if (rows.length > 0) {
        const { error: insErr } = await supabase
          .from('03_ecc_03_07_Equipment_Used')
          .insert(rows);
        if (insErr) {
          console.warn('Insert Equipment Used items failed:', insErr.message || insErr);
        }
      }
    } catch (e: any) {
      console.warn('Unexpected error saving Equipment Used items:', e?.message || e);
    } finally {
      navigate('/control/emergency-incident-logging/route-finder');
    }
  };
  const addVehicle = () => {
    if (!vehiclesUsed) return;
    const next = [...items, { type: 'Vehicle', name: vehiclesUsed }];
    setItems(next);
  };
  const addEquipment = () => {
    if (!equipmentUsed) return;
    const next = [...items, { type: 'Equipment', name: equipmentUsed, quantity, timeUsed, perUnitRate, costOfUse }];
    setItems(next);
  };
  const removeItem = (idx: number) => {
    const next = items.slice();
    next.splice(idx, 1);
    setItems(next);
  };
  return (
    <MainContent aria-label="Main content">
      <Section aria-labelledby="equipment-title">
        <div style={{ marginTop: '10px' }}>
          <FlexRow>
            <Column style={{ flex: '1', minWidth: '0' }}>
              <IncidentTitleRow incidentNumber={incidentNumber}>
                <Title id="equipment-title">Equipment Used</Title>
              </IncidentTitleRow>
              <Divider aria-hidden="true" />
              <Paragraph>
                Record equipment and tools utilized during the incident response. The incident number is shown for context.
              </Paragraph>
            </Column>
            <ImageColumn>
              {imageLoading ? (
                <ImagePlaceholder>Loading image...</ImagePlaceholder>
              ) : imageUrl ? (
                <HeaderImage src={imageUrl} alt="Equipment Used" onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.src = '/images/ControlRoom.png'; }} />
              ) : (
                <ImagePlaceholder>No image available</ImagePlaceholder>
              )}
            </ImageColumn>
          </FlexRow>
          <FormPanel>
            <EquipmentLayout>
              <div aria-label="Equipment fields">
                <FormSectionTitle>Equipment Details</FormSectionTitle>
                <FormField>
                  <FormLabel htmlFor="vehiclesUsed">Fire Vehicles Used</FormLabel>
                  <SelectInline>
                    <FormSelect id="vehiclesUsed" name="vehiclesUsed" value={vehiclesUsed} onChange={(e) => setVehiclesUsed(e.target.value)}>
                      <option value="">Select...</option>
                      {vehiclesOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </FormSelect>
                    <FormButton type="button" onClick={addVehicle}>Add Vehicle</FormButton>
                  </SelectInline>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="equipmentUsed">Equipment Used</FormLabel>
                  <SelectInline>
                    <FormSelect id="equipmentUsed" name="equipmentUsed" value={equipmentUsed} onChange={(e) => setEquipmentUsed(e.target.value)}>
                      <option value="">Select...</option>
                      {equipmentOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </FormSelect>
                    <FormButton type="button" onClick={() => setShowEquipModal(true)}>Options</FormButton>
                  </SelectInline>
                </FormField>
                <FormField>
                  <FormLabel htmlFor="quantity">Quantity</FormLabel>
                  <FormInput id="quantity" name="quantity" type="number" min="0" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="timeUsed">Time Used</FormLabel>
                  <FormInput id="timeUsed" name="timeUsed" type="time" value={timeUsed} onChange={(e) => setTimeUsed(e.target.value)} />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="perUnitRate">Per Unit Rate</FormLabel>
                  <FormInput id="perUnitRate" name="perUnitRate" type="number" min="0" step="0.01" value={perUnitRate} onChange={(e) => setPerUnitRate(e.target.value)} />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="costOfUse">Cost of Use</FormLabel>
                  <FormInput id="costOfUse" name="costOfUse" type="number" step="0.01" value={costOfUse} readOnly />
                </FormField>
                <FormField>
                  <FormLabel htmlFor="totalCost">Total Cost</FormLabel>
                  <FormInput id="totalCost" name="totalCost" type="number" step="0.01" value={totalCost} readOnly />
                </FormField>
                <FormButton type="button" onClick={addEquipment}>Add Equipment</FormButton>
              </div>
              <Section aria-labelledby="equipment-items-title">
                <FormSectionTitle as="h3" id="equipment-items-title">Items Added</FormSectionTitle>
                {items.length === 0 ? (
                  <p style={{ color: '#666' }}>No items added</p>
                ) : (
                  <ItemList>
                    {items.map((it, idx) => (
                      <Item key={idx}>
                        <FormButton type="button" $variant="secondary" className="secondary-action" onClick={() => removeItem(idx)}>Remove</FormButton>
                        <div style={{ minWidth: 0 }}>
                          <div><strong>Type:</strong> {it.type}</div>
                          <div><strong>Name:</strong> {it.name}</div>
                          {it.type === 'Equipment' && <>
                            <div><strong>Quantity:</strong> {it.quantity || ''}</div>
                            <div><strong>Time Used:</strong> {it.timeUsed || ''}</div>
                            <div><strong>Per Unit Rate:</strong> {it.perUnitRate || ''}</div>
                            <div><strong>Cost of Use:</strong> {it.costOfUse || ''}</div>
                          </>}
                        </div>
                      </Item>
                    ))}
                  </ItemList>
                )}
              </Section>
            </EquipmentLayout>
            <FormActions>
              <FormButton type="button" onClick={handleSaveAndContinue}>Save & Continue to Incident Route Finder</FormButton>
            </FormActions>
          </FormPanel>
            <DropdownOptionsModal
              isOpen={showEquipModal}
              title="Manage Equipment Used Options"
              options={equipmentOptions}
              onClose={() => setShowEquipModal(false)}
              onUpdate={(next) => setEquipmentOptions(next)}
            />
        </div>
      </Section>
    </MainContent>
  );
};
