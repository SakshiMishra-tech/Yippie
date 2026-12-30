import * as React from 'react';
import { cn } from './cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#F4F3EE] hover:bg-white active:bg-[#E5E3DC] text-[#0A0A0B] border border-[#F4F3EE]/90 shadow-[0_1px_2px_rgba(0,0,0,0.25)]',
      secondary:
        'bg-[#161619] hover:bg-[#1E1E22] text-[#F4F3EE] border border-white/[0.1] hover:border-white/[0.16]',
      outline:
        'bg-transparent hover:bg-white/[0.05] text-zinc-200 border border-white/[0.12] hover:border-white/[0.24]',
      ghost:
        'bg-transparent hover:bg-white/[0.05] text-zinc-400 hover:text-[#F4F3EE] border border-transparent',
      danger:
        'bg-red-500/10 hover:bg-red-500/18 text-red-300 border border-red-500/25',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
      md: 'h-9 px-3.5 text-xs font-medium gap-2 rounded-lg',
      lg: 'h-10 px-4 text-sm gap-2 rounded-lg',
      icon: 'h-8 w-8 p-0 rounded-lg justify-center',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer select-none disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EBB43B]/45',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
