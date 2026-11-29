import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CreditCard,
  Eye,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  WifiOff,
} from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import type { PurchaseRecord, Supplier, SupplierPayment } from '@/types/supplier';
import {
  listPurchases,
  listSupplierPayments,
  listSuppliers,
} from './supplierService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge, Card } from '@/components/common/Card';
import { ResponsiveTable, type TableColumn } from '@/components/tables/ResponsiveTable';
import { SupplierFormModal } from './SupplierFormModal';
import { PurchaseFormModal } from '@/features/purchases/PurchaseFormModal';
import { SupplierPaymentModal } from './SupplierPaymentModal';

type SupplierTab = 'suppliers' | 'purchases' | 'payments' | 'reports';
const PAGE_SIZE = 50;

export function SuppliersPage() {
  const navigate = useNavigate();
  const isOnline = useNetworkStatus();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<SupplierTab>('suppliers');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Report filters
  const [reportSupplierId, setReportSupplierId] = useState('all');
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');

  // Modals
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [supList, purList, payList] = await Promise.all([
        listSuppliers(),
        listPurchases(),
        listSupplierPayments(),
      ]);
      setSuppliers(supList);
      setPurchases(purList);
      setPayments(payList);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.mobile.includes(q) ||
        (s.gstNumber ?? '').toLowerCase().includes(q),
    );
  }, [suppliers, search]);

  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / PAGE_SIZE));
  const paginatedSuppliers = filteredSuppliers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const filteredReportPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (reportSupplierId !== 'all' && p.supplierId !== reportSupplierId) return false;
      if (reportStartDate && p.purchaseDate < reportStartDate) return false;
      if (reportEndDate && p.purchaseDate > reportEndDate) return false;
      return true;
    });
  }, [purchases, reportSupplierId, reportStartDate, reportEndDate]);

  const filteredReportPayments = useMemo(() => {
    return payments.filter((pay) => {
      if (reportSupplierId !== 'all' && pay.supplierId !== reportSupplierId) return false;
      const d = pay.paidAt.slice(0, 10);
      if (reportStartDate && d < reportStartDate) return false;
      if (reportEndDate && d > reportEndDate) return false;
      return true;
    });
  }, [payments, reportSupplierId, reportStartDate, reportEndDate]);

  const supplierColumns: TableColumn<Supplier>[] = [
    {
      key: 'name',
      header: 'Supplier',
      render: (s) => (
        <div>
          <p className="font-semibold text-ink-primary">{s.name}</p>
          <p className="text-xs text-ink-muted tabular-nums">
            {s.mobile || 'No mobile'} {s.gstNumber ? `• ${s.gstNumber}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'purchases',
      header: 'Total Purchases',
      align: 'right',
      render: (s) => <span className="tabular-nums">{formatINR(s.totalPurchasesPaise)}</span>,
    },
    {
      key: 'outstanding',
      header: 'Payable Due',
      align: 'right',
      render: (s) => (
        <span
          className={cn(
            'font-bold tabular-nums',
            s.payableBalancePaise > 0 ? 'text-status-danger' : 'text-status-success',
          )}
        >
          {formatINR(s.payableBalancePaise)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => navigate(`/suppliers/${s.id}`)}>
            <Eye className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!isOnline}
            onClick={() => {
              setEditingSupplier(s);
              setSupplierModalOpen(true);
            }}
          >
            <Pencil className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  const purchaseColumns: TableColumn<PurchaseRecord>[] = [
    {
      key: 'num',
      header: 'Purchase #',
      render: (p) => (
        <div>
          <p className="font-bold tabular-nums">{p.purchaseNumber}</p>
          <p className="text-xs text-ink-muted">
            Bill: {p.invoiceNumber} • {formatDateIN(p.purchaseDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      render: (p) => (
        <div>
          <p className="font-medium">{p.supplierName}</p>
          <p className="text-xs text-ink-muted">{p.items.length} item(s)</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => (
        <Badge
          variant={
            p.status === 'Paid' ? 'success' : p.status === 'Partial' ? 'warning' : 'danger'
          }
        >
          {p.status}
        </Badge>
      ),
    },
    {
      key: 'total',
      header: 'Total / Payable',
      align: 'right',
      render: (p) => (
        <div>
          <p className="font-semibold tabular-nums">{formatINR(p.totalAmountPaise)}</p>
          {p.remainingPayablePaise > 0 && (
            <p className="text-xs text-status-danger tabular-nums">
              Due: {formatINR(p.remainingPayablePaise)}
            </p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers & Purchases"
        subtitle="Online-only supplier directory, inventory purchasing, weighted avg cost & payables"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!isOnline}
              leftIcon={<CreditCard className="w-4 h-4" />}
              onClick={() => setPaymentModalOpen(true)}
            >
              Pay Supplier
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!isOnline}
              leftIcon={<ShoppingBag className="w-4 h-4" />}
              onClick={() => setPurchaseModalOpen(true)}
            >
              New Purchase
            </Button>
            <Button
              size="sm"
              disabled={!isOnline}
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setEditingSupplier(null);
                setSupplierModalOpen(true);
              }}
            >
              Add Supplier
            </Button>
          </div>
        }
      />

      {!isOnline && (
        <div
          role="alert"
          className="p-4 rounded-card bg-status-warning-bg text-status-warning text-sm flex items-start gap-3"
        >
          <WifiOff className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Offline Mode — Suppliers &amp; Purchases is ONLINE ONLY</p>
            <p className="text-xs mt-0.5">
              Creating suppliers, recording purchases, or making supplier payments is disabled while
              offline and will not be queued for offline sync. Cached supplier details remain
              viewable.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'suppliers', label: `Suppliers (${suppliers.length})` },
            { key: 'purchases', label: `Purchases (${purchases.length})` },
            { key: 'payments', label: `Payments (${payments.length})` },
            { key: 'reports', label: 'Supplier Reports' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-3.5 py-1.5 rounded-control text-xs font-medium',
              activeTab === tab.key
                ? 'bg-brand-yellow text-brand-black font-semibold'
                : 'text-ink-secondary hover:bg-surface-muted',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'suppliers' && (
        <>
          <div className="w-full sm:max-w-sm">
            <Input
              placeholder="Search supplier name, mobile, GSTIN..."
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <ResponsiveTable
            data={paginatedSuppliers}
            columns={supplierColumns}
            keyExtractor={(s) => s.id}
            isLoading={isLoading}
            emptyTitle="No suppliers added yet"
            emptyDescription="Add your spare parts and oil suppliers to record purchases."
            onRowClick={(s) => navigate(`/suppliers/${s.id}`)}
          />
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === 'purchases' && (
        <ResponsiveTable
          data={purchases}
          columns={purchaseColumns}
          keyExtractor={(p) => p.id}
          isLoading={isLoading}
          emptyTitle="No purchases recorded"
          emptyDescription="Record a supplier purchase to increase stock and update weighted average cost."
        />
      )}

      {activeTab === 'payments' && (
        <Card>
          {payments.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">No supplier payments recorded.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {payments.map((pay) => (
                <li key={pay.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{pay.supplierName}</p>
                    <p className="text-xs text-ink-muted">
                      {pay.method} • {formatDateIN(pay.paidAt)}
                      {pay.purchaseNumber ? ` • ${pay.purchaseNumber}` : ''}
                    </p>
                  </div>
                  <span className="font-bold text-status-success tabular-nums">
                    {formatINR(pay.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-4">
          <Card className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={reportSupplierId}
              onChange={(e) => setReportSupplierId(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            >
              <option value="all">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={reportStartDate}
              onChange={(e) => setReportStartDate(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            />
            <input
              type="date"
              value={reportEndDate}
              onChange={(e) => setReportEndDate(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <p className="text-xs text-ink-muted">Filtered Purchase Total</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {formatINR(filteredReportPurchases.reduce((s, p) => s + p.totalAmountPaise, 0))}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-ink-muted">Filtered Payments Total</p>
              <p className="text-xl font-bold text-status-success tabular-nums mt-1">
                {formatINR(filteredReportPayments.reduce((s, p) => s + p.amountPaise, 0))}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-ink-muted">Total Supplier Outstanding</p>
              <p className="text-xl font-bold text-status-danger tabular-nums mt-1">
                {formatINR(suppliers.reduce((s, sup) => s + sup.payableBalancePaise, 0))}
              </p>
            </Card>
          </div>
        </div>
      )}

      <SupplierFormModal
        isOpen={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        editingSupplier={editingSupplier}
        onSaved={() => void loadAll()}
      />

      <PurchaseFormModal
        isOpen={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        suppliers={suppliers}
        onSaved={() => void loadAll()}
      />

      <SupplierPaymentModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        suppliers={suppliers}
        purchases={purchases}
        onSaved={() => void loadAll()}
      />
    </div>
  );
}

