import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import type { UserRole } from '../types/auth';
import { ForbiddenPage } from './ForbiddenPage';
import { homePathForRole } from './roleRouting';

export interface ProtectedRouteProps {
  roles?: UserRole[];
  redirectOnRoleMismatch?: boolean;
  children: React.ReactNode;
}

/**
 * Route guard that ensures authenticated users with valid roles can access the route.
 * Constraint AUTH-04: Checks isLoading before redirecting to prevent flash redirect on F5.
 * Adheres to ADR-0008 Section 3.6: Role matching against 'ROLE_CANDIDATE' | 'ROLE_ADMIN'.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  roles,
  redirectOnRoleMismatch = false,
  children,
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner text="Đang kiểm tra phiên đăng nhập..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && roles.length > 0) {
    const hasRequiredRole = Boolean(user?.role && roles.includes(user.role));
    if (!hasRequiredRole) {
      if (redirectOnRoleMismatch) {
        return <Navigate to={homePathForRole(user?.role)} replace />;
      }
      return <ForbiddenPage />;
    }
  }

  return <>{children}</>;
};
