import React from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-6',
};

export function Card({ padding = 'md', className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'bg-surface-card border border-border-subtle rounded-card shadow-card transition-colors duration-150',
        paddingMap[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export type BadgeVariant = 'neutral' | 'yellow' | 'success' | 'warning' | 'danger' | 'info';

const badgeClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border border-border-subtle',
  yellow: 'bg-brand-yellow text-brand-black font-semibold border border-brand-yellow',
  success: 'bg-status-success-bg text-status-success border border-status-success/20',
  warning: 'bg-status-warning-bg text-status-warning border border-status-warning/20',
  danger: 'bg-status-danger-bg text-status-danger border border-status-danger/20',
  info: 'bg-status-info-bg text-status-info border border-status-info/20',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-tight whitespace-nowrap',
        badgeClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
