import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Boxes,
  CheckCircle2,
  Download,
  FolderCog,
  IndianRupee,
  Layers,
  PackageX,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { InventoryCategory, Product, StockMovement } from '@/types/inventory';
import {
  confirmExcelImport,
  exportInventoryToCsv,
  listDeletedProducts,
  listProducts,
  listStockMovements,
  previewExcelImport,
  restoreProduct,
  softDeleteProduct,
  type ExcelPreviewRow,
} from './inventoryService';
import { listCategories } from './categoryService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Badge, Card } from '@/components/common/Card';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Modal } from '@/components/common/Modal';
import { useToast } from '@/components/common/Toast';
import { ProductFormModal } from './ProductFormModal';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { CategoriesModal } from './CategoriesModal';
import { ProductDetailDrawer } from './ProductDetailDrawer';
import { ScanStockInModal } from './ScanStockInModal';

type StockStatusFilter = 'all' | 'inStock' | 'lowStock' | 'outOfStock' | 'negative' | 'recycleBin';
type SortKey = 'name' | 'stock' | 'purchase' | 'selling';

export function InventoryPage() {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [deletedProducts, setDeletedProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'products' | 'movements'>('products');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('name');

  // Movement Filters
  const [movSearch, setMovSearch] = useState('');
  const [movTypeFilter, setMovTypeFilter] = useState('all');
  const [movDirFilter, setMovDirFilter] = useState<'all' | 'positive' | 'negative'>('all');
  const [movDateFrom, setMovDateFrom] = useState('');
  const [movDateTo, setMovDateTo] = useState('');

  // Modals & Drawers
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [scanStockOpen, setScanStockOpen] = useState(false);
  const [scanStockProduct, setScanStockProduct] = useState<Product | null>(null);

  // Excel Preview
  const [excelPreview, setExcelPreview] = useState<ExcelPreviewRow[] | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prods, delProds, cats, movs] = await Promise.all([
        listProducts(),
        listDeletedProducts(),
        listCategories(true),
        listStockMovements(),
      ]);
      setProducts(prods);
      setDeletedProducts(delProds);
      setCategories(cats);
      setMovements(movs);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Metrics
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const totalActiveStock = products.reduce(
      (sum, p) => sum + (p.currentStock > 0 ? p.currentStock : 0),
      0,
    );
    const totalValuationPaise = products.reduce(
      (sum, p) => sum + (p.currentStock > 0 ? p.currentStock * p.purchasePricePaise : 0),
      0,
    );
    const lowStock = products.filter(
      (p) => p.currentStock > 0 && p.currentStock <= p.minStockLevel,
    ).length;
    const outOfStock = products.filter((p) => p.currentStock === 0).length;
    const negativeStock = products.filter((p) => p.currentStock < 0).length;
    const activeCategories = categories.filter((c) => !c.isArchived).length;
    return {
      totalProducts,
      totalActiveStock,
      totalValuationPaise,
      lowStock,
      outOfStock,
      negativeStock,
      activeCategories,
    };
  }, [products, categories]);

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (statusFilter === 'recycleBin') return [];
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter === 'inStock' && p.currentStock <= p.minStockLevel) return false;
      if (statusFilter === 'lowStock' && !(p.currentStock > 0 && p.currentStock <= p.minStockLevel))
        return false;
      if (statusFilter === 'outOfStock' && p.currentStock !== 0) return false;
      if (statusFilter === 'negative' && p.currentStock >= 0) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.barcode?.toLowerCase().includes(q) ?? false)
      );
    });

    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'stock':
          return a.currentStock - b.currentStock;
        case 'purchase':
          return b.purchasePricePaise - a.purchasePricePaise;
        case 'selling':
          return b.sellingPricePaise - a.sellingPricePaise;
        default:
          return a.name.localeCompare(b.name);
      }
    });
  }, [products, search, categoryFilter, statusFilter, sortKey]);

  const filteredMovements = useMemo(() => {
    const q = movSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (movTypeFilter !== 'all' && m.type !== movTypeFilter) return false;
      if (movDirFilter === 'positive' && m.quantityDelta <= 0) return false;
      if (movDirFilter === 'negative' && m.quantityDelta >= 0) return false;
      const d = m.createdAt.slice(0, 10);
      if (movDateFrom && d < movDateFrom) return false;
      if (movDateTo && d > movDateTo) return false;

      if (!q) return true;
      const prod = productById.get(m.productId);
      return (
        (m.productName ?? prod?.name ?? '').toLowerCase().includes(q) ||
        (prod?.sku.toLowerCase().includes(q) ?? false) ||
        (prod?.barcode?.toLowerCase().includes(q) ?? false) ||
        m.reason.toLowerCase().includes(q)
      );
    });
  }, [movements, movSearch, movTypeFilter, movDirFilter, movDateFrom, movDateTo, productById]);

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const preview = await previewExcelImport(file);
      setExcelPreview(preview);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to parse Excel file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const renderStockBadge = (p: Product) => {
    if (p.currentStock < 0) return <Badge variant="danger">Negative ({p.currentStock})</Badge>;
    if (p.currentStock === 0) return <Badge variant="danger">Out of Stock</Badge>;
    if (p.currentStock <= p.minStockLevel)
      return <Badge variant="warning">Low ({p.currentStock})</Badge>;
    return <Badge variant="success">In Stock</Badge>;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory Control"
        subtitle="Spare parts, dynamic categories, stock management, and immutable stock ledger."
      />

      {/* Top 7 Overview Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {[
          { label: 'Total Products', value: String(stats.totalProducts), icon: Boxes, tone: 'bg-surface-muted text-ink-primary' },
          { label: 'Active Stock', value: String(stats.totalActiveStock), icon: Layers, tone: 'bg-status-info-bg text-status-info' },
          { label: 'Valuation', value: formatINR(stats.totalValuationPaise), icon: IndianRupee, tone: 'bg-brand-yellow-soft text-brand-yellow' },
          { label: 'Low Stock', value: String(stats.lowStock), icon: AlertTriangle, tone: stats.lowStock > 0 ? 'bg-status-warning-bg text-status-warning' : 'bg-surface-muted text-ink-muted' },
          { label: 'Out of Stock', value: String(stats.outOfStock), icon: PackageX, tone: stats.outOfStock > 0 ? 'bg-status-danger-bg text-status-danger' : 'bg-surface-muted text-ink-muted' },
          { label: 'Negative Alerts', value: String(stats.negativeStock), icon: AlertTriangle, tone: stats.negativeStock > 0 ? 'bg-status-danger-bg text-status-danger' : 'bg-surface-muted text-ink-muted' },
          { label: 'Categories', value: String(stats.activeCategories), icon: FolderCog, tone: 'bg-surface-muted text-ink-primary' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} padding="sm" className="flex items-center gap-2.5">
              <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', item.tone)}>
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-medium text-ink-muted truncate">{item.label}</p>
                <p className="text-sm sm:text-base font-bold tabular-nums text-ink-primary truncate">
                  {item.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Prominent Quick Action Section */}
      <Card padding="sm" className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditingProduct(null);
            setPrefillBarcode(null);
            setProductModalOpen(true);
          }}
        >
          Add Product
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Plus className="w-4 h-4 text-brand-yellow" />}
          onClick={() => {
            setScanStockProduct(null);
            setScanStockOpen(true);
          }}
        >
          Add Stock
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<FolderCog className="w-4 h-4" />}
          onClick={() => setCategoriesOpen(true)}
        >
          Manage Categories
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Upload className="w-4 h-4" />}
          onClick={() => fileInputRef.current?.click()}
        >
          Import Excel
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => void handleExcelFile(e)}
        />
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Download className="w-4 h-4" />}
          onClick={() => exportInventoryToCsv(products)}
        >
          Export CSV
        </Button>
      </Card>

      {/* Primary Tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-card border border-border-subtle w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={cn(
            'px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            activeTab === 'products'
              ? 'bg-brand-yellow text-brand-black shadow-sm'
              : 'text-ink-secondary hover:text-ink-primary',
          )}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('movements')}
          className={cn(
            'px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
            activeTab === 'movements'
              ? 'bg-brand-yellow text-brand-black shadow-sm'
              : 'text-ink-secondary hover:text-ink-primary',
          )}
        >
          Stock Movements ({movements.length})
        </button>
      </div>

      {/* TAB 1: PRODUCTS */}
      {activeTab === 'products' ? (
        <div className="space-y-4">
          <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Input
              placeholder="Search name, SKU, barcode or brand..."
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs sm:text-sm text-ink-primary"
            >
              <option value="all">All Categories</option>
              {categories
                .filter((c) => !c.isArchived)
                .map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StockStatusFilter)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs sm:text-sm text-ink-primary"
            >
              <option value="all">All Active Products</option>
              <option value="inStock">In Stock</option>
              <option value="lowStock">Low Stock Only</option>
              <option value="outOfStock">Out of Stock</option>
              <option value="negative">Negative Stock</option>
              <option value="recycleBin">Recycle Bin ({deletedProducts.length})</option>
            </select>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs sm:text-sm text-ink-primary"
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="stock">Sort: Stock (Low–High)</option>
              <option value="purchase">Sort: Purchase Price</option>
              <option value="selling">Sort: Selling Price</option>
            </select>
          </Card>

          {isLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : statusFilter === 'recycleBin' ? (
            deletedProducts.length === 0 ? (
              <EmptyState
                title="Recycle Bin is empty"
                description="Deleted products appear here and can be restored anytime."
              />
            ) : (
              <Card padding="none" className="divide-y divide-border-subtle">
                {deletedProducts.map((p) => (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm text-ink-primary">{p.name}</p>
                      <p className="text-xs text-ink-muted font-mono">
                        {p.sku} {p.barcode ? `• ${p.barcode}` : ''}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={async () => {
                        await restoreProduct(p.id);
                        showToast(`${p.name} restored.`, 'success');
                        await loadData();
                      }}
                    >
                      Restore
                    </Button>
                  </div>
                ))}
              </Card>
            )
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Add products manually or import from Excel."
              action={
                <Button
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setEditingProduct(null);
                    setPrefillBarcode(null);
                    setProductModalOpen(true);
                  }}
                >
                  Add Product
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto border border-border-subtle rounded-card bg-surface-card shadow-card">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3">Product</th>
                      <th className="px-3 py-3">SKU</th>
                      <th className="px-3 py-3">Barcode</th>
                      <th className="px-3 py-3">Category</th>
                      <th className="px-3 py-3 text-right">Stock</th>
                      <th className="px-3 py-3 text-right">Min</th>
                      <th className="px-3 py-3 text-right">Purchase</th>
                      <th className="px-3 py-3 text-right">Selling</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-xs sm:text-sm">
                    {filteredProducts.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => setDetailProduct(p)}
                        className="cursor-pointer hover:bg-brand-yellow-soft/35 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{p.name}</p>
                          <p className="text-xs text-ink-muted">{p.brand}</p>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-secondary">{p.sku}</td>
                        <td className="px-3 py-3 font-mono text-xs text-ink-muted">
                          {p.barcode ?? '—'}
                        </td>
                        <td className="px-3 py-3 text-xs text-ink-secondary">{p.category}</td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums">
                          {p.currentStock} {p.unit}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                          {p.minStockLevel}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {formatINR(p.purchasePricePaise)}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums">
                          {formatINR(p.sellingPricePaise)}
                        </td>
                        <td className="px-3 py-3">{renderStockBadge(p)}</td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Adjust Stock"
                              onClick={() => setAdjustTarget(p)}
                            >
                              <ArrowUpDown className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Edit"
                              onClick={() => {
                                setEditingProduct(p);
                                setPrefillBarcode(null);
                                setProductModalOpen(true);
                              }}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-status-danger"
                              title="Delete"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Stacked Cards */}
              <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredProducts.map((p) => (
                  <Card
                    key={p.id}
                    padding="sm"
                    onClick={() => setDetailProduct(p)}
                    className="space-y-2.5 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-ink-primary truncate">{p.name}</p>
                        <p className="text-xs text-ink-muted truncate">
                          {p.brand} • {p.category}
                        </p>
                      </div>
                      {renderStockBadge(p)}
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="font-mono text-ink-muted">
                        {p.sku} {p.barcode ? `• ${p.barcode}` : ''}
                      </span>
                      <span className="font-bold tabular-nums text-brand-yellow">
                        {formatINR(p.sellingPricePaise)}
                      </span>
                    </div>
                    <div
                      className="pt-2 border-t border-border-subtle flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-xs font-semibold tabular-nums">
                        Stock: {p.currentStock} {p.unit}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setScanStockProduct(p);
                            setScanStockOpen(true);
                          }}
                        >
                          + Stock
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setAdjustTarget(p)}>
                          Adjust
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        /* TAB 2: STOCK MOVEMENTS */
        <div className="space-y-4">
          <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <Input
              placeholder="Search product, SKU or barcode..."
              leftIcon={<Search className="w-4 h-4" />}
              value={movSearch}
              onChange={(e) => setMovSearch(e.target.value)}
            />
            <select
              value={movTypeFilter}
              onChange={(e) => setMovTypeFilter(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            >
              <option value="all">All Movement Types</option>
              <option value="Purchase">Purchase</option>
              <option value="JobCardDeduct">JobCardDeduct</option>
              <option value="CustomerReturn">CustomerReturn</option>
              <option value="ManualIncrease">ManualIncrease</option>
              <option value="ManualDecrease">ManualDecrease</option>
              <option value="DamagedExpired">DamagedExpired</option>
            </select>
            <select
              value={movDirFilter}
              onChange={(e) =>
                setMovDirFilter(e.target.value as 'all' | 'positive' | 'negative')
              }
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            >
              <option value="all">All Directions</option>
              <option value="positive">Positive (+)</option>
              <option value="negative">Negative (-)</option>
            </select>
            <input
              type="date"
              value={movDateFrom}
              onChange={(e) => setMovDateFrom(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            />
            <input
              type="date"
              value={movDateTo}
              onChange={(e) => setMovDateTo(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            />
          </Card>

          {filteredMovements.length === 0 ? (
            <EmptyState
              title="No stock movements found"
              description="Purchases, Job Card parts deductions, returns, and adjustments appear here."
            />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto border border-border-subtle rounded-card bg-surface-card shadow-card">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-3 py-3">Product</th>
                      <th className="px-3 py-3">Type</th>
                      <th className="px-3 py-3 text-right">Change</th>
                      <th className="px-3 py-3 text-right">Prev</th>
                      <th className="px-3 py-3 text-right">New</th>
                      <th className="px-4 py-3">Reason / Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-xs sm:text-sm">
                    {filteredMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-surface-muted/35">
                        <td className="px-4 py-3 text-xs text-ink-muted tabular-nums">
                          {formatDateIN(m.createdAt)} • {formatTime12h(m.createdAt)}
                        </td>
                        <td className="px-3 py-3 font-medium text-ink-primary">
                          {m.productName ?? m.productId}
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant="neutral">{m.type}</Badge>
                        </td>
                        <td
                          className={cn(
                            'px-3 py-3 text-right font-bold tabular-nums',
                            m.quantityDelta >= 0 ? 'text-status-success' : 'text-status-danger',
                          )}
                        >
                          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                          {m.previousStock ?? '—'}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums font-medium">
                          {m.newStock ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-2.5">
                {filteredMovements.map((m) => (
                  <Card key={m.id} padding="sm" className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{m.type}</Badge>
                      <span
                        className={cn(
                          'text-sm font-bold tabular-nums',
                          m.quantityDelta >= 0 ? 'text-status-success' : 'text-status-danger',
                        )}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-ink-primary">
                      {m.productName ?? m.productId}
                    </p>
                    <p className="text-xs text-ink-muted">{m.reason}</p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {formatDateIN(m.createdAt)} • {formatTime12h(m.createdAt)}
                    </p>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Excel Import Preview Modal */}
      <Modal
        isOpen={Boolean(excelPreview)}
        onClose={() => setExcelPreview(null)}
        title="Excel Import Preview"
        description="Review row validation before importing products."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setExcelPreview(null)}>
              Cancel
            </Button>
            <Button
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              isLoading={importingExcel}
              disabled={!excelPreview?.some((r) => !r.error)}
              onClick={async () => {
                if (!excelPreview) return;
                setImportingExcel(true);
                try {
                  const count = await confirmExcelImport(excelPreview);
                  showToast(`Imported ${count} valid product(s).`, 'success');
                  setExcelPreview(null);
                  await loadData();
                } finally {
                  setImportingExcel(false);
                }
              }}
            >
              Confirm Import ({excelPreview?.filter((r) => !r.error).length ?? 0} Valid)
            </Button>
          </>
        }
      >
        <div className="max-h-80 overflow-y-auto divide-y divide-border-subtle text-xs">
          {excelPreview?.map((row) => (
            <div key={row.rowNumber} className="py-2 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-ink-primary">
                  Row {row.rowNumber}: {row.name || '(Missing Name)'} ({row.sku || 'No SKU'})
                </p>
                <p className="text-ink-muted">
                  {row.category} • Stock: {row.currentStock} • Price:{' '}
                  {formatINR(row.sellingPricePaise)}
                </p>
              </div>
              {row.error ? (
                <Badge variant="danger">{row.error}</Badge>
              ) : (
                <Badge variant="success">Valid</Badge>
              )}
            </div>
          ))}
        </div>
      </Modal>

      <ProductFormModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        editingProduct={editingProduct}
        initialBarcode={prefillBarcode}
        onSaved={() => void loadData()}
      />

      <StockAdjustmentModal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        product={adjustTarget}
        onAdjusted={() => void loadData()}
      />

      <CategoriesModal
        isOpen={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        categories={categories}
        products={products}
        onUpdated={() => void loadData()}
      />

      <ProductDetailDrawer
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onEdit={(p) => {
          setDetailProduct(null);
          setEditingProduct(p);
          setPrefillBarcode(null);
          setProductModalOpen(true);
        }}
        onAdjustStock={(p) => {
          setDetailProduct(null);
          setAdjustTarget(p);
        }}
        onAddStock={(p) => {
          setDetailProduct(null);
          setScanStockProduct(p);
          setScanStockOpen(true);
        }}
        onDelete={(p) => {
          setDetailProduct(null);
          setDeleteTarget(p);
        }}
      />

      <ScanStockInModal
        isOpen={scanStockOpen}
        onClose={() => setScanStockOpen(false)}
        preselectedProduct={scanStockProduct}
        onConfirmed={() => void loadData()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteProduct(deleteTarget.id);
          showToast(`${deleteTarget.name} moved to Recycle Bin.`, 'success');
          setDeleteTarget(null);
          await loadData();
        }}
        title="Move Product to Recycle Bin"
        message={`Move ${deleteTarget?.name ?? ''} to Recycle Bin? Stock movement history and past invoices will be preserved.`}
        confirmLabel="Move to Recycle Bin"
      />
    </div>
  );
}
