import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { JobCard } from '@/types/jobCard';
import { cancelJobCard } from './jobCardOpsService';
import { Modal } from '@/components/common/Modal';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface CancelJobCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobCard: JobCard;
  onCancelled: (updated: JobCard) => void;
}

export function CancelJobCardModal({
  isOpen,
  onClose,
  jobCard,
  onCancelled,
}: CancelJobCardModalProps) {
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const [stockReviewed, setStockReviewed] = useState(false);
  const [paymentsReviewed, setPaymentsReviewed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const updated = await cancelJobCard(jobCard, {
        reason,
        stockReviewed,
        paymentsReviewed,
      });
      showToast(`Job Card ${jobCard.jobCardNumber} cancelled.`, 'info');
      onCancelled(updated);
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel Job Card.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel Job Card — ${jobCard.jobCardNumber}`}
      description="Financial records are preserved. Stock and payments are never altered silently."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Keep Job Card
          </Button>
          <Button
            type="submit"
            form="cancel-jc-form"
            variant="danger"
            isLoading={isSubmitting}
            disabled={!stockReviewed || !paymentsReviewed || !reason.trim()}
          >
            Confirm Cancellation
          </Button>
        </>
      }
    >
      <form id="cancel-jc-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3 rounded-control bg-status-warning-bg text-status-warning text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Cancelling preserves all invoice and payment records. Review spare parts (
            {jobCard.partsUsed.length} item(s)) and any advance payments manually in Inventory /
            Refunds.
          </span>
        </div>

        <Textarea
          label="Cancellation Reason"
          placeholder="Why is this Job Card being cancelled?"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />

        <div className="space-y-2.5 text-sm">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 mt-0.5 accent-brand-yellow"
              checked={stockReviewed}
              onChange={(e) => setStockReviewed(e.target.checked)}
            />
            <span>
              I have manually reviewed spare parts stock adjustments ({jobCard.partsUsed.length}{' '}
              part line(s)).
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 mt-0.5 accent-brand-yellow"
              checked={paymentsReviewed}
              onChange={(e) => setPaymentsReviewed(e.target.checked)}
            />
            <span>
              I have manually reviewed payment / refund adjustments and understand existing financial
              entries remain preserved.
            </span>
          </label>
        </div>
      </form>
    </Modal>
  );
}

