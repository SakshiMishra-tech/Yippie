import * as React from 'react';
import { cn } from './cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'violet' | 'emerald' | 'amber' | 'blue' | 'red';
  dot?: boolean;
}

/**
 * Classic, understated status chips — neutral monochrome base with
 * restrained semantic dots instead of neon pills.
 */
export function Badge({
  className,
  variant = 'default',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, { wrap: string; dot: string }> = {
    default: {
      wrap: 'bg-white/[0.04] text-zinc-300 border-white/[0.08]',
      dot: 'bg-zinc-400',
    },
    violet: {
      wrap: 'bg-white/[0.05] text-[#F4F3EE] border-white/[0.12]',
      dot: 'bg-[#EBB43B]',
    },
    emerald: {
      wrap: 'bg-emerald-500/[0.07] text-emerald-300/90 border-emerald-500/20',
      dot: 'bg-emerald-400',
    },
    amber: {
      wrap: 'bg-[#EBB43B]/[0.08] text-[#EBB43B] border-[#EBB43B]/20',
      dot: 'bg-[#EBB43B]',
    },
    blue: {
      wrap: 'bg-white/[0.05] text-zinc-300 border-white/[0.1]',
      dot: 'bg-zinc-300',
    },
    red: {
      wrap: 'bg-red-500/[0.08] text-red-300/90 border-red-500/20',
      dot: 'bg-red-400',
    },
  };

  const selected = styles[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-4',
        selected.wrap,
        className
      )}
      {...props}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', selected.dot)} />}
      {children}
    </span>
  );
}
