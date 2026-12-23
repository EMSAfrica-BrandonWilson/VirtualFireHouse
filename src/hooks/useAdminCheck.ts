import { useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAccountRole } from './useAccountRole';

interface UseAdminCheckResult {
  isAdmin: boolean;
  isSystemAdmin: boolean;
  loading: boolean;
  error: string | null;
  userRole: string;
  checkAdminStatus: () => Promise<void>;
}

/**
 * Custom hook to check if the current user has admin privileges
 * 
 * @returns Object containing admin status, loading state, and error handling
 */
export const useAdminCheck = (): UseAdminCheckResult => {
  const { user } = useAuth();
  const { role, loading, refreshing, error, refresh } = useAccountRole();
  const userRole = role ?? 'user';
  const isAdmin = !error && (role === 'administrator' || role === 'system_admin');
  const isSystemAdmin = !error && role === 'system_admin';
  const checkAdminStatus = useCallback(async () => {
    await refresh();
  }, [refresh]);

  return { isAdmin, isSystemAdmin, loading: loading || refreshing || (!!user && !role && !error), error, userRole, checkAdminStatus };
};

export default useAdminCheck;