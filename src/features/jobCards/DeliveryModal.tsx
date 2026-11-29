import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { BUSINESS_INFO } from '@/constants/business';
import { formatINR } from '@/utils/format';
import type { JobCard } from '@/types/jobCard';
import { deliverJobCard, type DeliveryPayload } from './jobCardOpsService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface DeliveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobCard: JobCard;
  onDelivered: (updated: JobCard) => void;
}

export function DeliveryModal({
  isOpen,
  onClose,
  jobCard,
  onDelivered,
}: DeliveryModalProps) {
  const { showToast } = useToast();
  const [paymentMode, setPaymentMode] = useState<DeliveryPayload['paymentMode']>('Cash');
  const [amountRupees, setAmountRupees] = useState(String(jobCard.totalAmountPaise / 100));
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const paidPaise =
    paymentMode === 'Udhar' ? 0 : Math.round((Number(amountRupees) || 0) * 100);
  const outstandingPaise = Math.max(0, jobCard.totalAmountPaise - paidPaise);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await deliverJobCard(jobCard, {
        paymentMode,
        amountPaidPaise: paidPaise,
        dueDate: dueDate || null,
        note,
      });
      showToast(
        `Bike delivered! Final invoice ${res.invoiceNumber} generated.`,
        'success',
      );
      onDelivered(res.jobCard);
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Delivery failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Deliver Bike — ${jobCard.jobCardNumber}`}
      description="Generates finalized invoice, records payment/credit status, and logs delivery by owner."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="delivery-form"
            isLoading={isSubmitting}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            Confirm Delivery
          </Button>
        </>
      }
    >
      <form id="delivery-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3.5 rounded-control bg-surface-canvas border border-border-subtle flex items-center justify-between text-sm">
          <span className="text-ink-muted">Total Invoice Amount</span>
          <span className="font-bold text-lg tabular-nums">
            {formatINR(jobCard.totalAmountPaise)}
          </span>
        </div>

        <Select
          label="Payment Method"
          value={paymentMode}
          onChange={(e) => {
            const m = e.target.value as DeliveryPayload['paymentMode'];
            setPaymentMode(m);
            if (m === 'Udhar') setAmountRupees('0');
          }}
          options={[
            { value: 'Cash', label: 'Cash' },
            { value: 'UPI', label: 'UPI' },
            { value: 'Google Pay', label: 'Google Pay' },
            { value: 'PhonePe', label: 'PhonePe' },
            { value: 'Paytm', label: 'Paytm' },
            { value: 'Bank Transfer', label: 'Bank Transfer' },
            { value: 'Udhar', label: 'Udhar / Credit Delivery' },
          ]}
        />

        {paymentMode !== 'Udhar' && (
          <Input
            label="Amount Received Now (₹)"
            type="number"
            min="0"
            step="0.01"
            max={jobCard.totalAmountPaise / 100}
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
        )}

        {outstandingPaise > 0 && (
          <div className="space-y-3 p-3 rounded-control bg-status-warning-bg text-status-warning text-xs">
            <p className="font-semibold">
              Credit Delivery: Outstanding balance of {formatINR(outstandingPaise)} will be
              recorded against {jobCard.customerName}.
            </p>
            <Input
              label="Optional Due Date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        )}

        <Input
          label="Delivery Note (Optional)"
          placeholder="Any remarks at handover"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <p className="text-xs text-ink-muted">
          Delivered by Owner: <strong>{BUSINESS_INFO.owner}</strong>
        </p>
      </form>
    </Modal>
  );
}

