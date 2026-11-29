import React, { useEffect, useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { MAX_PIN_ATTEMPTS } from '@/constants/business';
import { useAuth } from './AuthContext';
import {
  getPinLockStatus,
  recordFailedPinAttempt,
  type PinLockStatus,
} from './pinSecurity';
import { WorkshopLogo } from '@/components/layout/WorkshopLogo';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

export function PinLockOverlay() {
  const { isPinLocked, unlockWithPin, unlockWithPassword, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [passwordFallback, setPasswordFallback] = useState('');
  const [usePasswordMode, setUsePasswordMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [lockStatus, setLockStatus] = useState<PinLockStatus>({
    failedAttempts: 0,
    lockedUntilMs: null,
    isLockedOut: false,
    remainingLockSeconds: 0,
  });

  useEffect(() => {
    if (!isPinLocked) return;
    let active = true;
    const refresh = async () => {
      const status = await getPinLockStatus();
      if (active) setLockStatus(status);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isPinLocked]);

  if (!isPinLocked) return null;

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockStatus.isLockedOut) return;
    if (!/^\d{6}$/.test(pin)) {
      setError('Enter your 6-digit PIN.');
      return;
    }

    setIsVerifying(true);
    setError(null);
    try {
      const valid = await unlockWithPin(pin);
      if (!valid) {
        const nextStatus = await recordFailedPinAttempt();
        setLockStatus(nextStatus);
        setPin('');
        if (nextStatus.isLockedOut) {
          setError('5 incorrect attempts. PIN locked for 5 minutes.');
        } else {
          setError(
            `Incorrect PIN. ${MAX_PIN_ATTEMPTS - nextStatus.failedAttempts} attempt(s) remaining.`,
          );
        }
      } else {
        setPin('');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setError(null);
    try {
      await unlockWithPassword(passwordFallback);
      setPasswordFallback('');
      setUsePasswordMode(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-brand-black/95 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Session locked"
    >
      <div className="w-full max-w-sm bg-surface-card border border-border-subtle rounded-card p-6 space-y-5 shadow-elevated">
        <div className="flex items-center justify-between">
          <WorkshopLogo />
          <span className="p-2 rounded-full bg-brand-yellow-soft text-brand-black dark:text-brand-yellow">
            <ShieldCheck className="w-5 h-5" />
          </span>
        </div>

        <div>
          <h2 className="text-lg font-bold text-ink-primary">Session Locked</h2>
          <p className="text-xs text-ink-muted mt-1">
            {usePasswordMode
              ? 'Verify with your Firebase account password to unlock.'
              : 'Enter your 6-digit workshop PIN to resume.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-xs font-medium">
            {error}
          </div>
        )}

        {lockStatus.isLockedOut && !usePasswordMode && (
          <div className="p-3 rounded-control bg-status-warning-bg text-status-warning text-xs font-medium">
            Too many failed PIN attempts. Try again in {lockStatus.remainingLockSeconds}s or unlock
            with your account password.
          </div>
        )}

        {!usePasswordMode ? (
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <Input
              label="6-Digit PIN"
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="••••••"
              leftIcon={<Lock className="w-4 h-4" />}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              disabled={lockStatus.isLockedOut}
              autoFocus
            />
            <Button
              type="submit"
              className="w-full"
              isLoading={isVerifying}
              disabled={lockStatus.isLockedOut || pin.length !== 6}
            >
              Unlock Session
            </Button>
          </form>
        ) : (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <Input
              label="Account Password"
              type="password"
              placeholder="Enter Firebase password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={passwordFallback}
              onChange={(e) => setPasswordFallback(e.target.value)}
              autoFocus
            />
            <Button type="submit" className="w-full" isLoading={isVerifying}>
              Verify &amp; Unlock
            </Button>
          </form>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-border-subtle text-xs">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setUsePasswordMode((v) => !v);
            }}
            className="font-medium text-ink-primary hover:underline"
          >
            {usePasswordMode ? 'Use 6-digit PIN' : 'Forgot PIN? Use Password'}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1 text-status-danger font-medium hover:underline"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

