import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  IndianRupee,
  Layers,
  PackageCheck,
  PackageX,
  Plus,
  RefreshCw,
  Save,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import type {
  InventoryBatch,
  InventorySettings,
  Product,
  StockAuditItem,
  StockAuditSession,
  StockMovement,
} from '@/types/inventory';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge, Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/Feedback';
import { useToast } from '@/components/common/Toast';
import { formatMultiUnitBreakdown } from './packagingEngine';
import {
  approveAndPostStockAudit,
  classifyBatchExpiry,
  createStockAuditSession,
  saveInventoryBatch,
} from './inventoryBatchAndAuditService';
import { saveInventorySettings } from './inventorySettingsService';

export type InventoryTabKey =
  | 'overview'
  | 'catalogue'
  | 'ledger'
  | 'reorder'
  | 'batches'
  | 'audits'
  | 'reports'
  | 'settings';

function isTodayIso(iso: string, todayYmd: string): boolean {
  return iso.slice(0, 10) === todayYmd;
}

// ---------------------------------------------------------------------------
// 1. INVENTORY OVERVIEW PANEL
// ---------------------------------------------------------------------------
export function InventoryOverviewPanel({
  products,
  movements,
  batches,
  onNavigateTab,
  onFilterCatalogue,
  onViewProduct,
}: {
  products: Product[];
  movements: StockMovement[];
  batches: InventoryBatch[];
  onNavigateTab: (tab: InventoryTabKey) => void;
  onFilterCatalogue: (status: 'all' | 'lowStock' | 'outOfStock') => void;
  onViewProduct: (product: Product) => void;
}) {
  const metrics = useMemo(() => {
    const now = Date.now();
    const todayYmd = new Date(now).toISOString().slice(0, 10);
    const activeProducts = products.filter((p) => (p.status ?? 'Active') === 'Active');
    const totalStockQty = products.reduce((s, p) => s + Math.max(0, p.currentStock), 0);
    const totalPurchaseValPaise = products.reduce(
      (s, p) => s + Math.max(0, p.currentStock) * p.purchasePricePaise,
      0,
    );
    const totalMrpValPaise = products.reduce(
      (s, p) => s + Math.max(0, p.currentStock) * (p.mrpPaise ?? p.sellingPricePaise),
      0,
    );
    const lowStockList = products.filter(
      (p) => p.currentStock > 0 && p.currentStock <= p.minStockLevel,
    );
    const outOfStockList = products.filter((p) => p.currentStock <= 0);

    let todayInward = 0;
    let todayOutward = 0;
    let todayAdjustments = 0;
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const outwardCount30d = new Map<string, number>();

    for (const m of movements) {
      if (isTodayIso(m.createdAt, todayYmd)) {
        if (
          m.quantityDelta > 0 &&
          (m.type === 'Purchase' || m.type === 'OpeningStock' || m.type === 'SalesReturn' || m.type === 'CustomerReturn')
        ) {
          todayInward += m.quantityDelta;
        } else if (m.quantityDelta < 0 && (m.type === 'JobCardDeduct' || m.type === 'Sale')) {
          todayOutward += Math.abs(m.quantityDelta);
        } else {
          todayAdjustments += 1;
        }
      }
      const ts = new Date(m.createdAt).getTime();
      if (!Number.isNaN(ts) && ts >= thirtyDaysAgo && m.quantityDelta < 0) {
        outwardCount30d.set(
          m.productId,
          (outwardCount30d.get(m.productId) ?? 0) + Math.abs(m.quantityDelta),
        );
      }
    }

    const categoryMap = new Map<string, { count: number; stock: number; valuePaise: number }>();
    for (const p of products) {
      const cat = p.category || 'Uncategorized';
      const entry = categoryMap.get(cat) ?? { count: 0, stock: 0, valuePaise: 0 };
      entry.count += 1;
      entry.stock += Math.max(0, p.currentStock);
      entry.valuePaise += Math.max(0, p.currentStock) * p.purchasePricePaise;
      categoryMap.set(cat, entry);
    }
    const categories = Array.from(categoryMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.valuePaise - a.valuePaise);

    const fastMoving = products
      .map((p) => ({ product: p, qtyOut: outwardCount30d.get(p.id) ?? 0 }))
      .filter((x) => x.qtyOut > 0)
      .sort((a, b) => b.qtyOut - a.qtyOut)
      .slice(0, 6);

    const slowMoving = products
      .filter((p) => p.currentStock > 0 && (outwardCount30d.get(p.id) ?? 0) === 0)
      .slice(0, 6);

    const expiringBatches = batches.filter((b) => {
      const status = classifyBatchExpiry(b.expiryDate);
      return b.remainingBase > 0 && (status === 'NearExpiry' || status === 'Expired');
    });

    return {
      totalProducts: products.length,
      activeProducts: activeProducts.length,
      totalStockQty,
      totalPurchaseValPaise,
      totalMrpValPaise,
      lowStockList,
      outOfStockList,
      todayInward,
      todayOutward,
      todayAdjustments,
      categories,
      fastMoving,
      slowMoving,
      expiringBatches,
      recentPurchases: movements.filter((m) => m.type === 'Purchase').slice(0, 5),
      recentSales: movements.filter((m) => m.type === 'Sale').slice(0, 5),
      recentJobCards: movements.filter((m) => m.type === 'JobCardDeduct').slice(0, 5),
    };
  }, [products, movements, batches]);

  const maxCatVal = Math.max(1, ...metrics.categories.map((c) => c.valuePaise));

  return (
    <div className="space-y-4">
      {/* 10 Live KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: 'Total Products',
            value: String(metrics.totalProducts),
            icon: Boxes,
            tone: 'bg-surface-muted text-ink-primary',
            onClick: () => onFilterCatalogue('all'),
          },
          {
            label: 'Active Products',
            value: String(metrics.activeProducts),
            icon: PackageCheck,
            tone: 'bg-status-info-bg text-status-info',
            onClick: () => onFilterCatalogue('all'),
          },
          {
            label: 'Total Stock Qty',
            value: String(metrics.totalStockQty),
            icon: Layers,
            tone: 'bg-surface-muted text-ink-primary',
            onClick: () => onFilterCatalogue('all'),
          },
          {
            label: 'Purchase Value',
            value: formatINR(metrics.totalPurchaseValPaise),
            icon: IndianRupee,
            tone: 'bg-brand-yellow-soft text-brand-yellow',
            onClick: () => onNavigateTab('reports'),
          },
          {
            label: 'MRP Value',
            value: formatINR(metrics.totalMrpValPaise),
            icon: IndianRupee,
            tone: 'bg-status-success-bg text-status-success',
            onClick: () => onNavigateTab('reports'),
          },
          {
            label: 'Low Stock',
            value: String(metrics.lowStockList.length),
            icon: AlertTriangle,
            tone: metrics.lowStockList.length > 0 ? 'bg-status-warning-bg text-status-warning' : 'bg-surface-muted text-ink-muted',
            onClick: () => onFilterCatalogue('lowStock'),
          },
          {
            label: 'Out of Stock',
            value: String(metrics.outOfStockList.length),
            icon: PackageX,
            tone: metrics.outOfStockList.length > 0 ? 'bg-status-danger-bg text-status-danger' : 'bg-surface-muted text-ink-muted',
            onClick: () => onFilterCatalogue('outOfStock'),
          },
          {
            label: "Today's Inward",
            value: `+${metrics.todayInward}`,
            icon: ArrowUpRight,
            tone: 'bg-status-success-bg text-status-success',
            onClick: () => onNavigateTab('ledger'),
          },
          {
            label: "Today's Outward",
            value: `-${metrics.todayOutward}`,
            icon: ArrowDownRight,
            tone: 'bg-status-danger-bg text-status-danger',
            onClick: () => onNavigateTab('ledger'),
          },
          {
            label: "Today's Adjustments",
            value: String(metrics.todayAdjustments),
            icon: RefreshCw,
            tone: 'bg-surface-muted text-ink-primary',
            onClick: () => onNavigateTab('ledger'),
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="text-left rounded-xl border border-line-primary bg-surface-card p-3 hover:border-brand-yellow/60 transition-colors flex items-center gap-2.5"
            >
              <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', kpi.tone)}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-ink-muted truncate">{kpi.label}</p>
                <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-ink-primary truncate">
                  {kpi.value}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Distribution & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-primary">
              Category-wise Inventory Distribution
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-medium text-brand-yellow hover:underline"
            >
              Valuation Report
            </button>
          </div>
          {metrics.categories.length === 0 ? (
            <p className="text-xs text-ink-muted">No inventory products recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {metrics.categories.slice(0, 7).map((c) => {
                const pct = Math.max(4, Math.round((c.valuePaise / maxCatVal) * 100));
                return (
                  <div key={c.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink-primary">
                        {c.name}{' '}
                        <span className="text-ink-muted">
                          ({c.count} items • {c.stock} qty)
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-ink-primary">
                        {formatINR(c.valuePaise)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-yellow"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-primary">Critical Stock Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('reorder')}
              className="text-xs font-medium text-brand-yellow hover:underline"
            >
              Reorder Queue
            </button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {metrics.outOfStockList.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onViewProduct(p)}
                className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg bg-status-danger-bg/50 border border-status-danger/20 hover:border-status-danger/50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-primary truncate">{p.name}</p>
                  <p className="text-[11px] font-mono text-ink-muted">{p.sku}</p>
                </div>
                <Badge variant="danger">OUT ({p.currentStock})</Badge>
              </button>
            ))}
            {metrics.lowStockList.slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onViewProduct(p)}
                className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg bg-status-warning-bg/50 border border-status-warning/20 hover:border-status-warning/50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-primary truncate">{p.name}</p>
                  <p className="text-[11px] font-mono text-ink-muted">
                    {formatMultiUnitBreakdown(p.currentStock, p).join(' • ')}
                  </p>
                </div>
                <Badge variant="warning">LOW ({p.currentStock})</Badge>
              </button>
            ))}
            {metrics.outOfStockList.length === 0 && metrics.lowStockList.length === 0 && (
              <p className="text-xs text-ink-muted">All stock levels are healthy.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Fast / Slow Moving & Expiry Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-status-success" />
            <h3 className="text-sm font-semibold text-ink-primary">Fast Moving (30d)</h3>
          </div>
          {metrics.fastMoving.length === 0 ? (
            <p className="text-xs text-ink-muted">No outward movement in the last 30 days.</p>
          ) : (
            <div className="space-y-1.5">
              {metrics.fastMoving.map(({ product, qtyOut }) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onViewProduct(product)}
                  className="w-full text-left flex items-center justify-between text-xs py-1.5 border-b border-line-secondary last:border-0 hover:text-brand-yellow"
                >
                  <span className="truncate font-medium">{product.name}</span>
                  <span className="font-mono font-semibold text-status-success shrink-0">
                    {qtyOut} {product.unit}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-status-warning" />
            <h3 className="text-sm font-semibold text-ink-primary">Slow / Zero Movement (30d)</h3>
          </div>
          {metrics.slowMoving.length === 0 ? (
            <p className="text-xs text-ink-muted">All stocked items moved in the last 30 days.</p>
          ) : (
            <div className="space-y-1.5">
              {metrics.slowMoving.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => onViewProduct(product)}
                  className="w-full text-left flex items-center justify-between text-xs py-1.5 border-b border-line-secondary last:border-0 hover:text-brand-yellow"
                >
                  <span className="truncate font-medium">{product.name}</span>
                  <span className="font-mono text-ink-muted shrink-0">
                    {product.currentStock} {product.unit}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-status-warning" />
              <h3 className="text-sm font-semibold text-ink-primary">Batch & Expiry Alerts</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('batches')}
              className="text-xs font-medium text-brand-yellow hover:underline"
            >
              Manage
            </button>
          </div>
          {metrics.expiringBatches.length === 0 ? (
            <p className="text-xs text-ink-muted">No expiring or expired batches flagged.</p>
          ) : (
            <div className="space-y-1.5">
              {metrics.expiringBatches.slice(0, 5).map((b) => {
                const status = classifyBatchExpiry(b.expiryDate);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-line-secondary last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink-primary truncate">{b.productName}</p>
                      <p className="text-[11px] font-mono text-ink-muted">Batch {b.batchNumber}</p>
                    </div>
                    <Badge variant={status === 'Expired' ? 'danger' : 'warning'}>
                      {b.expiryDate || status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { title: 'Recent Purchases', rows: metrics.recentPurchases, empty: 'No purchase receipts yet.' },
          { title: 'Recent POS / Counter Sales', rows: metrics.recentSales, empty: 'No POS counter sales yet.' },
          { title: 'Recent Job Card Consumption', rows: metrics.recentJobCards, empty: 'No job card parts deducted yet.' },
        ].map((feed) => (
          <Card key={feed.title} className="space-y-2.5">
            <h3 className="text-sm font-semibold text-ink-primary">{feed.title}</h3>
            {feed.rows.length === 0 ? (
              <p className="text-xs text-ink-muted">{feed.empty}</p>
            ) : (
              <div className="space-y-1.5">
                {feed.rows.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-line-secondary last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink-primary truncate">{m.productName || m.sku || m.productId}</p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {formatDateIN(m.createdAt)} • {m.reason}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'font-mono font-semibold shrink-0',
                        m.quantityDelta >= 0 ? 'text-status-success' : 'text-status-danger',
                      )}
                    >
                      {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. LOW STOCK & REORDER PANEL
// ---------------------------------------------------------------------------
export function LowStockReorderPanel({
  products,
  onAddStock,
}: {
  products: Product[];
  onAddStock: (product: Product) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'out' | 'low' | 'overstock'>('all');

  const rows = useMemo(() => {
    const out = products.filter((p) => p.currentStock <= 0);
    const low = products.filter((p) => p.currentStock > 0 && p.currentStock <= p.minStockLevel);
    const over = products.filter(
      (p) => (p.idealStockLevel ?? 0) > 0 && p.currentStock > (p.idealStockLevel ?? 0),
    );
    if (filter === 'out') return out;
    if (filter === 'low') return low;
    if (filter === 'overstock') return over;
    return [...out, ...low];
  }, [products, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: 'Needs Reorder (Out + Low)' },
          { key: 'out', label: 'Out of Stock' },
          { key: 'low', label: 'Low Stock' },
          { key: 'overstock', label: 'Overstock' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key as typeof filter)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
              filter === item.key
                ? 'bg-brand-yellow text-ink-on-accent border-brand-yellow'
                : 'bg-surface-card text-ink-secondary border-line-primary',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 className="w-7 h-7" />}
            title="No items in this queue"
            description="Stock levels look good for the selected filter."
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-primary bg-surface-muted/50 text-left text-xs font-semibold text-ink-muted">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4 text-right">Current Stock</th>
                <th className="py-2.5 px-4 text-right">Min / Reorder</th>
                <th className="py-2.5 px-4 text-right">Suggested Order</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-secondary">
              {rows.map((p) => {
                const target = p.idealStockLevel ?? p.reorderLevel ?? Math.max(p.minStockLevel * 2, 10);
                const suggestedQty = Math.max(0, target - p.currentStock);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-ink-primary">{p.name}</p>
                      <p className="text-xs font-mono text-ink-muted">{p.sku}</p>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold">
                      <Badge variant={p.currentStock <= 0 ? 'danger' : 'warning'}>
                        {p.currentStock} {p.unit}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-ink-secondary">
                      {p.minStockLevel} / {target}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-brand-yellow">
                      {suggestedQty} {p.unit}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Button size="sm" variant="outline" onClick={() => onAddStock(p)}>
                        Stock Inward
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. BATCH & EXPIRY PANEL
// ---------------------------------------------------------------------------
export function BatchesExpiryPanel({
  products,
  batches,
  onReload,
}: {
  products: Product[];
  batches: InventoryBatch[];
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = products.find((p) => p.id === (productId || products[0]?.id));
    if (!product || !batchNumber.trim()) {
      showToast('Select product and enter batch number', 'error');
      return;
    }
    const qty = Math.max(0, Number(quantity) || 0);
    setSaving(true);
    try {
      await saveInventoryBatch({
        productId: product.id,
        productName: product.name,
        batchNumber: batchNumber.trim(),
        mfgDate: null,
        expiryDate: expiryDate || null,
        purchaseRef: null,
        supplierId: product.supplierId,
        supplierName: '',
        quantityBase: qty,
        remainingBase: qty,
        unitCostPaise: product.purchasePricePaise,
        mrpPaise: product.mrpPaise ?? product.sellingPricePaise,
      });
      setBatchNumber('');
      setExpiryDate('');
      setQuantity('1');
      await onReload();
      showToast('Batch saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save batch', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-ink-secondary mb-1">Product</label>
            <select
              value={productId || products[0]?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full h-10 rounded-lg bg-surface-card border border-line-primary px-3 text-sm text-ink-primary"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Batch / Lot #"
            value={batchNumber}
            onChange={(e) => setBatchNumber(e.target.value)}
            placeholder="BATCH-01"
          />
          <Input
            label="Expiry Date"
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
          />
          <div className="flex gap-2">
            <Input
              label="Qty"
              type="number"
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
            <Button type="submit" isLoading={saving} className="mt-5 shrink-0" leftIcon={<Plus className="w-4 h-4" />}>
              Add
            </Button>
          </div>
        </form>
      </Card>

      {batches.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock className="w-7 h-7" />}
            title="No batches tracked yet"
            description="Track engine oils, coolants, sealants, and expiry-sensitive consumables here."
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-primary bg-surface-muted/50 text-left text-xs font-semibold text-ink-muted">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Batch Number</th>
                <th className="py-2.5 px-4">Expiry Date</th>
                <th className="py-2.5 px-4 text-right">Remaining Qty</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-secondary">
              {batches.map((b) => {
                const status = classifyBatchExpiry(b.expiryDate);
                return (
                  <tr key={b.id}>
                    <td className="py-2.5 px-4 font-medium text-ink-primary">{b.productName}</td>
                    <td className="py-2.5 px-4 font-mono text-xs">{b.batchNumber}</td>
                    <td className="py-2.5 px-4 font-mono text-xs">{b.expiryDate || 'No expiry'}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold">{b.remainingBase}</td>
                    <td className="py-2.5 px-4">
                      <Badge
                        variant={
                          status === 'Expired'
                            ? 'danger'
                            : status === 'NearExpiry'
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {status}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. STOCK AUDIT PANEL
// ---------------------------------------------------------------------------
export function StockAuditsPanel({
  products,
  audits,
  settings,
  onReload,
}: {
  products: Product[];
  audits: StockAuditSession[];
  settings: InventorySettings;
  onReload: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState(`Cycle Count ${new Date().toLocaleDateString('en-IN')}`);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [postingId, setPostingId] = useState<string | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const items: StockAuditItem[] = products.slice(0, 50).map((p) => {
        const raw = counts[p.id];
        const counted = raw !== undefined && raw !== '' ? Math.max(0, Number(raw) || 0) : p.currentStock;
        const diff = counted - p.currentStock;
        return {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          unit: p.unit,
          systemStock: p.currentStock,
          countedStock: counted,
          difference: diff,
          unitCostPaise: p.purchasePricePaise,
          reason: diff === 0 ? 'Matched' : 'Physical count variance',
        };
      });
      await createStockAuditSession({
        title: title.trim() || 'Stock Audit',
        scopeType: 'All',
        categoryFilter: 'All',
        items,
        requiresApproval: settings.requireAuditApproval,
        notes: '',
      });
      await onReload();
      showToast('Audit session saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create audit', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleApprove = async (session: StockAuditSession) => {
    setPostingId(session.id);
    try {
      await approveAndPostStockAudit(session);
      await onReload();
      showToast('Audit approved & stock variances posted to ledger', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to approve audit', 'error');
    } finally {
      setPostingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-full sm:w-80">
            <Input
              label="New Stock Audit Session Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <Button
            onClick={() => void handleCreate()}
            isLoading={creating}
            leftIcon={<ClipboardCheck className="w-4 h-4" />}
          >
            Save Physical Count
          </Button>
        </div>

        <div className="max-h-72 overflow-y-auto border border-line-primary rounded-lg">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-muted text-ink-muted">
              <tr>
                <th className="py-2 px-3 text-left">Product</th>
                <th className="py-2 px-3 text-right">System</th>
                <th className="py-2 px-3 text-right">Physical Count</th>
                <th className="py-2 px-3 text-right">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-secondary">
              {products.slice(0, 50).map((p) => {
                const raw = counts[p.id];
                const counted = raw !== undefined && raw !== '' ? Number(raw) : p.currentStock;
                const diff = counted - p.currentStock;
                return (
                  <tr key={p.id}>
                    <td className="py-1.5 px-3">
                      <span className="font-medium text-ink-primary">{p.name}</span>
                      <span className="ml-2 font-mono text-ink-muted">{p.sku}</span>
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono">{p.currentStock}</td>
                    <td className="py-1.5 px-3 text-right">
                      <input
                        type="number"
                        min="0"
                        value={raw ?? String(p.currentStock)}
                        onChange={(e) =>
                          setCounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-20 text-right font-mono rounded border border-line-primary bg-surface-card px-2 py-1"
                      />
                    </td>
                    <td
                      className={cn(
                        'py-1.5 px-3 text-right font-mono font-semibold',
                        diff === 0 ? 'text-ink-muted' : diff > 0 ? 'text-status-success' : 'text-status-danger',
                      )}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-ink-primary">Audit History</h3>
        {audits.length === 0 ? (
          <Card>
            <p className="text-xs text-ink-muted">No stock audit sessions recorded yet.</p>
          </Card>
        ) : (
          audits.map((a) => {
            const varianceValuePaise = a.items.reduce(
              (s, item) => s + item.difference * item.unitCostPaise,
              0,
            );
            return (
              <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink-primary">{a.title}</p>
                    <Badge variant={a.status === 'Approved' ? 'success' : 'warning'}>
                      {a.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {formatDateIN(a.createdAt)} {formatTime12h(a.createdAt)} •{' '}
                    {a.items.filter((i) => i.difference !== 0).length} variance items • Net value impact:{' '}
                    <span className="font-mono font-semibold">{formatINR(varianceValuePaise)}</span>
                  </p>
                </div>
                {a.status !== 'Approved' && (
                  <Button
                    size="sm"
                    isLoading={postingId === a.id}
                    onClick={() => void handleApprove(a)}
                  >
                    Approve & Post Adjustments
                  </Button>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. VALUATION & REPORTS PANEL
// ---------------------------------------------------------------------------
export function InventoryValuationReportsPanel({
  products,
  movements,
}: {
  products: Product[];
  movements: StockMovement[];
}) {
  const valuation = useMemo(() => {
    const purchaseTotal = products.reduce(
      (s, p) => s + Math.max(0, p.currentStock) * p.purchasePricePaise,
      0,
    );
    const sellingTotal = products.reduce(
      (s, p) => s + Math.max(0, p.currentStock) * p.sellingPricePaise,
      0,
    );
    const mrpTotal = products.reduce(
      (s, p) => s + Math.max(0, p.currentStock) * (p.mrpPaise ?? p.sellingPricePaise),
      0,
    );
    const damagedMovements = movements.filter((m) => m.type === 'DamagedExpired');

    const byCategory = new Map<
      string,
      { items: number; qty: number; purchasePaise: number; mrpPaise: number }
    >();
    for (const p of products) {
      const cat = p.category || 'Uncategorized';
      const entry = byCategory.get(cat) ?? { items: 0, qty: 0, purchasePaise: 0, mrpPaise: 0 };
      entry.items += 1;
      entry.qty += Math.max(0, p.currentStock);
      entry.purchasePaise += Math.max(0, p.currentStock) * p.purchasePricePaise;
      entry.mrpPaise += Math.max(0, p.currentStock) * (p.mrpPaise ?? p.sellingPricePaise);
      byCategory.set(cat, entry);
    }

    return {
      purchaseTotal,
      sellingTotal,
      mrpTotal,
      potentialMargin: sellingTotal - purchaseTotal,
      damagedCount: damagedMovements.length,
      categories: Array.from(byCategory.entries()).map(([name, val]) => ({ name, ...val })),
    };
  }, [products, movements]);

  const exportValuationCsv = () => {
    const header = 'Category,Products,Stock Qty,Purchase Value (INR),MRP Value (INR)\n';
    const body = valuation.categories
      .map(
        (c) =>
          `"${c.name}",${c.items},${c.qty},${(c.purchasePaise / 100).toFixed(2)},${(c.mrpPaise / 100).toFixed(2)}`,
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inventory-valuation-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="sm">
          <p className="text-xs text-ink-muted">Purchase Cost Valuation</p>
          <p className="text-lg font-bold font-mono text-ink-primary mt-1">
            {formatINR(valuation.purchaseTotal)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-ink-muted">Selling Value</p>
          <p className="text-lg font-bold font-mono text-brand-yellow mt-1">
            {formatINR(valuation.sellingTotal)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-ink-muted">MRP Valuation</p>
          <p className="text-lg font-bold font-mono text-ink-primary mt-1">
            {formatINR(valuation.mrpTotal)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-xs text-ink-muted">Estimated Gross Margin</p>
          <p className="text-lg font-bold font-mono text-status-success mt-1">
            {formatINR(valuation.potentialMargin)}
          </p>
        </Card>
      </div>

      <Card padding="none">
        <div className="flex items-center justify-between p-4 border-b border-line-primary">
          <div>
            <h3 className="text-sm font-semibold text-ink-primary">
              Category Valuation Breakdown
            </h3>
            <p className="text-xs text-ink-muted">
              Damaged / Expired ledger entries recorded: {valuation.damagedCount}
            </p>
          </div>
          <Button size="sm" variant="outline" leftIcon={<Download className="w-4 h-4" />} onClick={exportValuationCsv}>
            Export CSV
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-primary bg-surface-muted/50 text-left text-xs font-semibold text-ink-muted">
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">SKUs</th>
                <th className="py-2.5 px-4 text-right">Stock Qty</th>
                <th className="py-2.5 px-4 text-right">Purchase Value</th>
                <th className="py-2.5 px-4 text-right">MRP Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-secondary">
              {valuation.categories.map((c) => (
                <tr key={c.name}>
                  <td className="py-2.5 px-4 font-medium text-ink-primary">{c.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{c.items}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{c.qty}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold">
                    {formatINR(c.purchasePaise)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono">
                    {formatINR(c.mrpPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. INVENTORY SETTINGS PANEL
// ---------------------------------------------------------------------------
export function InventorySettingsPanel({
  settings,
  onSaved,
}: {
  settings: InventorySettings;
  onSaved: (next: InventorySettings) => void;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState<InventorySettings>(settings);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveInventorySettings(form);
      onSaved(saved);
      showToast('Inventory settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <form onSubmit={handleSave} className="space-y-4 max-w-2xl">
        <h3 className="text-base font-semibold text-ink-primary">Inventory Rules & Controls</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Default Minimum Stock Level"
            type="number"
            min="0"
            value={String(form.defaultMinStockLevel)}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                defaultMinStockLevel: Math.max(0, Number(e.target.value) || 0),
              }))
            }
          />
          <Input
            label="Default GST Rate (%)"
            type="number"
            min="0"
            value={String(form.defaultGstRatePercent)}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                defaultGstRatePercent: Math.max(0, Number(e.target.value) || 0),
              }))
            }
          />
        </div>

        <div className="space-y-2.5 pt-2">
          {[
            {
              key: 'allowNegativeStock' as const,
              label: 'Allow negative stock balances on outward deductions',
            },
            {
              key: 'requireAuditApproval' as const,
              label: 'Require explicit approval before posting stock audit variances',
            },
            {
              key: 'requireAdjustmentApproval' as const,
              label: 'Require approval flag on manual stock adjustments',
            },
            {
              key: 'enableBatchTracking' as const,
              label: 'Enable Batch & Expiry tracking for oils & consumables',
            },
          ].map((opt) => (
            <label key={opt.key} className="flex items-center gap-2.5 text-sm text-ink-primary cursor-pointer">
              <input
                type="checkbox"
                checked={form[opt.key]}
                onChange={(e) => setForm((prev) => ({ ...prev, [opt.key]: e.target.checked }))}
                className="rounded border-line-primary"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <Button type="submit" isLoading={saving} leftIcon={<Save className="w-4 h-4" />}>
          Save Settings
        </Button>
      </form>
    </Card>
  );
}
