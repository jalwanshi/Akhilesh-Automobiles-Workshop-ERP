import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  Boxes,
  CalendarClock,
  ClipboardCheck,
  Download,
  FolderCog,
  History,
  LayoutDashboard,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  TrendingDown,
  Upload,
} from 'lucide-react';
import { formatDateIN, formatINR, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import type {
  InventoryBatch,
  InventoryCategory,
  InventorySettings,
  Product,
  StockAuditSession,
  StockMovement,
} from '@/types/inventory';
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
import { runInventoryMigrationIfNeeded } from './inventoryMigration';
import {
  DEFAULT_INVENTORY_SETTINGS,
  loadInventorySettings,
} from './inventorySettingsService';
import {
  listInventoryBatches,
  listStockAudits,
} from './inventoryBatchAndAuditService';
import { formatMultiUnitBreakdown } from './packagingEngine';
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
import { PosCounterSaleModal } from './PosCounterSaleModal';
import { BarcodeScannerModal } from './scanner/BarcodeScannerModal';
import {
  BatchesExpiryPanel,
  InventoryOverviewPanel,
  InventorySettingsPanel,
  InventoryValuationReportsPanel,
  LowStockReorderPanel,
  StockAuditsPanel,
  type InventoryTabKey,
} from './InventorySubPanels';

type StockStatusFilter = 'all' | 'inStock' | 'lowStock' | 'outOfStock' | 'negative' | 'recycleBin';
type SortKey = 'name' | 'stock' | 'purchase' | 'selling';

export function InventoryPage() {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [deletedProducts, setDeletedProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [audits, setAudits] = useState<StockAuditSession[]>([]);
  const [settings, setSettings] = useState<InventorySettings>(DEFAULT_INVENTORY_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<InventoryTabKey>('overview');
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
  const [posSaleOpen, setPosSaleOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Excel Preview
  const [excelPreview, setExcelPreview] = useState<ExcelPreviewRow[] | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prods, delProds, cats, movs, batchList, auditList, loadedSettings] =
        await Promise.all([
          listProducts(),
          listDeletedProducts(),
          listCategories(true),
          listStockMovements(),
          listInventoryBatches(),
          listStockAudits(),
          loadInventorySettings(),
        ]);
      await runInventoryMigrationIfNeeded(prods);
      setProducts(prods);
      setDeletedProducts(delProds);
      setCategories(cats);
      setMovements(movs);
      setBatches(batchList);
      setAudits(auditList);
      setSettings(loadedSettings);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
        (p.barcode?.toLowerCase().includes(q) ?? false) ||
        (p.partNumber?.toLowerCase().includes(q) ?? false) ||
        (p.oemPartNumber?.toLowerCase().includes(q) ?? false) ||
        (p.qrCode?.toLowerCase().includes(q) ?? false) ||
        (p.additionalBarcodes?.some((b) => b.toLowerCase().includes(q)) ?? false)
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

  const exportLedgerCsv = () => {
    const header = 'Date,Product,Type,Change,Prev,New,Reason\n';
    const body = filteredMovements
      .map(
        (m) =>
          `"${m.createdAt}","${(m.productName ?? m.productId).replace(/"/g, '""')}",${m.type},${m.quantityDelta},${m.previousStock ?? ''},${m.newStock ?? ''},"${m.reason.replace(/"/g, '""')}"`,
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const navTabs: Array<{ key: InventoryTabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'catalogue', label: `Catalogue (${products.length})`, icon: Boxes },
    { key: 'ledger', label: `Stock Ledger (${movements.length})`, icon: History },
    { key: 'reorder', label: 'Low Stock & Reorder', icon: TrendingDown },
    { key: 'batches', label: 'Batches & Expiry', icon: CalendarClock },
    { key: 'audits', label: 'Stock Audit', icon: ClipboardCheck },
    { key: 'reports', label: 'Valuation & Reports', icon: BarChart3 },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory Control"
        subtitle="Multi-unit spare parts, barcode/QR identifiers, live stock ledger, batch tracking, and physical audits."
      />

      {/* Quick Action Bar */}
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
          Stock Inward
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<ShoppingBag className="w-4 h-4 text-status-success" />}
          onClick={() => setPosSaleOpen(true)}
        >
          POS / Counter Sale
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<QrCode className="w-4 h-4" />}
          onClick={() => setScannerOpen(true)}
        >
          Scan Barcode / QR
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<FolderCog className="w-4 h-4" />}
          onClick={() => setCategoriesOpen(true)}
        >
          Categories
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

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-surface-card border border-border-subtle">
        {navTabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                activeTab === t.key
                  ? 'bg-brand-yellow text-brand-black shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary',
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <InventoryOverviewPanel
          products={products}
          movements={movements}
          batches={batches}
          onNavigateTab={setActiveTab}
          onFilterCatalogue={(status) => {
            setStatusFilter(status);
            setActiveTab('catalogue');
          }}
          onViewProduct={(p) => setDetailProduct(p)}
        />
      )}

      {/* TAB: CATALOGUE */}
      {activeTab === 'catalogue' && (
        <div className="space-y-4">
          <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Input
              placeholder="Search name, SKU, part #, barcode or QR..."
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
              title="No matching parts found"
              description="Try adjusting your search or add a new spare part."
            />
          ) : (
            <div className="overflow-x-auto border border-border-subtle rounded-card bg-surface-card shadow-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="px-4 py-3">Product / Identifiers</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3 text-right">Stock & Packaging</th>
                    <th className="px-3 py-3 text-right">Purchase</th>
                    <th className="px-3 py-3 text-right">Selling / MRP</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-sm">
                  {filteredProducts.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setDetailProduct(p)}
                      className="hover:bg-surface-muted/40 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-primary">{p.name}</p>
                        <p className="text-[11px] font-mono text-ink-muted">
                          {p.sku}
                          {p.partNumber ? ` • Part ${p.partNumber}` : ''}
                          {p.barcode ? ` • ${p.barcode}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary">{p.category}</td>
                      <td className="px-3 py-3 text-right font-mono">
                        <p className="font-bold text-ink-primary">
                          {p.currentStock} {p.unit}
                        </p>
                        {p.packagingUnits && p.packagingUnits.length > 0 && (
                          <p className="text-[11px] text-ink-muted">
                            {formatMultiUnitBreakdown(p.currentStock, p).join(' • ')}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-ink-secondary">
                        {formatINR(p.purchasePricePaise)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        <p className="font-semibold text-ink-primary">
                          {formatINR(p.sellingPricePaise)}
                        </p>
                        {p.mrpPaise && p.mrpPaise !== p.sellingPricePaise && (
                          <p className="text-[11px] text-ink-muted">MRP {formatINR(p.mrpPaise)}</p>
                        )}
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
                            aria-label="Adjust Stock"
                            onClick={() => setAdjustTarget(p)}
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Edit Product"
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
                            aria-label="Delete Product"
                            onClick={() => setDeleteTarget(p)}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-status-danger" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: STOCK LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <Input
              placeholder="Search product, SKU or reason..."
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
              <option value="OpeningStock">OpeningStock</option>
              <option value="Purchase">Purchase</option>
              <option value="PurchaseReturn">PurchaseReturn</option>
              <option value="Sale">Sale (POS)</option>
              <option value="SalesReturn">SalesReturn</option>
              <option value="JobCardDeduct">JobCardDeduct</option>
              <option value="JobCardReversal">JobCardReversal</option>
              <option value="ManualIncrease">ManualIncrease</option>
              <option value="ManualDecrease">ManualDecrease</option>
              <option value="DamagedExpired">DamagedExpired</option>
              <option value="StockTransfer">StockTransfer</option>
              <option value="StockAuditAdjustment">StockAuditAdjustment</option>
            </select>
            <select
              value={movDirFilter}
              onChange={(e) =>
                setMovDirFilter(e.target.value as 'all' | 'positive' | 'negative')
              }
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-xs"
            >
              <option value="all">All Directions</option>
              <option value="positive">Inward (+)</option>
              <option value="negative">Outward (-)</option>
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
            <Button size="sm" variant="outline" leftIcon={<Download className="w-4 h-4" />} onClick={exportLedgerCsv}>
              Export Ledger
            </Button>
          </Card>

          {filteredMovements.length === 0 ? (
            <EmptyState
              title="No stock movements found"
              description="Purchases, POS sales, Job Card deductions, returns, and adjustments appear here."
            />
          ) : (
            <div className="overflow-x-auto border border-border-subtle rounded-card bg-surface-card shadow-card">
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
                          'px-3 py-3 text-right font-mono font-bold tabular-nums',
                          m.quantityDelta >= 0 ? 'text-status-success' : 'text-status-danger',
                        )}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-ink-muted">
                        {m.previousStock ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-medium">
                        {m.newStock ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: LOW STOCK & REORDER */}
      {activeTab === 'reorder' && (
        <LowStockReorderPanel
          products={products}
          onAddStock={(p) => {
            setScanStockProduct(p);
            setScanStockOpen(true);
          }}
        />
      )}

      {/* TAB: BATCHES & EXPIRY */}
      {activeTab === 'batches' && (
        <BatchesExpiryPanel products={products} batches={batches} onReload={loadData} />
      )}

      {/* TAB: STOCK AUDIT */}
      {activeTab === 'audits' && (
        <StockAuditsPanel
          products={products}
          audits={audits}
          settings={settings}
          onReload={loadData}
        />
      )}

      {/* TAB: VALUATION & REPORTS */}
      {activeTab === 'reports' && (
        <InventoryValuationReportsPanel products={products} movements={movements} />
      )}

      {/* TAB: SETTINGS */}
      {activeTab === 'settings' && (
        <InventorySettingsPanel settings={settings} onSaved={setSettings} />
      )}

      {/* Excel Preview Modal */}
      <Modal
        isOpen={Boolean(excelPreview)}
        onClose={() => setExcelPreview(null)}
        title="Excel Inventory Import Preview"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setExcelPreview(null)}>
              Cancel
            </Button>
            <Button
              isLoading={importingExcel}
              onClick={async () => {
                if (!excelPreview) return;
                setImportingExcel(true);
                try {
                  const res = await confirmExcelImport(excelPreview);
                  showToast(`Imported ${res} products from Excel.`, 'success');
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
        onScanBarcode={() => {
          setDetailProduct(null);
          setScannerOpen(true);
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

      <PosCounterSaleModal
        isOpen={posSaleOpen}
        onClose={() => setPosSaleOpen(false)}
        products={products}
        onCompleted={() => void loadData()}
      />

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        allProducts={products}
        onViewProduct={(p) => {
          setScannerOpen(false);
          setDetailProduct(p);
        }}
        onAdjustStock={(p) => {
          setScannerOpen(false);
          setAdjustTarget(p);
        }}
        onAddStock={(p) => {
          setScannerOpen(false);
          setScanStockProduct(p);
          setScanStockOpen(true);
        }}
        onEditProduct={(p) => {
          setScannerOpen(false);
          setEditingProduct(p);
          setPrefillBarcode(null);
          setProductModalOpen(true);
        }}
        onRegisterWithScanData={(scanData) => {
          setScannerOpen(false);
          setEditingProduct(null);
          setPrefillBarcode(scanData.barcode ?? null);
          setProductModalOpen(true);
        }}
        onAssignedBarcode={() => void loadData()}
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
