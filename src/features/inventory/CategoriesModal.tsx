import React, { useMemo, useState } from 'react';
import { Archive, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { InventoryCategory, Product } from '@/types/inventory';
import {
  archiveCategory,
  createCategory,
  deleteCategoryIfUnused,
  normalizeCategoryName,
  restoreCategory,
  updateCategory,
} from './categoryService';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Card';
import { useToast } from '@/components/common/Toast';

export interface CategoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: InventoryCategory[];
  products: Product[];
  onUpdated: () => void;
}

export function CategoriesModal({
  isOpen,
  onClose,
  categories,
  products,
  onUpdated,
}: CategoriesModalProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [editing, setEditing] = useState<InventoryCategory | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const countByCategory = useMemo(() => {
    const map = new Map<string, number>();
    products
      .filter((p) => !p.isDeleted)
      .forEach((p) => {
        const key = normalizeCategoryName(p.category);
        map.set(key, (map.get(key) ?? 0) + 1);
      });
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (!showArchived && c.isArchived) return false;
      if (showArchived && !c.isArchived) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [categories, search, showArchived]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing, { name, description }, products);
        showToast('Category updated.', 'success');
      } else {
        await createCategory({ name, description });
        showToast('Category created.', 'success');
      }
      setEditing(null);
      setName('');
      setDescription('');
      onUpdated();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Inventory Categories"
      description="Create custom categories, edit names, or archive unused categories safely."
      size="lg"
    >
      <div className="space-y-4">
        {/* Add / Edit Category Form */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="p-3.5 rounded-xl bg-surface-canvas border border-border-subtle space-y-3"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-ink-primary">
            {editing ? `Edit Category: ${editing.name}` : 'Add New Category'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Input
              placeholder="Category Name (e.g. Helmet & Riding Gear)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              placeholder="Optional description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            {editing && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setName('');
                  setDescription('');
                }}
              >
                Cancel Edit
              </Button>
            )}
            <Button type="submit" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} isLoading={saving}>
              {editing ? 'Save Category' : 'Add Category'}
            </Button>
          </div>
        </form>

        {/* Search & Active/Archived Toggle */}
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="flex-1">
            <Input
              placeholder="Search categories..."
              leftIcon={<Search className="w-4 h-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={!showArchived ? 'primary' : 'outline'}
              onClick={() => setShowArchived(false)}
            >
              Active
            </Button>
            <Button
              size="sm"
              variant={showArchived ? 'primary' : 'outline'}
              onClick={() => setShowArchived(true)}
            >
              Archived
            </Button>
          </div>
        </div>

        {/* Category List */}
        <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl max-h-72 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No categories found.</p>
          ) : (
            filtered.map((cat) => {
              const count = countByCategory.get(cat.normalizedName) ?? 0;
              return (
                <div
                  key={cat.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink-primary">{cat.name}</span>
                      <Badge variant="neutral">{count} products</Badge>
                    </div>
                    {cat.description && (
                      <p className="text-[11px] text-ink-muted truncate">{cat.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!cat.isArchived ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Edit category"
                          onClick={() => {
                            setEditing(cat);
                            setName(cat.name);
                            setDescription(cat.description);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Archive category"
                          onClick={async () => {
                            await archiveCategory(cat.id);
                            showToast(`${cat.name} archived.`, 'info');
                            onUpdated();
                          }}
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-status-danger"
                          aria-label="Delete category"
                          onClick={async () => {
                            try {
                              await deleteCategoryIfUnused(cat, products);
                              showToast(`${cat.name} deleted.`, 'success');
                              onUpdated();
                            } catch (err: unknown) {
                              showToast(
                                err instanceof Error ? err.message : 'Cannot delete category.',
                                'warning',
                              );
                            }
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        onClick={async () => {
                          await restoreCategory(cat.id);
                          showToast(`${cat.name} restored.`, 'success');
                          onUpdated();
                        }}
                      >
                        Restore
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

