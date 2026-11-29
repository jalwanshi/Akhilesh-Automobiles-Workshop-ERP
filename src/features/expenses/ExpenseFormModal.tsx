import React, { useEffect, useState } from 'react';
import {
  EXPENSE_CATEGORIES,
  type ExpensePaymentMode,
  type ExpenseRecord,
} from '@/types/finance';
import { createExpense, editExpense } from './financeService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface ExpenseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingExpense?: ExpenseRecord | null;
  onSaved: () => void;
}

export function ExpenseFormModal({
  isOpen,
  onClose,
  editingExpense,
  onSaved,
}: ExpenseFormModalProps) {
  const { showToast } = useToast();
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountRupees, setAmountRupees] = useState('');
  const [mode, setMode] = useState<ExpensePaymentMode>('Cash');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [notes, setNotes] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIdempotencyKey(crypto.randomUUID());
    setCorrectionReason('');
    if (editingExpense) {
      setTitle(editingExpense.title);
      setCategory(editingExpense.category);
      setAmountRupees(String(editingExpense.amountPaise / 100));
      setMode(editingExpense.mode);
      setExpenseDate(editingExpense.expenseDate.slice(0, 16));
      setNotes(editingExpense.notes);
    } else {
      setTitle('');
      setCategory(EXPENSE_CATEGORIES[0]);
      setAmountRupees('');
      setMode('Cash');
      setExpenseDate(new Date().toISOString().slice(0, 16));
      setNotes('');
    }
  }, [isOpen, editingExpense]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const amountPaise = Math.round((Number(amountRupees) || 0) * 100);
    const isoDate = new Date(expenseDate).toISOString();

    try {
      if (editingExpense) {
        await editExpense(editingExpense, {
          title,
          category,
          amountPaise,
          mode,
          expenseDate: isoDate,
          notes,
          reason: correctionReason,
        });
        showToast('Expense updated with correction history preserved.', 'success');
      } else {
        await createExpense({
          idempotencyKey,
          title,
          category,
          amountPaise,
          mode,
          expenseDate: isoDate,
          notes,
        });
        showToast('Expense recorded and added to Cashbook.', 'success');
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save expense.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingExpense ? 'Edit Expense' : 'Add Operating Expense'}
      description="Automatically updates Cashbook. Inventory purchases are tracked separately in Purchases."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" isLoading={isSubmitting}>
            {editingExpense ? 'Save Correction' : 'Save Expense'}
          </Button>
        </>
      }
    >
      <form id="expense-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Expense Title"
          placeholder="e.g. Monthly Shop Rent, Tea & Snacks"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <Select
            label="Payment Mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as ExpensePaymentMode)}
            options={[
              { value: 'Cash', label: 'Cash' },
              { value: 'UPI', label: 'UPI' },
              { value: 'Bank Transfer', label: 'Bank Transfer' },
            ]}
          />
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="1"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
            required
          />
          <Input
            label="Date & Time"
            type="datetime-local"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
          />
        </div>
        <Textarea
          label="Description / Notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {editingExpense && (
          <Input
            label="Correction Reason (Mandatory)"
            placeholder="Reason for modifying this expense"
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
            required
          />
        )}
      </form>
    </Modal>
  );
}

