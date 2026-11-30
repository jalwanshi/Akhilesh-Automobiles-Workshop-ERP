import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { Product } from '@/types/inventory';
import type { PurchaseLineItem, Supplier, SupplierPaymentMethod } from '@/types/supplier';
import { listProducts } from '@/features/inventory/inventoryService';
import {
  convertToBaseUnits,
  getAvailableUnits,
} from '@/features/inventory/packagingEngine';
import { ProductFormModal } from '@/features/inventory/ProductFormModal';
import { createPurchase } from '@/features/suppliers/supplierService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export interface PurchaseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  defaultSupplierId?: string;
  onSaved: () => void;
}

export function PurchaseFormModal({
  isOpen,
  onClose,
  suppliers,
  defaultSupplierId = '',
  onSaved,
}: PurchaseFormModalProps) {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [supplierId, setSupplierId] = useState(defaultSupplierId);
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [items, setItems] = useState<PurchaseLineItem[]>([]);
  const [notes, setNotes] = useState('');
  const [paidRupees, setPaidRupees] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<SupplierPaymentMethod>('Cash');

  // Line addition state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedUnit, setSelectedUnit] = useState('');
  const [qty, setQty] = useState('1');
  const [rateRupees, setRateRupees] = useState('');
  const [newProdModalOpen, setNewProdModalOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadProducts = async () => {
    setProducts(await listProducts());
  };

  useEffect(() => {
    if (!isOpen) return;
    setIdempotencyKey(crypto.randomUUID());
    setErrorMsg(null);
    setSupplierId(defaultSupplierId);
    setInvoiceNumber('');
    setItems([]);
    setNotes('');
    setPaidRupees('0');
    void loadProducts();
  }, [isOpen, defaultSupplierId]);

  const handleAddLine = () => {
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod) return;
    const q = Math.max(0.01, Number(qty) || 0);
    const unitToUse = selectedUnit || prod.unit;
    const converted = convertToBaseUnits(q, unitToUse, prod);
    const ratePaise = Math.round((Number(rateRupees) || (prod.purchasePricePaise * converted.conversionFactor) / 100) * 100);
    setItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        quantity: q,
        unitName: converted.resolvedUnitName,
        conversionFactor: converted.conversionFactor,
        baseQuantity: converted.baseQuantity,
        purchaseRatePaise: ratePaise,
        lineTotalPaise: Math.round(q * ratePaise),
      },
    ]);
    setSelectedProductId('');
    setSelectedUnit('');
    setQty('1');
    setRateRupees('');
  };

  const totalAmountPaise = items.reduce((s, i) => s + i.lineTotalPaise, 0);
  const paidPaise = Math.min(totalAmountPaise, Math.round((Number(paidRupees) || 0) * 100));
  const remainingPaise = Math.max(0, totalAmountPaise - paidPaise);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const created = await createPurchase({
        idempotencyKey,
        supplierId,
        purchaseDate,
        invoiceNumber,
        items,
        paidAmountPaise: paidPaise,
        paymentMethod,
        notes,
      });
      showToast(
        `Purchase ${created.purchaseNumber} finalized! Stock & weighted avg cost updated.`,
        'success',
      );
      onSaved();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Record Supplier Purchase (Online Only)"
        description="Increases inventory stock, recalculates weighted average cost, and updates supplier payable."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="purchase-form"
              isLoading={isSubmitting}
              disabled={items.length === 0 || !supplierId}
            >
              Finalize Purchase
            </Button>
          </>
        }
      >
        <form id="purchase-form" onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Supplier"
              placeholder="Select supplier..."
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
              required
            />
            <Input
              label="Supplier Bill / Invoice #"
              placeholder="e.g. INV-9082"
              className="uppercase tabular-nums"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value.toUpperCase())}
              required
            />
            <Input
              label="Purchase Date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
            />
          </div>

          {/* Add Product Line */}
          <div className="p-3.5 rounded-control border border-border-subtle bg-surface-canvas space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-ink-muted">
                Add Products to Purchase
              </span>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setNewProdModalOpen(true)}
              >
                New Inventory Product
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
              <div className="sm:col-span-2">
                <Select
                  label="Product"
                  placeholder="Select from inventory..."
                  value={selectedProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelectedProductId(pid);
                    const p = products.find((x) => x.id === pid);
                    if (p) {
                      const defPkg = p.packagingUnits?.find((u) => u.isDefaultPurchase);
                      const unitName = defPkg?.unitName ?? p.unit;
                      const factor = defPkg?.conversionToBase ?? 1;
                      setSelectedUnit(unitName);
                      setRateRupees(String((p.purchasePricePaise * factor) / 100));
                    }
                  }}
                  options={products.map((p) => ({
                    value: p.id,
                    label: `${p.name} (${p.sku} • Stock: ${p.currentStock} ${p.unit})`,
                  }))}
                />
              </div>
              <Select
                label="Unit"
                value={selectedUnit}
                onChange={(e) => {
                  const uName = e.target.value;
                  setSelectedUnit(uName);
                  const p = products.find((x) => x.id === selectedProductId);
                  if (p) {
                    const u = getAvailableUnits(p).find((x) => x.unitName === uName);
                    setRateRupees(String((p.purchasePricePaise * (u?.conversionToBase ?? 1)) / 100));
                  }
                }}
                options={
                  selectedProductId
                    ? getAvailableUnits(
                        products.find((x) => x.id === selectedProductId)!,
                      ).map((u) => ({
                        value: u.unitName,
                        label:
                          u.conversionToBase > 1
                            ? `${u.unitName} (${u.conversionToBase} ${products.find((x) => x.id === selectedProductId)?.unit})`
                            : u.unitName,
                      }))
                    : [{ value: 'Piece', label: 'Piece' }]
                }
                disabled={!selectedProductId}
              />
              <Input
                label="Quantity"
                type="number"
                step="0.01"
                min="0.01"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
              <div className="flex gap-2">
                <Input
                  label="Rate (₹)"
                  type="number"
                  step="0.01"
                  min="0"
                  value={rateRupees}
                  onChange={(e) => setRateRupees(e.target.value)}
                />
                <Button
                  className="self-end"
                  onClick={handleAddLine}
                  disabled={!selectedProductId}
                >
                  Add
                </Button>
              </div>
            </div>
          </div>

          {items.length > 0 && (
            <div className="border border-border-subtle rounded-control divide-y divide-border-subtle">
              {items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="p-3 flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-semibold">{item.productName}</p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {item.quantity} × {formatINR(item.purchaseRatePaise)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">
                      {formatINR(item.lineTotalPaise)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="w-4 h-4 text-status-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border-subtle">
            <Input
              label="Amount Paid Now (₹)"
              type="number"
              step="0.01"
              min="0"
              max={totalAmountPaise / 100}
              value={paidRupees}
              onChange={(e) => setPaidRupees(e.target.value)}
            />
            <Select
              label="Payment Mode"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as SupplierPaymentMethod)}
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
              ]}
            />
            <div className="p-3 rounded-control bg-brand-yellow-soft flex flex-col justify-center">
              <div className="flex justify-between text-xs">
                <span>Total:</span>
                <span className="font-bold tabular-nums">{formatINR(totalAmountPaise)}</span>
              </div>
              <div className="flex justify-between text-xs mt-1">
                <span>Remaining Payable:</span>
                <span className="font-bold text-status-danger tabular-nums">
                  {formatINR(remainingPaise)}
                </span>
              </div>
            </div>
          </div>

          <Textarea
            label="Additional Notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </form>
      </Modal>

      <ProductFormModal
        isOpen={newProdModalOpen}
        onClose={() => setNewProdModalOpen(false)}
        onSaved={() => void loadProducts()}
      />
    </>
  );
}

