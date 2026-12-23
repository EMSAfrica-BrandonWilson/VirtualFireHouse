import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { FormButton, FormPanel, FormSectionTitle } from '../forms/FormDesignSystem';

type NotificationStatus = {
  enabled: boolean;
  pending_count: number;
  failed_count: number;
  unassigned_count: number;
  last_error: string | null;
};

const isStatus = (value: unknown): value is NotificationStatus => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.enabled === 'boolean'
    && typeof item.pending_count === 'number' && typeof item.failed_count === 'number'
    && typeof item.unassigned_count === 'number' && (item.last_error === null || typeof item.last_error === 'string');
};

const getErrorMessage = (reason: unknown, fallback: string) =>
  reason && typeof reason === 'object' && 'message' in reason && typeof reason.message === 'string' && reason.message.trim()
    ? reason.message : fallback;

export const GuestNotificationSettings: React.FC = () => {
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: queryError } = await supabase.rpc('guest_notification_status');
      if (queryError) throw queryError;
      if (!Array.isArray(data) || data.length !== 1 || !isStatus(data[0])) throw new Error('Invalid notification status response.');
      setStatus(data[0]);
    } catch (reason) {
      setError(getErrorMessage(reason, 'Unable to load notification settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <FormPanel style={{ color: '#222' }}>
    <FormSectionTitle>Registration Notifications</FormSectionTitle>
    <p>Registration notifications are queued by email for each system administrator. WhatsApp notifications are paused.</p>
    {error && <p role="alert">{error}</p>}
    {loading ? <p role="status">Loading notification settings...</p> : <>
      {status && !status.enabled && <p role="alert">Guest approval and its registration notifications are not enabled.</p>}
      {status && <p>Pending email deliveries: {status.pending_count}. Failed email deliveries awaiting retry: {status.failed_count}. Unassigned registrations: {status.unassigned_count}.</p>}
      {status?.last_error && <p role="alert">Latest email delivery error: {status.last_error}</p>}
      <FormButton type="button" $variant="secondary" onClick={() => void load()}>Refresh status</FormButton>
    </>}
  </FormPanel>;
};
