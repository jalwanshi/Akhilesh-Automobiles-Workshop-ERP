import React, { useEffect, useMemo, useState } from 'react';
import { Package, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { Invoice } from '@/types/billing';
import type { Product } from '@/types/inventory';
import { listProducts } from '@/features/inventory/inventoryService';
import { createDirectInvoice, type DirectInvoiceInput } from './billingService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

interface DirectBillRow {
  rowId: string;
  productId: string | null;
  type: 'part' | 'service' | 'labour';
  name: string;
  qty: string;
  rateRupees: string;
}

export interface DirectBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  gstAllowed: boolean;
  onCreated: (invoice: Invoice) => void;
}

export function DirectBillModal({
  isOpen,
  onClose,
  gstAllowed,
  onCreated,
}: DirectBillModalProps) {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [productQuery, setProductQuery] = useState('');

  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerMobile, setCustomerMobile] = useState('');
  const [bikeRegNumber, setBikeRegNumber] = useState('');
  const [bikeModelLabel, setBikeModelLabel] = useState('');
  const [odometerKm, setOdometerKm] = useState('');

  const [rows, setRows] = useState<DirectBillRow[]>([]);
  const [discountRupees, setDiscountRupees] = useState('0');
  const [useGst, setUseGst] = useState(false);
  const [gstRate, setGstRate] = useState('18');
  const [paymentMode, setPaymentMode] =
    useState<DirectInvoiceInput['paymentMode']>('Cash');
  const [amountPaidRupees, setAmountPaidRupees] = useState('');
  const [paidManuallyEdited, setPaidManuallyEdited] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCustomerName('Walk-in Customer');
    setCustomerMobile('');
    setBikeRegNumber('');
    setBikeModelLabel('');
    setOdometerKm('');
    setProductQuery('');
    setRows([
      {
        rowId: crypto.randomUUID(),
        productId: null,
        type: 'part',
        name: '',
        qty: '1',
        rateRupees: '0',
      },
    ]);
    setDiscountRupees('0');
    setUseGst(false);
    setPaymentMode('Cash');
    setAmountPaidRupees('0');
    setPaidManuallyEdited(false);

    void listProducts()
      .then((list) => setProducts(list.filter((p) => !p.isDeleted)))
      .catch(() => setProducts([]));
  }, [isOpen]);

  const matchingProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [products, productQuery]);

  const subtotalPaise = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const qty = Math.max(0, Number(r.qty) || 0);
        const ratePaise = Math.round((Number(r.rateRupees) || 0) * 100);
        return sum + Math.round(qty * ratePaise);
      }, 0),
    [rows],
  );

  const taxPaise = useMemo(() => {
    if (!useGst) return 0;
    const rate = Number(gstRate) || 0;
    return Math.round((subtotalPaise * rate) / 100);
  }, [subtotalPaise, useGst, gstRate]);

  const discountPaise = Math.max(0, Math.round((Number(discountRupees) || 0) * 100));
  const grandTotalPaise = Math.max(0, subtotalPaise + taxPaise - discountPaise);

  useEffect(() => {
    if (!paidManuallyEdited) {
      setAmountPaidRupees(
        paymentMode === 'Udhar' ? '0' : String(grandTotalPaise / 100),
      );
    }
  }, [grandTotalPaise, paymentMode, paidManuallyEdited]);

  const addProductRow = (p: Product) => {
    setRows((prev) => {
      // Remove initial blank placeholder row if untouched
      const cleaned =
        prev.length === 1 && !prev[0].name.trim() && !prev[0].productId ? [] : prev;
      const existingIdx = cleaned.findIndex((r) => r.productId === p.id);
      if (existingIdx >= 0) {
        return cleaned.map((r, i) =>
          i === existingIdx ? { ...r, qty: String((Number(r.qty) || 1) + 1) } : r,
        );
      }
      return [
        ...cleaned,
        {
          rowId: crypto.randomUUID(),
          productId: p.id,
          type: 'part',
          name: p.name,
          qty: '1',
          rateRupees: String(p.sellingPricePaise / 100),
        },
      ];
    });
    setProductQuery('');
  };

  const addCustomRow = (type: 'part' | 'service' | 'labour') => {
    setRows((prev) => [
      ...prev,
      {
        rowId: crypto.randomUUID(),
        productId: null,
        type,
        name: '',
        qty: '1',
        rateRupees: '0',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = rows
      .filter((r) => r.name.trim() && (Number(r.qty) || 0) > 0)
      .map((r) => ({
        productId: r.productId,
        type: r.type,
        name: r.name.trim(),
        qty: Number(r.qty) || 1,
        ratePaise: Math.max(0, Math.round((Number(r.rateRupees) || 0) * 100)),
      }));

    if (validItems.length === 0) {
      showToast('Add at least one item with name and quantity.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createDirectInvoice({
        customerName,
        customerMobile,
        bikeRegNumber,
        bikeModelLabel,
        odometerKm: odometerKm.trim() ? Number(odometerKm) || 0 : null,
        items: validItems,
        discountPaise,
        useGst,
        gstRatePercent: Number(gstRate) || 0,
        paymentMode,
        amountPaidPaise: Math.round((Number(amountPaidRupees) || 0) * 100),
        finalizeImmediately: true,
      });
      showToast(`Direct Bill ${created.invoiceNumber} created!`, 'success');
      onCreated(created);
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to create direct bill.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Direct / Counter Bill"
      description="Create an instant bill for a walk-in bike repair or over-the-counter spare part sale."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="direct-bill-form"
            isLoading={submitting}
            leftIcon={<Receipt className="w-4 h-4" />}
          >
            Generate &amp; Finalize Bill ({formatINR(grandTotalPaise)})
          </Button>
        </>
      }
    >
      <form id="direct-bill-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {/* Walk-in Customer & Optional Vehicle Details */}
        <Card padding="sm" className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
            1. Customer &amp; Vehicle (Optional for Product-Only Sale)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Input
              label="Customer Name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Walk-in Customer"
              required
            />
            <Input
              label="Mobile (for WhatsApp)"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={customerMobile}
              onChange={(e) => setCustomerMobile(e.target.value.replace(/\D/g, ''))}
              placeholder="10-digit mobile (optional)"
            />
            <Input
              label="Bike Reg No (Optional)"
              value={bikeRegNumber}
              onChange={(e) => setBikeRegNumber(e.target.value.toUpperCase())}
              placeholder="e.g. UP32AB1234"
              className="font-mono"
            />
            <Input
              label="Bike Model (Optional)"
              value={bikeModelLabel}
              onChange={(e) => setBikeModelLabel(e.target.value)}
              placeholder="e.g. Honda Activa 6G"
            />
            <Input
              label="Odometer km (Optional)"
              type="number"
              min="0"
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              placeholder="e.g. 14250"
            />
          </div>
        </Card>

        {/* Quick Inventory Product Picker + Custom Rows */}
        <Card padding="sm" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
              2. Products, Services &amp; Labour
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => addCustomRow('part')}
              >
                Part
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => addCustomRow('service')}
              >
                Service
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => addCustomRow('labour')}
              >
                Labour
              </Button>
            </div>
          </div>

          <div className="relative">
            <Input
              placeholder="Search inventory product to add (auto-deducts stock)..."
              leftIcon={<Search className="w-4 h-4 text-ink-muted" />}
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
            />
            {matchingProducts.length > 0 && (
              <div className="mt-1 rounded-xl border border-border-subtle bg-surface-canvas divide-y divide-border-subtle max-h-44 overflow-y-auto">
                {matchingProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductRow(p)}
                    className="w-full text-left px-3 py-2 hover:bg-surface-hover flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Package className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-ink-primary truncate">{p.name}</p>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {p.sku} • Stock: {p.currentStock}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-brand-yellow shrink-0">
                      {formatINR(p.sellingPricePaise)} + Add
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.rowId}
                className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg bg-surface-canvas/60 border border-border-subtle"
              >
                <div className="col-span-4 sm:col-span-2">
                  <Select
                    label="Type"
                    value={row.type}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.rowId === row.rowId
                            ? { ...r, type: e.target.value as 'part' | 'service' | 'labour' }
                            : r,
                        ),
                      )
                    }
                    options={[
                      { value: 'part', label: 'Part' },
                      { value: 'service', label: 'Service' },
                      { value: 'labour', label: 'Labour' },
                    ]}
                  />
                </div>
                <div className="col-span-8 sm:col-span-5">
                  <Input
                    label="Item / Description"
                    placeholder="e.g. Castrol Oil / Brake Adjustment"
                    value={row.name}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.rowId === row.rowId ? { ...r, name: e.target.value } : r,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <Input
                    label="Qty"
                    type="number"
                    min="1"
                    step="1"
                    value={row.qty}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.rowId === row.rowId ? { ...r, qty: e.target.value } : r,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <Input
                    label="Rate (₹)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.rateRupees}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.rowId === row.rowId ? { ...r, rateRupees: e.target.value } : r,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end pb-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-status-danger hover:bg-status-danger-bg"
                    disabled={rows.length === 1}
                    onClick={() =>
                      setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Discount, GST & Payment */}
        <Card padding="sm" className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
            3. Discount &amp; Payment
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Discount (₹)"
              type="number"
              min="0"
              step="0.01"
              value={discountRupees}
              onChange={(e) => setDiscountRupees(e.target.value)}
            />
            <Select
              label="Payment Method"
              value={paymentMode}
              onChange={(e) => {
                const mode = e.target.value as DirectInvoiceInput['paymentMode'];
                setPaymentMode(mode);
                setPaidManuallyEdited(false);
              }}
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Google Pay', label: 'Google Pay' },
                { value: 'PhonePe', label: 'PhonePe' },
                { value: 'Paytm', label: 'Paytm' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
                { value: 'Udhar', label: 'Udhar / Unpaid' },
              ]}
            />
            {paymentMode !== 'Udhar' && (
              <Input
                label="Amount Received (₹)"
                type="number"
                min="0"
                step="0.01"
                value={amountPaidRupees}
                onChange={(e) => {
                  setPaidManuallyEdited(true);
                  setAmountPaidRupees(e.target.value);
                }}
              />
            )}
          </div>

          {gstAllowed && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={useGst}
                  onChange={(e) => setUseGst(e.target.checked)}
                />
                <span className="font-semibold">Apply GST</span>
              </label>
              {useGst && (
                <div className="w-36">
                  <Select
                    value={gstRate}
                    onChange={(e) => setGstRate(e.target.value)}
                    options={[
                      { value: '5', label: '5% GST' },
                      { value: '12', label: '12% GST' },
                      { value: '18', label: '18% GST' },
                      { value: '28', label: '28% GST' },
                    ]}
                  />
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-border-subtle flex items-center justify-between text-xs">
            <span className="text-ink-muted">
              Subtotal: <strong className="font-mono">{formatINR(subtotalPaise)}</strong>
              {useGst ? ` • GST: ${formatINR(taxPaise)}` : ''}
            </span>
            <span className="text-sm font-bold text-brand-yellow font-mono tabular-nums">
              Grand Total: {formatINR(grandTotalPaise)}
            </span>
          </div>
        </Card>
      </form>
    </Modal>
  );
}

