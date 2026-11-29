import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bike as BikeIcon, ChevronDown, ChevronUp } from 'lucide-react';
import {
  bikeFormSchema,
  customerFormSchema,
  type CustomerFormValues,
} from '@/schemas/customerSchema';
import type { Bike, Customer } from '@/types/customer';
import { createBike, createCustomer, updateCustomer } from './customerService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface CustomerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCustomer?: Customer | null;
  onSaved: (customer: Customer) => void;
}

export function CustomerFormModal({
  isOpen,
  onClose,
  editingCustomer,
  onSaved,
}: CustomerFormModalProps) {
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Optional "Register First Bike" state (Create mode only)
  const [includeFirstBike, setIncludeFirstBike] = useState(false);
  const [bikeBrand, setBikeBrand] = useState('');
  const [bikeModel, setBikeModel] = useState('');
  const [bikeReg, setBikeReg] = useState('');
  const [bikeColor, setBikeColor] = useState('');
  const [bikeFuel, setBikeFuel] = useState<Bike['fuelType']>('Petrol');
  const [bikeOdo, setBikeOdo] = useState('0');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      name: '',
      mobile: '',
      alternateMobile: '',
      address: '',
      bikeOwnerName: '',
      openingDueRupees: '',
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError(null);
    setIncludeFirstBike(false);
    setBikeBrand('');
    setBikeModel('');
    setBikeReg('');
    setBikeColor('');
    setBikeFuel('Petrol');
    setBikeOdo('0');

    if (editingCustomer) {
      reset({
        name: editingCustomer.name,
        mobile: editingCustomer.mobile,
        alternateMobile: editingCustomer.alternateMobile ?? '',
        address: editingCustomer.address,
        bikeOwnerName: editingCustomer.bikeOwnerName ?? '',
        openingDueRupees:
          editingCustomer.openingDuePaise > 0
            ? String(editingCustomer.openingDuePaise / 100)
            : '',
      });
    } else {
      reset({
        name: '',
        mobile: '',
        alternateMobile: '',
        address: '',
        bikeOwnerName: '',
        openingDueRupees: '',
      });
    }
  }, [isOpen, editingCustomer, reset]);

  const onSubmit = async (values: CustomerFormValues) => {
    setSubmitError(null);

    if (!editingCustomer && includeFirstBike) {
      const bikeCheck = bikeFormSchema.safeParse({
        brand: bikeBrand,
        model: bikeModel,
        registrationNumber: bikeReg,
        color: bikeColor || 'Standard',
        fuelType: bikeFuel,
        currentOdometerKm: Number(bikeOdo) || 0,
      });
      if (!bikeCheck.success) {
        setSubmitError(bikeCheck.error.issues[0]?.message ?? 'Please check bike details.');
        return;
      }
    }

    try {
      const saved = editingCustomer
        ? await updateCustomer(editingCustomer, values)
        : await createCustomer(values);

      if (!editingCustomer && includeFirstBike) {
        await createBike(saved.id, {
          brand: bikeBrand.trim(),
          model: bikeModel.trim(),
          registrationNumber: bikeReg.trim().toUpperCase(),
          color: bikeColor.trim() || 'Standard',
          fuelType: bikeFuel,
          currentOdometerKm: Number(bikeOdo) || 0,
        });
        showToast('Customer and first bike registered successfully.', 'success');
      } else {
        showToast(
          editingCustomer ? 'Customer updated successfully.' : 'Customer added successfully.',
          'success',
        );
      }

      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save customer.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
      description="Mobile number is validated for duplicates automatically."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" isLoading={isSubmitting}>
            {editingCustomer ? 'Save Changes' : 'Save Customer'}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {submitError && (
          <div className="p-3 rounded-xl bg-status-danger-bg text-status-danger text-xs sm:text-sm font-medium border border-status-danger/20">
            {submitError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name"
            placeholder="e.g. Ramesh Kumar"
            error={errors.name?.message}
            required
            {...register('name')}
          />
          <Input
            label="Mobile Number"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit mobile"
            error={errors.mobile?.message}
            required
            {...register('mobile')}
          />
          <Input
            label="Alternate Mobile (Optional)"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="Optional 10-digit mobile"
            error={errors.alternateMobile?.message}
            {...register('alternateMobile')}
          />
          <Input
            label="Bike Owner Name (Optional)"
            placeholder="If different from customer"
            error={errors.bikeOwnerName?.message}
            {...register('bikeOwnerName')}
          />
        </div>

        <Textarea
          label="Address"
          placeholder="Village / Mohalla, Post, District"
          error={errors.address?.message}
          required
          {...register('address')}
        />

        <Input
          label="Opening Due (₹) (Optional)"
          type="number"
          min="0"
          step="1"
          placeholder="0"
          hint="Optional previous unpaid balance"
          error={errors.openingDueRupees?.message}
          {...register('openingDueRupees')}
        />

        {/* Optional Expandable "Register First Bike" */}
        {!editingCustomer && (
          <div className="border border-border-subtle rounded-xl overflow-hidden bg-surface-canvas/50">
            <button
              type="button"
              onClick={() => setIncludeFirstBike((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-surface-muted/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-brand-yellow-soft text-brand-yellow flex items-center justify-center">
                  <BikeIcon className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-ink-primary">
                    Register First Bike (Optional)
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Add a motorcycle right now or skip and add later
                  </p>
                </div>
              </div>
              {includeFirstBike ? (
                <ChevronUp className="w-4 h-4 text-ink-muted" />
              ) : (
                <ChevronDown className="w-4 h-4 text-ink-muted" />
              )}
            </button>

            {includeFirstBike && (
              <div className="p-4 border-t border-border-subtle grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-card">
                <Input
                  label="Registration Number"
                  placeholder="e.g. UP 45 AB 1234"
                  className="uppercase tabular-nums font-semibold"
                  value={bikeReg}
                  onChange={(e) => setBikeReg(e.target.value.toUpperCase())}
                  required
                />
                <Input
                  label="Brand / Company"
                  placeholder="e.g. Hero, Honda, Bajaj"
                  value={bikeBrand}
                  onChange={(e) => setBikeBrand(e.target.value)}
                  required
                />
                <Input
                  label="Model"
                  placeholder="e.g. Splendor Plus"
                  value={bikeModel}
                  onChange={(e) => setBikeModel(e.target.value)}
                  required
                />
                <Input
                  label="Colour (Optional)"
                  placeholder="e.g. Black & Yellow"
                  value={bikeColor}
                  onChange={(e) => setBikeColor(e.target.value)}
                />
                <Select
                  label="Fuel Type"
                  value={bikeFuel}
                  onChange={(e) => setBikeFuel(e.target.value as Bike['fuelType'])}
                  options={[
                    { value: 'Petrol', label: 'Petrol' },
                    { value: 'Electric', label: 'Electric' },
                    { value: 'Other', label: 'Other' },
                  ]}
                />
                <Input
                  label="Current Odometer (km)"
                  type="number"
                  min="0"
                  value={bikeOdo}
                  onChange={(e) => setBikeOdo(e.target.value)}
                />
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
