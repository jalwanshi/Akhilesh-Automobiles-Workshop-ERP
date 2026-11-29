import { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import type { Product, StockMovement } from '@/types/inventory';
import { exportInventoryToCsv, listStockMovements } from './inventoryService';
import { Drawer } from '@/components/common/Modal';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Feedback';

export interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
  onAddStock: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function ProductDetailDrawer({
  product,
  onClose,
  onEdit,
  onAdjustStock,
  onAddStock,
  onDelete,
}: ProductDetailDrawerProps) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingMovs, setLoadingMovs] = useState(false);

  useEffect(() => {
    if (!product) return;
    setLoadingMovs(true);
    void listStockMovements(product.id)
      .then(setMovements)
      .finally(() => setLoadingMovs(false));
  }, [product]);

  if (!product) return null;

  const marginPaise = product.sellingPricePaise - product.purchasePricePaise;
  const marginPct =
    product.purchasePricePaise > 0
      ? Math.round((marginPaise / product.purchasePricePaise) * 100)
      : 0;

  const statusVariant =
    product.currentStock <= 0
      ? 'danger'
      : product.currentStock <= product.minStockLevel
        ? 'warning'
        : 'success';

  return (
    <Drawer isOpen={Boolean(product)} onClose={onClose} title={product.name} side="right">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-ink-muted">
              {product.brand} • {product.category}
            </p>
            <p className="text-xs font-mono text-ink-secondary mt-0.5">SKU: {product.sku}</p>
            {product.barcode && (
              <p className="text-xs font-mono text-brand-yellow mt-0.5">
                Barcode: {product.barcode}
              </p>
            )}
          </div>
          <Badge variant={statusVariant}>
            {product.currentStock < 0
              ? `Negative (${product.currentStock})`
              : product.currentStock === 0
                ? 'Out of Stock'
                : `${product.currentStock} ${product.unit}`}
          </Badge>
        </div>

        <Card padding="sm" className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-ink-muted block">Purchase Price</span>
            <span className="font-bold tabular-nums text-sm">
              {formatINR(product.purchasePricePaise)}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Selling Price</span>
            <span className="font-bold tabular-nums text-sm text-brand-yellow">
              {formatINR(product.sellingPricePaise)}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Min Stock Alert</span>
            <span className="font-semibold tabular-nums">
              {product.minStockLevel} {product.unit}
            </span>
          </div>
          <div>
            <span className="text-ink-muted block">Est. Margin</span>
            <span className="font-semibold tabular-nums text-status-success">
              {formatINR(marginPaise)} ({marginPct}%)
            </span>
          </div>
        </Card>

        {product.description && (
          <p className="text-xs text-ink-secondary leading-relaxed">{product.description}</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => onAddStock(product)}
          >
            Add Stock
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
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() => exportInventoryToCsv([product])}
          >
            Export Info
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

        {/* Stock Movement History */}
        <div className="pt-3 border-t border-border-subtle space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Recent Stock Movements ({movements.length})
          </h4>
          {loadingMovs ? (
            <Skeleton className="h-24 w-full" />
          ) : movements.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              No stock movements recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle text-xs">
              {movements.slice(0, 15).map((m) => (
                <li key={m.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-primary">{m.type}</p>
                    <p className="text-[11px] text-ink-muted truncate">{m.reason}</p>
                    <p className="text-[10px] text-ink-muted tabular-nums">
                      {formatDateIN(m.createdAt)}
                    </p>
                  </div>
                  <span
                    className={
                      m.quantityDelta >= 0
                        ? 'font-bold tabular-nums text-status-success shrink-0'
                        : 'font-bold tabular-nums text-status-danger shrink-0'
                    }
                  >
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Drawer>
  );
}

