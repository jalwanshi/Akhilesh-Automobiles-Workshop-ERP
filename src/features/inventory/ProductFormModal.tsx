import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, ScanLine, Trash2 } from 'lucide-react';
import {
  PRODUCT_UNITS,
  type InventoryCategory,
  type Product,
  type ProductPackagingUnit,
  type ProductStatus,
} from '@/types/inventory';
import { formatINR } from '@/utils/format';
import { generateSkuCode } from './inventoryCosting';
import { saveProduct } from './inventoryService';
import { createCategory, listCategories } from './categoryService';
import { formatMultiUnitBreakdown } from './packagingEngine';
import { BarcodeScannerModal } from './scanner/BarcodeScannerModal';
import type { ParsedProductScanData } from './scanner/barcodeLookupService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';
import { cn } from '@/utils/cn';

type FormTab = 'basic' | 'identifiers' | 'pricing' | 'packaging';

export interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct?: Product | null;
  initialBarcode?: string | null;
  initialScanData?: ParsedProductScanData | null;
  onSaved: (product: Product) => void;
}

export function ProductFormModal({
  isOpen,
  onClose,
  editingProduct,
  initialBarcode,
  initialScanData,
  onSaved,
}: ProductFormModalProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<FormTab>('basic');
  const [categories, setCategories] = useState<InventoryCategory[]>([]);

  // Basic & Vehicle
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [brand, setBrand] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [status, setStatus] = useState<ProductStatus>('Active');
  const [vehicleCompatibility, setVehicleCompatibility] = useState('');
  const [description, setDescription] = useState('');

  // Identification
  const [barcode, setBarcode] = useState('');
  const [additionalBarcodes, setAdditionalBarcodes] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [oemPartNumber, setOemPartNumber] = useState('');
  const [alternatePartNumbers, setAlternatePartNumbers] = useState('');
  const [supplierProductCode, setSupplierProductCode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  // Pricing & GST
  const [purchaseRupees, setPurchaseRupees] = useState('0');
  const [mrpRupees, setMrpRupees] = useState('0');
  const [sellingRupees, setSellingRupees] = useState('0');
  const [wholesaleRupees, setWholesaleRupees] = useState('0');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [gstRatePercent, setGstRatePercent] = useState('18');
  const [taxInclusive, setTaxInclusive] = useState(true);

  // Stock & Packaging
  const [currentStock, setCurrentStock] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState('5');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [idealStockLevel, setIdealStockLevel] = useState('20');
  const [unit, setUnit] = useState<string>('Piece');
  const [customUnit, setCustomUnit] = useState('');
  const [allowFractionalStock, setAllowFractionalStock] = useState(false);
  const [trackBatches, setTrackBatches] = useState(false);
  const [packagingUnits, setPackagingUnits] = useState<ProductPackagingUnit[]>([]);
  const [newPkgUnit, setNewPkgUnit] = useState('Box');
  const [newPkgFactor, setNewPkgFactor] = useState('10');

  // Inline Create Category
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('basic');
    setErrorMsg(null);
    setShowNewCat(false);
    setNewCatName('');

    void listCategories(false).then((cats) => {
      setCategories(cats);
      if (!editingProduct && cats.length > 0 && !category) {
        const matchedCat = initialScanData?.category
          ? cats.find(
              (c) => c.name.toLowerCase() === initialScanData.category!.trim().toLowerCase(),
            )
          : undefined;
        setCategory(matchedCat?.name ?? cats[0].name);
      }
    });

    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setSubcategory(editingProduct.subcategory ?? '');
      setBrand(editingProduct.brand);
      setManufacturer(editingProduct.manufacturer ?? '');
      setStatus(editingProduct.status ?? 'Active');
      setVehicleCompatibility(editingProduct.vehicleCompatibility ?? '');
      setDescription(editingProduct.description);

      setBarcode(editingProduct.barcode ?? '');
      setAdditionalBarcodes((editingProduct.additionalBarcodes ?? []).join(', '));
      setQrCode(editingProduct.qrCode ?? '');
      setPartNumber(editingProduct.partNumber ?? '');
      setOemPartNumber(editingProduct.oemPartNumber ?? '');
      setAlternatePartNumbers((editingProduct.alternatePartNumbers ?? []).join(', '));
      setSupplierProductCode(editingProduct.supplierProductCode ?? '');

      setPurchaseRupees(String(editingProduct.purchasePricePaise / 100));
      setSellingRupees(String(editingProduct.sellingPricePaise / 100));
      setMrpRupees(
        String((editingProduct.mrpPaise ?? editingProduct.sellingPricePaise) / 100),
      );
      setWholesaleRupees(String((editingProduct.wholesalePricePaise ?? 0) / 100));
      setDiscountPercent(String(editingProduct.discountPercent ?? 0));
      setGstRatePercent(String(editingProduct.gstRatePercent ?? 18));
      setTaxInclusive(editingProduct.taxInclusive ?? true);

      setCurrentStock(String(editingProduct.currentStock));
      setMinStockLevel(String(editingProduct.minStockLevel));
      setReorderLevel(String(editingProduct.reorderLevel ?? editingProduct.minStockLevel));
      setIdealStockLevel(String(editingProduct.idealStockLevel ?? editingProduct.minStockLevel * 3));
      const isKnownUnit = (PRODUCT_UNITS as readonly string[]).includes(editingProduct.unit);
      setUnit(isKnownUnit ? editingProduct.unit : 'Custom');
      setCustomUnit(isKnownUnit ? '' : editingProduct.unit);
      setAllowFractionalStock(Boolean(editingProduct.allowFractionalStock));
      setTrackBatches(Boolean(editingProduct.trackBatches));
      setPackagingUnits(editingProduct.packagingUnits ?? []);
    } else if (initialScanData) {
      setName(initialScanData.name ?? '');
      setSku(initialScanData.sku ?? '');
      setSubcategory('');
      setBrand(initialScanData.brand ?? '');
      setManufacturer(initialScanData.brand ?? '');
      setStatus('Active');
      setVehicleCompatibility('');
      setDescription(initialScanData.description ?? '');

      setBarcode(initialScanData.barcode || initialBarcode || '');
      setAdditionalBarcodes('');
      setQrCode('');
      setPartNumber('');
      setOemPartNumber('');
      setAlternatePartNumbers('');
      setSupplierProductCode('');

      setPurchaseRupees(initialScanData.purchasePriceRupees ?? '0');
      setSellingRupees(initialScanData.sellingPriceRupees ?? '0');
      setMrpRupees(initialScanData.sellingPriceRupees ?? '0');
      setWholesaleRupees('0');
      setDiscountPercent('0');
      setGstRatePercent('18');
      setTaxInclusive(true);

      setCurrentStock(initialScanData.currentStock ?? '0');
      setMinStockLevel(initialScanData.minStockLevel ?? '5');
      setReorderLevel(initialScanData.minStockLevel ?? '5');
      setIdealStockLevel('20');
      setUnit('Piece');
      setCustomUnit('');
      setAllowFractionalStock(false);
      setTrackBatches(false);
      setPackagingUnits([]);
    } else {
      setName('');
      setSku('');
      setSubcategory('');
      setBrand('');
      setManufacturer('');
      setStatus('Active');
      setVehicleCompatibility('');
      setDescription('');

      setBarcode(initialBarcode ?? '');
      setAdditionalBarcodes('');
      setQrCode('');
      setPartNumber('');
      setOemPartNumber('');
      setAlternatePartNumbers('');
      setSupplierProductCode('');

      setPurchaseRupees('0');
      setSellingRupees('0');
      setMrpRupees('0');
      setWholesaleRupees('0');
      setDiscountPercent('0');
      setGstRatePercent('18');
      setTaxInclusive(true);

      setCurrentStock('0');
      setMinStockLevel('5');
      setReorderLevel('5');
      setIdealStockLevel('20');
      setUnit('Piece');
      setCustomUnit('');
      setAllowFractionalStock(false);
      setTrackBatches(false);
      setPackagingUnits([]);
    }
  }, [isOpen, editingProduct, initialBarcode, initialScanData]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyScannedFields = (scan: ParsedProductScanData) => {
    if (scan.barcode) setBarcode(scan.barcode);
    if (scan.name && !name) setName(scan.name);
    if (scan.brand && !brand) setBrand(scan.brand);
    if (scan.sku && !sku) setSku(scan.sku.toUpperCase());
    if (scan.sellingPriceRupees && sellingRupees === '0') {
      setSellingRupees(scan.sellingPriceRupees);
      setMrpRupees(scan.sellingPriceRupees);
    }
    if (scan.purchasePriceRupees && purchaseRupees === '0') {
      setPurchaseRupees(scan.purchasePriceRupees);
    }
    showToast(`Captured scanned code: ${scan.barcode}`, 'success');
  };

  const purchasePaise = Math.round((Number(purchaseRupees) || 0) * 100);
  const sellingPaise = Math.round((Number(sellingRupees) || 0) * 100);
  const mrpPaise = Math.round((Number(mrpRupees) || Number(sellingRupees) || 0) * 100);
  const wholesalePaise = Math.round((Number(wholesaleRupees) || 0) * 100);
  const marginPaise = sellingPaise - purchasePaise;
  const marginPct =
    purchasePaise > 0 ? Math.round((marginPaise / purchasePaise) * 100) : 0;

  const finalUnit = unit === 'Custom' ? customUnit.trim() || 'Piece' : unit;

  const handleAddPackagingUnit = () => {
    const uName = newPkgUnit.trim();
    const factor = Number(newPkgFactor);
    if (!uName || !Number.isFinite(factor) || factor <= 1) {
      showToast('Enter a valid packaging unit name and conversion factor > 1.', 'warning');
      return;
    }
    if (
      uName.toLowerCase() === finalUnit.toLowerCase() ||
      packagingUnits.some((p) => p.unitName.toLowerCase() === uName.toLowerCase())
    ) {
      showToast(`Unit "${uName}" is already configured.`, 'warning');
      return;
    }
    setPackagingUnits((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        unitName: uName,
        conversionToBase: factor,
        isDefaultPurchase: prev.length === 0,
        isDefaultSale: false,
      },
    ]);
    setNewPkgUnit('Carton');
    setNewPkgFactor('40');
  };

  const handleCreateInlineCategory = async () => {
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const created = await createCategory({ name: newCatName });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCategory(created.name);
      setNewCatName('');
      setShowNewCat(false);
      showToast(`Category "${created.name}" created.`, 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to create category.', 'error');
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name.trim()) {
      setActiveTab('basic');
      setErrorMsg('Product name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await saveProduct(
        {
          name: name.trim(),
          sku: sku.trim() || generateSkuCode(name),
          category: category || categories[0]?.name || 'Other Spare Parts',
          subcategory: subcategory.trim(),
          brand: brand.trim(),
          manufacturer: manufacturer.trim(),
          status,
          vehicleCompatibility: vehicleCompatibility.trim(),
          purchasePricePaise: purchasePaise,
          sellingPricePaise: sellingPaise,
          mrpPaise,
          wholesalePricePaise: wholesalePaise,
          discountPercent: Number(discountPercent) || 0,
          gstRatePercent: Number(gstRatePercent) || 0,
          taxInclusive,
          currentStock: Number(currentStock) || 0,
          minStockLevel: Math.max(0, Number(minStockLevel) || 0),
          reorderLevel: Math.max(0, Number(reorderLevel) || 0),
          idealStockLevel: Math.max(0, Number(idealStockLevel) || 0),
          unit: finalUnit,
          allowFractionalStock,
          trackBatches,
          packagingUnits,
          supplierId: editingProduct?.supplierId ?? null,
          description: description.trim(),
          barcode: barcode.trim() || null,
          additionalBarcodes: additionalBarcodes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          qrCode: qrCode.trim() || null,
          partNumber: partNumber.trim(),
          oemPartNumber: oemPartNumber.trim(),
          alternatePartNumbers: alternatePartNumbers
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          supplierProductCode: supplierProductCode.trim(),
        },
        editingProduct,
      );
      showToast(
        editingProduct ? `${saved.name} updated.` : `${saved.name} added to inventory!`,
        'success',
      );
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={editingProduct ? `Edit Product — ${editingProduct.name}` : 'Add Product Master'}
        description="Configure basic info, multiple identifiers, pricing/GST, and packaging conversions."
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" isLoading={isSubmitting}>
              {editingProduct ? 'Save Changes' : 'Save Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
              {errorMsg}
            </div>
          )}

          {/* Tab Bar */}
          <div className="flex overflow-x-auto no-scrollbar gap-1 p-1 rounded-xl bg-surface-canvas border border-border-subtle">
            {(
              [
                { key: 'basic', label: '1. Basic & Vehicle' },
                { key: 'identifiers', label: '2. Barcodes & Part #' },
                { key: 'pricing', label: '3. Pricing & GST' },
                { key: 'packaging', label: '4. Stock & Packaging' },
              ] as const
            ).map((tb) => (
              <button
                key={tb.key}
                type="button"
                onClick={() => setActiveTab(tb.key)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all',
                  activeTab === tb.key
                    ? 'bg-brand-yellow text-brand-black shadow-sm'
                    : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/50',
                )}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {activeTab === 'basic' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Product Name"
                  placeholder="e.g. Hero Cylinder STD Kit"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Input
                      label="Internal SKU"
                      placeholder="Auto-generated if empty"
                      className="font-mono"
                      value={sku}
                      onChange={(e) => setSku(e.target.value.toUpperCase())}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSku(generateSkuCode(name || 'PART'))}
                    title="Auto-generate SKU"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Input
                  label="Brand"
                  placeholder="e.g. Hero, Castrol, ASK"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
                <Input
                  label="Manufacturer"
                  placeholder="e.g. Hero MotoCorp"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                />
                <Select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                  options={[
                    { value: 'Active', label: 'Active' },
                    { value: 'Inactive', label: 'Inactive' },
                    { value: 'Archived', label: 'Archived' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                <div className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Select
                      label="Category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      options={categories.map((c) => ({ value: c.name, label: c.name }))}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowNewCat((s) => !s)}
                    title="Create new category"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <Input
                  label="Subcategory (Optional)"
                  placeholder="e.g. 4T Synthetic Oil"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                />
              </div>

              {showNewCat && (
                <div className="p-3 rounded-xl bg-surface-canvas border border-brand-yellow/40 flex gap-2 items-end">
                  <div className="flex-1">
                    <Input
                      label="New Category Name"
                      placeholder="e.g. Helmets & Riding Gear"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    isLoading={creatingCat}
                    onClick={() => void handleCreateInlineCategory()}
                  >
                    Save
                  </Button>
                </div>
              )}

              <Input
                label="Vehicle / Model Compatibility"
                placeholder="e.g. Splendor+, Passion Pro, Activa 6G"
                value={vehicleCompatibility}
                onChange={(e) => setVehicleCompatibility(e.target.value)}
              />

              <Textarea
                label="Description & Shelf Location"
                placeholder="Specifications, grade, or rack/bin number..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          )}

          {activeTab === 'identifiers' && (
            <div className="space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-2 items-end">
                <div className="flex-1 w-full">
                  <Input
                    label="Primary Barcode"
                    placeholder="Scan or enter barcode..."
                    className="font-mono"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  leftIcon={<ScanLine className="w-4 h-4 text-brand-yellow" />}
                  onClick={() => setScannerOpen(true)}
                >
                  Scan Barcode / QR
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Additional Barcodes (comma-separated)"
                  placeholder="Carton barcode, inner box barcode..."
                  className="font-mono"
                  value={additionalBarcodes}
                  onChange={(e) => setAdditionalBarcodes(e.target.value)}
                />
                <Input
                  label="QR Code Value (Optional)"
                  placeholder="Manufacturer QR payload or code..."
                  className="font-mono"
                  value={qrCode}
                  onChange={(e) => setQrCode(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Manufacturer Part Number"
                  placeholder="e.g. 21K130LS"
                  className="font-mono"
                  value={partNumber}
                  onChange={(e) => setPartNumber(e.target.value.toUpperCase())}
                />
                <Input
                  label="OEM Part Number"
                  placeholder="e.g. 12100-KTC-900"
                  className="font-mono"
                  value={oemPartNumber}
                  onChange={(e) => setOemPartNumber(e.target.value.toUpperCase())}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Alternate Part Numbers (comma-separated)"
                  placeholder="Compatible cross-reference numbers..."
                  className="font-mono"
                  value={alternatePartNumbers}
                  onChange={(e) => setAlternatePartNumbers(e.target.value.toUpperCase())}
                />
                <Input
                  label="Supplier Product Code"
                  placeholder="Distributor item code..."
                  className="font-mono"
                  value={supplierProductCode}
                  onChange={(e) => setSupplierProductCode(e.target.value)}
                />
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-secondary">
                  Base Unit Pricing ({finalUnit})
                </span>
                <Badge variant={marginPaise >= 0 ? 'success' : 'danger'}>
                  Est. Margin: {formatINR(marginPaise)} ({marginPct}%)
                </Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <Input
                  label="Purchase Cost (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={purchaseRupees}
                  onChange={(e) => setPurchaseRupees(e.target.value)}
                />
                <Input
                  label="MRP (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={mrpRupees}
                  onChange={(e) => setMrpRupees(e.target.value)}
                />
                <Input
                  label="Selling Price (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={sellingRupees}
                  onChange={(e) => setSellingRupees(e.target.value)}
                />
                <Input
                  label="Wholesale Price (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={wholesaleRupees}
                  onChange={(e) => setWholesaleRupees(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-center">
                <Input
                  label="Default Discount (%)"
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(e.target.value)}
                />
                <Input
                  label="GST Rate (%)"
                  type="number"
                  min="0"
                  max="28"
                  step="1"
                  value={gstRatePercent}
                  onChange={(e) => setGstRatePercent(e.target.value)}
                />
                <label className="flex items-center gap-2 text-xs font-medium text-ink-primary pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={taxInclusive}
                    onChange={(e) => setTaxInclusive(e.target.checked)}
                    className="rounded border-border-strong accent-brand-yellow"
                  />
                  <span>Selling price is GST inclusive</span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'packaging' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Input
                  label="Current Stock"
                  type="number"
                  step={allowFractionalStock ? '0.01' : '1'}
                  value={currentStock}
                  onChange={(e) => setCurrentStock(e.target.value)}
                />
                <Input
                  label="Min Stock"
                  type="number"
                  min="0"
                  value={minStockLevel}
                  onChange={(e) => setMinStockLevel(e.target.value)}
                />
                <Input
                  label="Reorder Level"
                  type="number"
                  min="0"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                />
                <Input
                  label="Ideal Stock"
                  type="number"
                  min="0"
                  value={idealStockLevel}
                  onChange={(e) => setIdealStockLevel(e.target.value)}
                />
                <Select
                  label="Base Unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  options={PRODUCT_UNITS.map((u) => ({ value: u, label: u }))}
                />
              </div>

              {unit === 'Custom' && (
                <Input
                  label="Custom Base Unit Name"
                  placeholder="e.g. Roll, Can, Sheet"
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                />
              )}

              <div className="flex flex-wrap gap-5 text-xs text-ink-secondary">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowFractionalStock}
                    onChange={(e) => setAllowFractionalStock(e.target.checked)}
                    className="rounded border-border-strong accent-brand-yellow"
                  />
                  <span>Allow fractional stock (e.g. 0.5 Litre)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trackBatches}
                    onChange={(e) => setTrackBatches(e.target.checked)}
                    className="rounded border-border-strong accent-brand-yellow"
                  />
                  <span>Enable Batch &amp; Expiry Tracking</span>
                </label>
              </div>

              {/* Packaging Conversion Builder */}
              <div className="p-3.5 rounded-xl bg-surface-canvas border border-border-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-ink-primary">
                      Packaging &amp; Unit Conversions
                    </h4>
                    <p className="text-[11px] text-ink-muted">
                      Define how larger packs convert into Base Units ({finalUnit}).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <Input
                    label="Pack Unit Name"
                    placeholder="e.g. Box, Carton, Set"
                    value={newPkgUnit}
                    onChange={(e) => setNewPkgUnit(e.target.value)}
                  />
                  <Input
                    label={`Equals How Many ${finalUnit}s?`}
                    type="number"
                    min="2"
                    step="1"
                    value={newPkgFactor}
                    onChange={(e) => setNewPkgFactor(e.target.value)}
                  />
                  <Button type="button" variant="outline" onClick={handleAddPackagingUnit}>
                    + Add Packaging Unit
                  </Button>
                </div>

                {packagingUnits.length > 0 && (
                  <div className="divide-y divide-border-subtle border border-border-subtle rounded-lg bg-surface-card">
                    {packagingUnits.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-mono font-semibold text-ink-primary">
                          1 {pkg.unitName} = {pkg.conversionToBase} {finalUnit}s
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1 cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={Boolean(pkg.isDefaultPurchase)}
                              onChange={(e) =>
                                setPackagingUnits((prev) =>
                                  prev.map((x) => ({
                                    ...x,
                                    isDefaultPurchase:
                                      x.id === pkg.id ? e.target.checked : false,
                                  })),
                                )
                              }
                            />
                            Default Purchase
                          </label>
                          <label className="flex items-center gap-1 cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={Boolean(pkg.isDefaultSale)}
                              onChange={(e) =>
                                setPackagingUnits((prev) =>
                                  prev.map((x) => ({
                                    ...x,
                                    isDefaultSale: x.id === pkg.id ? e.target.checked : false,
                                  })),
                                )
                              }
                            />
                            Default Sale
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setPackagingUnits((prev) => prev.filter((x) => x.id !== pkg.id))
                            }
                            className="text-status-danger p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {Number(currentStock) > 0 && packagingUnits.length > 0 && (
                  <div className="text-[11px] text-ink-muted flex flex-wrap items-center gap-1.5">
                    <span>Stock Breakdown:</span>
                    {formatMultiUnitBreakdown(Number(currentStock) || 0, {
                      unit: finalUnit,
                      packagingUnits,
                    }).map((b) => (
                      <Badge key={b} variant="neutral">
                        {b}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </form>
      </Modal>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        allProducts={[]}
        onPickScanData={applyScannedFields}
      />
    </>
  );
}
