import React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightElement, className, id, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
          >
            {label}
            {props.required && <span className="text-status-danger ml-0.5">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="absolute left-3 text-ink-muted pointer-events-none">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'w-full h-10 rounded-control border bg-surface-card text-ink-primary text-sm placeholder:text-ink-muted transition-all duration-150',
              'focus:outline-none focus:ring-2 focus:ring-brand-yellow/40 focus:border-brand-yellow',
              'disabled:opacity-60 disabled:bg-surface-muted',
              leftIcon ? 'pl-10' : 'pl-3',
              rightElement ? 'pr-10' : 'pr-3',
              error ? 'border-status-danger focus:ring-status-danger/30' : 'border-border-subtle hover:border-border-strong',
              className,
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-2.5 flex items-center">{rightElement}</div>
          )}
        </div>
        {error && <p className="text-xs text-status-danger font-medium">{error}</p>}
        {!error && hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
    );
  },
);

Input.displayName = 'Input';
