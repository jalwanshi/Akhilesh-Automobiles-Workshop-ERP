import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { RotateCcw, Search, Trash2 } from 'lucide-react';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { formatDateIN } from '@/utils/format';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { useToast } from '@/components/common/Toast';

type DeletedEntityType = 'customers' | 'bikes' | 'products' | 'services' | 'washingPackages';

interface RecycleItem {
  id: string;
  type: DeletedEntityType;
  typeLabel: string;
  title: string;
  subtitle: string;
  deletedAt: string | null;
}

const PAGE_SIZE = 50;

export function RecycleBinPanel() {
  const { showToast } = useToast();
  const [items, setItems] = useState<RecycleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RecycleItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDeleted = useCallback(async () => {
    setIsLoading(true);
    try {
      const collected: RecycleItem[] = [];
      const [custs, bikes, prods, svcs, pkgs] = await Promise.all([
        db.customers.filter((c) => c.isDeleted).toArray(),
        db.bikes.filter((b) => b.isDeleted).toArray(),
        db.products.filter((p) => p.isDeleted).toArray(),
        db.services.filter((s) => s.isDeleted).toArray(),
        db.washingPackages.filter((w) => w.isDeleted).toArray(),
      ]);

      custs.forEach((c) =>
        collected.push({
          id: c.id,
          type: 'customers',
          typeLabel: 'Customer',
          title: c.name,
          subtitle: c.mobile,
          deletedAt: c.deletedAt,
        }),
      );
      bikes.forEach((b) =>
        collected.push({
          id: b.id,
          type: 'bikes',
          typeLabel: 'Bike',
          title: b.registrationNumber,
          subtitle: `${b.brand} ${b.model}`,
          deletedAt: b.deletedAt,
        }),
      );
      prods.forEach((p) =>
        collected.push({
          id: p.id,
          type: 'products',
          typeLabel: 'Product',
          title: p.name,
          subtitle: `SKU: ${p.sku}`,
          deletedAt: p.deletedAt,
        }),
      );
      svcs.forEach((s) =>
        collected.push({
          id: s.id,
          type: 'services',
          typeLabel: 'Service',
          title: s.name,
          subtitle: s.category,
          deletedAt: s.deletedAt,
        }),
      );
      pkgs.forEach((w) =>
        collected.push({
          id: w.id,
          type: 'washingPackages',
          typeLabel: 'Washing Package',
          title: w.name,
          subtitle: w.description,
          deletedAt: w.deletedAt,
        }),
      );

      collected.sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''));
      setItems(collected);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeleted();
  }, [loadDeleted]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? items
      : items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.subtitle.toLowerCase().includes(q) ||
            i.typeLabel.toLowerCase().includes(q),
        );
    return list.slice(0, PAGE_SIZE);
  }, [items, search]);

  const handleRestore = async (item: RecycleItem) => {
    const now = new Date().toISOString();
    if (firestoreDb) {
      await updateDoc(doc(firestoreDb, item.type, item.id), {
        isDeleted: false,
        deletedAt: null,
        updatedAt: now,
      });
    }
    await db.table(item.type).update(item.id, {
      isDeleted: false,
      deletedAt: null,
      updatedAt: now,
    });
    showToast(`${item.title} restored successfully.`, 'success');
    await loadDeleted();
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // Dependency check to protect financial/operational history
      if (firestoreDb) {
        if (deleteTarget.type === 'customers') {
          const invSnap = await getDocs(
            query(collection(firestoreDb, 'invoices'), where('customerId', '==', deleteTarget.id)),
          );
          if (!invSnap.empty) {
            throw new Error(
              'Cannot permanently delete: Customer has linked invoices. Keep soft-deleted or restore.',
            );
          }
        }
        if (deleteTarget.type === 'bikes') {
          const jcSnap = await getDocs(
            query(collection(firestoreDb, 'jobCards'), where('bikeId', '==', deleteTarget.id)),
          );
          if (!jcSnap.empty) {
            throw new Error('Cannot permanently delete: Bike has Job Card history.');
          }
        }
        if (deleteTarget.type === 'products') {
          const smSnap = await getDocs(
            query(
              collection(firestoreDb, 'stockMovements'),
              where('productId', '==', deleteTarget.id),
            ),
          );
          if (!smSnap.empty) {
            throw new Error('Cannot permanently delete: Product has stock movement history.');
          }
        }
        await deleteDoc(doc(firestoreDb, deleteTarget.type, deleteTarget.id));
      }

      await db.table(deleteTarget.type).delete(deleteTarget.id);
      showToast(`${deleteTarget.title} permanently deleted.`, 'info');
      setDeleteTarget(null);
      await loadDeleted();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cannot delete record.', 'error');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-sm">
          <Input
            placeholder="Search deleted records..."
            leftIcon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="text-xs text-ink-muted">
          Showing up to {PAGE_SIZE} soft-deleted records. Financial records cannot be deleted.
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Recycle Bin is empty"
          description="Soft-deleted customers, bikes, products, and services appear here."
        />
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-border-subtle text-sm">
            {filtered.map((item) => (
              <li key={`${item.type}-${item.id}`} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{item.title}</span>
                    <Badge variant="neutral">{item.typeLabel}</Badge>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {item.subtitle}
                    {item.deletedAt ? ` • Deleted: ${formatDateIN(item.deletedAt)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => void handleRestore(item)}
                  >
                    Restore
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Permanent Delete (Unused Only)"
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 className="w-4 h-4 text-status-danger" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handlePermanentDelete()}
        title="Confirm Permanent Deletion"
        message={`Permanently delete "${deleteTarget?.title ?? ''}"? Records linked to invoices, Job Cards, or stock history are protected and will be blocked.`}
        confirmLabel="Permanently Delete"
        isLoading={deleting}
      />
    </div>
  );
}

