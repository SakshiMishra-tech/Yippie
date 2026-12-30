import { cn } from '@/components/ui/cn';

interface OrbitalEmblemProps {
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Theme-aware minimal emblem displaying the yippie mark
 * with crisp contrast in both dark and light modes.
 */
export function OrbitalEmblem({ size = 'lg', className }: OrbitalEmblemProps) {
  if (size === 'sm') {
    return (
      <div
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.12] bg-[#121215]',
          className
        )}
      >
        <svg viewBox="0 0 36 36" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
          <circle cx="11.5" cy="10.5" r="3.2" fill="#EBB43B" />
          <path
            d="M27.2 7.6H21.6C18.5 7.6 16.5 9.8 15.1 13.7L9.6 28.4H15.1L20.1 15C21.1 12.6 22.7 11.4 25.3 11.4H27.2V7.6Z"
            fill="var(--logo-ink)"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center select-none',
        className
      )}
      aria-hidden="true"
    >
      <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-white/[0.12] bg-[#121215] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
        <svg viewBox="0 0 36 36" className="h-7 w-7 sm:h-8 sm:w-8" fill="none">
          <circle cx="11.5" cy="10.5" r="3.2" fill="#EBB43B" />
          <path
            d="M27.2 7.6H21.6C18.5 7.6 16.5 9.8 15.1 13.7L9.6 28.4H15.1L20.1 15C21.1 12.6 22.7 11.4 25.3 11.4H27.2V7.6Z"
            fill="var(--logo-ink)"
          />
        </svg>
      </div>
    </div>
  );
}
