import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROLE_DEFAULT_PATH } from '../hooks/useRole';
import type { UserRole } from '../../features/auth';

interface ProtectedRouteProps {
  allowedRoles?: readonly UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (<div className="min-h-[40vh] flex items-center justify-center p-6 text-secondary" aria-busy="true">
      Loading...
      </div>);
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const fallback = ROLE_DEFAULT_PATH[user.role] ?? '/';
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
}