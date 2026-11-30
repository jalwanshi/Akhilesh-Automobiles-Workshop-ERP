import { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  ScanLine,
  Trash2,
} from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import type { Product, StockMovement } from '@/types/inventory';
import { exportInventoryToCsv, listStockMovements } from './inventoryService';
import { formatMultiUnitBreakdown } from './packagingEngine';
import { Drawer } from '@/components/common/Modal';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Feedback';
import { cn } from '@/utils/cn';

export interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
  onAddStock: (product: Product) => void;
  onScanBarcode: () => void;
  onDelete: (product: Product) => void;
}

type DetailTab = 'overview' | 'packaging' | 'identifiers' | 'movements';

export function ProductDetailDrawer({
  product,
  onClose,
  onEdit,
  onAdjustStock,
  onAddStock,
  onScanBarcode,
  onDelete,
}: ProductDetailDrawerProps) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingMovs, setLoadingMovs] = useState(false);

  useEffect(() => {
    if (!product) return;
    setTab('overview');
    setLoadingMovs(true);
    void listStockMovements(product.id)
      .then(setMovements)
      .finally(() => setLoadingMovs(false));
  }, [product]);

  if (!product) return null;

  const isNegative = product.currentStock < 0;
  const isOut = product.currentStock === 0;
  const isLow = product.currentStock > 0 && product.currentStock <= product.minStockLevel;
  const statusLabel = isNegative
    ? 'Negative Stock'
    : isOut
      ? 'Out of Stock'
      : isLow
        ? 'Low Stock'
        : 'In Stock';
  const statusVariant = isNegative || isOut ? 'danger' : isLow ? 'warning' : 'success';
  const valuationPaise =
    product.currentStock > 0 ? product.currentStock * product.purchasePricePaise : 0;
  const mrpPaise = product.mrpPaise ?? product.sellingPricePaise;
  const breakdown = formatMultiUnitBreakdown(product.currentStock, product);

  return (
    <Drawer isOpen={Boolean(product)} onClose={onClose} title={product.name}>
      <div className="space-y-4">
        {/* Header Badges */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-mono text-ink-muted">
              {product.sku}
              {product.partNumber ? ` • Part: ${product.partNumber}` : ''}
            </p>
            <p className="text-xs text-ink-secondary mt-0.5">
              {product.category} {product.brand ? `• ${product.brand}` : ''}
            </p>
          </div>
          <Badge variant={statusVariant}>{statusLabel}</Badge>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-surface-canvas border border-border-subtle overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'overview', label: 'Overview' },
              { key: 'packaging', label: 'Packaging' },
              { key: 'identifiers', label: 'Identifiers' },
              { key: 'movements', label: `Ledger (${movements.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors',
                tab === t.key
                  ? 'bg-brand-yellow text-brand-black'
                  : 'text-ink-muted hover:text-ink-primary',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'overview' && (
          <div className="space-y-3">
            <Card padding="sm" className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-ink-muted">Base Stock</p>
                <p className="text-lg font-mono font-bold tabular-nums text-ink-primary mt-0.5">
                  {product.currentStock} {product.unit}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Min / Reorder</p>
                <p className="text-lg font-mono font-bold tabular-nums text-ink-primary mt-0.5">
                  {product.minStockLevel} / {product.reorderLevel ?? product.minStockLevel}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Avg Cost</p>
                <p className="font-mono font-semibold tabular-nums text-ink-primary">
                  {formatINR(product.purchasePricePaise)}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">MRP / Selling</p>
                <p className="font-mono font-semibold tabular-nums text-brand-yellow">
                  {formatINR(mrpPaise)} / {formatINR(product.sellingPricePaise)}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">Purchase Value</p>
                <p className="font-mono font-semibold tabular-nums text-ink-primary">
                  {formatINR(valuationPaise)}
                </p>
              </div>
              <div>
                <p className="text-ink-muted">GST Rate</p>
                <p className="font-mono font-semibold text-ink-primary">
                  {product.gstRatePercent ?? 18}% ({product.taxInclusive ? 'Incl.' : 'Excl.'})
                </p>
              </div>
            </Card>

            {product.vehicleCompatibility && (
              <p className="text-xs text-ink-secondary bg-surface-canvas p-2.5 rounded-lg border border-border-subtle">
                <strong className="text-ink-primary">Compatible Vehicles: </strong>
                {product.vehicleCompatibility}
              </p>
            )}

            {product.description && (
              <p className="text-xs text-ink-secondary bg-surface-canvas p-2.5 rounded-lg border border-border-subtle">
                {product.description}
              </p>
            )}
          </div>
        )}

        {tab === 'packaging' && (
          <Card padding="sm" className="space-y-3 text-xs">
            <div>
              <p className="text-ink-muted mb-1.5">Multi-Unit Stock Representation</p>
              <div className="flex flex-wrap gap-1.5">
                {breakdown.map((b) => (
                  <Badge key={b} variant="yellow">
                    {b}
                  </Badge>
                ))}
              </div>
            </div>
            {(product.packagingUnits ?? []).length === 0 ? (
              <p className="text-ink-muted py-2">
                Only base unit ({product.unit}) configured. Edit product to add Carton/Box/Set conversions.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {product.packagingUnits!.map((pkg) => (
                  <li key={pkg.id} className="py-2 flex items-center justify-between">
                    <span className="font-mono font-semibold text-ink-primary">
                      1 {pkg.unitName} = {pkg.conversionToBase} {product.unit}s
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {[
                        pkg.isDefaultPurchase ? 'Default Purchase' : null,
                        pkg.isDefaultSale ? 'Default Sale' : null,
                      ]
                        .filter(Boolean)
                        .join(' • ') || 'Alternate Unit'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'identifiers' && (
          <Card padding="sm" className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-ink-muted">Internal SKU</span>
              <span className="font-mono font-semibold">{product.sku}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Primary Barcode</span>
              <span className="font-mono font-semibold">{product.barcode ?? 'Not assigned'}</span>
            </div>
            {product.partNumber && (
              <div className="flex justify-between">
                <span className="text-ink-muted">Part Number</span>
                <span className="font-mono font-semibold">{product.partNumber}</span>
              </div>
            )}
            {product.oemPartNumber && (
              <div className="flex justify-between">
                <span className="text-ink-muted">OEM Part Number</span>
                <span className="font-mono font-semibold">{product.oemPartNumber}</span>
              </div>
            )}
            {product.qrCode && (
              <div className="flex justify-between gap-2">
                <span className="text-ink-muted">QR Payload</span>
                <span className="font-mono truncate max-w-[180px]">{product.qrCode}</span>
              </div>
            )}
            {(product.additionalBarcodes ?? []).length > 0 && (
              <div>
                <span className="text-ink-muted block mb-1">Additional Barcodes</span>
                <div className="flex flex-wrap gap-1">
                  {product.additionalBarcodes!.map((b) => (
                    <Badge key={b} variant="neutral">
                      {b}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {tab === 'movements' && (
          <div className="space-y-2">
            {loadingMovs ? (
              <Skeleton className="h-24 w-full" />
            ) : movements.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">
                No stock movements recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle text-xs">
                {movements.slice(0, 20).map((m) => (
                  <li key={m.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink-primary truncate">{m.type}</p>
                      <p className="text-[11px] text-ink-muted truncate">{m.reason}</p>
                      <p className="text-[10px] text-ink-muted">{formatDateIN(m.createdAt)}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono font-bold tabular-nums ${
                          m.quantityDelta >= 0 ? 'text-status-success' : 'text-status-danger'
                        }`}
                      >
                        {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} {product.unit}
                      </p>
                      {m.newStock !== undefined && (
                        <p className="text-[10px] font-mono text-ink-muted tabular-nums">
                          Bal: {m.newStock}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-subtle">
          <Button
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => onAddStock(product)}
          >
            Stock Inward
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
            onClick={() => onAdjustStock(product)}
          >
            Adjust Stock
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={() => onEdit(product)}
          >
            Edit Product
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<ScanLine className="w-3.5 h-3.5" />}
            onClick={onScanBarcode}
          >
            Scan Barcode
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() => exportInventoryToCsv([product])}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={() => onDelete(product)}
          >
            Delete
          </Button>
        </div>
      </div>
    </Drawer>
  );
}
