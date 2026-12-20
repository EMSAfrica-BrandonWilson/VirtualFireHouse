import React from 'react';
import { useSystemAdminAccess } from '../hooks/useSystemAdminAccess';
import { AccessDenied } from '../pages/AccessDenied';

export const SystemAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading, allowed, error } = useSystemAdminAccess();

  if (loading) return <p>Checking permissions...</p>;
  if (!isAuthenticated) return <AccessDenied />;
  if (error) return <p role="alert">Unable to verify system administrator access: {error}</p>;
  if (!allowed) return <p role="alert">Access restricted to system administrators.</p>;
  return <>{children}</>;
};
