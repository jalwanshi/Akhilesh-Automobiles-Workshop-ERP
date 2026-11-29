import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { PinLockOverlay } from '@/features/auth/PinLockOverlay';
import { AppLoader } from '@/components/common/AppLoader';

export function ProtectedRoute() {
  const { user, isLoading, firebaseReady } = useAuth();

  if (isLoading) {
    return (
      <AppLoader
        message={
          firebaseReady
            ? 'Preparing your workshop...'
            : 'Checking Firebase configuration...'
        }
      />
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      <Outlet />
      <PinLockOverlay />
    </>
  );
}
