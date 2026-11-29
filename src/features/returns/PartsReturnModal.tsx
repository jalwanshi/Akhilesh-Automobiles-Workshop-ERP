import React, { useEffect, useState } from 'react';
import type { Product } from '@/types/inventory';
import { listProducts } from '@/features/inventory/inventoryService';
import { recordPartsReturn } from './returnsReworkService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface PartsReturnModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultReferenceType?: 'JobCard' | 'Purchase';
  defaultReferenceId?: string;
  defaultReferenceNumber?: string;
  onSaved: () => void;
}

export function PartsReturnModal({
  isOpen,
  onClose,
  defaultReferenceType = 'JobCard',
  defaultReferenceId = '',
  defaultReferenceNumber = '',
  onSaved,
}: PartsReturnModalProps) {
  const { showToast } = useToast();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [products, setProducts] = useState<Product[]>([]);
  const [refType, setRefType] = useState<'JobCard' | 'Purchase'>(defaultReferenceType);
  const [refNumber, setRefNumber] = useState(defaultReferenceNumber);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [stockCondition, setStockCondition] = useState<'Reusable' | 'Damaged'>('Reusable');
  const [approvedForRestock, setApprovedForRestock] = useState(true);
  const [refundRupees, setRefundRupees] = useState('0');
  const [returnReason, setReturnReason] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIdempotencyKey(crypto.randomUUID());
    setRefType(defaultReferenceType);
    setRefNumber(defaultReferenceNumber);
    void listProducts().then(setProducts);
  }, [isOpen, defaultReferenceType, defaultReferenceNumber]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await recordPartsReturn({
        idempotencyKey,
        referenceType: refType,
        referenceId: defaultReferenceId || refNumber,
        referenceNumber: refNumber,
        productId,
        quantity: Number(quantity) || 0,
        returnReason,
        returnDate: new Date().toISOString().slice(0, 10),
        stockCondition,
        approvedForRestock: stockCondition === 'Reusable' && approvedForRestock,
        refundAmountPaise: Math.round((Number(refundRupees) || 0) * 100),
        notes,
      });
      showToast('Spare part return recorded with stock movement audit.', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Return failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Spare Parts Return"
      description="Reusable approved parts are restocked. Damaged parts are logged separately."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="parts-return-form"
            isLoading={isSubmitting}
            disabled={!productId}
          >
            Record Return
          </Button>
        </>
      }
    >
      <form id="parts-return-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Reference Type"
            value={refType}
            onChange={(e) => setRefType(e.target.value as 'JobCard' | 'Purchase')}
            options={[
              { value: 'JobCard', label: 'Job Card' },
              { value: 'Purchase', label: 'Supplier Purchase' },
            ]}
          />
          <Input
            label="Reference Number (JC# / Pur#)"
            placeholder="e.g. AA-2026-0001"
            value={refNumber}
            onChange={(e) => setRefNumber(e.target.value)}
            required
          />
        </div>

        <Select
          label="Returned Product"
          placeholder="Select product..."
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          options={products.map((p) => ({
            value: p.id,
            label: `${p.name} (${p.sku})`,
          }))}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Quantity"
            type="number"
            step="0.01"
            min="0.01"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
          <Select
            label="Stock Condition"
            value={stockCondition}
            onChange={(e) => setStockCondition(e.target.value as 'Reusable' | 'Damaged')}
            options={[
              { value: 'Reusable', label: 'Reusable (Good Condition)' },
              { value: 'Damaged', label: 'Damaged / Unusable' },
            ]}
          />
        </div>

        {stockCondition === 'Reusable' && (
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-brand-yellow"
              checked={approvedForRestock}
              onChange={(e) => setApprovedForRestock(e.target.checked)}
            />
            <span>Approve adding returned quantity back to sellable inventory</span>
          </label>
        )}

        <Input
          label="Refund / Credit Amount (₹) — Optional"
          type="number"
          min="0"
          step="0.01"
          value={refundRupees}
          onChange={(e) => setRefundRupees(e.target.value)}
        />

        <Textarea
          label="Return Reason"
          value={returnReason}
          onChange={(e) => setReturnReason(e.target.value)}
          required
        />

        <Input
          label="Notes (Optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}

