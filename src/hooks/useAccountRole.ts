import { useAuth } from '../contexts/AuthContext';

export const useAccountRole = () => {
  const {
    user,
    session,
    loading: authLoading,
    accountRole,
    accountRoleLoading,
    accountRoleRefreshing,
    accountRoleError,
    refreshAccountRole,
  } = useAuth();

  return {
    userId: user?.id ?? null,
    role: accountRole,
    error: accountRoleError ?? (user && !session?.access_token && !authLoading ? 'Your session could not be verified.' : null),
    loading: authLoading || accountRoleLoading,
    refreshing: accountRoleRefreshing,
    refresh: refreshAccountRole,
  };
};
