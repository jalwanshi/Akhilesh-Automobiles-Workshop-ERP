import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-yellow text-brand-black hover:bg-brand-yellow-hover font-semibold shadow-sm border border-brand-yellow/80',
  secondary:
    'bg-brand-black text-brand-white hover:bg-brand-charcoal dark:bg-surface-elevated dark:hover:bg-surface-muted font-semibold border border-transparent dark:border-border-subtle',
  outline:
    'bg-surface-card text-ink-primary border border-border-subtle hover:bg-surface-muted hover:border-border-strong font-semibold',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-muted hover:text-ink-primary font-semibold border border-transparent',
  danger:
    'bg-status-danger text-white hover:opacity-90 font-semibold border border-transparent shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] rounded-control gap-1.5',
  md: 'h-10 px-4 text-sm rounded-control gap-2',
  lg: 'h-11 px-5 text-sm rounded-control gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      className,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center transition-all duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-surface-canvas disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {isLoading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : leftIcon}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  },
);

Button.displayName = 'Button';
