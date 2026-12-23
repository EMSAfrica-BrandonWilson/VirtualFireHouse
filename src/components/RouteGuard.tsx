import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useAccountRole } from '../hooks/useAccountRole';
import { canGuestUserVisit, canPendingUserVisit } from '../lib/accountAccess';

interface RouteGuardProps {
  children: React.ReactNode;
}

export const RouteGuard: React.FC<RouteGuardProps> = ({ children }) => {
  const { user, signOut } = useAuth();
  const { role, loading, refreshing, error } = useAccountRole();
  const [signOutError, setSignOutError] = useState('');
  const location = useLocation();
  const protectedPaths = ['/admin', '/control', '/operations', '/fire-safety', '/maintenance', '/training', '/account'];

  if (loading) return <p role="status">Checking access...</p>;
  if (user && error) return <div role="alert">
    <p>Unable to verify your account access: {error}</p>
    <button type="button" onClick={() => signOut().catch(() => setSignOutError('Unable to sign out. Please try again.'))}>Sign out</button>
    {signOutError && <p>{signOutError}</p>}
  </div>;
  if (!user && protectedPaths.some(path => location.pathname.startsWith(path))) {
    return <Navigate to="/access-denied" replace />;
  }
  if (role === 'pending' && !canPendingUserVisit(location.pathname)) {
    return <Navigate to="/" replace />;
  }
  if (role === 'guest' && !canGuestUserVisit(location.pathname)) {
    return <Navigate to="/access-denied" replace />;
  }
  return <>
    <div hidden={refreshing} aria-hidden={refreshing ? 'true' : undefined}>{children}</div>
    {refreshing && <p role="status">Rechecking access...</p>}
  </>;
};
