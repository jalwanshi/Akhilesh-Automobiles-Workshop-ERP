import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const modalSizes = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={cn(
          'w-full bg-surface-card border border-border-subtle rounded-t-2xl sm:rounded-card shadow-elevated overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh] animate-modal-enter',
          modalSizes[size],
        )}
      >
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-border-subtle shrink-0">
          <div className="min-w-0">
            <h2 id="modal-title" className="font-heading text-base sm:text-lg font-bold tracking-tight text-ink-primary truncate">
              {title}
            </h2>
            {description && <p className="text-xs sm:text-[13px] text-ink-muted font-normal mt-0.5">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-control text-ink-muted hover:text-ink-primary hover:bg-surface-muted transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1">{children}</div>
        {footer && (
          <div className="px-4 sm:px-5 py-3 sm:py-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-border-subtle bg-surface-muted/40 flex flex-wrap items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
}

export function Drawer({ isOpen, onClose, title, side = 'right', children }: DrawerProps) {
  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex bg-black/65 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      {side === 'right' && <div className="flex-1" onClick={onClose} />}
      <div
        className={cn(
          'w-80 max-w-[85vw] bg-surface-card border-border-subtle h-full flex flex-col shadow-elevated pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]',
          side === 'right' ? 'border-l animate-drawer-right' : 'border-r',
        )}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border-subtle">
          <span className="font-semibold text-sm tracking-tight text-ink-primary">{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-control text-ink-muted hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
      {side === 'left' && <div className="flex-1" onClick={onClose} />}
    </div>,
    document.body,
  );
}
