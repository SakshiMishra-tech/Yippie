import { Bell, Menu, Moon, PanelRight, Sun } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/components/ui/cn';

interface TopBarProps {
  title?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export function TopBar({ title, subtitle, rightSlot }: TopBarProps) {
  const {
    setMobileSidebarOpen,
    activityPanelOpen,
    setActivityPanelOpen,
    settings,
    updateSettings,
    isGenerating,
  } = useApp();
  const { pushToast } = useToast();

  const isLight = settings.appearance.theme === 'light';

  const toggleTheme = () => {
    updateSettings((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        theme: prev.appearance.theme === 'light' ? 'dark' : 'light',
      },
    }));
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-white/[0.06] bg-[#0a0a0b]/90 px-3 sm:px-4 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-zinc-100 cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>

        {title && (
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold text-zinc-100">{title}</h1>
            {subtitle && <p className="hidden sm:block truncate text-[11px] text-zinc-500">{subtitle}</p>}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}

        <span
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-2.5 py-1 text-[10.5px] font-medium text-emerald-300"
          title="Connected to live FastAPI + Gemini backend and Supabase auth/history."
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Live · Gemini
        </span>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/[0.14] hover:text-zinc-100 cursor-pointer"
          title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label="Toggle theme"
        >
          {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() =>
            pushToast({
              title: 'Live backend connected',
              description: '5 specialized Gemini agents via FastAPI · Chat history saved in Supabase.',
              tone: 'info',
            })
          }
          className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/[0.14] hover:text-zinc-100 cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="h-3.5 w-3.5" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#EBB43B]" />
        </button>

        <button
          type="button"
          onClick={() => setActivityPanelOpen(!activityPanelOpen)}
          className={cn(
            'flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer',
            activityPanelOpen
              ? 'border-white/[0.16] bg-white/[0.08] text-[#F4F3EE]'
              : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-100'
          )}
          title="Toggle AI Activity Monitor"
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Monitor</span>
          {isGenerating && (
            <span className="h-1.5 w-1.5 rounded-full bg-[#EBB43B] animate-pulse" />
          )}
        </button>
      </div>
    </header>
  );
}
