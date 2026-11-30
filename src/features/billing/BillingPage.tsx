import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import type { Invoice } from '@/types/billing';
import type { JobCard } from '@/types/jobCard';
import {
  createDraftInvoiceFromJobCard,
  getGstSettings,
  listInvoices,
  softDeleteInvoice,
} from './billingService';
import { listJobCards } from '@/features/jobCards/jobCardService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Badge } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Modal } from '@/components/common/Modal';
import { ResponsiveTable, type TableColumn } from '@/components/tables/ResponsiveTable';
import { useToast } from '@/components/common/Toast';
import { PaymentsAndCreditPanel } from '@/features/payments/PaymentsAndCreditPanel';
import { DirectBillModal } from './DirectBillModal';
import { cn } from '@/utils/cn';

type BillingTab = 'invoices' | 'payments' | 'outstanding' | 'refunds';

export function BillingPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [uninvoicedJobs, setUninvoicedJobs] = useState<JobCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<BillingTab>('invoices');

  // Generate Draft Invoice Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedJcId, setSelectedJcId] = useState('');
  const [useGst, setUseGst] = useState(false);
  const [gstRate, setGstRate] = useState('18');
  const [gstAllowed, setGstAllowed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [invList, jcList, gstCfg] = await Promise.all([
        listInvoices(),
        listJobCards(),
        getGstSettings(),
      ]);
      setInvoices(invList);
      setUninvoicedJobs(jcList.filter((j) => !j.invoiceId && j.status !== 'Cancelled'));
      setGstAllowed(gstCfg.gstEnabled);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.customerName ?? '').toLowerCase().includes(q) ||
        (i.bikeRegNumber ?? '').toLowerCase().includes(q),
    );
  }, [invoices, search]);

  const handleCreateDraft = async () => {
    const jc = uninvoicedJobs.find((j) => j.id === selectedJcId);
    if (!jc) return;
    setCreating(true);
    try {
      const created = await createDraftInvoiceFromJobCard(jc, useGst, Number(gstRate) || 0);
      showToast(`Draft invoice ${created.invoiceNumber} created.`, 'success');
      setCreateOpen(false);
      navigate(`/billing/invoices/${created.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to generate invoice.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const columns: TableColumn<Invoice>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      render: (inv) => (
        <div>
          <p className="font-bold tabular-nums">{inv.invoiceNumber}</p>
          <p className="text-xs text-ink-muted">{formatDateIN(inv.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer & Bike',
      render: (inv) => (
        <div>
          <p className="font-medium">{inv.customerName ?? '—'}</p>
          <p className="text-xs text-ink-muted tabular-nums">{inv.bikeRegNumber ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant={inv.isFinalized ? 'success' : 'warning'}>
            {inv.isFinalized ? 'Finalized' : 'Draft'}
          </Badge>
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
      ),
    },
    {
      key: 'amount',
      header: 'Total / Due',
      align: 'right',
      render: (inv) => (
        <div>
          <p className="font-semibold tabular-nums">{formatINR(inv.grandTotalPaise)}</p>
          {inv.outstandingPaise > 0 && (
            <p className="text-xs text-status-danger tabular-nums">
              Due: {formatINR(inv.outstandingPaise)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (inv) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label={`View ${inv.invoiceNumber}`}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/billing/invoices/${inv.id}`);
            }}
          >
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-status-danger hover:bg-status-danger-bg"
            aria-label={`Delete ${inv.invoiceNumber}`}
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(inv);
            }}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Invoices"
        subtitle="Non-GST & GST invoicing, PDF export, and credit notes"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setDirectOpen(true)}
            >
              Direct / Counter Bill
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateOpen(true)}
              disabled={uninvoicedJobs.length === 0}
            >
              From Job Card
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'invoices', label: 'Invoices' },
            { key: 'payments', label: 'Payments & Receipts' },
            { key: 'outstanding', label: 'Outstanding & Overdue' },
            { key: 'refunds', label: 'Refunds' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-3.5 py-1.5 rounded-control text-xs font-medium transition-colors',
              activeTab === tab.key
                ? 'bg-brand-yellow text-brand-black font-semibold'
                : 'text-ink-secondary hover:bg-surface-muted',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'invoices' ? (
        <>
          <div className="w-full sm:max-w-sm">
            <Input
              placeholder="Search invoice #, customer, bike reg..."
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <ResponsiveTable
            data={filtered}
            columns={columns}
            keyExtractor={(inv) => inv.id}
            isLoading={isLoading}
            emptyTitle="No invoices generated yet"
            emptyDescription="Invoices are generated from Job Cards or during bike delivery."
            onRowClick={(inv) => navigate(`/billing/invoices/${inv.id}`)}
          />
        </>
      ) : (
        <PaymentsAndCreditPanel activeView={activeTab} />
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Draft Invoice from Job Card"
        description="Preview the draft invoice and finalize manually."
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleCreateDraft()}
              isLoading={creating}
              disabled={!selectedJcId}
              leftIcon={<FileText className="w-4 h-4" />}
            >
              Generate Draft
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Select Job Card"
            placeholder="Choose an uninvoiced Job Card..."
            value={selectedJcId}
            onChange={(e) => setSelectedJcId(e.target.value)}
            options={uninvoicedJobs.map((j) => ({
              value: j.id,
              label: `${j.jobCardNumber} — ${j.customerName} (${j.bikeRegNumber})`,
            }))}
          />

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-brand-yellow"
              checked={useGst}
              disabled={!gstAllowed}
              onChange={(e) => setUseGst(e.target.checked)}
            />
            <span>
              Generate as GST Invoice{' '}
              {!gstAllowed && (
                <span className="text-xs text-ink-muted">(Enable GST in Settings first)</span>
              )}
            </span>
          </label>

          {useGst && (
            <Input
              label="Configured GST Rate (%)"
              type="number"
              min="0"
              max="28"
              value={gstRate}
              onChange={(e) => setGstRate(e.target.value)}
              hint="Enter applicable GST percentage configured for your items."
            />
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await softDeleteInvoice(deleteTarget);
            setInvoices((prev) => prev.filter((i) => i.id !== deleteTarget.id));
            showToast(`Invoice ${deleteTarget.invoiceNumber} deleted.`, 'success');
            setDeleteTarget(null);
          } catch (err: unknown) {
            showToast(
              err instanceof Error ? err.message : 'Unable to delete invoice.',
              'error',
            );
          } finally {
            setDeleting(false);
          }
        }}
        title="Delete Invoice"
        message={`Delete invoice ${deleteTarget?.invoiceNumber ?? ''} (${deleteTarget?.customerName ?? 'Customer'})?`}
        confirmLabel="Delete Invoice"
        isLoading={deleting}
      />

      <DirectBillModal
        isOpen={directOpen}
        onClose={() => setDirectOpen(false)}
        gstAllowed={gstAllowed}
        onCreated={(inv) => navigate(`/billing/invoices/${inv.id}`)}
      />
    </div>
  );
}

