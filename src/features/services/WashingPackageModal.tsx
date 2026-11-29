import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  washingPackageFormSchema,
  type WashingPackageFormValues,
} from '@/schemas/serviceSchema';
import type { WashingPackage } from '@/types/service';
import { saveWashingPackage } from './catalogService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface WashingPackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPackage?: WashingPackage | null;
  onSaved: () => void;
}

export function WashingPackageModal({
  isOpen,
  onClose,
  editingPackage,
  onSaved,
}: WashingPackageModalProps) {
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<WashingPackageFormValues>({
    resolver: zodResolver(washingPackageFormSchema),
    defaultValues: {
      name: '',
      description: '',
      chargeRupees: '0',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    if (editingPackage) {
      reset({
        name: editingPackage.name,
        description: editingPackage.description,
        chargeRupees: String(editingPackage.chargePaise / 100),
        isActive: editingPackage.isActive,
      });
    } else {
      reset({
        name: '',
        description: '',
        chargeRupees: '0',
        isActive: true,
      });
    }
  }, [isOpen, editingPackage, reset]);

  const onSubmit = async (values: WashingPackageFormValues) => {
    setSubmitError(null);
    try {
      await saveWashingPackage(values, editingPackage);
      showToast(
        editingPackage ? 'Washing package updated.' : 'Washing package created.',
        'success',
      );
      onSaved();
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save washing package.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPackage ? 'Edit Washing Package' : 'Create Washing Package'}
      description="Washing packages appear inside Job Cards. Chemical stock deduction remains manual."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="washing-pkg-form" isLoading={isSubmitting}>
            {editingPackage ? 'Save Package' : 'Create Package'}
          </Button>
        </>
      }
    >
      <form id="washing-pkg-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
            {submitError}
          </div>
        )}
        <Input
          label="Package Name"
          placeholder="e.g. Foam Wash + Chain Lube"
          error={errors.name?.message}
          required
          {...register('name')}
        />
        <Textarea
          label="Description"
          placeholder="What is included in this washing package"
          error={errors.description?.message}
          required
          {...register('description')}
        />
        <Input
          label="Washing Charge (₹)"
          type="number"
          step="0.01"
          min="0"
          error={errors.chargeRupees?.message}
          required
          {...register('chargeRupees')}
        />
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            className="w-4 h-4 accent-brand-yellow"
            {...register('isActive')}
          />
          <span>Package is active</span>
        </label>
      </form>
    </Modal>
  );
}

