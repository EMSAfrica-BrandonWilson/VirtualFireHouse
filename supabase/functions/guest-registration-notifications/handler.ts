type Fetcher = typeof fetch;
type Config = {
  supabaseUrl: string;
  serviceKey: string;
  schedulerSecret: string;
  resendApiKey: string;
  emailFrom: string;
  metaToken: string;
  metaPhoneId: string;
  metaApiVersion: string;
  metaTemplate: string;
  metaLanguage: string;
};

type Delivery = {
  delivery_id: number;
  lease_id: string;
  channel: 'email' | 'whatsapp';
  recipient_email: string | null;
  whatsapp_phone: string | null;
  registrant_email: string | null;
  registrant_name: string;
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const isDelivery = (value: unknown): value is Delivery => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.delivery_id === 'number' && typeof item.lease_id === 'string'
    && (item.channel === 'email' || item.channel === 'whatsapp')
    && (item.recipient_email === null || typeof item.recipient_email === 'string')
    && (item.whatsapp_phone === null || typeof item.whatsapp_phone === 'string')
    && (item.registrant_email === null || typeof item.registrant_email === 'string')
    && typeof item.registrant_name === 'string';
};

async function whatsappError(response: Response): Promise<string> {
  const base = `WhatsApp provider returned HTTP ${response.status}`;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return `${base}; error details unavailable.`;
  }
  if (!body || typeof body !== 'object' || !('error' in body) || !body.error || typeof body.error !== 'object') {
    return `${base}; error codes unavailable.`;
  }
  const error = body.error as Record<string, unknown>;
  const code = typeof error.code === 'number' && Number.isSafeInteger(error.code) && error.code >= 0 ? `, code ${error.code}` : '';
  const subcode = typeof error.error_subcode === 'number' && Number.isSafeInteger(error.error_subcode) && error.error_subcode >= 0 ? `, subcode ${error.error_subcode}` : '';
  return `${base}${code}${subcode}.`;
}

export async function handleGuestNotifications(req: Request, config: Config, request: Fetcher = fetch): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'Only POST requests are supported.' });
  if (!config.supabaseUrl || !config.serviceKey || !config.schedulerSecret) return json(503, { error: 'Notification worker is not configured.' });
  if (req.headers.get('authorization') !== `Bearer ${config.schedulerSecret}`) return json(401, { error: 'Unauthorized.' });

  const rpc = async (name: string, body: Record<string, unknown>) => request(`${config.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: config.serviceKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  let sent = 0;
  let failed = 0;
  const maxDeliveriesPerInvocation = 1;
  try {
    const expanded = await rpc('guest_notifications_expand', {});
    if (!expanded.ok) throw new Error('Unable to expand registration notifications.');
    for (let i = 0; i < maxDeliveriesPerInvocation; i++) {
      const claimed = await rpc('guest_notification_claim', {});
      if (!claimed.ok) throw new Error('Unable to claim registration notification.');
      const data: unknown = await claimed.json();
      if (!Array.isArray(data)) throw new Error('Invalid notification claim response.');
      if (data.length === 0) break;
      if (data.length !== 1 || !isDelivery(data[0])) throw new Error('Invalid notification delivery.');
      const delivery = data[0];
      let errorMessage: string | null = null;
      try {
        if (!delivery.registrant_email) throw new Error('Registrant email is unavailable.');
        if (delivery.channel === 'email') {
          if (!config.resendApiKey || !config.emailFrom || !delivery.recipient_email) throw new Error('Email notification is not configured.');
          const response = await request('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${config.resendApiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: config.emailFrom, to: [delivery.recipient_email], subject: 'New VirtualFireHouse access request',
              text: `${delivery.registrant_name} (${delivery.registrant_email}) has registered and is awaiting approval. Open System Administrator > User Role Management to assign a role.`,
            }),
            signal: AbortSignal.timeout(15000),
          });
          if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}.`);
        } else {
          if (!config.metaToken || !/^\d+$/.test(config.metaPhoneId) || !/^v\d+\.\d+$/.test(config.metaApiVersion)
            || !config.metaTemplate || !config.metaLanguage || !delivery.whatsapp_phone) {
            throw new Error('WhatsApp notification is not configured.');
          }
          const response = await request(`https://graph.facebook.com/${config.metaApiVersion}/${config.metaPhoneId}/messages`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${config.metaToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messaging_product: 'whatsapp', to: delivery.whatsapp_phone.replace(/^\+/, ''), type: 'template',
              template: { name: config.metaTemplate, language: { code: config.metaLanguage }, components: [{
                type: 'body', parameters: [{ type: 'text', text: delivery.registrant_name }, { type: 'text', text: delivery.registrant_email }],
              }] },
            }),
            signal: AbortSignal.timeout(15000),
          });
          if (!response.ok) throw new Error(await whatsappError(response));
        }
      } catch (error) {
        errorMessage = error instanceof Error ? error.message : 'Notification delivery failed.';
      }
      const finished = await rpc('guest_notification_finish', {
        delivery_id: delivery.delivery_id, lease_id: delivery.lease_id, success: !errorMessage, error_message: errorMessage,
      });
      if (!finished.ok || await finished.json() !== true) throw new Error('Unable to confirm notification delivery state.');
      if (errorMessage) failed++; else sent++;
    }
    return json(failed ? 503 : 200, { sent, failed });
  } catch (error) {
    console.error('Registration notification worker failed:', error);
    return json(500, { error: 'Notification processing failed. Check server logs.' });
  }
}
