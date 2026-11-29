import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CreditCard, Pencil, Plus, WifiOff } from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import type { PurchaseRecord, Supplier, SupplierPayment } from '@/types/supplier';
import { getSupplierDetails } from './supplierService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { SupplierFormModal } from './SupplierFormModal';
import { PurchaseFormModal } from '@/features/purchases/PurchaseFormModal';
import { SupplierPaymentModal } from './SupplierPaymentModal';

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isOnline = useNetworkStatus();

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await getSupplierDetails(id);
      if (data) {
        setSupplier(data.supplier);
        setPurchases(data.purchases);
        setPayments(data.payments);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!supplier) {
    return (
      <EmptyState
        title="Supplier not found"
        description="This supplier does not exist."
        action={
          <Button variant="outline" onClick={() => navigate('/suppliers')}>
            Back to Suppliers
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={supplier.name}
        subtitle={`Supplier Details • Last Purchase: ${supplier.lastPurchaseDate ? formatDateIN(supplier.lastPurchaseDate) : 'Never'}`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('/suppliers')}
            >
              Back
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!isOnline}
              leftIcon={<Pencil className="w-4 h-4" />}
              onClick={() => setEditOpen(true)}
            >
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!isOnline}
              leftIcon={<CreditCard className="w-4 h-4" />}
              onClick={() => setPaymentOpen(true)}
            >
              Pay Supplier
            </Button>
            <Button
              size="sm"
              disabled={!isOnline}
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setPurchaseOpen(true)}
            >
              New Purchase
            </Button>
          </>
        }
      />

      {!isOnline && (
        <div className="p-3.5 rounded-control bg-status-warning-bg text-status-warning text-sm flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Device is offline. Supplier purchases and payments are disabled.</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-ink-muted">Total Purchases</p>
          <p className="text-xl font-bold tabular-nums mt-1">
            {formatINR(supplier.totalPurchasesPaise)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Total Paid</p>
          <p className="text-xl font-bold text-status-success tabular-nums mt-1">
            {formatINR(supplier.totalPaidPaise)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Current Outstanding</p>
          <p className="text-xl font-bold text-status-danger tabular-nums mt-1">
            {formatINR(supplier.payableBalancePaise)}
          </p>
        </Card>
        <Card className="text-xs space-y-1">
          <p className="font-semibold text-ink-primary">Contact Info</p>
          <p className="tabular-nums">Mobile: {supplier.mobile || '—'}</p>
          <p className="tabular-nums">GSTIN: {supplier.gstNumber || '—'}</p>
          <p className="text-ink-muted truncate">{supplier.address || '—'}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
            Purchase History ({purchases.length})
          </h3>
          {purchases.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No purchases recorded.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {purchases.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold tabular-nums">
                      {p.purchaseNumber} (Bill: {p.invoiceNumber})
                    </p>
                    <p className="text-xs text-ink-muted">
                      {formatDateIN(p.purchaseDate)} • {p.items.length} item(s)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{formatINR(p.totalAmountPaise)}</p>
                    <Badge
                      variant={
                        p.status === 'Paid'
                          ? 'success'
                          : p.status === 'Partial'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
            Payment History ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No payments recorded.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {payments.map((pay) => (
                <li key={pay.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{pay.method}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateIN(pay.paidAt)}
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
      </div>

      <SupplierFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editingSupplier={supplier}
        onSaved={() => void loadData()}
      />

      <PurchaseFormModal
        isOpen={purchaseOpen}
        onClose={() => setPurchaseOpen(false)}
        suppliers={[supplier]}
        defaultSupplierId={supplier.id}
        onSaved={() => void loadData()}
      />

      <SupplierPaymentModal
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        suppliers={[supplier]}
        purchases={purchases}
        defaultSupplierId={supplier.id}
        onSaved={() => void loadData()}
      />
    </div>
  );
}

