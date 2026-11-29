import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bike as BikeIcon,
  ChevronDown,
  CreditCard,
  FileText,
  History,
  IndianRupee,
  LayoutGrid,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Trash2,
  Wrench,
} from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { Bike } from '@/types/customer';
import {
  fetchCustomerProfile,
  softDeleteBike,
  softDeleteCustomer,
  type CustomerProfileData,
} from './customerService';
import { Card, Badge } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/Toast';
import { CustomerFormModal } from './CustomerFormModal';
import { BikeFormModal } from '@/features/bikes/BikeFormModal';

type ProfileTab = 'overview' | 'bikes' | 'jobCards' | 'payments' | 'invoices';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CustomerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [selectedBikeFilter, setSelectedBikeFilter] = useState<string>('all');

  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [bikeModalOpen, setBikeModalOpen] = useState(false);
  const [editingBike, setEditingBike] = useState<Bike | null>(null);
  const [deletingBike, setDeletingBike] = useState<Bike | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [deleteCustOpen, setDeleteCustOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const loadProfile = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await fetchCustomerProfile(id);
      setProfile(data);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!profile) {
    return (
      <EmptyState
        title="Customer not found"
        description="This customer may have been removed or does not exist."
        action={
          <Button variant="outline" onClick={() => navigate('/customers')}>
            Back to Customers
          </Button>
        }
      />
    );
  }

  const { customer, bikes, jobCards, payments, invoices } = profile;
  const bikeMap = new Map(bikes.map((b) => [b.id, b]));
  const filteredJobCards =
    selectedBikeFilter === 'all'
      ? jobCards
      : jobCards.filter((j) => j.bikeId === selectedBikeFilter);

  return (
    <div className="space-y-5">
      {/* Profile Header Card */}
      <Card className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 mt-1"
              aria-label="Back to Customers"
              onClick={() => navigate('/customers')}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>

            <span className="w-12 h-12 rounded-full bg-brand-yellow-soft text-brand-yellow border border-brand-yellow/40 flex items-center justify-center text-sm font-extrabold shrink-0">
              {getInitials(customer.name)}
            </span>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary">
                  {customer.name}
                </h1>
                <Badge variant={customer.isDeleted ? 'danger' : 'success'}>
                  {customer.isDeleted ? 'Deleted' : 'Active'}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-ink-secondary">
                <span className="inline-flex items-center gap-1.5 tabular-nums font-medium">
                  <Phone className="w-3.5 h-3.5 text-brand-yellow" />
                  {customer.mobile}
                </span>
                {customer.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                    <span>{customer.address}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => setEditCustomerOpen(true)}
            >
              Edit Customer
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setEditingBike(null);
                setBikeModalOpen(true);
              }}
            >
              Add Bike
            </Button>

            <div className="relative" ref={moreRef}>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<MoreVertical className="w-3.5 h-3.5" />}
                rightIcon={<ChevronDown className="w-3.5 h-3.5" />}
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
                      navigate('/job-cards/new');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                  >
                    <Wrench className="w-3.5 h-3.5 text-brand-yellow" />
                    <span>Create Job Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setDeleteCustOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-status-danger hover:bg-status-danger-bg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Move to Recycle Bin</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Two Prominent Financial Overview Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-muted">Total Spent</p>
            <p className="text-xl sm:text-2xl font-extrabold tabular-nums text-ink-primary mt-1">
              {formatINR(profile.computedTotalSpentPaise)}
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-brand-yellow-soft text-brand-yellow flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </span>
        </Card>

        <Card className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-ink-muted">Outstanding Due</p>
            <p
              className={cn(
                'text-xl sm:text-2xl font-extrabold tabular-nums mt-1',
                profile.computedOutstandingPaise > 0
                  ? 'text-status-warning'
                  : 'text-status-success',
              )}
            >
              {formatINR(profile.computedOutstandingPaise)}
            </p>
          </div>
          <span
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
              profile.computedOutstandingPaise > 0
                ? 'bg-status-warning-bg text-status-warning'
                : 'bg-status-success-bg text-status-success',
            )}
          >
            <CreditCard className="w-5 h-5" />
          </span>
        </Card>
      </div>

      {/* 5 Clean Profile Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-card border border-border-subtle overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview', icon: LayoutGrid },
            { id: 'bikes', label: `Bikes (${bikes.length})`, icon: BikeIcon },
            { id: 'jobCards', label: `Job Cards (${jobCards.length})`, icon: Wrench },
            { id: 'payments', label: `Payments (${payments.length})`, icon: Receipt },
            { id: 'invoices', label: `Invoices (${invoices.length})`, icon: FileText },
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
                'flex-1 min-w-[115px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer',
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
          <Card className="space-y-3 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Customer Details
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Mobile</span>
                <span className="font-semibold tabular-nums">{customer.mobile}</span>
              </div>
              {customer.alternateMobile && (
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Alt. Mobile</span>
                  <span className="font-semibold tabular-nums">{customer.alternateMobile}</span>
                </div>
              )}
              {customer.bikeOwnerName && (
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Bike Owner</span>
                  <span className="font-medium">{customer.bikeOwnerName}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">Opening Due</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(customer.openingDuePaise)}
                </span>
              </div>
              <div className="pt-2 border-t border-border-subtle">
                <p className="text-xs text-ink-muted">Address</p>
                <p className="text-ink-primary mt-0.5">{customer.address || '—'}</p>
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Registered Bikes ({bikes.length})
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('bikes')}
                className="text-xs font-semibold text-brand-yellow hover:underline"
              >
                Manage Bikes →
              </button>
            </div>
            {bikes.length === 0 ? (
              <p className="text-xs text-ink-muted py-6 text-center">No bikes registered yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {bikes.map((b) => (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl border border-border-subtle bg-surface-canvas/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold tabular-nums text-sm text-ink-primary">
                        {b.registrationNumber}
                      </p>
                      <p className="text-xs text-ink-muted truncate">
                        {b.brand} {b.model} • {b.color}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedBikeFilter(b.id);
                        setActiveTab('jobCards');
                      }}
                    >
                      History
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-border-subtle">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Recent Activity
                </h4>
                <button
                  type="button"
                  onClick={() => setActiveTab('jobCards')}
                  className="text-xs font-semibold text-brand-yellow hover:underline"
                >
                  All Jobs →
                </button>
              </div>
              {jobCards.length === 0 ? (
                <p className="text-xs text-ink-muted py-2">No workshop visits recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border-subtle text-xs">
                  {jobCards.slice(0, 3).map((jc) => (
                    <li
                      key={jc.id}
                      onClick={() => navigate(`/job-cards/${jc.id}`)}
                      className="py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-surface-muted/40 rounded px-1"
                    >
                      <span className="font-bold tabular-nums text-brand-yellow">
                        {jc.jobCardNumber}
                      </span>
                      <span className="text-ink-muted">{formatDateIN(jc.createdAt)}</span>
                      <Badge variant="neutral">{jc.status}</Badge>
                      <span className="font-semibold tabular-nums">
                        {formatINR(jc.totalAmountPaise)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: BIKES */}
      {activeTab === 'bikes' && (
        <div className="animate-page-enter">
          {bikes.length === 0 ? (
            <EmptyState
              icon={<BikeIcon className="w-6 h-6" />}
              title="No bikes registered"
              description="Add this customer's motorcycle to track service history and job cards."
              action={
                <Button
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setEditingBike(null);
                    setBikeModalOpen(true);
                  }}
                >
                  Add Bike
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bikes.map((b) => (
                <Card key={b.id} className="space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold tabular-nums text-brand-yellow">
                          {b.registrationNumber}
                        </p>
                        <p className="text-sm font-semibold text-ink-primary">
                          {b.brand} {b.model}
                        </p>
                      </div>
                      <Badge variant="neutral">{b.fuelType}</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-subtle text-xs">
                      <div>
                        <span className="text-ink-muted block">Colour</span>
                        <span className="font-medium text-ink-primary">{b.color}</span>
                      </div>
                      <div>
                        <span className="text-ink-muted block">Odometer</span>
                        <span className="font-medium tabular-nums text-ink-primary">
                          {b.currentOdometerKm.toLocaleString('en-IN')} km
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<History className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setSelectedBikeFilter(b.id);
                        setActiveTab('jobCards');
                      }}
                    >
                      History
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label="Edit bike"
                        onClick={() => {
                          setEditingBike(b);
                          setBikeModalOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-status-danger hover:bg-status-danger-bg"
                        aria-label="Delete bike"
                        onClick={() => setDeletingBike(b)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: JOB CARDS */}
      {activeTab === 'jobCards' && (
        <Card className="space-y-4 animate-page-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
            <h3 className="text-sm font-bold text-ink-primary">Bike-wise Job Card History</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setSelectedBikeFilter('all')}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors',
                  selectedBikeFilter === 'all'
                    ? 'bg-brand-yellow text-brand-black border-brand-yellow'
                    : 'border-border-subtle text-ink-secondary hover:bg-surface-muted',
                )}
              >
                All Bikes ({jobCards.length})
              </button>
              {bikes.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBikeFilter(b.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums transition-colors',
                    selectedBikeFilter === b.id
                      ? 'bg-brand-yellow text-brand-black border-brand-yellow'
                      : 'border-border-subtle text-ink-secondary hover:bg-surface-muted',
                  )}
                >
                  {b.registrationNumber}
                </button>
              ))}
            </div>
          </div>

          {filteredJobCards.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">
              No Job Cards found for this selection.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {filteredJobCards.map((jc) => {
                const bike = bikeMap.get(jc.bikeId);
                return (
                  <button
                    key={jc.id}
                    type="button"
                    onClick={() => navigate(`/job-cards/${jc.id}`)}
                    className="w-full py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-surface-muted/40 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm tabular-nums text-brand-yellow">
                          {jc.jobCardNumber}
                        </span>
                        <Badge
                          variant={
                            jc.status === 'Delivered' || jc.status === 'Ready'
                              ? 'success'
                              : jc.status === 'Cancelled'
                                ? 'danger'
                                : 'yellow'
                          }
                        >
                          {jc.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {bike?.registrationNumber ?? '—'} • {formatDateIN(jc.createdAt)}
                      </p>
                    </div>
                    <span className="font-bold text-sm tabular-nums text-ink-primary">
                      {jc.totalAmountPaise > 0 ? formatINR(jc.totalAmountPaise) : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: PAYMENTS */}
      {activeTab === 'payments' && (
        <Card className="space-y-3 animate-page-enter">
          <h3 className="text-sm font-bold text-ink-primary pb-2 border-b border-border-subtle">
            Payment History
          </h3>
          {payments.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-bold tabular-nums text-ink-primary">{p.receiptNumber}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateIN(p.paidAt)} • {p.method}
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-status-success">
                    {formatINR(p.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 5: INVOICES */}
      {activeTab === 'invoices' && (
        <Card className="space-y-3 animate-page-enter">
          <h3 className="text-sm font-bold text-ink-primary pb-2 border-b border-border-subtle">
            Finalized Invoices
          </h3>
          {invoices.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">
              No finalized invoices for this customer yet.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {invoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => navigate(`/billing/invoices/${inv.id}`)}
                  className="w-full py-3 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-surface-muted/40 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm tabular-nums text-ink-primary">
                        {inv.invoiceNumber}
                      </span>
                      <Badge
                        variant={
                          inv.paymentStatus === 'Paid'
                            ? 'success'
                            : inv.paymentStatus === 'Partial'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {inv.paymentStatus}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted">{formatDateIN(inv.createdAt)}</p>
                  </div>
                  <div className="text-left sm:text-right text-xs space-y-0.5 tabular-nums">
                    <p className="font-bold text-sm text-ink-primary">
                      Total: {formatINR(inv.grandTotalPaise)}
                    </p>
                    <p className="text-ink-muted">
                      Paid: {formatINR(inv.paidAmountPaise)} • Due:{' '}
                      <span
                        className={
                          inv.outstandingPaise > 0
                            ? 'text-status-warning font-semibold'
                            : 'text-status-success'
                        }
                      >
                        {formatINR(inv.outstandingPaise)}
                      </span>
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <CustomerFormModal
        isOpen={editCustomerOpen}
        onClose={() => setEditCustomerOpen(false)}
        editingCustomer={customer}
        onSaved={() => void loadProfile()}
      />

      <BikeFormModal
        isOpen={bikeModalOpen}
        onClose={() => setBikeModalOpen(false)}
        customerId={customer.id}
        editingBike={editingBike}
        onSaved={() => void loadProfile()}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingBike)}
        onClose={() => setDeletingBike(null)}
        onConfirm={async () => {
          if (!deletingBike) return;
          await softDeleteBike(deletingBike.id);
          showToast(`Bike ${deletingBike.registrationNumber} moved to Recycle Bin.`, 'success');
          setDeletingBike(null);
          await loadProfile();
        }}
        title="Move Bike to Recycle Bin"
        message={`Remove ${deletingBike?.registrationNumber ?? ''} from active bikes?`}
        confirmLabel="Move to Recycle Bin"
      />

      <ConfirmDialog
        isOpen={deleteCustOpen}
        onClose={() => setDeleteCustOpen(false)}
        onConfirm={async () => {
          setDeletingCustomer(true);
          try {
            await softDeleteCustomer(customer.id);
            showToast(`${customer.name} moved to Recycle Bin.`, 'success');
            navigate('/customers');
          } finally {
            setDeletingCustomer(false);
          }
        }}
        title="Move Customer to Recycle Bin"
        message={`Move ${customer.name} to Recycle Bin? You can restore them anytime.`}
        confirmLabel="Move to Recycle Bin"
        isLoading={deletingCustomer}
      />
    </div>
  );
}
