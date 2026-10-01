import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import DashboardSkeleton from './dashboard/DashboardSkeleton';

export default function ProtectedRoute() {
  const { isAuthenticated, isHydrated } = useAuthStore();

  if (!isHydrated) {
    return <DashboardSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/register" replace />;
  }

  return <Outlet />;
}
