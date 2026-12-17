import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { supabase } from '../../../../lib/supabase';
import { type StaffEquipmentOption, type StaffEquipmentType } from './staffEquipmentOptions';

const Dialog = styled.dialog`
  width: min(700px, calc(100% - 32px));
  max-height: 90vh;
  overflow-y: auto;
  padding: 24px;
  border: 1px solid #dce5eb;
  border-radius: 12px;
  font-size: 1.125rem;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
  &::backdrop { background: rgba(0, 0, 0, 0.8); }
`;
const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  border-bottom: 2px solid #e0e0e0;
  margin-bottom: 20px;
  h2 { color: #1177bb; font-size: 1.35rem; }
`;
const CloseButton = styled.button`
  border: 0;
  background: none;
  color: #666;
  font-size: 24px;
  cursor: pointer;
  &:disabled { opacity: 0.5; cursor: not-allowed; }
`;
const Label = styled.label`display: block; color: #1177bb; font-weight: 600; margin-bottom: 6px; font-size: 1rem;`;
const Input = styled.input`
  box-sizing: border-box;
  width: 100%;
  padding: 10px 12px;
  border: 2px solid #e0e0e0;
  border-radius: 6px;
  font: inherit;
`;
const Button = styled.button`
  margin-top: 12px;
  padding: 10px 18px;
  border: 0;
  border-radius: 6px;
  color: white;
  background: #1177bb;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  &:disabled { background: #aaa; cursor: not-allowed; }
`;
const Message = styled.div<{ $error?: boolean }>`
  margin: 12px 0;
  padding: 10px;
  border-radius: 6px;
  color: ${props => props.$error ? '#a22' : '#27632b'};
  background: ${props => props.$error ? '#fee' : '#efe'};
`;
const Table = styled.table`
  width: 100%;
  margin-top: 24px;
  border-collapse: collapse;
  font-size: 1rem;
  th, td { padding: 12px 16px; text-align: left; overflow-wrap: anywhere; }
  th { background: #1177bb; color: white; }
  td { border: 1px solid #e8edf1; }
`;

interface Props {
  type: StaffEquipmentType | null;
  options: StaffEquipmentOption[];
  loading: boolean;
  loadError: string;
  onClose: () => void;
  onAdded: (option: StaffEquipmentOption) => void;
  onRetry: () => void;
}

export function StaffEquipmentOptionsModal({ type, options, loading, loadError, onClose, onAdded, onRetry }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const label = type === 'ppe' ? 'Personal Protective Equipment' : type === 'equipment' ? 'Equipment' : 'Uniform';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (type && !dialog.open) dialog.showModal();
    if (!type && dialog.open) dialog.close();
    setName('');
    setError('');
    setMessage('');
  }, [type]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!type || !trimmed) {
      setError('Enter an option name.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data, error: insertError } = await supabase.from('staff_equipment_options')
        .insert({ item_type: type, name: trimmed }).select('id, item_type, name').single();
      if (insertError) throw insertError;
      if (!data) throw new Error('The saved option was not returned. Reload the options before retrying.');
      onAdded(data);
      setName('');
      setMessage(`${label} option added successfully.`);
    } catch (saveError) {
      console.error('Error adding equipment option:', saveError);
      const detail = typeof saveError === 'object' && saveError !== null && 'code' in saveError && saveError.code === '23505'
        ? 'An option with this name already exists.' : 'Please check your connection and permissions and try again.';
      setError(`Unable to add option. ${detail}`);
    } finally {
      setSaving(false);
    }
  };

  return <Dialog ref={dialogRef} aria-labelledby="equipment-options-title" onClose={onClose} onCancel={event => { if (saving) event.preventDefault(); }}>
    <Header>
      <h2 id="equipment-options-title">Manage {label} Options</h2>
      <CloseButton type="button" aria-label="Close options" disabled={saving} onClick={onClose}>&times;</CloseButton>
    </Header>
    {loadError && <Message $error role="alert">{loadError} <Button type="button" onClick={onRetry}>Retry</Button></Message>}
    {error && <Message $error role="alert">{error}</Message>}
    {message && <Message role="status">{message}</Message>}
    <form onSubmit={handleSubmit}>
      <Label htmlFor="equipment-option-name">{label} Name *</Label>
      <Input id="equipment-option-name" value={name} onChange={event => setName(event.target.value)} maxLength={100} required disabled={saving} />
      <Button type="submit" disabled={saving || loading || !!loadError}>{saving ? 'Saving...' : 'Add Option'}</Button>
    </form>
    <Table aria-label={`${label} options`}>
      <thead><tr><th scope="col">{label}</th></tr></thead>
      <tbody>{options.length ? options.map(option => <tr key={option.id}><td>{option.name}</td></tr>) : <tr><td>{loading ? 'Loading options...' : loadError ? 'Options could not be loaded.' : 'No options added yet.'}</td></tr>}</tbody>
    </Table>
  </Dialog>;
}
