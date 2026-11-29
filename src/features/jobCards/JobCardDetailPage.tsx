import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bike as BikeIcon,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  MessageCircle,
  MoreVertical,
  Package,
  Pencil,
  Play,
  Receipt,
  RotateCcw,
  Save,
  Search,
  Trash2,
  User,
  Wrench,
  XCircle,
} from 'lucide-react';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import type {
  FuelLevel,
  JobCard,
  JobCardLabourEntry,
  JobCardPartItem,
  JobCardServiceItem,
  JobCardStatus,
} from '@/types/jobCard';
import type { WashingPackage, WorkshopService } from '@/types/service';
import type { Product } from '@/types/inventory';
import {
  calculateJobCardTotalPaise,
  getJobCardById,
  listProductsForParts,
  updateJobCard,
} from './jobCardService';
import {
  getInvoiceSummaryForJobCard,
  softDeleteJobCard,
  updateJobCardStatus,
} from './jobCardOpsService';
import { ensureInitialServices, listWashingPackages } from '@/features/services/catalogService';
import { Card, Badge } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { useToast } from '@/components/common/Toast';
import { DeliveryModal } from './DeliveryModal';
import { CancelJobCardModal } from './CancelJobCardModal';
import { WhatsAppSendModal } from '@/features/notifications/WhatsAppSendModal';
import { buildWhatsAppTemplate } from '@/features/notifications/whatsappTemplates';
import { ReworkModal } from '@/features/returns/ReworkModal';
import { PartsReturnModal } from '@/features/returns/PartsReturnModal';

const TIMELINE_STEPS: JobCardStatus[] = [
  'Received',
  'Pending',
  'In Progress',
  'Washing',
  'Ready',
  'Delivered',
];

type DetailTab = 'overview' | 'repair' | 'parts' | 'billing';

