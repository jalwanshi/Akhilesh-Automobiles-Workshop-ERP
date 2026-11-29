import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search, Trash2 } from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { Product } from '@/types/inventory';
import type { Supplier } from '@/types/supplier';
import { listSuppliers } from '@/features/suppliers/supplierService';
import { confirmScanStockInBatch, listProducts, type ScanStockInLine } from './inventoryService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Badge, Card } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

export interface ScanStockInModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedProduct?: Product | null;
  onConfirmed: () => void;
}

export function ScanStockInModal({
  isOpen,
  onClose,
  preselectedProduct,
  onConfirmed,
}: ScanStockInModalProps) {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');
  const [batchId, setBatchId] = useState(() => crypto.randomUUID());
  const [lines, setLines] = useState<ScanStockInLine[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [paidRupees, setPaidRupees] = useState('0');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank Transfer'>('Cash');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setBatchId(crypto.randomUUID());
    setLines(
      preselectedProduct
        ? [
            {
              product: preselectedProduct,
              quantity: 1,
              purchasePricePaise: preselectedProduct.purchasePricePaise,
            },
          ]
        : [],
    );
    setSupplierId('');
    setBillNumber('');
    setPaidRupees('0');
    setNote('');
    setProductQuery('');

    void listProducts()
      .then((list) => setProducts(list.filter((p) => !p.isDeleted)))
      .catch(() => setProducts([]));

    if (navigator.onLine) {
      void listSuppliers()
        .then((list) => setSuppliers(list.filter((s) => !s.isDeleted)))
        .catch(() => setSuppliers([]));
    }
  }, [isOpen, preselectedProduct]);

  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.barcode ?? '').toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [products, productQuery]);

  const handleAddProduct = (found: Product) => {
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.product.id === found.id);
      if (existingIdx >= 0) {
        showToast(`${found.name} quantity incremented (+1).`, 'info');
        return prev.map((l, idx) =>
          idx === existingIdx ? { ...l, quantity: l.quantity + 1 } : l,
        );
      }
      showToast(`Added ${found.name} to stock-in list.`, 'success');
      return [
        ...prev,
        {
          product: found,
          quantity: 1,
          purchasePricePaise: found.purchasePricePaise,
        },
      ];
    });
    setProductQuery('');
  };

  const totalBatchPaise = lines.reduce(
    (sum, l) => sum + l.quantity * l.purchasePricePaise,
    0,
  );

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const sup = suppliers.find((s) => s.id === supplierId);
      const res = await confirmScanStockInBatch({
        batchId,
        items: lines,
        supplierId: sup?.id ?? null,
        supplierName: sup?.name ?? '',
        billNumber,
        immediatePaidPaise: Math.round((Number(paidRupees) || 0) * 100),
        paymentMode,
        note,
      });
      showToast(
        res.purchaseNumber
          ? `Stock updated & Supplier Purchase ${res.purchaseNumber} recorded!`
          : `Stock updated for ${res.movementCount} product(s).`,
        'success',
      );
      onConfirmed();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Stock-in failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Stock"
      description="Search and select products manually to record incoming stock with weighted average cost & audit trail."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
            isLoading={submitting}
            disabled={lines.length === 0}
            onClick={() => void handleConfirm()}
          >
            Confirm Stock-In ({lines.length})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Manual Product Search */}
        <div className="space-y-2">
          <Input
            label="Search Product"
            placeholder="Type product name, SKU, brand, or barcode..."
            leftIcon={<Search className="w-4 h-4 text-ink-muted" />}
            value={productQuery}
            onChange={(e) => setProductQuery(e.target.value)}
          />
          {productQuery.trim().length > 0 && (
            <div className="rounded-xl border border-border-subtle bg-surface-canvas divide-y divide-border-subtle max-h-52 overflow-y-auto">
              {matchingProducts.length === 0 ? (
                <p className="text-xs text-ink-muted py-3 px-3 text-center">
                  No matching products found.
                </p>
              ) : (
                matchingProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleAddProduct(p)}
                    className="w-full text-left px-3 py-2 hover:bg-surface-hover flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-primary truncate">{p.name}</p>
                      <p className="text-[11px] text-ink-muted font-mono truncate">
                        {p.sku}
                        {p.brand ? ` • ${p.brand}` : ''} • Stock: {p.currentStock} {p.unit}
                      </p>
                    </div>
                    <span className="text-brand-yellow font-semibold shrink-0">+ Add</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Pending Stock-In List */}
        <Card padding="sm" className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-primary">
              Pending Stock-In List ({lines.length})
            </h4>
            <span className="text-xs font-bold tabular-nums text-brand-yellow">
              Total: {formatINR(totalBatchPaise)}
            </span>
          </div>

          {lines.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              Search and select a product above to add it to this batch.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {lines.map((line, idx) => (
                <div
                  key={line.product.id}
                  className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
                >
                  <div className="sm:col-span-5 min-w-0">
                    <p className="font-semibold text-ink-primary truncate">{line.product.name}</p>
                    <p className="text-[11px] text-ink-muted font-mono">
                      {line.product.barcode ?? line.product.sku} • Current:{' '}
                      {line.product.currentStock} →{' '}
                      <span className="text-status-success font-bold">
                        {line.product.currentStock + line.quantity}
                      </span>
                    </p>
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Qty"
                      type="number"
                      min="1"
                      value={String(line.quantity)}
                      onChange={(e) => {
                        const qty = Math.max(1, Number(e.target.value) || 1);
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, quantity: qty } : l)),
                        );
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Rate (₹)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={String(line.purchasePricePaise / 100)}
                      onChange={(e) => {
                        const paise = Math.max(0, Math.round((Number(e.target.value) || 0) * 100));
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, purchasePricePaise: paise } : l,
                          ),
                        );
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end pt-4 sm:pt-5">
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-status-danger hover:bg-status-danger-bg rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Optional Supplier Purchase Linkage (Online Only) */}
        <Card padding="sm" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Supplier Purchase Linkage (Optional)
            </span>
            {!navigator.onLine && <Badge variant="warning">Offline (Quick Stock-In Only)</Badge>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Supplier (Optional)"
              disabled={!navigator.onLine}
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={[
                { value: '', label: 'None — Quick Stock-In (ManualIncrease)' },
                ...suppliers.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.mobile})`,
                })),
              ]}
            />
            <Input
              label="Notes / Reference"
              placeholder="e.g. Morning stock delivery"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {supplierId && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <Input
                label="Supplier Bill #"
                placeholder="e.g. INV-992"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
              />
              <Input
                label="Paid Now (₹)"
                type="number"
                min="0"
                value={paidRupees}
                onChange={(e) => setPaidRupees(e.target.value)}
              />
              <Select
                label="Payment Mode"
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as 'Cash' | 'UPI' | 'Bank Transfer')
                }
                options={[
                  { value: 'Cash', label: 'Cash' },
                  { value: 'UPI', label: 'UPI' },
                  { value: 'Bank Transfer', label: 'Bank Transfer' },
                ]}
              />
            </div>
          )}
        </Card>

        <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-brand-yellow" />
          <span>
            Duplicate scans of the same barcode automatically increment quantity instead of creating
            duplicate lines.
          </span>
        </p>
      </div>
    </Modal>
  );
}

