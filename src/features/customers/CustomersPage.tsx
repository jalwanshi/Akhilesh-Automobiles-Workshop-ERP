import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bike as BikeIcon,
  ChevronLeft,
  ChevronRight,
  Eye,
  IndianRupee,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatDateIN, formatINR, normalizeRegNumber } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { Bike, Customer } from '@/types/customer';
import {
  listCustomersAndBikes,
  restoreBike,
  restoreCustomer,
  softDeleteCustomer,
} from './customerService';
import { listInvoices } from '@/features/billing/billingService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge, Card } from '@/components/common/Card';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/Toast';
import { CustomerFormModal } from './CustomerFormModal';
import { BikeFormModal } from '@/features/bikes/BikeFormModal';

type CustomerFilter = 'all' | 'dues' | 'multiBike' | 'recycleBin';
const PAGE_SIZE = 50;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CustomersPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [invoiceDueByCustomer, setInvoiceDueByCustomer] = useState<Map<string, number>>(new Map());
  const [invoiceSpentByCustomer, setInvoiceSpentByCustomer] = useState<Map<string, number>>(
    new Map(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [page, setPage] = useState(1);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [bikeModalCustomerId, setBikeModalCustomerId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [data, invList] = await Promise.all([
        listCustomersAndBikes(),
        navigator.onLine ? listInvoices().catch(() => []) : Promise.resolve([]),
      ]);
      const dueMap = new Map<string, number>();
      const spentMap = new Map<string, number>();
      invList
        .filter((i) => i.isFinalized)
        .forEach((i) => {
          spentMap.set(i.customerId, (spentMap.get(i.customerId) ?? 0) + i.grandTotalPaise);
          if (i.outstandingPaise > 0) {
            dueMap.set(i.customerId, (dueMap.get(i.customerId) ?? 0) + i.outstandingPaise);
          }
        });
      setInvoiceDueByCustomer(dueMap);
      setInvoiceSpentByCustomer(spentMap);
      setCustomers(data.customers);
      setBikes(data.bikes);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load customers.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const activeCustomers = useMemo(() => customers.filter((c) => !c.isDeleted), [customers]);
  const activeBikes = useMemo(() => bikes.filter((b) => !b.isDeleted), [bikes]);
  const deletedCustomers = useMemo(() => customers.filter((c) => c.isDeleted), [customers]);
  const deletedBikes = useMemo(() => bikes.filter((b) => b.isDeleted), [bikes]);

  const bikesByCustomer = useMemo(() => {
    const map = new Map<string, Bike[]>();
    activeBikes.forEach((b) => {
      const arr = map.get(b.customerId) ?? [];
      arr.push(b);
      map.set(b.customerId, arr);
    });
    return map;
  }, [activeBikes]);

  const getLiveOutstanding = useCallback(
    (c: Customer) => c.openingDuePaise + (invoiceDueByCustomer.get(c.id) ?? 0),
    [invoiceDueByCustomer],
  );

  const getLiveSpent = useCallback(
    (c: Customer) => Math.max(c.totalSpentPaise, invoiceSpentByCustomer.get(c.id) ?? 0),
    [invoiceSpentByCustomer],
  );

  const stats = useMemo(() => {
    const totalCustomers = activeCustomers.length;
    const totalBikes = activeBikes.length;
    const totalOutstandingPaise = activeCustomers.reduce(
      (sum, c) => sum + getLiveOutstanding(c),
      0,
    );
    const multiBikeCount = activeCustomers.filter(
      (c) => (bikesByCustomer.get(c.id)?.length ?? 0) > 1,
    ).length;
    return { totalCustomers, totalBikes, totalOutstandingPaise, multiBikeCount };
  }, [activeCustomers, activeBikes, bikesByCustomer, getLiveOutstanding]);

  const filteredCustomers = useMemo(() => {
    if (filter === 'recycleBin') return [];
    const q = searchTerm.trim().toLowerCase();
    const qNorm = normalizeRegNumber(searchTerm);

    return activeCustomers.filter((c) => {
      const custBikes = bikesByCustomer.get(c.id) ?? [];
      if (filter === 'dues' && getLiveOutstanding(c) <= 0) return false;
      if (filter === 'multiBike' && custBikes.length < 2) return false;

      if (!q) return true;
      const matchesCustomer =
        c.name.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        (c.alternateMobile?.includes(q) ?? false);
      const matchesBike = custBikes.some(
        (b) =>
          b.registrationNumber.toLowerCase().includes(q) ||
          (qNorm.length >= 2 && b.normalizedRegNumber.includes(qNorm)) ||
          b.model.toLowerCase().includes(q),
      );
      return matchesCustomer || matchesBike;
    });
  }, [activeCustomers, bikesByCustomer, filter, searchTerm, getLiveOutstanding]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / PAGE_SIZE));
  const paginatedCustomers = filteredCustomers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await softDeleteCustomer(deleteTarget.id);
      showToast(`${deleteTarget.name} moved to Recycle Bin.`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to delete customer.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers & Bikes"
        subtitle="Manage customers, registered bikes and outstanding balances."
        actions={
          <Button
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditingCustomer(null);
              setCustomerModalOpen(true);
            }}
          >
            Add Customer
          </Button>
        }
      />

      {/* Compact Overview Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Active Customers',
            value: String(stats.totalCustomers),
            icon: Users,
            tone: 'bg-brand-yellow-soft text-brand-yellow',
          },
          {
            label: 'Total Registered Bikes',
            value: String(stats.totalBikes),
            icon: BikeIcon,
            tone: 'bg-status-info-bg text-status-info',
          },
          {
            label: 'Outstanding Dues',
            value: formatINR(stats.totalOutstandingPaise),
            icon: IndianRupee,
            tone:
              stats.totalOutstandingPaise > 0
                ? 'bg-status-warning-bg text-status-warning'
                : 'bg-status-success-bg text-status-success',
          },
          {
            label: 'Multi-Bike Customers',
            value: String(stats.multiBikeCount),
            icon: BikeIcon,
            tone: 'bg-surface-muted text-ink-primary',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} padding="sm" className="flex items-center gap-3">
              <div
                className={cn(
                  'w-9 h-9 rounded-control flex items-center justify-center shrink-0',
                  stat.tone,
                )}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-ink-muted truncate">{stat.label}</p>
                <p className="text-lg sm:text-xl font-bold tabular-nums text-ink-primary truncate">
                  {stat.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Search & Segmented Filter Navigation */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1">
            <Input
              placeholder="Search customer, mobile number or bike registration..."
              leftIcon={<Search className="w-4 h-4" />}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              rightElement={
                searchTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setPage(1);
                    }}
                    className="p-1 text-ink-muted hover:text-ink-primary"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : undefined
              }
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-canvas border border-border-subtle overflow-x-auto">
            {(
              [
                { key: 'all', label: `All Customers (${activeCustomers.length})` },
                { key: 'dues', label: 'Dues' },
                { key: 'multiBike', label: 'Multi-Bike' },
                {
                  key: 'recycleBin',
                  label: `Recycle Bin (${deletedCustomers.length + deletedBikes.length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilter(tab.key);
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                  filter === tab.key
                    ? 'bg-brand-yellow text-brand-black shadow-sm'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Main View */}
      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : filter === 'recycleBin' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-page-enter">
          {/* Deleted Customers */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle bg-surface-muted/30 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-primary">
                Deleted Customers ({deletedCustomers.length})
              </h3>
            </div>
            {deletedCustomers.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-ink-muted">
                No deleted customers in Recycle Bin.
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {deletedCustomers.map((c) => (
                  <li
                    key={c.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-primary truncate">{c.name}</p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {c.mobile}
                        {c.deletedAt ? ` • Deleted ${formatDateIN(c.deletedAt)}` : ''}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={async () => {
                        await restoreCustomer(c.id);
                        showToast(`${c.name} restored.`, 'success');
                        await loadData();
                      }}
                    >
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Deleted Bikes */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle bg-surface-muted/30 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-primary">
                Deleted Bikes ({deletedBikes.length})
              </h3>
            </div>
            {deletedBikes.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-ink-muted">
                No deleted bikes in Recycle Bin.
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {deletedBikes.map((b) => (
                  <li
                    key={b.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-bold tabular-nums text-ink-primary">
                        {b.registrationNumber}
                      </p>
                      <p className="text-xs text-ink-muted truncate">
                        {b.brand} {b.model}
                        {b.deletedAt ? ` • Deleted ${formatDateIN(b.deletedAt)}` : ''}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={async () => {
                        await restoreBike(b.id);
                        showToast(`Bike ${b.registrationNumber} restored.`, 'success');
                        await loadData();
                      }}
                    >
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : filteredCustomers.length === 0 ? (
        <EmptyState
          title="No customers found"
          description={
            searchTerm || filter !== 'all'
              ? 'No customers match your current search or filter.'
              : 'Add your first workshop customer to start managing bikes and job cards.'
          }
          action={
            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
            >
              Add Customer
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden md:block overflow-x-auto border border-border-subtle rounded-card bg-surface-card shadow-card">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-muted/70">
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Customer
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Mobile
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Registered Bikes
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted text-right">
                    Outstanding Due
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted text-right">
                    Total Spent
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {paginatedCustomers.map((c) => {
                  const custBikes = bikesByCustomer.get(c.id) ?? [];
                  const duePaise = getLiveOutstanding(c);
                  const spentPaise = getLiveSpent(c);
                  return (
                    <tr
                      key={c.id}
                      onClick={() => navigate(`/customers/${c.id}`)}
                      className="cursor-pointer hover:bg-brand-yellow-soft/35 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-full bg-brand-yellow-soft text-brand-yellow border border-brand-yellow/30 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(c.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-ink-primary truncate">{c.name}</p>
                            {c.address && (
                              <p className="text-xs text-ink-muted truncate max-w-[220px]">
                                {c.address}
                              </p>
                            )}
                            {c.bikeOwnerName && c.bikeOwnerName !== c.name && (
                              <p className="text-[11px] text-ink-muted truncate">
                                Owner: {c.bikeOwnerName}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-ink-secondary">
                        <p>{c.mobile}</p>
                        {c.alternateMobile && (
                          <p className="text-xs text-ink-muted">{c.alternateMobile}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <Badge variant={custBikes.length > 0 ? 'neutral' : 'warning'}>
                            {custBikes.length} {custBikes.length === 1 ? 'Bike' : 'Bikes'}
                          </Badge>
                          {custBikes.slice(0, 2).map((b) => (
                            <div
                              key={b.id}
                              className="text-xs text-ink-muted flex items-center gap-1.5 flex-wrap"
                            >
                              <span className="font-mono font-semibold text-ink-primary tabular-nums">
                                {b.registrationNumber}
                              </span>
                              <span>
                                • {b.brand} {b.model}
                              </span>
                              {b.currentOdometerKm > 0 && (
                                <span className="tabular-nums">
                                  ({b.currentOdometerKm.toLocaleString('en-IN')} km)
                                </span>
                              )}
                            </div>
                          ))}
                          {custBikes.length > 2 && (
                            <p className="text-[11px] text-brand-yellow font-medium">
                              +{custBikes.length - 2} more bike(s)
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span
                          className={cn(
                            'font-semibold',
                            duePaise > 0 ? 'text-status-warning' : 'text-status-success',
                          )}
                        >
                          {duePaise > 0 ? formatINR(duePaise) : 'Clear'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-ink-primary">
                        {formatINR(spentPaise)}
                      </td>
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1 relative">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Open profile"
                            onClick={() => navigate(`/customers/${c.id}`)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <div ref={openMenuId === c.id ? menuRef : undefined} className="relative">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="More actions"
                              onClick={() =>
                                setOpenMenuId((prev) => (prev === c.id ? null : c.id))
                              }
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                            {openMenuId === c.id && (
                              <div className="absolute right-0 mt-1 w-44 bg-surface-card border border-border-subtle rounded-xl shadow-elevated p-1.5 z-30 space-y-0.5 text-left animate-modal-enter">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setBikeModalCustomerId(c.id);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                                >
                                  <Plus className="w-3.5 h-3.5 text-brand-yellow" />
                                  <span>Add Bike</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setEditingCustomer(c);
                                    setCustomerModalOpen(true);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-ink-primary hover:bg-surface-muted"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit Customer</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(c);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-status-danger hover:bg-status-danger-bg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Customer Cards */}
          <div className="md:hidden space-y-3">
            {paginatedCustomers.map((c) => {
              const custBikes = bikesByCustomer.get(c.id) ?? [];
              const duePaise = getLiveOutstanding(c);
              const spentPaise = getLiveSpent(c);
              return (
                <Card
                  key={c.id}
                  padding="sm"
                  onClick={() => navigate(`/customers/${c.id}`)}
                  className="space-y-3 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-brand-yellow-soft text-brand-yellow border border-brand-yellow/30 flex items-center justify-center text-xs font-bold shrink-0">
                        {getInitials(c.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-ink-primary truncate">{c.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {c.mobile}
                          {c.alternateMobile ? ` • ${c.alternateMobile}` : ''}
                        </p>
                        {c.address && (
                          <p className="text-[11px] text-ink-muted truncate mt-0.5">{c.address}</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <Badge variant={duePaise > 0 ? 'warning' : 'success'}>
                        {duePaise > 0 ? `Due ${formatINR(duePaise)}` : 'Clear'}
                      </Badge>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        Spent: <span className="font-semibold text-ink-primary">{formatINR(spentPaise)}</span>
                      </p>
                    </div>
                  </div>

                  {/* Registered Bikes Details */}
                  {custBikes.length > 0 ? (
                    <div className="space-y-1.5 pt-2 border-t border-border-subtle">
                      {custBikes.slice(0, 3).map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2 text-xs bg-surface-canvas/70 border border-border-subtle rounded-lg px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <BikeIcon className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                            <div className="min-w-0">
                              <span className="font-mono font-bold text-ink-primary tabular-nums">
                                {b.registrationNumber}
                              </span>
                              <span className="text-ink-secondary ml-1.5 truncate">
                                {b.brand} {b.model}
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] text-ink-muted shrink-0 tabular-nums">
                            {[
                              b.color,
                              b.fuelType,
                              b.currentOdometerKm > 0
                                ? `${b.currentOdometerKm.toLocaleString('en-IN')} km`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </span>
                        </div>
                      ))}
                      {custBikes.length > 3 && (
                        <p className="text-[11px] text-brand-yellow font-medium px-1">
                          +{custBikes.length - 3} more bike(s)
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-border-subtle text-xs text-ink-muted flex items-center gap-1.5">
                      <BikeIcon className="w-3.5 h-3.5" />
                      <span>No bikes registered yet</span>
                    </div>
                  )}

                  <div
                    className="pt-2 border-t border-border-subtle flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${c.name}`}
                        onClick={() => {
                          setEditingCustomer(c);
                          setCustomerModalOpen(true);
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-status-danger hover:bg-status-danger-bg"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => setDeleteTarget(c)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBikeModalCustomerId(c.id)}
                      >
                        + Bike
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => navigate(`/customers/${c.id}`)}
                      >
                        Profile →
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Compact Mobile-Friendly Pagination (50 per page) */}
          <div className="flex items-center justify-between gap-2 pt-1 text-xs text-ink-muted">
            <span className="tabular-nums">
              Showing {paginatedCustomers.length} of {filteredCustomers.length} customers • Page{' '}
              {page}/{totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <CustomerFormModal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        editingCustomer={editingCustomer}
        onSaved={() => void loadData()}
      />

      {bikeModalCustomerId && (
        <BikeFormModal
          isOpen={Boolean(bikeModalCustomerId)}
          onClose={() => setBikeModalCustomerId(null)}
          customerId={bikeModalCustomerId}
          onSaved={() => void loadData()}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Move Customer to Recycle Bin"
        message={`Are you sure you want to move ${deleteTarget?.name ?? ''} to the Recycle Bin? You can restore them anytime.`}
        confirmLabel="Move to Recycle Bin"
        isLoading={isDeleting}
      />
    </div>
  );
}
