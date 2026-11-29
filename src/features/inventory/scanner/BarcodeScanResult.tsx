import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Link2,
  PackagePlus,
  Pencil,
  Plus,
  ScanLine,
  Search,
} from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { Product } from '@/types/inventory';
import type {
  BarcodeLookupResult,
  ParsedProductScanData,
} from './barcodeLookupService';
import { assignBarcodeToProduct } from '../inventoryService';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { useToast } from '@/components/common/Toast';

export interface BarcodeScanResultProps {
  result: BarcodeLookupResult;
  allProducts: Product[];
  onViewProduct: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
  onAddStock: (product: Product) => void;
  onEditProduct: (product: Product) => void;
  onRegisterWithScanData: (scanData: ParsedProductScanData) => void;
  onAssignedBarcode: (updated: Product) => void;
  onScanAnother: () => void;
}

export function BarcodeScanResult({
  result,
  allProducts,
  onViewProduct,
  onAdjustStock,
  onAddStock,
  onEditProduct,
  onRegisterWithScanData,
  onAssignedBarcode,
  onScanAnother,
}: BarcodeScanResultProps) {
  const { showToast } = useToast();
  const [assignMode, setAssignMode] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const assignCandidates = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return allProducts
      .filter(
        (p) =>
          !p.isDeleted &&
          (!q ||
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)),
      )
      .slice(0, 10);
  }, [allProducts, assignSearch]);

  if (result.isUnsupportedQr) {
    return (
      <Card className="space-y-4 border-status-warning/40">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-status-warning shrink-0" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-ink-primary">Unsupported QR / Code Format</h3>
            <p className="text-xs text-ink-muted">
              {result.unsupportedReason ?? 'This QR payload is not a workshop product barcode.'}
            </p>
            <p className="text-[11px] font-mono text-ink-secondary break-all bg-surface-muted/50 p-2 rounded-lg mt-2">
              {result.rawCode}
            </p>
          </div>
        </div>
        <Button onClick={onScanAnother} leftIcon={<ScanLine className="w-4 h-4" />}>
          Scan Another Code
        </Button>
      </Card>
    );
  }

  if (result.product) {
    const p = result.product;
    const isNegative = p.currentStock < 0;
    const isOut = p.currentStock === 0;
    const isLow = p.currentStock > 0 && p.currentStock <= p.minStockLevel;

    return (
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-status-success-bg border border-status-success/25 flex items-center justify-between gap-2 text-xs text-status-success">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Product Matched ({result.normalizedCode})</span>
          </div>
          {result.isOfflineCache && <Badge variant="warning">Offline Cache</Badge>}
        </div>

        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-ink-primary">{p.name}</h3>
              <p className="text-xs text-ink-muted">
                {p.brand} • {p.category} • SKU: <span className="font-mono">{p.sku}</span>
              </p>
            </div>
            <Badge variant={isNegative || isOut ? 'danger' : isLow ? 'warning' : 'success'}>
              {isNegative
                ? `Negative (${p.currentStock})`
                : isOut
                  ? 'Out of Stock'
                  : isLow
                    ? `Low (${p.currentStock} ${p.unit})`
                    : `In Stock (${p.currentStock} ${p.unit})`}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border-subtle text-xs">
            <div>
              <span className="text-ink-muted block">Barcode</span>
              <span className="font-mono font-semibold text-ink-primary">
                {p.barcode ?? '—'}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">Min Stock</span>
              <span className="font-semibold tabular-nums">
                {p.minStockLevel} {p.unit}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">Purchase Price</span>
              <span className="font-semibold tabular-nums">{formatINR(p.purchasePricePaise)}</span>
            </div>
            <div>
              <span className="text-ink-muted block">Selling Price</span>
              <span className="font-bold tabular-nums text-brand-yellow">
                {formatINR(p.sellingPricePaise)}
              </span>
            </div>
          </div>

          {p.description && <p className="text-xs text-ink-secondary">{p.description}</p>}

          <div className="flex flex-wrap gap-2 pt-2 border-t border-border-subtle">
            <Button
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => onAddStock(p)}
            >
              Add Stock
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
              onClick={() => onAdjustStock(p)}
            >
              Adjust Stock
            </Button>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => onEditProduct(p)}
            >
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => onViewProduct(p)}>
              Full Details
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<ScanLine className="w-3.5 h-3.5" />}
              onClick={onScanAnother}
            >
              Scan Another
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 border-brand-yellow/40">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink-primary">Product Not Found</h3>
            {result.isOfflineCache && <Badge variant="warning">Offline Cache</Badge>}
          </div>
          <p className="text-xs text-ink-muted">
            No active product matches{' '}
            <code className="font-mono font-bold text-brand-yellow">{result.normalizedCode}</code>.
            {result.parsedData.name && (
              <span className="block mt-1 text-ink-secondary">
                Detected from QR: <strong>{result.parsedData.name}</strong>
                {result.parsedData.brand ? ` (${result.parsedData.brand})` : ''}
                {result.parsedData.sellingPriceRupees
                  ? ` • MRP ₹${result.parsedData.sellingPriceRupees}`
                  : ''}
              </span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            leftIcon={<PackagePlus className="w-4 h-4" />}
            onClick={() => onRegisterWithScanData(result.parsedData)}
          >
            Register New Product
          </Button>
          <Button
            variant="outline"
            leftIcon={<Link2 className="w-4 h-4" />}
            onClick={() => setAssignMode((v) => !v)}
          >
            Assign to Existing Product
          </Button>
        </div>

        {assignMode && (
          <div className="pt-3 border-t border-border-subtle space-y-2.5">
            <Input
              placeholder="Search existing product by name or SKU..."
              leftIcon={<Search className="w-4 h-4" />}
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
            />
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {assignCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  disabled={assigningId === cand.id}
                  onClick={async () => {
                    setAssigningId(cand.id);
                    try {
                      const updated = await assignBarcodeToProduct(cand, result.normalizedCode);
                      showToast(
                        `Barcode assigned to ${updated.name}.`,
                        'success',
                      );
                      onAssignedBarcode(updated);
                    } catch (err: unknown) {
                      showToast(
                        err instanceof Error ? err.message : 'Unable to assign barcode.',
                        'error',
                      );
                    } finally {
                      setAssigningId(null);
                    }
                  }}
                  className="w-full p-2.5 rounded-xl border border-border-subtle hover:border-brand-yellow flex items-center justify-between text-left text-xs transition-colors"
                >
                  <div>
                    <p className="font-semibold text-ink-primary">{cand.name}</p>
                    <p className="text-ink-muted font-mono">
                      {cand.sku} {cand.barcode ? `• Current: ${cand.barcode}` : ''}
                    </p>
                  </div>
                  <Badge variant="yellow">Assign</Badge>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-border-subtle">
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<ScanLine className="w-3.5 h-3.5" />}
            onClick={onScanAnother}
          >
            Scan Again / Enter Manually
          </Button>
        </div>
      </Card>
    </div>
  );
}

