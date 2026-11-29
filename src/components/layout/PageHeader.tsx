import React from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border-subtle">
      <div className="flex items-start gap-3">
        <span
          className="hidden sm:block w-1 h-7 rounded-full bg-brand-yellow mt-0.5 shrink-0"
          aria-hidden="true"
        />
        <div>
          <h1 className="type-page-title">{title}</h1>
          {subtitle && (
            <p className="text-[13px] text-ink-muted leading-relaxed mt-1">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
