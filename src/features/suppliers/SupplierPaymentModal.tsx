import React, { useEffect, useState } from 'react';
import { formatINR } from '@/utils/format';
import type { PurchaseRecord, Supplier, SupplierPaymentMethod } from '@/types/supplier';
import { recordSupplierPayment } from './supplierService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface SupplierPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  purchases: PurchaseRecord[];
  defaultSupplierId?: string;
  onSaved: () => void;
}

export function SupplierPaymentModal({
  isOpen,
  onClose,
  suppliers,
  purchases,
  defaultSupplierId = '',
  onSaved,
}: SupplierPaymentModalProps) {
  const { showToast } = useToast();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [supplierId, setSupplierId] = useState(defaultSupplierId);
  const [purchaseId, setPurchaseId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<SupplierPaymentMethod>('Cash');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIdempotencyKey(crypto.randomUUID());
    setSupplierId(defaultSupplierId);
    setPurchaseId('');
    setAmountRupees('');
    setNotes('');
  }, [isOpen, defaultSupplierId]);

  const supplierPurchases = purchases.filter(
    (p) => p.supplierId === supplierId && p.remainingPayablePaise > 0,
  );
  const selectedSupplier = suppliers.find((s) => s.id === supplierId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await recordSupplierPayment({
        idempotencyKey,
        supplierId,
        purchaseId: purchaseId || null,
        amountPaise: Math.round((Number(amountRupees) || 0) * 100),
        method,
        paidAt: new Date(paidAt).toISOString(),
        notes,
      });
      showToast('Supplier payment recorded and cashbook updated.', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Payment failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Record Supplier Payment (Online Only)"
      description={
        selectedSupplier
          ? `Current Payable: ${formatINR(selectedSupplier.payableBalancePaise)}`
          : 'Select a supplier to record payment.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="sup-pay-form"
            isLoading={isSubmitting}
            disabled={!supplierId}
          >
            Record Payment
          </Button>
        </>
      }
    >
      <form id="sup-pay-form" onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Supplier"
          placeholder="Select supplier..."
          value={supplierId}
          onChange={(e) => {
            setSupplierId(e.target.value);
            setPurchaseId('');
          }}
          options={suppliers.map((s) => ({
            value: s.id,
            label: `${s.name} (Due: ${formatINR(s.payableBalancePaise)})`,
          }))}
          required
        />

        <Select
          label="Purchase Reference (Optional)"
          placeholder="General Account Payment"
          value={purchaseId}
          onChange={(e) => {
            setPurchaseId(e.target.value);
            const pur = supplierPurchases.find((p) => p.id === e.target.value);
            if (pur) setAmountRupees(String(pur.remainingPayablePaise / 100));
          }}
          options={supplierPurchases.map((p) => ({
            value: p.id,
            label: `${p.purchaseNumber} (Bill: ${p.invoiceNumber}) — Due ${formatINR(p.remainingPayablePaise)}`,
          }))}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="1"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            required
          />
          <Select
            label="Payment Mode"
            value={method}
            onChange={(e) => setMethod(e.target.value as SupplierPaymentMethod)}
            options={[
              { value: 'Cash', label: 'Cash' },
              { value: 'UPI', label: 'UPI' },
              { value: 'Bank Transfer', label: 'Bank Transfer' },
            ]}
          />
        </div>

        <Input
          label="Payment Date"
          type="date"
          value={paidAt}
          onChange={(e) => setPaidAt(e.target.value)}
          required
        />

        <Textarea
          label="Notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}

