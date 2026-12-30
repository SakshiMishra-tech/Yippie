import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { cn } from './cn';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-[320px] max-w-[calc(100vw-2rem)]">
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          ) : toast.tone === 'error' ? (
            <XCircle className="h-4 w-4 text-red-400 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-[#EBB43B] shrink-0" />
          );

        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-[#12121a]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md animate-fade-in-up',
              toast.tone === 'error'
                ? 'border-red-500/25'
                : toast.tone === 'success'
                ? 'border-emerald-500/25'
                : 'border-white/[0.1]'
            )}
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[11px] text-zinc-400 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
