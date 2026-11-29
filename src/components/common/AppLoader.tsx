import { AlertTriangle, RefreshCw } from 'lucide-react';
import logoImg from '@/assets/logo.png';
import { Button } from './Button';

export interface AppLoaderProps {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
}

export function AppLoader({
  message = 'Preparing your workshop...',
  error,
  onRetry,
}: AppLoaderProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-brand-black text-white relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div className="absolute top-0 inset-x-0 h-[3px] bg-brand-yellow" />

      <div className="w-full max-w-sm relative z-10 text-center space-y-6 animate-page-enter">
        <img
          src={logoImg}
          alt="Akhilesh Automobiles"
          className="h-16 sm:h-20 w-auto object-contain mx-auto"
        />

        {error ? (
          <div className="p-4 rounded-card bg-brand-charcoal border border-status-danger/40 space-y-3 text-left">
            <div className="flex items-start gap-2.5 text-status-danger">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-xs font-medium leading-relaxed">{error}</p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="w-full"
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={onRetry ?? (() => window.location.reload())}
            >
              Retry Connection
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-1 w-full bg-neutral-800 rounded-full overflow-hidden">
              <div className="h-full w-2/5 bg-brand-yellow rounded-full animate-progress-slide" />
            </div>
            <p className="text-xs font-medium text-neutral-400 tracking-wide">{message}</p>
          </div>
        )}
      </div>
    </div>
  );
}
