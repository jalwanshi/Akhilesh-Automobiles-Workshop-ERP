import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Kanban,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { formatDateIN, formatINR, normalizeRegNumber } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { JobCard, JobCardStatus } from '@/types/jobCard';
import { ACTIVE_JOB_STATUSES, listJobCards } from './jobCardService';
import { softDeleteJobCard } from './jobCardOpsService';
import { listInvoices } from '@/features/billing/billingService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge, Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { ResponsiveTable, type TableColumn } from '@/components/tables/ResponsiveTable';
import { useToast } from '@/components/common/Toast';

const KANBAN_COLUMNS: Array<{
  status: JobCardStatus;
  dotClass: string;
}> = [
  { status: 'Received', dotClass: 'bg-neutral-400' },
  { status: 'Pending', dotClass: 'bg-status-warning' },
  { status: 'In Progress', dotClass: 'bg-brand-yellow' },
  { status: 'Washing', dotClass: 'bg-status-info' },
  { status: 'Ready', dotClass: 'bg-status-success' },
];

const ALL_STATUSES: JobCardStatus[] = [
  'Received',
  'Pending',
  'In Progress',
  'Washing',
  'Ready',
  'Delivered',
  'Cancelled',
];

function getStatusBadgeVariant(status: JobCardStatus) {
  switch (status) {
    case 'Delivered':
    case 'Ready':
      return 'success' as const;
    case 'Cancelled':
      return 'danger' as const;
    case 'Pending':
      return 'warning' as const;
    case 'Washing':
      return 'info' as const;
    default:
      return 'yellow' as const;
  }
}

