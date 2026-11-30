import React, { useEffect, useState } from 'react';
import type { Product, StockMovementType } from '@/types/inventory';
import { adjustStock } from './inventoryService';
import { convertToBaseUnits, getAvailableUnits } from './packagingEngine';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

export interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onAdjusted: () => void;
}

type AdjustType = Extract<
  StockMovementType,
  | 'OpeningStock'
  | 'ManualIncrease'
  | 'ManualDecrease'
  | 'DamagedExpired'
  | 'StockTransfer'
  | 'PurchaseReturn'
  | 'SalesReturn'
>;

export function StockAdjustmentModal({
  isOpen,
  onClose,
  product,
  onAdjusted,
}: StockAdjustmentModalProps) {
  const { showToast } = useToast();
  const [type, setType] = useState<AdjustType>('ManualIncrease');
  const [unitName, setUnitName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !product) return;
    setUnitName(product.unit);
    setQuantity('1');
    setReason('');
    setReferenceNumber('');
    setNotes('');
    setConfirmed(false);
  }, [isOpen, product]);

  if (!product) return null;

  const availableUnits = getAvailableUnits(product);
  const qtyNum = Math.max(0, Number(quantity) || 0);
  let baseQty = qtyNum;
  let convError: string | null = null;
  if (qtyNum > 0) {
    try {
      baseQty = convertToBaseUnits(qtyNum, unitName || product.unit, product).baseQuantity;
    } catch (e: unknown) {
      convError = e instanceof Error ? e.message : 'Invalid unit quantity';
    }
  }
  const isInward =
    type === 'ManualIncrease' || type === 'OpeningStock' || type === 'SalesReturn';
  const delta = isInward ? baseQty : -baseQty;
  const nextStock = product.currentStock + delta;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (convError) {
      showToast(convError, 'warning');
      return;
    }
    if (!confirmed) {
      showToast('Please confirm this stock adjustment first.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await adjustStock({
        product,
        type,
        quantity: qtyNum,
        unitName: unitName || product.unit,
        reason,
        referenceNumber,
        notes,
      });
      showToast(`Stock adjusted for ${product.name}.`, 'success');
      onAdjusted();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Stock adjustment failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Adjust Stock — ${product.name}`}
      description="Every adjustment converts into base units and writes an immutable entry in Stock Ledger."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="stock-adjust-form"
            isLoading={isSubmitting}
            disabled={!confirmed || qtyNum <= 0 || !reason.trim() || Boolean(convError)}
          >
            Confirm Adjustment
          </Button>
        </>
      }
    >
      <form id="stock-adjust-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="p-3.5 rounded-xl bg-surface-canvas border border-border-subtle flex items-center justify-between text-xs">
          <div>
            <span className="text-ink-muted block">Current Stock</span>
            <span className="text-base font-mono font-bold tabular-nums text-ink-primary">
              {product.currentStock} {product.unit}
            </span>
          </div>
          <div className="text-right">
            <span className="text-ink-muted block">Updated Stock Preview</span>
            <Badge
              variant={
                nextStock < 0
                  ? 'danger'
                  : nextStock <= product.minStockLevel
                    ? 'warning'
                    : 'success'
              }
            >
              {nextStock} {product.unit}
            </Badge>
          </div>
        </div>

        <Select
          label="Adjustment Type"
          value={type}
          onChange={(e) => setType(e.target.value as AdjustType)}
          options={[
            { value: 'ManualIncrease', label: 'Manual Increase / Found Stock (+)' },
            { value: 'OpeningStock', label: 'Opening Stock (+)' },
            { value: 'SalesReturn', label: 'Sales Return (+)' },
            { value: 'ManualDecrease', label: 'Manual Decrease / Missing (-)' },
            { value: 'DamagedExpired', label: 'Damaged / Expired (-)' },
            { value: 'PurchaseReturn', label: 'Purchase Return (-)' },
            { value: 'StockTransfer', label: 'Stock Transfer Out (-)' },
          ]}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Quantity"
            type="number"
            min="0.01"
            step={product.allowFractionalStock ? '0.01' : '1'}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
          <Select
            label="Unit"
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            options={availableUnits.map((u) => ({
              value: u.unitName,
              label:
                u.conversionToBase > 1
                  ? `${u.unitName} (${u.conversionToBase} ${product.unit})`
                  : u.unitName,
            }))}
          />
        </div>

        {unitName && unitName !== product.unit && !convError && (
          <p className="text-xs text-brand-yellow font-mono">
            Converts to: {isInward ? '+' : '-'}
            {baseQty} {product.unit}
          </p>
        )}
        {convError && <p className="text-xs text-status-danger">{convError}</p>}

        <Input
          label="Reference # (Optional)"
          placeholder="e.g. ADJ-001, Transfer Challan..."
          value={referenceNumber}
          onChange={(e) => setReferenceNumber(e.target.value)}
        />

        <Textarea
          label="Mandatory Reason"
          placeholder="Explain why stock is being adjusted (audit log)..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />

        <Input
          label="Notes (Optional)"
          placeholder="Additional remarks..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 rounded border-border-strong accent-brand-yellow"
          />
          <span>
            I confirm this immutable stock ledger entry for <strong>{product.name}</strong>.
          </span>
        </label>
      </form>
    </Modal>
  );
}
