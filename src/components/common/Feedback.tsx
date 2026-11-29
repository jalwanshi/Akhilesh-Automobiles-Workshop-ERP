import React from 'react';
import { AlertOctagon, Inbox, RefreshCw } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Button } from './Button';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-skeleton rounded-control', className)}
      aria-hidden="true"
    />
  );
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-border-subtle rounded-card bg-surface-card">
      <div className="w-11 h-11 rounded-control bg-brand-yellow-soft text-brand-black dark:text-brand-yellow flex items-center justify-center mb-3 border border-brand-yellow/25">
        {icon ?? <Inbox className="w-5 h-5" />}
      </div>
      <h3 className="text-sm font-semibold text-ink-primary">{title}</h3>
      <p className="text-xs text-ink-muted max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[300px] flex flex-col items-center justify-center p-6 text-center bg-surface-card border border-border-subtle rounded-card m-4">
          <AlertOctagon className="w-10 h-10 text-status-danger mb-3" />
          <h2 className="text-lg font-semibold text-ink-primary">Something went wrong</h2>
          <p className="text-sm text-ink-muted mt-1 max-w-md">{this.state.errorMessage}</p>
          <Button
            className="mt-4"
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={() => window.location.reload()}
          >
            Reload Application
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
