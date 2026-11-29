import React, { useState } from 'react';
import type { Product, StockMovementType } from '@/types/inventory';
import { adjustStock } from './inventoryService';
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

export function StockAdjustmentModal({
  isOpen,
  onClose,
  product,
  onAdjusted,
}: StockAdjustmentModalProps) {
  const { showToast } = useToast();
  const [type, setType] = useState<'ManualIncrease' | 'ManualDecrease' | 'DamagedExpired'>(
    'ManualIncrease',
  );
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!product) return null;

  const qtyNum = Math.max(0, Number(quantity) || 0);
  const delta = type === 'ManualIncrease' ? qtyNum : -qtyNum;
  const nextStock = product.currentStock + delta;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      showToast('Please confirm this stock adjustment first.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await adjustStock({
        product,
        type: type as Extract<
          StockMovementType,
          'ManualIncrease' | 'ManualDecrease' | 'DamagedExpired'
        >,
        quantity: qtyNum,
        reason,
      });
      showToast(`Stock adjusted for ${product.name}.`, 'success');
      setReason('');
      setQuantity('1');
      setConfirmed(false);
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
      description="Every adjustment writes an immutable entry in Stock Movements."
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
            disabled={!confirmed || qtyNum <= 0 || !reason.trim()}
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
            <span className="text-base font-bold tabular-nums text-ink-primary">
              {product.currentStock} {product.unit}
            </span>
          </div>
          <div className="text-right">
            <span className="text-ink-muted block">Updated Stock Preview</span>
            <Badge variant={nextStock < 0 ? 'danger' : nextStock <= product.minStockLevel ? 'warning' : 'success'}>
              {nextStock} {product.unit}
            </Badge>
          </div>
        </div>

        <Select
          label="Adjustment Type"
          value={type}
          onChange={(e) =>
            setType(e.target.value as 'ManualIncrease' | 'ManualDecrease' | 'DamagedExpired')
          }
          options={[
            { value: 'ManualIncrease', label: 'Manual Increase (+)' },
            { value: 'ManualDecrease', label: 'Manual Decrease (-)' },
            { value: 'DamagedExpired', label: 'Damaged / Expired (-)' },
          ]}
        />

        <Input
          label="Quantity"
          type="number"
          min="1"
          step="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
        />

        <Textarea
          label="Mandatory Reason"
          placeholder="Explain why stock is being adjusted (audit log)..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />

        <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="w-4 h-4 mt-0.5 rounded accent-brand-yellow"
          />
          <span>
            I confirm updating <strong>{product.name}</strong> from{' '}
            <strong>{product.currentStock}</strong> to <strong>{nextStock}</strong> {product.unit}.
          </span>
        </label>
      </form>
    </Modal>
  );
}
