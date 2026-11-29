import React from 'react';
import { Card } from '../common/Card';
import { cn } from '@/utils/cn';

export interface KPICardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: 'default' | 'yellow' | 'success' | 'warning' | 'danger';
  hint?: string;
}

export function KPICard({ label, value, icon, tone = 'default', hint }: KPICardProps) {
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-muted truncate">{label}</p>
        <p className="type-metric text-lg sm:text-xl text-ink-primary mt-1">{value}</p>
        {hint && <p className="text-xs text-ink-muted font-normal mt-1">{hint}</p>}
      </div>
      <div
        className={cn(
          'w-10 h-10 rounded-control flex items-center justify-center shrink-0',
          tone === 'default' && 'bg-surface-muted text-ink-primary',
          tone === 'yellow' && 'bg-brand-yellow text-brand-black',
          tone === 'success' && 'bg-status-success-bg text-status-success',
          tone === 'warning' && 'bg-status-warning-bg text-status-warning',
          tone === 'danger' && 'bg-status-danger-bg text-status-danger',
        )}
      >
        {icon}
      </div>
    </Card>
  );
}

