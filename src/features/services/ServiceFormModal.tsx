import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { serviceFormSchema, type ServiceFormValues } from '@/schemas/serviceSchema';
import type { WorkshopService } from '@/types/service';
import { saveService } from './catalogService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface ServiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingService?: WorkshopService | null;
  onSaved: () => void;
}

export function ServiceFormModal({
  isOpen,
  onClose,
  editingService,
  onSaved,
}: ServiceFormModalProps) {
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      name: '',
      category: 'Repair',
      defaultRateRupees: '0',
      allowManualPrice: true,
      isActive: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    if (editingService) {
      reset({
        name: editingService.name,
        category: editingService.category,
        defaultRateRupees: String(editingService.defaultRatePaise / 100),
        allowManualPrice: editingService.allowManualPrice,
        isActive: editingService.isActive,
      });
    } else {
      reset({
        name: '',
        category: 'Repair',
        defaultRateRupees: '0',
        allowManualPrice: true,
        isActive: true,
      });
    }
  }, [isOpen, editingService, reset]);

  const onSubmit = async (values: ServiceFormValues) => {
    setSubmitError(null);
    try {
      await saveService(values, editingService);
      showToast(editingService ? 'Service updated.' : 'Service created.', 'success');
      onSaved();
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save service.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingService ? 'Edit Workshop Service' : 'Add Workshop Service'}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="service-form" isLoading={isSubmitting}>
            {editingService ? 'Save Changes' : 'Create Service'}
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
            {submitError}
          </div>
        )}
        <Input
          label="Service Name"
          placeholder="e.g. Clutch Plate Replacement"
          error={errors.name?.message}
          required
          {...register('name')}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Category"
            options={[
              { value: 'Repair', label: 'Repair' },
              { value: 'Washing', label: 'Washing' },
              { value: 'Maintenance', label: 'Maintenance' },
              { value: 'Sales', label: 'Sales' },
              { value: 'Other', label: 'Other' },
            ]}
            error={errors.category?.message}
            required
            {...register('category')}
          />
          <Input
            label="Predefined Rate (₹)"
            type="number"
            step="0.01"
            min="0"
            error={errors.defaultRateRupees?.message}
            required
            {...register('defaultRateRupees')}
          />
        </div>
        <div className="flex flex-col gap-2 pt-1 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-brand-yellow"
              {...register('allowManualPrice')}
            />
            <span>Allow manual price editing on Job Card</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-brand-yellow"
              {...register('isActive')}
            />
            <span>Service is active</span>
          </label>
        </div>
      </form>
    </Modal>
  );
}

