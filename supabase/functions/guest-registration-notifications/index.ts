import { handleGuestNotifications } from './handler.ts';

const rawKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
const keys: unknown = rawKeys ? JSON.parse(rawKeys) : null;
const serviceKey = keys && typeof keys === 'object' && 'default' in keys && typeof keys.default === 'string'
  ? keys.default : '';

Deno.serve((request: Request) => handleGuestNotifications(request, {
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  serviceKey,
  schedulerSecret: Deno.env.get('GUEST_NOTIFICATION_SCHEDULER_SECRET') ?? '',
  resendApiKey: Deno.env.get('RESEND_API_KEY') ?? '',
  emailFrom: Deno.env.get('GUEST_NOTIFICATION_EMAIL_FROM') ?? '',
  metaToken: Deno.env.get('META_WHATSAPP_ACCESS_TOKEN') ?? '',
  metaPhoneId: Deno.env.get('META_WHATSAPP_PHONE_ID') ?? '',
  metaApiVersion: Deno.env.get('META_GRAPH_API_VERSION') ?? '',
  metaTemplate: Deno.env.get('META_WHATSAPP_TEMPLATE') ?? '',
  metaLanguage: Deno.env.get('META_WHATSAPP_TEMPLATE_LANGUAGE') ?? '',
}));
