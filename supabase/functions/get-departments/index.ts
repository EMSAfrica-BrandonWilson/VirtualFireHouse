import { checkRequestAccess } from '../_shared/request-access.ts';

Deno.serve(async (req: Request) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
        'Access-Control-Max-Age': '86400',
        'Access-Control-Allow-Credentials': 'false'
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const rawKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
        const keys: unknown = rawKeys ? JSON.parse(rawKeys) : null;
        const serviceRoleKey = keys && typeof keys === 'object' && 'default' in keys && typeof keys.default === 'string'
            ? keys.default : '';
        const supabaseUrl = Deno.env.get('SUPABASE_URL');

        if (!serviceRoleKey || !supabaseUrl) {
            throw new Error('Supabase configuration missing');
        }

        const access = await checkRequestAccess(req, supabaseUrl, serviceRoleKey, 'read');
        if ('message' in access) return new Response(JSON.stringify({ error: { message: access.message } }), {
            status: access.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

        // Get all departments with their station counts and additional fields
        console.log('Fetching all departments...');
        const departmentResponse = await fetch(`${supabaseUrl}/rest/v1/02_admin_register_fd1_departments?select=id,dept_name,dept_picture_url,department_type,number_of_fire_stations,number_of_staff,number_of_fire_vehicles&order=dept_name.asc`, {
            method: 'GET',
            headers: {
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json'
            }
        });

        if (!departmentResponse.ok) {
            throw new Error('Failed to fetch departments');
        }

        const departments = await departmentResponse.json();
        console.log('Departments fetched successfully:', departments.length);

        return new Response(JSON.stringify({
            data: {
                departments: departments || []
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Get departments error:', error);

        const errorResponse = {
            error: {
                code: 'GET_DEPARTMENTS_FAILED',
                message: error.message
            }
        };

        return new Response(JSON.stringify(errorResponse), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});