import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { resolvePostLoginPath } from './roleRouting';

export interface GuestRouteProps {
  children: React.ReactNode;
}

/**
 * Route guard that prevents already authenticated users from accessing /login or /register.
 * Constraint AUTH-04: Checks isLoading before redirecting.
 */
export const GuestRoute: React.FC<GuestRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner text="Đang tải..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={resolvePostLoginPath(user?.role, location.state)} replace />;
  }

  return <>{children}</>;
};
