import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import type { UserRole } from '@/types/database';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, profile, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-light border-t-brand-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (profile && profile.status === 'suspended') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-rose-700">Account Suspended</h1>
          <p className="mt-2 text-sm text-brand-muted">
            Your RescueBite account has been suspended by an administrator. Please contact support
            for assistance.
          </p>
          <button
            type="button"
            onClick={() => signOut()}
            className="mt-6 rounded-xl bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (profile && !allowedRoles.includes(profile.role)) {
    const redirectTarget =
      profile.role === 'admin'
        ? '/admin'
        : profile.role === 'seller'
          ? '/seller'
          : '/customer';
    return <Navigate to={redirectTarget} replace />;
  }

  return <>{children}</>;
}
