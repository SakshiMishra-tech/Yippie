import { cn } from '@/components/ui/cn';

interface YippieLogoProps {
  variant?: 'full' | 'mark';
  className?: string;
}

/**
 * Theme-aware yippie wordmark:
 * crisp ivory in dark/midnight mode, rich obsidian in light mode,
 * with the signature warm amber-gold dot preserved in both themes.
 */
export function YippieLogo({ variant = 'full', className }: YippieLogoProps) {
  if (variant === 'mark') {
    return (
      <div
        className={cn(
          'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.12] bg-[#0d0d0f]',
          className
        )}
        aria-label="yippie"
      >
        <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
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
    <div className={cn('inline-flex items-center select-none', className)} aria-label="yippie">
      <svg
        viewBox="0 0 120 34"
        className="h-[22px] w-auto"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="6.2" cy="8.4" r="3.1" fill="#EBB43B" />
        <path
          d="M22.2 5.4H16.9C13.6 5.4 11.2 7.9 9.6 12.4L4.7 26.8H10.1L14.5 13.9C15.4 11.3 17.1 9.8 19.7 9.8H22.2V5.4Z"
          fill="var(--logo-ink)"
        />
        <rect x="24.2" y="12.2" width="4.8" height="14.6" rx="0.8" fill="var(--logo-ink)" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M34.6 12.2H39.3V14.2C40.5 12.7 42.3 11.8 44.7 11.8C49 11.8 52.2 15 52.2 19.5C52.2 24 49 27.2 44.7 27.2C42.5 27.2 40.6 26.4 39.4 25V33H34.6V12.2ZM43.4 22.8C45.6 22.8 47.1 21.4 47.1 19.5C47.1 17.6 45.6 16.2 43.4 16.2C41.2 16.2 39.5 17.6 39.5 19.5C39.5 21.4 41.2 22.8 43.4 22.8Z"
          fill="var(--logo-ink)"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M57 12.2H61.7V14.2C62.9 12.7 64.7 11.8 67.1 11.8C71.4 11.8 74.6 15 74.6 19.5C74.6 24 71.4 27.2 67.1 27.2C64.9 27.2 63 26.4 61.8 25V33H57V12.2ZM65.8 22.8C68 22.8 69.5 21.4 69.5 19.5C69.5 17.6 68 16.2 65.8 16.2C63.6 16.2 61.9 17.6 61.9 19.5C61.9 21.4 63.6 22.8 65.8 22.8Z"
          fill="var(--logo-ink)"
        />
        <rect x="79.8" y="12.2" width="4.8" height="14.6" rx="0.8" fill="var(--logo-ink)" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M107.6 19.4C107.6 14.6 104 11.8 98.9 11.8C93.5 11.8 89.7 15.1 89.7 19.6C89.7 24.2 93.5 27.3 99.2 27.3C102.9 27.3 105.7 25.9 107.2 23.4L102.8 21.7C102 22.8 100.8 23.4 99.2 23.4C96.9 23.4 95.3 22.3 94.9 20.7H107.5C107.6 20.3 107.6 19.9 107.6 19.4ZM95 17.8C95.5 16.3 96.9 15.4 98.8 15.4C100.8 15.4 102.1 16.3 102.5 17.8H95Z"
          fill="var(--logo-ink)"
        />
      </svg>
    </div>
  );
}
