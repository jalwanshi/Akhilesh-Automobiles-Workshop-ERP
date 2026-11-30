import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { Product } from '@/types/inventory';
import { processPosSaleStockDeduction } from './inventoryService';
import { convertToBaseUnits, getAvailableUnits } from './packagingEngine';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

interface PosLine {
  product: Product;
  unitName: string;
  conversionFactor: number;
  quantity: number;
  baseQuantity: number;
  sellingRatePaise: number;
}

export interface PosCounterSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onCompleted: () => void;
}

export function PosCounterSaleModal({
  isOpen,
  onClose,
  products,
  onCompleted,
}: PosCounterSaleModalProps) {
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [lines, setLines] = useState<PosLine[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setCustomerName('Walk-in Customer');
    setLines([]);
  }, [isOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          !p.isDeleted &&
          (p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.partNumber ?? '').toLowerCase().includes(q) ||
            (p.barcode ?? '').toLowerCase().includes(q)),
      )
      .slice(0, 8);
  }, [products, query]);

  const addProductToCart = (prod: Product) => {
    const defPkg = prod.packagingUnits?.find((u) => u.isDefaultSale);
    const unitName = defPkg?.unitName ?? prod.unit;
    const factor = defPkg?.conversionToBase ?? 1;
    const sellingRatePaise = prod.sellingPricePaise * factor;

    setLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.product.id === prod.id && l.unitName === unitName,
      );
      if (idx >= 0) {
        return prev.map((l, i) => {
          if (i !== idx) return l;
          const nextQty = l.quantity + 1;
          return {
            ...l,
            quantity: nextQty,
            baseQuantity: nextQty * l.conversionFactor,
          };
        });
      }
      return [
        ...prev,
        {
          product: prod,
          unitName,
          conversionFactor: factor,
          quantity: 1,
          baseQuantity: factor,
          sellingRatePaise,
        },
      ];
    });
    setQuery('');
  };

  const totalPaise = lines.reduce((s, l) => s + Math.round(l.quantity * l.sellingRatePaise), 0);

  const handleConfirmSale = async () => {
    setSubmitting(true);
    try {
      const saleId = crypto.randomUUID();
      const saleNumber = `POS-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
      await processPosSaleStockDeduction({
        saleId,
        saleNumber,
        customerName: customerName.trim() || 'Walk-in Customer',
        items: lines.map((l) => ({
          product: l.product,
          quantity: l.quantity,
          unitName: l.unitName,
          sellingRatePaise: l.sellingRatePaise,
        })),
      });
      showToast(`POS Sale ${saleNumber} completed & stock deducted!`, 'success');
      onCompleted();
      onClose();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'POS sale failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="POS / Counter Sale (Outward)"
      description="Sell parts by piece, box, or carton — converts to base units and posts Sale ledger entries."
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
            onClick={() => void handleConfirmSale()}
          >
            Confirm Sale ({formatINR(totalPaise)})
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Customer / Counter Name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <div className="relative">
            <Input
              label="Search Spare Part"
              placeholder="Name, SKU, Part #, or Barcode..."
              leftIcon={<Search className="w-4 h-4 text-ink-muted" />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {matches.length > 0 && (
              <div className="mt-1 rounded-xl border border-border-subtle bg-surface-card shadow-elevated divide-y divide-border-subtle max-h-52 overflow-y-auto">
                {matches.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToCart(p)}
                    className="w-full text-left px-3 py-2 hover:bg-surface-muted flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink-primary truncate">{p.name}</p>
                      <p className="text-[11px] text-ink-muted font-mono">
                        {p.sku} • Avail: {p.currentStock} {p.unit}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-brand-yellow shrink-0">
                      {formatINR(p.sellingPricePaise)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <Card padding="sm" className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-primary flex items-center gap-1.5">
              <ShoppingCart className="w-3.5 h-3.5 text-brand-yellow" />
              Sale Cart ({lines.length})
            </h4>
            <span className="font-mono text-sm font-bold text-brand-yellow">
              {formatINR(totalPaise)}
            </span>
          </div>

          {lines.length === 0 ? (
            <p className="text-xs text-ink-muted py-5 text-center">
              Search and add spare parts above to create a counter sale.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {lines.map((line, idx) => {
                const units = getAvailableUnits(line.product);
                return (
                  <div
                    key={`${line.product.id}-${idx}`}
                    className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
                  >
                    <div className="sm:col-span-4 min-w-0">
                      <p className="font-semibold text-ink-primary truncate">{line.product.name}</p>
                      <p className="text-[11px] text-ink-muted font-mono">
                        Avail: {line.product.currentStock} {line.product.unit} • Base out:{' '}
                        {line.baseQuantity} {line.product.unit}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <Select
                        label="Unit"
                        value={line.unitName}
                        onChange={(e) => {
                          const uName = e.target.value;
                          const conv = convertToBaseUnits(line.quantity, uName, line.product);
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? {
                                    ...l,
                                    unitName: conv.resolvedUnitName,
                                    conversionFactor: conv.conversionFactor,
                                    baseQuantity: conv.baseQuantity,
                                    sellingRatePaise:
                                      l.product.sellingPricePaise * conv.conversionFactor,
                                  }
                                : l,
                            ),
                          );
                        }}
                        options={units.map((u) => ({
                          value: u.unitName,
                          label:
                            u.conversionToBase > 1
                              ? `${u.unitName} (${u.conversionToBase})`
                              : u.unitName,
                        }))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        label="Qty"
                        type="number"
                        min="1"
                        step={line.product.allowFractionalStock ? '0.01' : '1'}
                        value={String(line.quantity)}
                        onChange={(e) => {
                          const q = Math.max(0.01, Number(e.target.value) || 0);
                          setLines((prev) =>
                            prev.map((l, i) =>
                              i === idx
                                ? {
                                    ...l,
                                    quantity: q,
                                    baseQuantity: q * l.conversionFactor,
                                  }
                                : l,
                            ),
                          );
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2 text-right font-mono font-semibold text-ink-primary">
                      {formatINR(Math.round(line.quantity * line.sellingRatePaise))}
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-status-danger"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </Modal>
  );
}

