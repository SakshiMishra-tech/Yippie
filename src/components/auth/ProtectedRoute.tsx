import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { YippieLogo } from '@/components/brand/YippieLogo';

export function ProtectedRoute() {
  const { session, isVerified, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-[#0a0a0b] text-[#F4F3EE]">
        <YippieLogo variant="full" />
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EBB43B]" />
          <span>Restoring your session…</span>
        </div>
      </div>
    );
  }

  // Strictly block both unauthenticated and unverified sessions
  if (!session || !isVerified) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
