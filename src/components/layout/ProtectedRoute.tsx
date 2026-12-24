import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageLoader } from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';

interface ProtectedRouteProps {
  children?: ReactNode;
  adminOnly?: boolean;
}

export default function ProtectedRoute({ children, adminOnly = false }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="A validar a sessão…" />;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/app" replace />;
  return children ? <>{children}</> : <Outlet />;
}