export function JobCardsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<JobCard | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [invoiceStatusMap, setInvoiceStatusMap] = useState<Map<string, string>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<JobCardStatus | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [jcList, invList] = await Promise.all([listJobCards(), listInvoices()]);
      setJobCards(jcList);
      const map = new Map<string, string>();
      invList.forEach((inv) => map.set(inv.id, inv.paymentStatus));
      setInvoiceStatusMap(map);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = jobCards.length;
    const active = jobCards.filter((j) => ACTIVE_JOB_STATUSES.includes(j.status)).length;
    const inProgress = jobCards.filter((j) => j.status === 'In Progress').length;
    const ready = jobCards.filter((j) => j.status === 'Ready').length;
    return { total, active, inProgress, ready };
  }, [jobCards]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    paymentFilter !== 'all';

  const clearAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setPaymentFilter('all');
  };

  const filteredJobCards = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const qNorm = normalizeRegNumber(searchTerm);

    return jobCards.filter((jc) => {
      if (statusFilter !== 'all' && jc.status !== statusFilter) return false;
      const jcDate = jc.createdAt.slice(0, 10);
      if (dateFrom && jcDate < dateFrom) return false;
      if (dateTo && jcDate > dateTo) return false;
      if (paymentFilter !== 'all') {
        const payStat = jc.invoiceId ? (invoiceStatusMap.get(jc.invoiceId) ?? 'Unpaid') : 'NoInvoice';
        if (payStat !== paymentFilter) return false;
      }

      if (!q) return true;
      return (
        jc.jobCardNumber.toLowerCase().includes(q) ||
        jc.customerName.toLowerCase().includes(q) ||
        jc.customerMobile.includes(q) ||
        jc.bikeRegNumber.toLowerCase().includes(q) ||
        jc.bikeModelLabel.toLowerCase().includes(q) ||
        (qNorm.length >= 2 && normalizeRegNumber(jc.bikeRegNumber).includes(qNorm))
      );
    });
  }, [jobCards, searchTerm, statusFilter, dateFrom, dateTo, paymentFilter, invoiceStatusMap]);

  const columns: TableColumn<JobCard>[] = [
    {
      key: 'id',
      header: 'Job Card ID',
      render: (jc) => (
        <span className="font-bold tabular-nums text-ink-primary">{jc.jobCardNumber}</span>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (jc) => (
        <div>
          <p className="font-medium text-ink-primary">{jc.customerName}</p>
          <p className="text-xs text-ink-muted tabular-nums">{jc.customerMobile}</p>
        </div>
      ),
    },
    {
      key: 'bike',
      header: 'Bike',
      render: (jc) => <span className="text-ink-secondary">{jc.bikeModelLabel}</span>,
    },
    {
      key: 'registration',
      header: 'Registration',
      render: (jc) => (
        <span className="font-semibold tabular-nums text-ink-primary">{jc.bikeRegNumber}</span>
      ),
    },
    {
      key: 'createdDate',
      header: 'Created Date',
      render: (jc) => (
        <span className="text-xs text-ink-muted tabular-nums">{formatDateIN(jc.createdAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (jc) => <Badge variant={getStatusBadgeVariant(jc.status)}>{jc.status}</Badge>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (jc) => (
        <span className="font-semibold tabular-nums">
          {jc.totalAmountPaise > 0 ? formatINR(jc.totalAmountPaise) : '—'}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (jc) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`View ${jc.jobCardNumber}`}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/job-cards/${jc.id}`);
            }}
          >
            <Eye className="w-4 h-4" />
          </Button>
          {jc.status !== 'Delivered' && jc.status !== 'Cancelled' && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Edit ${jc.jobCardNumber}`}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/job-cards/${jc.id}/edit`);
              }}
            >
              <Pencil className="w-4 h-4" />
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-status-danger hover:bg-status-danger-bg"
            aria-label={`Delete ${jc.jobCardNumber}`}
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(jc);
            }}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Job Cards"
        subtitle="Manage workshop jobs, repairs and deliveries."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-control border border-border-subtle bg-surface-card p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={cn(
                  'px-2.5 py-1.5 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                  viewMode === 'kanban'
                    ? 'bg-brand-yellow text-brand-black font-semibold'
                    : 'text-ink-muted hover:text-ink-primary',
                )}
              >
                <Kanban className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={cn(
                  'px-2.5 py-1.5 rounded-[6px] text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                  viewMode === 'table'
                    ? 'bg-brand-yellow text-brand-black font-semibold'
                    : 'text-ink-muted hover:text-ink-primary',
                )}
              >
                <List className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>

            <Button
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/job-cards/new')}
            >
              Create Job Card
            </Button>
          </div>
        }
      />

      {/* Compact Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Job Cards',
            value: stats.total,
            icon: Wrench,
            tone: 'bg-surface-muted text-ink-primary',
          },
          {
            label: 'Active Jobs',
            value: stats.active,
            icon: Clock,
            tone: 'bg-brand-yellow-soft text-brand-yellow',
          },
          {
            label: 'In Progress',
            value: stats.inProgress,
            icon: Wrench,
            tone: 'bg-status-info-bg text-status-info',
          },
          {
            label: 'Ready for Delivery',
            value: stats.ready,
            icon: CheckCircle2,
            tone: 'bg-status-success-bg text-status-success',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="sm" className="flex items-center gap-3">
              <div
                className={cn(
                  'w-9 h-9 rounded-control flex items-center justify-center shrink-0',
                  item.tone,
                )}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-ink-muted truncate">{item.label}</p>
                <p className="text-lg sm:text-xl font-bold tabular-nums text-ink-primary">
                  {item.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex-1">
            <Input
              placeholder="Search customer, mobile, bike number or Job Card ID..."
              leftIcon={<Search className="w-4 h-4" />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={showFilters ? 'primary' : 'outline'}
              leftIcon={<Filter className="w-3.5 h-3.5" />}
              onClick={() => setShowFilters((v) => !v)}
            >
              Filters
            </Button>
            {hasActiveFilters && (
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<X className="w-3.5 h-3.5" />}
                onClick={clearAllFilters}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Status Quick Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={cn(
              'px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap transition-colors',
              statusFilter === 'all'
                ? 'bg-brand-yellow text-brand-black border-brand-yellow font-semibold'
                : 'bg-surface-canvas text-ink-secondary border-border-subtle hover:bg-surface-muted',
            )}
          >
            All ({jobCards.length})
          </button>
          {ALL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap transition-colors',
                statusFilter === st
                  ? 'bg-brand-yellow text-brand-black border-brand-yellow font-semibold'
                  : 'bg-surface-canvas text-ink-secondary border-border-subtle hover:bg-surface-muted',
              )}
            >
              {st}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-border-subtle">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-ink-muted">From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full h-9 px-2.5 rounded-control border border-border-subtle bg-surface-canvas text-xs text-ink-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-ink-muted">To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full h-9 px-2.5 rounded-control border border-border-subtle bg-surface-canvas text-xs text-ink-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase text-ink-muted">
                Payment Status
              </label>
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="w-full h-9 px-2.5 rounded-control border border-border-subtle bg-surface-canvas text-xs text-ink-primary"
              >
                <option value="all">All Payment Status</option>
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Unpaid">Unpaid</option>
                <option value="NoInvoice">No Invoice</option>
              </select>
            </div>
          </div>
        )}
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full" />
          ))}
        </div>
      ) : filteredJobCards.length === 0 ? (
        <EmptyState
          title="No matching Job Cards"
          description={
            hasActiveFilters
              ? 'Try clearing your filters or searching with a different keyword.'
              : 'Create your first Job Card to start tracking workshop repairs.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearAllFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => navigate('/job-cards/new')}>
                Create Job Card
              </Button>
            )
          }
        />
      ) : viewMode === 'table' ? (
        <ResponsiveTable
          data={filteredJobCards}
          columns={columns}
          keyExtractor={(jc) => jc.id}
          onRowClick={(jc) => navigate(`/job-cards/${jc.id}`)}
        />
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x">
          {KANBAN_COLUMNS.map((col) => {
            const colCards = filteredJobCards.filter((jc) => jc.status === col.status);
            return (
              <div
                key={col.status}
                className="min-w-[270px] w-[82vw] sm:w-[290px] lg:w-auto lg:flex-1 shrink-0 snap-start rounded-card bg-surface-muted/35 border border-border-subtle flex flex-col max-h-[70vh]"
              >
                <div className="px-3.5 py-2.5 border-b border-border-subtle flex items-center justify-between bg-surface-card/60 rounded-t-card">
                  <div className="flex items-center gap-2">
                    <span className={cn('w-2 h-2 rounded-full', col.dotClass)} />
                    <span className="text-xs font-bold uppercase tracking-wider text-ink-primary">
                      {col.status}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-surface-muted text-[11px] font-bold tabular-nums text-ink-secondary">
                    {colCards.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                  {colCards.length === 0 ? (
                    <p className="text-[11px] text-ink-muted text-center py-8">No jobs</p>
                  ) : (
                    colCards.map((jc) => (
                      <div
                        key={jc.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/job-cards/${jc.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(`/job-cards/${jc.id}`);
                          }
                        }}
                        className="w-full text-left p-3.5 rounded-xl bg-surface-card border border-border-subtle hover:border-brand-yellow/60 hover:-translate-y-0.5 shadow-card transition-all duration-150 space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold tabular-nums text-brand-yellow">
                            {jc.jobCardNumber}
                          </span>
                          <Badge variant={getStatusBadgeVariant(jc.status)}>{jc.status}</Badge>
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-ink-primary truncate">
                            {jc.customerName}
                          </p>
                          <p className="text-xs text-ink-muted truncate">{jc.bikeModelLabel}</p>
                        </div>

                        <div className="pt-2 border-t border-border-subtle flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold tabular-nums text-ink-primary">
                            {jc.bikeRegNumber}
                          </span>
                          <span className="text-ink-muted tabular-nums">
                            {jc.totalAmountPaise > 0
                              ? formatINR(jc.totalAmountPaise)
                              : formatDateIN(jc.createdAt)}
                          </span>
                        </div>

                        <div
                          className="pt-1.5 border-t border-border-subtle/70 flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {jc.status !== 'Delivered' && jc.status !== 'Cancelled' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              leftIcon={<Pencil className="w-3.5 h-3.5" />}
                              onClick={() => navigate(`/job-cards/${jc.id}/edit`)}
                            >
                              Edit
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-status-danger hover:bg-status-danger-bg"
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                            onClick={() => setDeleteTarget(jc)}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await softDeleteJobCard(deleteTarget);
            setJobCards((prev) => prev.filter((j) => j.id !== deleteTarget.id));
            showToast(`Job Card ${deleteTarget.jobCardNumber} deleted.`, 'success');
            setDeleteTarget(null);
          } catch (err: unknown) {
            showToast(
              err instanceof Error ? err.message : 'Unable to delete Job Card.',
              'error',
            );
          } finally {
            setDeleting(false);
          }
        }}
        title="Delete Job Card"
        message={`Move ${deleteTarget?.jobCardNumber ?? ''} (${deleteTarget?.bikeRegNumber ?? ''}) to Recycle Bin?`}
        confirmLabel="Delete Job Card"
        isLoading={deleting}
      />
    </div>
  );
}
