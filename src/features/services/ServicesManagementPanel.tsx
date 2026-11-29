import { useCallback, useEffect, useState } from 'react';
import { Droplets, Pencil, Plus, Power, Trash2, Wrench } from 'lucide-react';
import { formatINR } from '@/utils/format';
import type { WashingPackage, WorkshopService } from '@/types/service';
import {
  deleteUnusedService,
  deleteUnusedWashingPackage,
  ensureInitialServices,
  listWashingPackages,
  toggleServiceActive,
  toggleWashingPackageActive,
} from './catalogService';
import { Card, Badge } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/Toast';
import { ServiceFormModal } from './ServiceFormModal';
import { WashingPackageModal } from './WashingPackageModal';

export function ServicesManagementPanel() {
  const { showToast } = useToast();
  const [services, setServices] = useState<WorkshopService[]>([]);
  const [packages, setPackages] = useState<WashingPackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<WorkshopService | null>(null);
  const [deleteServiceTarget, setDeleteServiceTarget] = useState<WorkshopService | null>(null);

  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<WashingPackage | null>(null);
  const [deletePkgTarget, setDeletePkgTarget] = useState<WashingPackage | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [svcList, pkgList] = await Promise.all([
        ensureInitialServices(),
        listWashingPackages(),
      ]);
      setServices(svcList);
      setPackages(pkgList);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load catalog.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleToggleService = async (svc: WorkshopService) => {
    await toggleServiceActive(svc);
    showToast(`${svc.name} ${svc.isActive ? 'deactivated' : 'activated'}.`, 'info');
    await loadAll();
  };

  const handleDeleteService = async () => {
    if (!deleteServiceTarget) return;
    try {
      await deleteUnusedService(deleteServiceTarget);
      showToast(`${deleteServiceTarget.name} deleted.`, 'info');
      setDeleteServiceTarget(null);
      await loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cannot delete service.', 'error');
      setDeleteServiceTarget(null);
    }
  };

  const handleTogglePackage = async (pkg: WashingPackage) => {
    await toggleWashingPackageActive(pkg);
    showToast(`${pkg.name} ${pkg.isActive ? 'deactivated' : 'activated'}.`, 'info');
    await loadAll();
  };

  const handleDeletePackage = async () => {
    if (!deletePkgTarget) return;
    try {
      await deleteUnusedWashingPackage(deletePkgTarget);
      showToast(`${deletePkgTarget.name} deleted.`, 'info');
      setDeletePkgTarget(null);
      await loadAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cannot delete package.', 'error');
      setDeletePkgTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Services Catalog */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-brand-yellow" />
            <div>
              <h3 className="text-base font-semibold text-ink-primary">
                Workshop Services ({services.length})
              </h3>
              <p className="text-xs text-ink-muted">
                Predefined rates with optional manual price override on Job Cards.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditingService(null);
              setServiceModalOpen(true);
            }}
          >
            Add Service
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="p-3.5 rounded-control border border-border-subtle bg-surface-canvas flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm text-ink-primary truncate">
                    {svc.name}
                  </span>
                  <Badge variant={svc.isActive ? 'success' : 'neutral'}>
                    {svc.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                  {svc.category} • Default: {formatINR(svc.defaultRatePaise)}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  title="Edit"
                  onClick={() => {
                    setEditingService(svc);
                    setServiceModalOpen(true);
                  }}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title={svc.isActive ? 'Deactivate' : 'Activate'}
                  onClick={() => void handleToggleService(svc)}
                >
                  <Power className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Delete unused service"
                  onClick={() => setDeleteServiceTarget(svc)}
                >
                  <Trash2 className="w-4 h-4 text-status-danger" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Washing Packages */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <Droplets className="w-5 h-5 text-brand-yellow" />
            <div>
              <h3 className="text-base font-semibold text-ink-primary">
                Washing Packages ({packages.length})
              </h3>
              <p className="text-xs text-ink-muted">
                Selected inside Job Cards (follows Job Card status; chemical deduction is manual).
              </p>
            </div>
          </div>
          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              setEditingPkg(null);
              setPkgModalOpen(true);
            }}
          >
            Add Package
          </Button>
        </div>

        {packages.length === 0 ? (
          <EmptyState
            icon={<Droplets className="w-5 h-5" />}
            title="No washing packages created yet"
            description="Create washing packages (e.g., Water Wash, Foam Wash) to select them inside Job Cards."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="p-3.5 rounded-control border border-border-subtle bg-surface-canvas flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-ink-primary">{pkg.name}</span>
                    <Badge variant={pkg.isActive ? 'success' : 'neutral'}>
                      {pkg.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">{pkg.description}</p>
                  <p className="text-xs font-semibold text-ink-primary tabular-nums mt-1">
                    Charge: {formatINR(pkg.chargePaise)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingPkg(pkg);
                      setPkgModalOpen(true);
                    }}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleTogglePackage(pkg)}
                  >
                    <Power className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeletePkgTarget(pkg)}
                  >
                    <Trash2 className="w-4 h-4 text-status-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ServiceFormModal
        isOpen={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        editingService={editingService}
        onSaved={() => void loadAll()}
      />

      <WashingPackageModal
        isOpen={pkgModalOpen}
        onClose={() => setPkgModalOpen(false)}
        editingPackage={editingPkg}
        onSaved={() => void loadAll()}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteServiceTarget)}
        onClose={() => setDeleteServiceTarget(null)}
        onConfirm={() => void handleDeleteService()}
        title="Delete Service"
        message={`Delete "${deleteServiceTarget?.name ?? ''}"? Only unused services can be deleted.`}
        confirmLabel="Delete"
      />

      <ConfirmDialog
        isOpen={Boolean(deletePkgTarget)}
        onClose={() => setDeletePkgTarget(null)}
        onConfirm={() => void handleDeletePackage()}
        title="Delete Washing Package"
        message={`Delete "${deletePkgTarget?.name ?? ''}"? Only unused packages can be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}

