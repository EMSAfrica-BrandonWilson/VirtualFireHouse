import React from 'react';
import { useSystemAdminAccess } from '../hooks/useSystemAdminAccess';
import { AccessDenied } from '../pages/AccessDenied';

export const SystemAdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading, refreshing, allowed, preservePending, error } = useSystemAdminAccess();
  const checking = loading || refreshing;

  if (checking && !preservePending) return <p>Checking permissions...</p>;
  if (!isAuthenticated) return <AccessDenied />;
  if (error) return <p role="alert">Unable to verify system administrator access: {error}</p>;
  if (!allowed && !preservePending) return <p role="alert">Access restricted to system administrators.</p>;
  return <>
    {checking && <p role="status">Checking permissions...</p>}
    <div hidden={checking}>{children}</div>
  </>;
};
