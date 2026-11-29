import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import {
  PRODUCT_UNITS,
  type InventoryCategory,
  type Product,
} from '@/types/inventory';
import { formatINR } from '@/utils/format';
import { generateSkuCode } from './inventoryCosting';
import { saveProduct } from './inventoryService';
import { createCategory, listCategories } from './categoryService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

export interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct?: Product | null;
  initialBarcode?: string | null;
  onSaved: (product: Product) => void;
}

export function ProductFormModal({
  isOpen,
  onClose,
  editingProduct,
  initialBarcode,
  onSaved,
}: ProductFormModalProps) {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [purchaseRupees, setPurchaseRupees] = useState('0');
  const [sellingRupees, setSellingRupees] = useState('0');
  const [currentStock, setCurrentStock] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState('5');
  const [unit, setUnit] = useState<string>('Piece');
  const [customUnit, setCustomUnit] = useState('');
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');

  // Inline Create Category
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setShowNewCat(false);
    setNewCatName('');

    void listCategories(false).then((cats) => {
      setCategories(cats);
      if (!editingProduct && cats.length > 0 && !category) {
        setCategory(cats[0].name);
      }
    });

    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setBrand(editingProduct.brand);
      setPurchaseRupees(String(editingProduct.purchasePricePaise / 100));
      setSellingRupees(String(editingProduct.sellingPricePaise / 100));
      setCurrentStock(String(editingProduct.currentStock));
      setMinStockLevel(String(editingProduct.minStockLevel));
      const isKnownUnit = (PRODUCT_UNITS as readonly string[]).includes(editingProduct.unit);
      setUnit(isKnownUnit ? editingProduct.unit : 'Custom');
      setCustomUnit(isKnownUnit ? '' : editingProduct.unit);
      setBarcode(editingProduct.barcode ?? '');
      setDescription(editingProduct.description);
    } else {
      setName('');
      setSku('');
      setBrand('');
      setPurchaseRupees('0');
      setSellingRupees('0');
      setCurrentStock('0');
      setMinStockLevel('5');
      setUnit('Piece');
      setCustomUnit('');
      setBarcode(initialBarcode ?? '');
      setDescription('');
    }
  }, [isOpen, editingProduct, initialBarcode]); // eslint-disable-line react-hooks/exhaustive-deps

  const purchasePaise = Math.round((Number(purchaseRupees) || 0) * 100);
  const sellingPaise = Math.round((Number(sellingRupees) || 0) * 100);
  const marginPaise = sellingPaise - purchasePaise;
  const marginPct = purchasePaise > 0 ? Math.round((marginPaise / purchasePaise) * 100) : 0;

  const handleCreateInlineCategory = async () => {
    if (!newCatName.trim()) return;
    setCreatingCat(true);
    try {
      const created = await createCategory({ name: newCatName });
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCategory(created.name);
      setNewCatName('');
      setShowNewCat(false);
      showToast(`Category "${created.name}" created & selected.`, 'success');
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
      setErrorMsg('Product name is required.');
      return;
    }
    const finalUnit = unit === 'Custom' ? customUnit.trim() || 'Piece' : unit;
    setIsSubmitting(true);
    try {
      const saved = await saveProduct(
        {
          name: name.trim(),
          sku: sku.trim() || generateSkuCode(name),
          category: category || categories[0]?.name || 'Other Spare Parts',
          brand: brand.trim() || 'Generic',
          purchasePricePaise: purchasePaise,
          sellingPricePaise: sellingPaise,
          currentStock: Number(currentStock) || 0,
          minStockLevel: Math.max(0, Number(minStockLevel) || 5),
          unit: finalUnit,
          supplierId: editingProduct?.supplierId ?? null,
          description: description.trim(),
          barcode: barcode.trim() || null,
        },
        editingProduct,
      );
      showToast(editingProduct ? 'Product updated.' : 'Product added to inventory.', 'success');
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions = categories.map((c) => ({ value: c.name, label: c.name }));
  if (category && !categories.some((c) => c.name === category)) {
    categoryOptions.unshift({ value: category, label: category });
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        description="Manage product details, barcode, pricing, and stock alert levels."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" isLoading={isSubmitting}>
              {editingProduct ? 'Save Changes' : 'Add Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-danger-bg text-status-danger text-xs sm:text-sm font-medium border border-status-danger/20">
              {errorMsg}
            </div>
          )}

          {/* Section A: Basic Information */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
              A. Basic Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Product Name"
                placeholder="e.g. Castrol Power1 10W-30 1L"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Brand"
                placeholder="e.g. Castrol, Hero Genuine, Bosch"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <Input
                    label="SKU Code"
                    placeholder="Auto-generated if blank"
                    className="uppercase font-mono"
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  title="Generate SKU"
                  onClick={() => setSku(generateSkuCode(name || 'ITEM'))}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                    Category
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewCat((v) => !v)}
                    className="text-[11px] font-semibold text-brand-yellow hover:underline inline-flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create New Category</span>
                  </button>
                </div>
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  options={categoryOptions}
                />
              </div>
            </div>

            {showNewCat && (
              <div className="p-3 rounded-xl bg-surface-canvas border border-brand-yellow/40 flex flex-col sm:flex-row gap-2 items-end">
                <div className="flex-1 w-full">
                  <Input
                    label="New Category Name"
                    placeholder="e.g. Helmets & Riding Gear"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  size="md"
                  isLoading={creatingCat}
                  onClick={() => void handleCreateInlineCategory()}
                >
                  Save &amp; Select
                </Button>
              </div>
            )}

            <Textarea
              label="Description (Optional)"
              placeholder="Compatibility, grade, or shelf location..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Section B: Barcode */}
          <div className="space-y-3 pt-3 border-t border-border-subtle">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
              B. Barcode (Optional)
            </h4>
            <Input
              label="Barcode"
              placeholder="Enter barcode manually (optional)..."
              className="font-mono"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
            />
          </div>

          {/* Section C: Pricing */}
          <div className="space-y-3 pt-3 border-t border-border-subtle">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
                C. Pricing
              </h4>
              <Badge variant={marginPaise >= 0 ? 'success' : 'danger'}>
                Est. Margin: {formatINR(marginPaise)} ({marginPct}%)
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Purchase Price (₹)"
                type="number"
                min="0"
                step="0.01"
                value={purchaseRupees}
                onChange={(e) => setPurchaseRupees(e.target.value)}
              />
              <Input
                label="Selling Price (₹)"
                type="number"
                min="0"
                step="0.01"
                value={sellingRupees}
                onChange={(e) => setSellingRupees(e.target.value)}
              />
            </div>
          </div>

          {/* Section D: Stock & Unit */}
          <div className="space-y-3 pt-3 border-t border-border-subtle">
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-yellow">
              D. Stock &amp; Unit
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Input
                label="Current Stock"
                type="number"
                step="1"
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
              />
              <Input
                label="Min Stock Level"
                type="number"
                min="0"
                step="1"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
              />
              <Select
                label="Unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                options={PRODUCT_UNITS.map((u) => ({ value: u, label: u }))}
              />
            </div>
            {unit === 'Custom' && (
              <Input
                label="Custom Unit Name"
                placeholder="e.g. Roll, Can, Pack"
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value)}
              />
            )}
          </div>
        </form>
      </Modal>
    </>
  );
}
