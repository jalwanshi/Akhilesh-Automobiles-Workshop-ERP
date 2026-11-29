import { useEffect, useState } from 'react';
import { Camera, Keyboard, Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { Product } from '@/types/inventory';
import { Modal } from '@/components/common/Modal';
import { CameraBarcodeScanner } from './CameraBarcodeScanner';
import { ExternalScannerInput } from './ExternalScannerInput';
import {
  lookupProductByCode,
  parseScannedPayload,
  type BarcodeLookupResult,
  type ParsedProductScanData,
} from './barcodeLookupService';
import { BarcodeScanResult } from './BarcodeScanResult';

export interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  allProducts: Product[];
  /** When set, returns parsed barcode/QR data immediately to pre-fill Add/Edit Product form. */
  onPickScanData?: (scanData: ParsedProductScanData) => void;
  onViewProduct?: (product: Product) => void;
  onAdjustStock?: (product: Product) => void;
  onAddStock?: (product: Product) => void;
  onEditProduct?: (product: Product) => void;
  onRegisterWithScanData?: (scanData: ParsedProductScanData) => void;
  onAssignedBarcode?: (updated: Product) => void;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  allProducts,
  onPickScanData,
  onViewProduct,
  onAdjustStock,
  onAddStock,
  onEditProduct,
  onRegisterWithScanData,
  onAssignedBarcode,
}: BarcodeScannerModalProps) {
  const isTouchDevice =
    typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  const [mode, setMode] = useState<'camera' | 'external'>(isTouchDevice ? 'camera' : 'external');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<BarcodeLookupResult | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setLookupResult(null);
      setLookingUp(false);
    }
  }, [isOpen]);

  const handleDetected = async (code: string, formatName?: string) => {
    if (onPickScanData) {
      const parsed = parseScannedPayload(code, formatName);
      onPickScanData(parsed.parsedData);
      onClose();
      return;
    }

    setLookingUp(true);
    try {
      const res = await lookupProductByCode(code, formatName);
      setLookupResult(res);
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={onPickScanData ? 'Scan Barcode or QR Code' : 'Barcode & QR Lookup'}
      description="Scan with mobile camera or connect any USB / Bluetooth keyboard-wedge scanner."
      size="lg"
    >
      <div className="space-y-4">
        {!lookupResult && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-canvas border border-border-subtle">
            <button
              type="button"
              onClick={() => setMode('camera')}
              className={cn(
                'py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer',
                mode === 'camera'
                  ? 'bg-brand-yellow text-brand-black shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary',
              )}
            >
              <Camera className="w-4 h-4" />
              <span>Camera Scan</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('external')}
              className={cn(
                'py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer',
                mode === 'external'
                  ? 'bg-brand-yellow text-brand-black shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary',
              )}
            >
              <Keyboard className="w-4 h-4" />
              <span>USB / BT Scanner</span>
            </button>
          </div>
        )}

        {lookingUp ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-ink-muted">
            <Loader2 className="w-6 h-6 text-brand-yellow animate-spin" />
            <span>Looking up scanned barcode...</span>
          </div>
        ) : lookupResult ? (
          <BarcodeScanResult
            result={lookupResult}
            allProducts={allProducts}
            onViewProduct={(p) => {
              onClose();
              onViewProduct?.(p);
            }}
            onAdjustStock={(p) => {
              onClose();
              onAdjustStock?.(p);
            }}
            onAddStock={(p) => {
              onClose();
              onAddStock?.(p);
            }}
            onEditProduct={(p) => {
              onClose();
              onEditProduct?.(p);
            }}
            onRegisterWithScanData={(scanData) => {
              onClose();
              onRegisterWithScanData?.(scanData);
            }}
            onAssignedBarcode={(updated) => {
              onAssignedBarcode?.(updated);
              setLookupResult({
                ...lookupResult,
                product: updated,
              });
            }}
            onScanAnother={() => setLookupResult(null)}
          />
        ) : mode === 'camera' ? (
          <CameraBarcodeScanner
            onDetected={(code, fmt) => void handleDetected(code, fmt)}
            onCancel={onClose}
          />
        ) : (
          <ExternalScannerInput
            active={isOpen && mode === 'external' && !lookupResult}
            onScan={(code, fmt) => void handleDetected(code, fmt)}
          />
        )}
      </div>
    </Modal>
  );
}