export function JobCardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [jobCard, setJobCard] = useState<JobCard | null>(null);
  const [invoiceSummary, setInvoiceSummary] = useState<{
    invoiceNumber: string;
    paymentStatus: string;
    outstandingPaise: number;
    isFinalized: boolean;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [savingRepair, setSavingRepair] = useState(false);

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  // Modals
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [reworkOpen, setReworkOpen] = useState(false);
  const [returnPartOpen, setReturnPartOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Catalog & Inventory for Parts & Services tab
  const [catalogServices, setCatalogServices] = useState<WorkshopService[]>([]);
  const [washingPackages, setWashingPackages] = useState<WashingPackage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Post-repair editable draft state
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>('Half');
  const [existingDamage, setExistingDamage] = useState('');
  const [complaint, setComplaint] = useState('');
  const [accessories, setAccessories] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');

  const [selectedServices, setSelectedServices] = useState<JobCardServiceItem[]>([]);
  const [serviceSearch, setServiceSearch] = useState('');
  const [customServiceName, setCustomServiceName] = useState('');
  const [customServiceRupees, setCustomServiceRupees] = useState('');

  const [partsUsed, setPartsUsed] = useState<JobCardPartItem[]>([]);
  const [partSearch, setPartSearch] = useState('');

  const [labourEntries, setLabourEntries] = useState<JobCardLabourEntry[]>([]);
  const [newLabourDesc, setNewLabourDesc] = useState('');
  const [newLabourRupees, setNewLabourRupees] = useState('');
  const [discountRupees, setDiscountRupees] = useState('0');

  const syncDraftFromJobCard = (jc: JobCard) => {
    setFuelLevel(jc.receivingCondition.fuelLevel);
    setExistingDamage(jc.receivingCondition.existingDamage);
    setComplaint(jc.receivingCondition.complaintAndWorkDescription);
    setAccessories(jc.receivingCondition.accessories);
    setExpectedDeliveryDate(jc.expectedDeliveryDate ?? '');
    setSelectedServices(jc.selectedServices);
    setPartsUsed(jc.partsUsed);
    setLabourEntries(jc.labourEntries);
    setDiscountRupees(String(jc.discountPaise / 100));
  };

  const loadJobCard = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const [jc, svcs, pkgs, prods] = await Promise.all([
        getJobCardById(id),
        ensureInitialServices(),
        listWashingPackages(),
        listProductsForParts(),
      ]);
      setCatalogServices(svcs.filter((s) => s.isActive && !s.isDeleted));
      setWashingPackages(pkgs.filter((p) => p.isActive && !p.isDeleted));
      setProducts(prods);
      setJobCard(jc);
      if (jc) {
        syncDraftFromJobCard(jc);
        if (jc.invoiceId) {
          setInvoiceSummary(await getInvoiceSummaryForJobCard(jc.invoiceId));
        } else {
          setInvoiceSummary(null);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadJobCard();
  }, [loadJobCard]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleStatusChange = async (nextStatus: JobCardStatus) => {
    if (!jobCard || jobCard.status === nextStatus) return;
    if (nextStatus === 'Delivered') {
      setDeliverOpen(true);
      return;
    }
    setUpdatingStatus(true);
    try {
      const updated = await updateJobCardStatus(jobCard, nextStatus);
      setJobCard(updated);
      showToast(`Status updated to ${nextStatus}.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const discountPaise = Math.round((Number(discountRupees) || 0) * 100);
  const draftTotalPaise = calculateJobCardTotalPaise(
    selectedServices,
    labourEntries,
    partsUsed,
    discountPaise,
  );

  const handleSaveChanges = async (successMessage = 'Job Card updated successfully.') => {
    if (!jobCard) return;
    setSavingRepair(true);
    try {
      const updated = await updateJobCard(jobCard, {
        customerId: jobCard.customerId,
        customerName: jobCard.customerName,
        customerMobile: jobCard.customerMobile,
        bikeId: jobCard.bikeId,
        bikeRegNumber: jobCard.bikeRegNumber,
        bikeModelLabel: jobCard.bikeModelLabel,
        reworkOfJobCardId: jobCard.reworkOfJobCardId,
        receivingCondition: {
          ...jobCard.receivingCondition,
          fuelLevel,
          existingDamage,
          complaintAndWorkDescription: complaint,
          accessories,
        },
        selectedServices,
        labourEntries,
        partsUsed,
        discountPaise,
        expectedDeliveryDate: expectedDeliveryDate || null,
      });
      setJobCard(updated);
      syncDraftFromJobCard(updated);
      showToast(successMessage, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save changes.', 'error');
    } finally {
      setSavingRepair(false);
    }
  };

  const filteredCatalogServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return catalogServices;
    return catalogServices.filter((s) => s.name.toLowerCase().includes(q));
  }, [catalogServices, serviceSearch]);

  const filteredProducts = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 12);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q),
      )
      .slice(0, 15);
  }, [products, partSearch]);

  const toggleService = (svc: WorkshopService) => {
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

  const toggleWashing = (pkg: WashingPackage) => {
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

  const addPartFromInventory = (product: Product) => {
    setPartsUsed((prev) => {
      const existingIdx = prev.findIndex((p) => p.productId === product.id);
      if (existingIdx >= 0) {
        return prev.map((p, idx) =>
          idx === existingIdx
            ? {
                ...p,
                quantity: p.quantity + 1,
                totalPaise: (p.quantity + 1) * p.sellingRatePaise,
              }
            : p,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          quantity: 1,
          unitCostPaise: product.purchasePricePaise,
          sellingRatePaise: product.sellingPricePaise,
          totalPaise: product.sellingPricePaise,
          stockDeducted: false,
        },
      ];
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!jobCard) {
    return (
      <EmptyState
        title="Job Card not found"
        description="This Job Card may have been removed."
        action={
          <Button variant="outline" onClick={() => navigate('/job-cards')}>
            Back to Job Cards
          </Button>
        }
      />
    );
  }

  const isTerminal = jobCard.status === 'Delivered' || jobCard.status === 'Cancelled';
  const isLockedFinancial = Boolean(invoiceSummary?.isFinalized) || isTerminal;
  const activeStepIndex = TIMELINE_STEPS.indexOf(jobCard.status);

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      {/* Top Header Summary Card */}
      <Card className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 mt-0.5"
              onClick={() => navigate('/job-cards')}
              aria-label="Back to Job Cards"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <div className="space-y-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums text-ink-primary">
                  {jobCard.jobCardNumber}
                </h1>
                <Badge
                  variant={
                    jobCard.status === 'Delivered' || jobCard.status === 'Ready'
                      ? 'success'
                      : jobCard.status === 'Cancelled'
                        ? 'danger'
                        : 'yellow'
                  }
                >
                  {jobCard.status}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-ink-secondary">
                <span className="font-semibold text-ink-primary">{jobCard.customerName}</span> •{' '}
                {jobCard.bikeModelLabel} •{' '}
                <span className="font-bold tabular-nums text-ink-primary">
                  {jobCard.bikeRegNumber}
                </span>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-2">
            {!isTerminal && (jobCard.status === 'Received' || jobCard.status === 'Pending') && (
              <Button
                size="sm"
                leftIcon={<Play className="w-3.5 h-3.5" />}
                isLoading={updatingStatus}
                onClick={() => void handleStatusChange('In Progress')}
              >
                Start Repair
              </Button>
            )}
            {!isTerminal &&
              (jobCard.status === 'In Progress' || jobCard.status === 'Washing') && (
                <Button
                  size="sm"
                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  isLoading={updatingStatus}
                  onClick={() => void handleStatusChange('Ready')}
                >
                  Mark Ready
                </Button>
              )}
            {!isTerminal && jobCard.status === 'Ready' && (
              <Button
                size="sm"
                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() => setDeliverOpen(true)}
              >
                Deliver Bike
              </Button>
            )}
            {!isTerminal && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Pencil className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/job-cards/${jobCard.id}/edit`)}
              >
                Edit Job Card
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() => setDeleteConfirmOpen(true)}
            >
              Delete
            </Button>

            {/* More Actions Menu */}
            <div className="relative" ref={moreRef}>
              <Button
                variant="outline"
                size="sm"
                rightIcon={<ChevronDown className="w-3.5 h-3.5" />}
                leftIcon={<MoreVertical className="w-3.5 h-3.5" />}
                onClick={() => setMoreOpen((o) => !o)}
              >
                More
              </Button>
              {moreOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-surface-card border border-border-subtle rounded-xl shadow-elevated p-1.5 z-30 space-y-1 animate-modal-enter">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setWaOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>Send WhatsApp</span>
                  </button>
                  {jobCard.status === 'Delivered' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          setReworkOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Create Rework</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          setReturnPartOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Return Part</span>
                      </button>
                    </>
                  )}
                  {!isTerminal && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        setCancelOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-status-warning hover:bg-status-warning-bg"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel Job Card</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteConfirmOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-status-danger hover:bg-status-danger-bg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Job Card</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Visual Status Timeline Bar */}
        {jobCard.status !== 'Cancelled' && (
          <div className="pt-3 border-t border-border-subtle overflow-x-auto">
            <div className="flex items-center justify-between gap-2 min-w-[540px]">
              {TIMELINE_STEPS.map((st, idx) => {
                const isDone = activeStepIndex > idx;
                const isCurrent = jobCard.status === st;
                const clickable = !isTerminal && st !== 'Delivered';
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!clickable || updatingStatus}
                    onClick={() => clickable && void handleStatusChange(st)}
                    className={cn(
                      'flex-1 py-2 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all',
                      isCurrent
                        ? 'bg-brand-yellow text-brand-black border-brand-yellow shadow-sm'
                        : isDone
                          ? 'bg-status-success-bg text-status-success border-status-success/30'
                          : 'bg-surface-canvas text-ink-muted border-border-subtle',
                      clickable && !isCurrent && 'hover:border-border-strong cursor-pointer',
                    )}
                  >
                    {isDone && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{st}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* 4 Clean Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-card border border-border-subtle overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview', icon: FileText },
            { id: 'repair', label: 'Repair & Inspection', icon: Wrench },
            { id: 'parts', label: 'Parts & Services', icon: Package },
            { id: 'billing', label: 'Billing', icon: Receipt },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 min-w-[125px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer',
                active
                  ? 'bg-brand-yellow text-brand-black shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60',
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-page-enter">
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-ink-muted">
                <User className="w-3.5 h-3.5 text-brand-yellow" />
                <span>Customer Information</span>
              </div>
              <p className="text-base font-bold text-ink-primary">{jobCard.customerName}</p>
              <p className="text-sm text-ink-secondary tabular-nums">{jobCard.customerMobile}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/customers/${jobCard.customerId}`)}
              >
                View Customer Profile →
              </Button>
            </Card>

            <Card className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase text-ink-muted">
                <BikeIcon className="w-3.5 h-3.5 text-brand-yellow" />
                <span>Bike Information</span>
              </div>
              <p className="text-base font-bold tabular-nums text-ink-primary">
                {jobCard.bikeRegNumber}
              </p>
              <p className="text-sm text-ink-secondary">{jobCard.bikeModelLabel}</p>
              <div className="flex items-center gap-2 text-xs text-ink-muted pt-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Created {formatDateIN(jobCard.createdAt)}</span>
              </div>
            </Card>

            <Card className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-ink-muted">Current Summary</p>
                <p className="text-sm text-ink-secondary mt-1">
                  {jobCard.selectedServices.length} service(s) • {jobCard.partsUsed.length} part(s) •{' '}
                  {jobCard.labourEntries.length} labour item(s)
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-left sm:text-right">
                  <p className="text-[11px] text-ink-muted">Total Amount</p>
                  <p className="text-lg font-extrabold tabular-nums text-brand-yellow">
                    {formatINR(jobCard.totalAmountPaise)}
                  </p>
                </div>
                {!isLockedFinancial && (
                  <Button size="sm" variant="outline" onClick={() => setActiveTab('parts')}>
                    Add Parts &amp; Services
                  </Button>
                )}
              </div>
            </Card>
          </div>

          <Card className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border-subtle">
              <Clock className="w-4 h-4 text-brand-yellow" />
              <h3 className="text-sm font-semibold text-ink-primary">Activity Timeline</h3>
            </div>
            <ol className="space-y-3 border-l-2 border-brand-yellow pl-3 ml-1.5">
              {jobCard.statusTimeline.map((evt, idx) => (
                <li key={idx} className="text-xs">
                  <p className="font-semibold text-ink-primary">{evt.status}</p>
                  <p className="text-ink-muted">{evt.note}</p>
                  <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                    {formatDateIN(evt.timestamp)} • {formatTime12h(evt.timestamp)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}

      {/* TAB 2: REPAIR & INSPECTION */}
      {activeTab === 'repair' && (
        <Card className="space-y-4 animate-page-enter">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <div>
              <h3 className="text-sm font-bold text-ink-primary">Repair &amp; Inspection Details</h3>
              <p className="text-xs text-ink-muted">
                Record actual inspection findings and repair work completed.
              </p>
            </div>
            {!isLockedFinancial && (
              <Button
                size="sm"
                leftIcon={<Save className="w-3.5 h-3.5" />}
                isLoading={savingRepair}
                onClick={() => void handleSaveChanges('Inspection & repair notes saved.')}
              >
                Save Inspection
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Fuel Level"
              disabled={isLockedFinancial}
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
              disabled={isLockedFinancial}
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
            />
          </div>

          <Textarea
            label="Inspection Findings / Repair Work Performed"
            disabled={isLockedFinancial}
            placeholder="Describe what was inspected and repaired..."
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Existing Scratches / Damage"
              disabled={isLockedFinancial}
              placeholder="Optional"
              value={existingDamage}
              onChange={(e) => setExistingDamage(e.target.value)}
            />
            <Input
              label="Accessories & Notes"
              disabled={isLockedFinancial}
              placeholder="Helmet, toolkit, notes..."
              value={accessories}
              onChange={(e) => setAccessories(e.target.value)}
            />
          </div>
        </Card>
      )}

      {/* TAB 3: PARTS & SERVICES */}
      {activeTab === 'parts' && (
        <div className="space-y-4 animate-page-enter">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Services Selection */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-primary">Services &amp; Washing</h3>
                <span className="text-xs text-ink-muted tabular-nums">
                  {selectedServices.length} selected
                </span>
              </div>
              <Input
                placeholder="Search workshop services..."
                leftIcon={<Search className="w-4 h-4" />}
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {filteredCatalogServices.map((svc) => {
                  const checked = selectedServices.some((s) => s.serviceId === svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      disabled={isLockedFinancial}
                      onClick={() => toggleService(svc)}
                      className={cn(
                        'p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all',
                        checked
                          ? 'border-brand-yellow bg-brand-yellow-soft'
                          : 'border-border-subtle hover:bg-surface-muted',
                      )}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink-primary truncate">
                          {svc.name}
                        </p>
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
                <div className="pt-2 border-t border-border-subtle flex flex-wrap gap-2">
                  {washingPackages.map((pkg) => {
                    const checked = selectedServices.some((s) => s.serviceId === pkg.id);
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={isLockedFinancial}
                        onClick={() => toggleWashing(pkg)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all',
                          checked
                            ? 'border-brand-yellow bg-brand-yellow text-brand-black'
                            : 'border-border-subtle text-ink-secondary hover:bg-surface-muted',
                        )}
                      >
                        {pkg.name} ({formatINR(pkg.chargePaise)})
                      </button>
                    );
                  })}
                </div>
              )}

              {!isLockedFinancial && (
                <div className="pt-2 border-t border-border-subtle flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Custom repair work..."
                    value={customServiceName}
                    onChange={(e) => setCustomServiceName(e.target.value)}
                  />
                  <Input
                    type="number"
                    min="0"
                    placeholder="₹ Rate"
                    className="sm:w-28"
                    value={customServiceRupees}
                    onChange={(e) => setCustomServiceRupees(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (!customServiceName.trim()) return;
                      setSelectedServices((prev) => [
                        ...prev,
                        {
                          serviceId: `custom_${crypto.randomUUID()}`,
                          name: customServiceName.trim(),
                          ratePaise: Math.round((Number(customServiceRupees) || 0) * 100),
                          isWashingPackage: false,
                          isCustom: true,
                        },
                      ]);
                      setCustomServiceName('');
                      setCustomServiceRupees('');
                    }}
                  >
                    Add
                  </Button>
                </div>
              )}
            </Card>

            {/* Searchable Inventory & Parts Used */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink-primary">
                  Spare Parts, Engine Oil &amp; Products
                </h3>
                <span className="text-xs text-ink-muted tabular-nums">
                  {partsUsed.length} added
                </span>
              </div>
              <Input
                placeholder="Search inventory by part name, SKU or brand..."
                leftIcon={<Search className="w-4 h-4" />}
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
              />
              {!isLockedFinancial && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {filteredProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addPartFromInventory(p)}
                      className="w-full p-2.5 rounded-xl border border-border-subtle hover:border-brand-yellow/60 hover:bg-surface-muted/50 flex items-center justify-between gap-2 text-left transition-all"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink-primary truncate">{p.name}</p>
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          SKU: {p.sku} • Stock: {p.currentStock}
                        </p>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-brand-yellow shrink-0">
                        + {formatINR(p.sellingPricePaise)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {partsUsed.length > 0 && (
                <div className="pt-2 border-t border-border-subtle space-y-2">
                  <p className="text-xs font-semibold uppercase text-ink-muted">Selected Parts</p>
                  <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl">
                    {partsUsed.map((part, idx) => (
                      <div
                        key={`${part.productId}-${idx}`}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-ink-primary truncate">{part.name}</p>
                          <p className="text-[11px] text-ink-muted tabular-nums">
                            {part.quantity} × {formatINR(part.sellingRatePaise)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold tabular-nums">
                            {formatINR(part.totalPaise)}
                          </span>
                          {!isLockedFinancial && (
                            <button
                              type="button"
                              onClick={() =>
                                setPartsUsed((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-status-danger hover:bg-status-danger-bg rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          {!isLockedFinancial && (
            <div className="flex items-center justify-between gap-4 p-4 rounded-card bg-surface-card border border-brand-yellow/40">
              <div>
                <p className="text-xs text-ink-muted">Updated Job Total (incl. Labour)</p>
                <p className="text-lg font-extrabold tabular-nums text-brand-yellow">
                  {formatINR(draftTotalPaise)}
                </p>
              </div>
              <Button
                size="md"
                leftIcon={<Save className="w-4 h-4" />}
                isLoading={savingRepair}
                onClick={() =>
                  void handleSaveChanges('Services & spare parts saved. Inventory updated.')
                }
              >
                Save Parts &amp; Services
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BILLING */}
      {activeTab === 'billing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-page-enter">
          <Card className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="text-sm font-bold text-ink-primary">Labour &amp; Charges Breakdown</h3>
              {invoiceSummary && (
                <Badge variant={invoiceSummary.paymentStatus === 'Paid' ? 'success' : 'warning'}>
                  Invoice {invoiceSummary.invoiceNumber} ({invoiceSummary.paymentStatus})
                </Badge>
              )}
            </div>

            {!isLockedFinancial && (
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Labour description (e.g. Full Service Labour)"
                  value={newLabourDesc}
                  onChange={(e) => setNewLabourDesc(e.target.value)}
                />
                <Input
                  type="number"
                  min="0"
                  placeholder="₹ Amount"
                  className="sm:w-32"
                  value={newLabourRupees}
                  onChange={(e) => setNewLabourRupees(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!newLabourDesc.trim()) return;
                    setLabourEntries((prev) => [
                      ...prev,
                      {
                        id: crypto.randomUUID(),
                        description: newLabourDesc.trim(),
                        amountPaise: Math.round((Number(newLabourRupees) || 0) * 100),
                      },
                    ]);
                    setNewLabourDesc('');
                    setNewLabourRupees('');
                  }}
                >
                  Add Labour
                </Button>
              </div>
            )}

            <div className="space-y-3 text-sm">
              {selectedServices.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase text-ink-muted mb-1">Services</p>
                  <ul className="divide-y divide-border-subtle">
                    {selectedServices.map((s) => (
                      <li key={s.serviceId} className="py-2 flex justify-between">
                        <span>{s.name}</span>
                        <span className="font-semibold tabular-nums">{formatINR(s.ratePaise)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {labourEntries.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase text-ink-muted mb-1">Labour</p>
                  <ul className="divide-y divide-border-subtle">
                    {labourEntries.map((l) => (
                      <li key={l.id} className="py-2 flex justify-between items-center gap-2">
                        <span>{l.description}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums">
                            {formatINR(l.amountPaise)}
                          </span>
                          {!isLockedFinancial && (
                            <button
                              type="button"
                              onClick={() =>
                                setLabourEntries((prev) => prev.filter((x) => x.id !== l.id))
                              }
                              className="p-1 text-status-danger"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {partsUsed.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase text-ink-muted mb-1">Spare Parts</p>
                  <ul className="divide-y divide-border-subtle">
                    {partsUsed.map((p, idx) => (
                      <li key={`${p.productId}-${idx}`} className="py-2 flex justify-between">
                        <span>
                          {p.name} ({p.quantity} × {formatINR(p.sellingRatePaise)})
                        </span>
                        <span className="font-semibold tabular-nums">{formatINR(p.totalPaise)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedServices.length === 0 &&
                labourEntries.length === 0 &&
                partsUsed.length === 0 && (
                  <p className="text-xs text-ink-muted py-4 text-center">
                    No services, labour, or spare parts added yet.
                  </p>
                )}
            </div>
          </Card>

          <Card className="space-y-4 h-fit">
            <h3 className="text-sm font-bold text-ink-primary border-b border-border-subtle pb-2">
              Financial Summary
            </h3>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">Services</span>
                <span className="tabular-nums font-medium">
                  {formatINR(selectedServices.reduce((s, x) => s + x.ratePaise, 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Labour</span>
                <span className="tabular-nums font-medium">
                  {formatINR(labourEntries.reduce((s, x) => s + x.amountPaise, 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Spare Parts</span>
                <span className="tabular-nums font-medium">
                  {formatINR(partsUsed.reduce((s, x) => s + x.totalPaise, 0))}
                </span>
              </div>
              {!isLockedFinancial && (
                <Input
                  label="Discount (₹)"
                  type="number"
                  min="0"
                  value={discountRupees}
                  onChange={(e) => setDiscountRupees(e.target.value)}
                />
              )}
              <div className="pt-3 border-t border-border-subtle flex justify-between items-center text-base font-extrabold">
                <span>Grand Total</span>
                <span className="tabular-nums text-brand-yellow">
                  {formatINR(draftTotalPaise)}
                </span>
              </div>
            </div>

            {!isLockedFinancial && (
              <Button
                variant="outline"
                className="w-full"
                leftIcon={<Save className="w-4 h-4" />}
                isLoading={savingRepair}
                onClick={() => void handleSaveChanges('Billing & labour updated.')}
              >
                Save Billing
              </Button>
            )}

            {!isTerminal && (
              <Button
                className="w-full"
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => setDeliverOpen(true)}
              >
                Deliver Bike &amp; Generate Invoice
              </Button>
            )}

            {jobCard.invoiceId && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => navigate(`/billing/invoices/${jobCard.invoiceId}`)}
              >
                Open Invoice →
              </Button>
            )}
          </Card>
        </div>
      )}

      <DeliveryModal
        isOpen={deliverOpen}
        onClose={() => setDeliverOpen(false)}
        jobCard={jobCard}
        onDelivered={() => void loadJobCard()}
      />

      <CancelJobCardModal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        jobCard={jobCard}
        onCancelled={(updated) => setJobCard(updated)}
      />

      <WhatsAppSendModal
        isOpen={waOpen}
        onClose={() => setWaOpen(false)}
        defaultPhone={jobCard.customerMobile}
        defaultMessage={buildWhatsAppTemplate(
          jobCard.status === 'Ready'
            ? 'bikeReady'
            : jobCard.status === 'Delivered'
              ? 'bikeDelivered'
              : 'jobCardCreated',
          {
            customerName: jobCard.customerName,
            bikeReg: jobCard.bikeRegNumber,
            jobCardNumber: jobCard.jobCardNumber,
            amountPaise: jobCard.totalAmountPaise,
          },
        )}
      />

      <ReworkModal
        isOpen={reworkOpen}
        onClose={() => setReworkOpen(false)}
        originalJobCard={jobCard}
        onCreated={(rw) => navigate(`/job-cards/${rw.id}`)}
      />

      <PartsReturnModal
        isOpen={returnPartOpen}
        onClose={() => setReturnPartOpen(false)}
        defaultReferenceType="JobCard"
        defaultReferenceId={jobCard.id}
        defaultReferenceNumber={jobCard.jobCardNumber}
        onSaved={() => void loadJobCard()}
      />

      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await softDeleteJobCard(jobCard);
            showToast(`Job Card ${jobCard.jobCardNumber} deleted.`, 'success');
            navigate('/job-cards');
          } catch (err: unknown) {
            showToast(
              err instanceof Error ? err.message : 'Unable to delete Job Card.',
              'error',
            );
            setDeleteConfirmOpen(false);
          } finally {
            setDeleting(false);
          }
        }}
        title="Delete Job Card"
        message={`Move ${jobCard.jobCardNumber} (${jobCard.bikeRegNumber}) to Recycle Bin?`}
        confirmLabel="Delete Job Card"
        isLoading={deleting}
      />
    </div>
  );
}
