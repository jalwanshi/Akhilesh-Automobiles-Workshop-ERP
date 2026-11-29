import React, { useEffect, useState } from 'react';
import type { Supplier } from '@/types/supplier';
import { saveSupplier } from './supplierService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface SupplierFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingSupplier?: Supplier | null;
  onSaved: () => void;
}

export function SupplierFormModal({
  isOpen,
  onClose,
  editingSupplier,
  onSaved,
}: SupplierFormModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingSupplier) {
      setName(editingSupplier.name);
      setMobile(editingSupplier.mobile);
      setAddress(editingSupplier.address);
      setGstNumber(editingSupplier.gstNumber ?? '');
    } else {
      setName('');
      setMobile('');
      setAddress('');
      setGstNumber('');
    }
  }, [isOpen, editingSupplier]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await saveSupplier({ name, mobile, address, gstNumber }, editingSupplier);
      showToast(editingSupplier ? 'Supplier updated.' : 'Supplier added.', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save supplier.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
      description="All supplier opening balances start at ₹0.00."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="supplier-form" isLoading={isSubmitting}>
            {editingSupplier ? 'Save Changes' : 'Add Supplier'}
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
            {errorMsg}
          </div>
        )}
        <Input
          label="Supplier Name"
          placeholder="e.g. Verma Auto Spares Agency"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Mobile Number"
            type="tel"
            maxLength={10}
            placeholder="10-digit mobile"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
          />
          <Input
            label="GST Number (Optional)"
            placeholder="15-char GSTIN"
            maxLength={15}
            className="uppercase tabular-nums"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
          />
        </div>
        <Textarea
          label="Address"
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <Input label="Opening Balance" value="₹0.00 (Fixed)" disabled />
      </form>
    </Modal>
  );
}

