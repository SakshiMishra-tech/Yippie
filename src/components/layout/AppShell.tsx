import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { ActivityPanel } from './ActivityPanel';
import { ToastContainer } from '@/components/ui/ToastContainer';

export function AppShell() {
  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#0a0a0b] text-[#F4F3EE]">
      <Sidebar />
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden nexora-ambient-bg">
        <Outlet />
      </main>
      <ActivityPanel />
      <ToastContainer />
    </div>
  );
}
