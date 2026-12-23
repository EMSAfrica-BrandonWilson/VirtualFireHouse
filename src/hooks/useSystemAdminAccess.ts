import { useAuth } from '../contexts/AuthContext';
import { useAccountRole } from './useAccountRole';

export const useSystemAdminAccess = () => {
  const { user, session, loading: authLoading } = useAuth();
  const { role, loading: roleLoading, refreshing, error } = useAccountRole();
  const isAuthenticated = !!user?.id && !!session?.access_token;
  const allowed = role === 'system_admin' && !error;
  const checking = roleLoading || refreshing;

  return {
    isAuthenticated,
    loading: authLoading || roleLoading,
    refreshing,
    allowed,
    preservePending: checking && allowed,
    error,
  };
};
