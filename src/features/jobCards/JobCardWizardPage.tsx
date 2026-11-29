import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bike as BikeIcon,
  Check,
  Plus,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { formatINR, normalizeRegNumber } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { Bike, Customer } from '@/types/customer';
import type { WashingPackage, WorkshopService } from '@/types/service';
import type { Product } from '@/types/inventory';
import type {
  FuelLevel,
  JobCard,
  JobCardLabourEntry,
  JobCardPartItem,
  JobCardServiceItem,
} from '@/types/jobCard';
import {
  createBike,
  listCustomersAndBikes,
} from '@/features/customers/customerService';
import { ensureInitialServices, listWashingPackages } from '@/features/services/catalogService';
import {
  calculateJobCardTotalPaise,
  createJobCard,
  getActiveJobCardForBike,
  getJobCardById,
  listProductsForParts,
  updateJobCard,
} from './jobCardService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, Badge } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Skeleton } from '@/components/common/Feedback';
import { useToast } from '@/components/common/Toast';

export function JobCardWizardPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingJobCard, setEditingJobCard] = useState<JobCard | null>(null);

  // Master Data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [catalogServices, setCatalogServices] = useState<WorkshopService[]>([]);
  const [washingPackages, setWashingPackages] = useState<WashingPackage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Stage 1: Customer & Bike Selection
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedBike, setSelectedBike] = useState<Bike | null>(null);
  const [activeBikeConflict, setActiveBikeConflict] = useState<JobCard | null>(null);

  // Inline Register New Bike
  const [showNewBike, setShowNewBike] = useState(false);
  const [newBikeReg, setNewBikeReg] = useState('');
  const [newBikeBrand, setNewBikeBrand] = useState('');
  const [newBikeModel, setNewBikeModel] = useState('');
  const [savingBike, setSavingBike] = useState(false);

  // Stage 4 (Post-Repair Edit Mode Only): Inspection, Services, Labour, Parts
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>('Half');
  const [existingDamage, setExistingDamage] = useState('');
  const [complaint, setComplaint] = useState('');
  const [accessories, setAccessories] = useState('');
  const [keyReceived, setKeyReceived] = useState(true);
  const [notes, setNotes] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');

  const [selectedServices, setSelectedServices] = useState<JobCardServiceItem[]>([]);
  const [customServiceName, setCustomServiceName] = useState('');
  const [customServiceRupees, setCustomServiceRupees] = useState('');

  const [labourMode, setLabourMode] = useState<'itemized' | 'combined'>('itemized');
  const [labourEntries, setLabourEntries] = useState<JobCardLabourEntry[]>([]);
  const [combinedLabourRupees, setCombinedLabourRupees] = useState('');
  const [newLabourDesc, setNewLabourDesc] = useState('');
  const [newLabourRupees, setNewLabourRupees] = useState('');

  const [partsUsed, setPartsUsed] = useState<JobCardPartItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partRateRupees, setPartRateRupees] = useState('');
  const [discountRupees, setDiscountRupees] = useState('0');

  const loadInitial = useCallback(async () => {
    setIsLoading(true);
    try {
      const [{ customers: custs, bikes: bks }, svcs, pkgs, prods] = await Promise.all([
        listCustomersAndBikes(),
        ensureInitialServices(),
        listWashingPackages(),
        listProductsForParts(),
      ]);

      const activeCusts = custs.filter((c) => !c.isDeleted);
      const activeBikes = bks.filter((b) => !b.isDeleted);
      setCustomers(activeCusts);
      setBikes(activeBikes);
      setCatalogServices(svcs.filter((s) => s.isActive && !s.isDeleted));
      setWashingPackages(pkgs.filter((p) => p.isActive && !p.isDeleted));
      setProducts(prods);

      if (id) {
        const jc = await getJobCardById(id);
        if (jc) {
          setEditingJobCard(jc);
          setSelectedCustomer(activeCusts.find((c) => c.id === jc.customerId) ?? null);
          setSelectedBike(activeBikes.find((b) => b.id === jc.bikeId) ?? null);
          setFuelLevel(jc.receivingCondition.fuelLevel);
          setExistingDamage(jc.receivingCondition.existingDamage);
          setComplaint(jc.receivingCondition.complaintAndWorkDescription);
          setAccessories(jc.receivingCondition.accessories);
          setKeyReceived(jc.receivingCondition.keyReceived);
          setNotes(jc.receivingCondition.notes);
          setExpectedDeliveryDate(jc.expectedDeliveryDate ?? '');
          setSelectedServices(jc.selectedServices);
          setLabourEntries(jc.labourEntries);
          setPartsUsed(jc.partsUsed);
          setDiscountRupees(String(jc.discountPaise / 100));
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 15);
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) || c.mobile.includes(q))
      .slice(0, 15);
  }, [customers, customerSearch]);

  const customerBikes = useMemo(() => {
    if (!selectedCustomer) return [];
    return bikes.filter((b) => b.customerId === selectedCustomer.id);
  }, [bikes, selectedCustomer]);

  const handleSelectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setSelectedBike(null);
    setActiveBikeConflict(null);
    setShowNewBike(false);
  };

  const handleSelectBike = async (bike: Bike) => {
    setSelectedBike(bike);
    const active = await getActiveJobCardForBike(bike.id);
    if (active && active.id !== editingJobCard?.id) {
      setActiveBikeConflict(active);
    } else {
      setActiveBikeConflict(null);
    }
  };

  const handleInlineRegisterBike = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const reg = newBikeReg.trim().toUpperCase();
    const brand = newBikeBrand.trim();
    const model = newBikeModel.trim();
    if (normalizeRegNumber(reg).length < 4) {
      showToast('Enter a valid vehicle registration number.', 'warning');
      return;
    }
    if (!brand || !model) {
      showToast('Enter bike brand and model.', 'warning');
      return;
    }

    setSavingBike(true);
    try {
      const created = await createBike(selectedCustomer.id, {
        registrationNumber: reg,
        brand,
        model,
        color: '',
        fuelType: 'Petrol',
        currentOdometerKm: 0,
      });
      setBikes((prev) => [created, ...prev]);
      setNewBikeReg('');
      setNewBikeBrand('');
      setNewBikeModel('');
      setShowNewBike(false);
      await handleSelectBike(created);
      showToast(`Bike ${created.registrationNumber} registered & selected.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to register bike.', 'error');
    } finally {
      setSavingBike(false);
    }
  };

  // Stage 2: Fast Initial Job Card Creation (No inspection, no parts, no invoice)
  const handleCreateInitialJobCard = async () => {
    if (!selectedCustomer) {
      showToast('Please select or add a customer first.', 'warning');
      return;
    }
    if (!selectedBike) {
      showToast('Please select or register a bike first.', 'warning');
      return;
    }
    if (activeBikeConflict) {
      showToast(
        `Bike already has active Job Card ${activeBikeConflict.jobCardNumber}.`,
        'error',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createJobCard({
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerMobile: selectedCustomer.mobile,
        bikeId: selectedBike.id,
        bikeRegNumber: selectedBike.registrationNumber,
        bikeModelLabel: `${selectedBike.brand} ${selectedBike.model}`,
        receivingCondition: {
          fuelLevel: 'Half',
          existingDamage: '',
          complaintAndWorkDescription: '',
          accessories: '',
          keyReceived: true,
          notes: '',
        },
        selectedServices: [],
        labourEntries: [],
        partsUsed: [],
        discountPaise: 0,
        expectedDeliveryDate: null,
      });
      showToast(`Job Card ${created.jobCardNumber} created!`, 'success');
      navigate(`/job-cards/${created.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to create Job Card.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Stage 4: Post-Repair Edit Helpers
  const toggleCatalogService = (svc: WorkshopService) => {
    setSelectedServices((prev) => {
      const exists = prev.some((s) => s.serviceId === svc.id);
      if (exists) return prev.filter((s) => s.serviceId !== svc.id);
      return [
        ...prev,
        {
          serviceId: svc.id,
          name: svc.name,
          ratePaise: svc.defaultRatePaise,
          isWashingPackage: svc.category === 'Washing',
          isCustom: false,
        },
      ];
    });
  };

  const toggleWashingPackage = (pkg: WashingPackage) => {
    setSelectedServices((prev) => {
      const exists = prev.some((s) => s.serviceId === pkg.id);
      if (exists) return prev.filter((s) => s.serviceId !== pkg.id);
      return [
        ...prev,
        {
          serviceId: pkg.id,
          name: `Washing: ${pkg.name}`,
          ratePaise: pkg.chargePaise,
          isWashingPackage: true,
          isCustom: false,
        },
      ];
    });
  };

  const addCustomService = () => {
    if (!customServiceName.trim()) return;
    const ratePaise = Math.round((Number(customServiceRupees) || 0) * 100);
    setSelectedServices((prev) => [
      ...prev,
      {
        serviceId: `custom_${crypto.randomUUID()}`,
        name: customServiceName.trim(),
        ratePaise,
        isWashingPackage: false,
        isCustom: true,
      },
    ]);
    setCustomServiceName('');
    setCustomServiceRupees('');
  };

  const effectiveLabourEntries: JobCardLabourEntry[] = useMemo(() => {
    if (labourMode === 'combined') {
      const amt = Math.round((Number(combinedLabourRupees) || 0) * 100);
      return amt > 0
        ? [{ id: 'combined_labour', description: 'Combined Labour Charges', amountPaise: amt }]
        : [];
    }
    return labourEntries;
  }, [labourMode, combinedLabourRupees, labourEntries]);

  const handleAddPart = () => {
    const product = products.find((p) => p.id === selectedProductId);
    if (!product) return;
    const qty = Math.max(1, Number(partQty) || 1);
    const ratePaise = Math.round(
      (Number(partRateRupees) || product.sellingPricePaise / 100) * 100,
    );
    setPartsUsed((prev) => [
      ...prev,
      {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        quantity: qty,
        unitCostPaise: product.purchasePricePaise,
        sellingRatePaise: ratePaise,
        totalPaise: qty * ratePaise,
        stockDeducted: false,
      },
    ]);
    setSelectedProductId('');
    setPartQty('1');
    setPartRateRupees('');
  };

  const discountPaise = Math.round((Number(discountRupees) || 0) * 100);
  const grandTotalPaise = calculateJobCardTotalPaise(
    selectedServices,
    effectiveLabourEntries,
    partsUsed,
    discountPaise,
  );

  const handleSavePostRepair = async () => {
    if (!editingJobCard || !selectedCustomer || !selectedBike) return;
    setIsSubmitting(true);
    try {
      const updated = await updateJobCard(editingJobCard, {
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerMobile: selectedCustomer.mobile,
        bikeId: selectedBike.id,
        bikeRegNumber: selectedBike.registrationNumber,
        bikeModelLabel: `${selectedBike.brand} ${selectedBike.model}`,
        receivingCondition: {
          fuelLevel,
          existingDamage,
          complaintAndWorkDescription: complaint,
          accessories,
          keyReceived,
          notes,
        },
        selectedServices,
        labourEntries: effectiveLabourEntries,
        partsUsed,
        discountPaise,
        expectedDeliveryDate: expectedDeliveryDate || null,
      });
      showToast(`Repair & billing updated for ${updated.jobCardNumber}.`, 'success');
      navigate(`/job-cards/${updated.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save Job Card.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // =========================================================================
  // CREATE MODE (/job-cards/new): Fast 2-Stage Bike Selection -> Create Job Card
  // =========================================================================
  if (!isEditMode) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto pb-20 md:pb-4">
        <PageHeader
          title="Create Job Card"
          subtitle="Select a customer and bike to receive a new workshop job."
          actions={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('/job-cards')}
            >
              Back
            </Button>
          }
        />

        {/* STAGE 1: CUSTOMER & BIKE SELECTION */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Step A: Customer */}
          <Card className="space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-yellow">
                1. Customer
              </span>
              <h2 className="text-base font-bold text-ink-primary">Select Customer</h2>
            </div>

            <Input
              placeholder="Search by name or mobile..."
              leftIcon={<Search className="w-4 h-4" />}
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {filteredCustomers.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-xs text-ink-muted">No matching customer found.</p>
                </div>
              ) : (
                filteredCustomers.map((c) => {
                      const active = selectedCustomer?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectCustomer(c)}
                          className={cn(
                            'w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2 min-h-[52px]',
                            active
                              ? 'border-brand-yellow bg-brand-yellow-soft'
                              : 'border-border-subtle bg-surface-canvas/50 hover:bg-surface-muted',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-ink-primary truncate">
                              {c.name}
                            </p>
                            <p className="text-xs text-ink-muted tabular-nums">{c.mobile}</p>
                          </div>
                          {active && (
                            <span className="w-6 h-6 rounded-full bg-brand-yellow text-brand-black flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
          </Card>

          {/* Step B: Bike */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-yellow">
                  2. Bike
                </span>
                <h2 className="text-base font-bold text-ink-primary">Select Bike</h2>
              </div>
              {selectedCustomer && (
                <Button
                  size="sm"
                  variant={showNewBike ? 'outline' : 'secondary'}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowNewBike((v) => !v)}
                >
                  {showNewBike ? 'Cancel' : 'Register Bike'}
                </Button>
              )}
            </div>

            {!selectedCustomer ? (
              <div className="py-12 text-center text-xs text-ink-muted border border-dashed border-border-subtle rounded-xl">
                Select or add a customer on the left to view or register their bikes.
              </div>
            ) : showNewBike ? (
              <form
                onSubmit={(e) => void handleInlineRegisterBike(e)}
                className="p-3.5 rounded-xl bg-surface-muted/50 border border-brand-yellow/40 space-y-3"
              >
                <p className="text-xs font-semibold text-ink-primary">
                  Register Bike for {selectedCustomer.name}
                </p>
                <Input
                  label="Registration Number"
                  placeholder="e.g. UP45AB1234"
                  value={newBikeReg}
                  onChange={(e) => setNewBikeReg(e.target.value.toUpperCase())}
                  required
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    label="Brand"
                    placeholder="e.g. Hero, Honda"
                    value={newBikeBrand}
                    onChange={(e) => setNewBikeBrand(e.target.value)}
                    required
                  />
                  <Input
                    label="Model"
                    placeholder="e.g. Splendor+"
                    value={newBikeModel}
                    onChange={(e) => setNewBikeModel(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" size="md" className="w-full" isLoading={savingBike}>
                  Save &amp; Select Bike
                </Button>
              </form>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {customerBikes.length === 0 ? (
                  <div className="py-8 text-center space-y-2.5 border border-dashed border-border-subtle rounded-xl">
                    <BikeIcon className="w-6 h-6 text-ink-muted mx-auto" />
                    <p className="text-xs text-ink-muted">No bikes registered under {selectedCustomer.name}.</p>
                    <Button
                      size="sm"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => setShowNewBike(true)}
                    >
                      Register New Bike
                    </Button>
                  </div>
                ) : (
                  customerBikes.map((b) => {
                    const active = selectedBike?.id === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => void handleSelectBike(b)}
                        className={cn(
                          'w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-2 min-h-[56px]',
                          active
                            ? 'border-brand-yellow bg-brand-yellow-soft'
                            : 'border-border-subtle bg-surface-canvas/50 hover:bg-surface-muted',
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-surface-muted flex items-center justify-center shrink-0">
                            <BikeIcon className="w-4 h-4 text-brand-yellow" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-sm tabular-nums text-ink-primary">
                              {b.registrationNumber}
                            </p>
                            <p className="text-xs text-ink-muted truncate">
                              {b.brand} {b.model}
                            </p>
                          </div>
                        </div>
                        {active && (
                          <span className="w-6 h-6 rounded-full bg-brand-yellow text-brand-black flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {activeBikeConflict && (
              <div className="p-3 rounded-xl bg-status-danger-bg border border-status-danger/30 text-status-danger text-xs flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Active Job Card <strong>{activeBikeConflict.jobCardNumber}</strong> (
                    {activeBikeConflict.status}) already exists for this bike.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/job-cards/${activeBikeConflict.id}`)}
                  className="underline font-semibold shrink-0"
                >
                  Open
                </button>
              </div>
            )}
          </Card>
        </div>

        {/* STAGE 2: CREATE JOB CARD (Sticky bottom bar on Mobile) */}
        <div className="sticky bottom-16 md:static z-20 pt-2">
          <Card className="border-brand-yellow/55 shadow-elevated md:shadow-card space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-brand-yellow">
                    Ready to Receive
                  </span>
                  <Badge variant="yellow">Status: Received</Badge>
                </div>
                {selectedCustomer && selectedBike ? (
                  <p className="text-xs sm:text-sm font-semibold text-ink-primary truncate">
                    {selectedCustomer.name} •{' '}
                    <span className="tabular-nums">{selectedBike.registrationNumber}</span> (
                    {selectedBike.brand} {selectedBike.model})
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">
                    Select a customer and bike above to create the Job Card.
                  </p>
                )}
              </div>

              <Button
                size="lg"
                className="w-full sm:w-auto min-w-[230px] h-12 font-bold"
                leftIcon={<Wrench className="w-4 h-4" />}
                isLoading={isSubmitting}
                disabled={!selectedCustomer || !selectedBike || Boolean(activeBikeConflict)}
                onClick={() => void handleCreateInitialJobCard()}
              >
                Create Job Card →
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // =========================================================================
  // EDIT / POST-REPAIR MODE (/job-cards/:id/edit): Stage 4 Inspection, Services, Parts & Labour
  // =========================================================================
  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      <PageHeader
        title={`Repair & Billing — ${editingJobCard?.jobCardNumber ?? ''}`}
        subtitle={`${selectedCustomer?.name ?? ''} • ${selectedBike?.registrationNumber ?? ''}`}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(`/job-cards/${id}`)}
          >
            Back to Job Card
          </Button>
        }
      />

      {/* 1. Inspection & Repair Notes */}
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-ink-primary border-b border-border-subtle pb-2">
          1. Inspection &amp; Repair Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Fuel Level"
            value={fuelLevel}
            onChange={(e) => setFuelLevel(e.target.value as FuelLevel)}
            options={[
              { value: 'Empty', label: 'Empty' },
              { value: 'Reserve', label: 'Reserve' },
              { value: 'Quarter', label: 'Quarter (1/4)' },
              { value: 'Half', label: 'Half (1/2)' },
              { value: 'Three-Quarter', label: 'Three-Quarter (3/4)' },
              { value: 'Full', label: 'Full' },
            ]}
          />
          <Input
            label="Expected Delivery Date"
            type="date"
            value={expectedDeliveryDate}
            onChange={(e) => setExpectedDeliveryDate(e.target.value)}
          />
        </div>
        <Textarea
          label="Inspection / Work Performed"
          placeholder="Describe inspection findings, repairs done, or customer requests..."
          value={complaint}
          onChange={(e) => setComplaint(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Existing Scratches / Damage"
            placeholder="Optional"
            value={existingDamage}
            onChange={(e) => setExistingDamage(e.target.value)}
          />
          <Input
            label="Accessories / Notes"
            placeholder="Helmet, toolkit, notes..."
            value={accessories}
            onChange={(e) => setAccessories(e.target.value)}
          />
        </div>
      </Card>

      {/* 2. Services & Washing Performed */}
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-ink-primary border-b border-border-subtle pb-2">
          2. Services &amp; Washing Performed
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {catalogServices.map((svc) => {
            const checked = selectedServices.some((s) => s.serviceId === svc.id);
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => toggleCatalogService(svc)}
                className={cn(
                  'p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2',
                  checked
                    ? 'border-brand-yellow bg-brand-yellow-soft'
                    : 'border-border-subtle hover:bg-surface-muted',
                )}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-primary truncate">{svc.name}</p>
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {formatINR(svc.defaultRatePaise)}
                  </p>
                </div>
                {checked && <Check className="w-4 h-4 text-brand-yellow shrink-0" />}
              </button>
            );
          })}
        </div>

        {washingPackages.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-border-subtle">
            <p className="text-xs font-semibold text-ink-muted uppercase">Washing Packages</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {washingPackages.map((pkg) => {
                const checked = selectedServices.some((s) => s.serviceId === pkg.id);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => toggleWashingPackage(pkg)}
                    className={cn(
                      'p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2',
                      checked
                        ? 'border-brand-yellow bg-brand-yellow-soft'
                        : 'border-border-subtle hover:bg-surface-muted',
                    )}
                  >
                    <div>
                      <p className="text-xs font-semibold text-ink-primary">{pkg.name}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {formatINR(pkg.chargePaise)}
                      </p>
                    </div>
                    {checked && <Check className="w-4 h-4 text-brand-yellow shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-border-subtle flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="Custom work / additional repair..."
            value={customServiceName}
            onChange={(e) => setCustomServiceName(e.target.value)}
          />
          <Input
            type="number"
            min="0"
            placeholder="Rate (₹)"
            className="sm:w-32"
            value={customServiceRupees}
            onChange={(e) => setCustomServiceRupees(e.target.value)}
          />
          <Button type="button" variant="outline" onClick={addCustomService}>
            Add
          </Button>
        </div>
      </Card>

      {/* 3. Spare Parts, Engine Oil & Accessories */}
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-ink-primary border-b border-border-subtle pb-2">
          3. Spare Parts, Engine Oil &amp; Products Used
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
          <div className="sm:col-span-2">
            <Select
              label="Select Product"
              value={selectedProductId}
              onChange={(e) => {
                const pid = e.target.value;
                setSelectedProductId(pid);
                const found = products.find((p) => p.id === pid);
                setPartRateRupees(found ? String(found.sellingPricePaise / 100) : '');
              }}
              options={[
                { value: '', label: 'Choose part / oil / accessory...' },
                ...products.map((p) => ({
                  value: p.id,
                  label: `${p.name} (Stock: ${p.currentStock}) — ${formatINR(p.sellingPricePaise)}`,
                })),
              ]}
            />
          </div>
          <Input
            label="Qty"
            type="number"
            min="1"
            value={partQty}
            onChange={(e) => setPartQty(e.target.value)}
          />
          <div className="flex gap-2">
            <Input
              label="Rate (₹)"
              type="number"
              min="0"
              value={partRateRupees}
              onChange={(e) => setPartRateRupees(e.target.value)}
            />
            <Button type="button" className="mt-6 shrink-0" onClick={handleAddPart}>
              Add
            </Button>
          </div>
        </div>

        {partsUsed.length > 0 && (
          <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl">
            {partsUsed.map((part, idx) => (
              <div
                key={`${part.productId}-${idx}`}
                className="px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm"
              >
                <div>
                  <p className="font-semibold text-ink-primary">{part.name}</p>
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {part.quantity} × {formatINR(part.sellingRatePaise)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatINR(part.totalPaise)}</span>
                  <button
                    type="button"
                    onClick={() => setPartsUsed((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-status-danger hover:bg-status-danger-bg rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Labour Charges, Discount & Save */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-border-subtle pb-2">
          <h3 className="text-sm font-bold text-ink-primary">4. Labour &amp; Final Calculation</h3>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={labourMode === 'itemized' ? 'primary' : 'outline'}
              onClick={() => setLabourMode('itemized')}
            >
              Itemized
            </Button>
            <Button
              size="sm"
              variant={labourMode === 'combined' ? 'primary' : 'outline'}
              onClick={() => setLabourMode('combined')}
            >
              Combined
            </Button>
          </div>
        </div>

        {labourMode === 'combined' ? (
          <Input
            label="Combined Labour Amount (₹)"
            type="number"
            min="0"
            value={combinedLabourRupees}
            onChange={(e) => setCombinedLabourRupees(e.target.value)}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Labour description (e.g. Engine Tuning)"
                value={newLabourDesc}
                onChange={(e) => setNewLabourDesc(e.target.value)}
              />
              <Input
                type="number"
                min="0"
                placeholder="Amount (₹)"
                className="sm:w-36"
                value={newLabourRupees}
                onChange={(e) => setNewLabourRupees(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (!newLabourDesc.trim()) return;
                  const amt = Math.round((Number(newLabourRupees) || 0) * 100);
                  setLabourEntries((prev) => [
                    ...prev,
                    { id: crypto.randomUUID(), description: newLabourDesc.trim(), amountPaise: amt },
                  ]);
                  setNewLabourDesc('');
                  setNewLabourRupees('');
                }}
              >
                Add
              </Button>
            </div>
            {labourEntries.length > 0 && (
              <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl">
                {labourEntries.map((l) => (
                  <div
                    key={l.id}
                    className="px-3.5 py-2 flex items-center justify-between text-xs sm:text-sm"
                  >
                    <span>{l.description}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold tabular-nums">{formatINR(l.amountPaise)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLabourEntries((prev) => prev.filter((x) => x.id !== l.id))
                        }
                        className="p-1 text-status-danger"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle items-end">
          <Input
            label="Discount (₹)"
            type="number"
            min="0"
            value={discountRupees}
            onChange={(e) => setDiscountRupees(e.target.value)}
          />
          <div className="flex items-center justify-between sm:justify-end gap-4">
            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-muted">Calculated Total</p>
              <p className="text-xl font-extrabold tabular-nums text-brand-yellow">
                {formatINR(grandTotalPaise)}
              </p>
            </div>
            <Button
              size="lg"
              isLoading={isSubmitting}
              onClick={() => void handleSavePostRepair()}
            >
              Save Repair &amp; Bill
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
