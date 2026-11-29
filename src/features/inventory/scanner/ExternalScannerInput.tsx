import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, ScanLine } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Select } from '@/components/common/FormControls';

export interface ExternalScannerInputProps {
  active: boolean;
  onScan: (code: string, formatName?: string) => void;
}

export function ExternalScannerInput({ active, onScan }: ExternalScannerInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const [suffixKey, setSuffixKey] = useState<'Enter' | 'Tab'>('Enter');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [active]);

  const submitValue = () => {
    const clean = value.trim();
    if (!clean) return;
    setValue('');
    onScan(clean, 'HID_SCANNER');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === suffixKey) {
      e.preventDefault();
      submitValue();
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-brand-yellow-soft/35 border border-brand-yellow/40 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-brand-yellow text-brand-black flex items-center justify-center shrink-0">
              <Keyboard className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-primary">
                External USB / Bluetooth Scanner Mode
              </p>
              <p className="text-xs text-ink-muted">
                {focused
                  ? 'Scanner Ready — Scan any barcode label now'
                  : 'Click the scanner box below to focus'}
              </p>
            </div>
          </div>
          <span
            className={
              focused
                ? 'px-2.5 py-1 rounded-full bg-status-success-bg text-status-success text-[11px] font-bold'
                : 'px-2.5 py-1 rounded-full bg-surface-muted text-ink-muted text-[11px] font-semibold'
            }
          >
            {focused ? 'Ready' : 'Standby'}
          </span>
        </div>

        <p className="text-xs text-ink-secondary leading-relaxed">
          Connect your USB/Bluetooth barcode scanner and scan the product label. The scanner will
          automatically enter the barcode.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="hid-scanner-input"
          className="block text-xs font-semibold uppercase tracking-wide text-ink-secondary"
        >
          Scanner Input Field
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1 flex items-center">
            <ScanLine className="w-4 h-4 text-brand-yellow absolute left-3.5 pointer-events-none" />
            <input
              id="hid-scanner-input"
              ref={inputRef}
              type="text"
              value={value}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Focus here & scan barcode (or type manually)..."
              className="w-full h-12 pl-10 pr-4 rounded-xl border-2 border-brand-yellow/60 bg-surface-canvas text-ink-primary font-mono text-sm focus:outline-none focus:border-brand-yellow"
            />
          </div>
          <Button size="lg" onClick={submitValue} disabled={!value.trim()}>
            Lookup
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="w-48">
          <Select
            label="Scanner Suffix"
            value={suffixKey}
            onChange={(e) => setSuffixKey(e.target.value as 'Enter' | 'Tab')}
            options={[
              { value: 'Enter', label: 'Enter (Default)' },
              { value: 'Tab', label: 'Tab Suffix' },
            ]}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          className="mt-5"
          onClick={() => inputRef.current?.focus()}
        >
          Re-focus Scanner
        </Button>
      </div>
    </div>
  );
}

