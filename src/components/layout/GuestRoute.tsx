import type { ReactNode } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';

export default function GuestRoute({ children }: { children?: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="A validar a sessão…" />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
  return children ? <>{children}</> : <Outlet />;
}
