import React, { useState } from 'react';
import type { JobCard } from '@/types/jobCard';
import { createReworkJobCard } from './returnsReworkService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface ReworkModalProps {
  isOpen: boolean;
  onClose: () => void;
  originalJobCard: JobCard;
  onCreated: (reworkJc: JobCard) => void;
}

export function ReworkModal({
  isOpen,
  onClose,
  originalJobCard,
  onCreated,
}: ReworkModalProps) {
  const { showToast } = useToast();
  const [description, setDescription] = useState('');
  const [labourRupees, setLabourRupees] = useState('0');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const labourPaise = Math.round((Number(labourRupees) || 0) * 100);
      const created = await createReworkJobCard({
        originalJobCard,
        description,
        labourEntries:
          labourPaise > 0
            ? [{ id: crypto.randomUUID(), description: 'Rework Labour', amountPaise: labourPaise }]
            : [],
        partsUsed: [],
        notes,
      });
      showToast(`Rework Job Card ${created.jobCardNumber} created!`, 'success');
      setDescription('');
      setLabourRupees('0');
      setNotes('');
      onCreated(created);
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to create rework.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Create Rework — ${originalJobCard.jobCardNumber}`}
      description={`Customer: ${originalJobCard.customerName} • Bike: ${originalJobCard.bikeRegNumber}`}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="rework-form" isLoading={isSubmitting}>
            Create Rework Job Card
          </Button>
        </>
      }
    >
      <form id="rework-form" onSubmit={handleSubmit} className="space-y-4">
        <Textarea
          label="Rework Issue / Description"
          placeholder="Describe the follow-up issue linked to the original Job Card..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
        <Input
          label="Labour Charge (₹) — 0 if warranty/free rework"
          type="number"
          min="0"
          step="0.01"
          value={labourRupees}
          onChange={(e) => setLabourRupees(e.target.value)}
        />
        <Input
          label="Additional Notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}

