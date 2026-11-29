import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { bikeFormSchema, type BikeFormValues } from '@/schemas/customerSchema';
import type { Bike } from '@/types/customer';
import { createBike, updateBike } from '@/features/customers/customerService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface BikeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  editingBike?: Bike | null;
  onSaved: (bike: Bike) => void;
}

export function BikeFormModal({
  isOpen,
  onClose,
  customerId,
  editingBike,
  onSaved,
}: BikeFormModalProps) {
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BikeFormValues>({
    resolver: zodResolver(bikeFormSchema),
    defaultValues: {
      brand: '',
      model: '',
      registrationNumber: '',
      color: '',
      fuelType: 'Petrol',
      currentOdometerKm: 0,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    if (editingBike) {
      reset({
        brand: editingBike.brand,
        model: editingBike.model,
        registrationNumber: editingBike.registrationNumber,
        color: editingBike.color,
        fuelType: editingBike.fuelType,
        currentOdometerKm: editingBike.currentOdometerKm,
      });
    } else {
      reset({
        brand: '',
        model: '',
        registrationNumber: '',
        color: '',
        fuelType: 'Petrol',
        currentOdometerKm: 0,
      });
    }
  }, [isOpen, editingBike, reset]);

  const onSubmit = async (values: BikeFormValues) => {
    setSubmitError(null);
    try {
      const saved = editingBike
        ? await updateBike(editingBike, values)
        : await createBike(customerId, values);
      showToast(editingBike ? 'Bike updated successfully.' : 'Bike added successfully.', 'success');
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save bike.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingBike ? 'Edit Bike' : 'Register Bike'}
      description="Registration number is normalized automatically to prevent duplicates."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="bike-form" isLoading={isSubmitting}>
            {editingBike ? 'Save Bike' : 'Register Bike'}
          </Button>
        </>
      }
    >
      <form id="bike-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <div className="p-3 rounded-xl bg-status-danger-bg text-status-danger text-xs sm:text-sm font-medium border border-status-danger/20">
            {submitError}
          </div>
        )}

        {/* Prominent Registration Number */}
        <Input
          label="Vehicle Registration Number"
          placeholder="e.g. UP 45 AB 1234"
          className="uppercase tabular-nums font-bold tracking-wider text-base"
          error={errors.registrationNumber?.message}
          required
          {...register('registrationNumber')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Brand / Company"
            placeholder="e.g. Hero, Honda, Bajaj, TVS"
            error={errors.brand?.message}
            required
            {...register('brand')}
          />
          <Input
            label="Model"
            placeholder="e.g. Splendor Plus, Shine 125"
            error={errors.model?.message}
            required
            {...register('model')}
          />
          <Input
            label="Colour"
            placeholder="e.g. Black & Silver"
            error={errors.color?.message}
            required
            {...register('color')}
          />
          <Select
            label="Fuel Type"
            options={[
              { value: 'Petrol', label: 'Petrol' },
              { value: 'Electric', label: 'Electric' },
              { value: 'Other', label: 'Other' },
            ]}
            error={errors.fuelType?.message}
            required
            {...register('fuelType')}
          />
          <Input
            label="Current Odometer (km)"
            type="number"
            min="0"
            error={errors.currentOdometerKm?.message}
            {...register('currentOdometerKm', { valueAsNumber: true })}
          />
        </div>
      </form>
    </Modal>
  );
}
