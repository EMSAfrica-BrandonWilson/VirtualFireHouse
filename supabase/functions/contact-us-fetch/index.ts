import { checkRequestAccess } from '../_shared/request-access.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Allow-Credentials': 'false'
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const url = Deno.env.get('SUPABASE_URL') || ''
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    const access = await checkRequestAccess(req, url, service, 'write')
    if ('message' in access) {
      const code = access.status === 401 ? 'UNAUTHORIZED' : 'FORBIDDEN'
      return new Response(JSON.stringify({ error: { code, message: access.message } }), { status: access.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const identityResponse = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: service, Authorization: req.headers.get('Authorization') || '' },
    })
    if (!identityResponse.ok) {
      return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized' } }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    const identity = await identityResponse.json()
    const profileResponse = await fetch(`${url}/rest/v1/user_profiles?id=eq.${encodeURIComponent(identity.id)}&select=id,email,role&limit=1`, {
      headers: { apikey: service, Authorization: `Bearer ${service}` },
    })
    const profiles = profileResponse.ok ? await profileResponse.json() : null
    if (!profileResponse.ok || !Array.isArray(profiles) || profiles.length === 0) {
      return new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Profile not found' } }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    const role = String(profiles[0].role || '')
    if (role !== 'System Administrator') {
      return new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'Forbidden' } }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const messagesResponse = await fetch(`${url}/rest/v1/01_home_contact_us?select=id,name,email,subject,message,created_at,status&order=created_at.desc`, {
      headers: { apikey: service, Authorization: `Bearer ${service}` },
    })
    if (!messagesResponse.ok) {
      const error = await messagesResponse.json().catch(() => null)
      return new Response(JSON.stringify({ error: { code: 'FETCH_FAILED', message: error?.message || 'Failed to fetch messages' } }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const rows = await messagesResponse.json()
    return new Response(JSON.stringify({ messages: rows || [] }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: { code: 'SERVER_ERROR', message: e?.message || 'Server error' } }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})