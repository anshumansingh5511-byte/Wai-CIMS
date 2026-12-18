import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '../api/types';
import { useAuth } from './AuthContext';
import { LoadingCard } from '../components/StatusViews';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  redirectTo: string;
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, redirectTo, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-gutter-lg">
        <div className="w-full max-w-md">
          <LoadingCard />
        </div>
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to={redirectTo} state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
