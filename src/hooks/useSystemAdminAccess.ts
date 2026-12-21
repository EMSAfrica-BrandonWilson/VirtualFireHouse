import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getSupabaseClient, isSupabaseFallback } from '../lib/supabase';

type RoleCheck = { token: string; userId: string; allowed: boolean; error: string | null };

export const useSystemAdminAccess = () => {
  const { user, session, loading } = useAuth();
  const [check, setCheck] = useState<RoleCheck | null>(null);
  const userId = user?.id;
  const token = session?.access_token;

  useEffect(() => {
    if (!userId || !token) return;
    let active = true;
    const verify = async () => {
      if (isSupabaseFallback) throw new Error('Database connection is not configured.');
      const { data, error } = await getSupabaseClient().from('user_roles')
        .select('role_name').eq('user_id', userId).eq('role_name', 'system_admin').limit(1);
      if (error) throw new Error(error.message);
      if (!data) throw new Error('No response was returned while checking your role.');
      if (active) setCheck({ token, userId, allowed: data.length > 0, error: null });
    };
    verify().catch((error: unknown) => {
      if (active) setCheck({ token, userId, allowed: false, error: error instanceof Error ? error.message : 'Failed to check your role.' });
    });
    return () => { active = false; };
  }, [userId, token]);

  const current = check?.token === token && check?.userId === userId ? check : null;
  return {
    isAuthenticated: !!userId && !!token,
    loading: loading || (!!userId && !!token && !current),
    allowed: current?.allowed ?? false,
    preservePending: !loading && !!userId && !!token && !current && check?.userId === userId && check.allowed,
    error: current?.error ?? null,
  };
};
