import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { db, type SyncConflictRecord } from '@/lib/dexie';
import { formatDateIN, formatTime12h } from '@/utils/format';
import { resolveConflict, safeClearLocalCache } from './syncEngine';
import { useSync } from './SyncContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/Toast';

export function SyncCenterPage() {
  const { showToast } = useToast();
  const { isOnline, isSyncing, pendingCount, conflictCount, lastSyncedAt, triggerSync } =
    useSync();

  const outboxItems = useLiveQuery(() => db.syncOutbox.toArray(), [], []);
  const conflicts = useLiveQuery(
    () => db.syncConflicts.filter((c) => !c.resolved).toArray(),
    [],
    [],
  );

  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const handleResolve = async (
    conflict: SyncConflictRecord,
    choice: 'keepServer' | 'keepLocal',
  ) => {
    try {
      await resolveConflict(conflict, choice);
      showToast(
        choice === 'keepServer'
          ? 'Cloud version preserved.'
          : 'Local version applied to cloud.',
        'success',
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to resolve conflict.', 'error');
    }
  };

  const handleClearCache = async () => {
    setClearing(true);
    try {
      await safeClearLocalCache();
      showToast('Local cache cleared safely.', 'info');
      setClearConfirmOpen(false);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cannot clear cache.', 'error');
      setClearConfirmOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offline Sync & Conflict Center"
        subtitle={`Last successful sync: ${lastSyncedAt ? `${formatDateIN(lastSyncedAt)} ${formatTime12h(lastSyncedAt)}` : 'Not synced yet'}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Trash2 className="w-4 h-4 text-status-danger" />}
              onClick={() => setClearConfirmOpen(true)}
            >
              Clear Local Cache
            </Button>
            <Button
              size="sm"
              disabled={!isOnline || isSyncing}
              isLoading={isSyncing}
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void triggerSync()}
            >
              Sync Now
            </Button>
          </div>
        }
      />

      {/* Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="flex items-center gap-3">
          {isOnline ? (
            <Wifi className="w-6 h-6 text-status-success" />
          ) : (
            <WifiOff className="w-6 h-6 text-status-warning" />
          )}
          <div>
            <p className="text-xs text-ink-muted">Connection</p>
            <p className="font-bold">{isOnline ? 'Online' : 'Offline (Cached Mode)'}</p>
          </div>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Pending Operations</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{pendingCount}</p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Unresolved Conflicts</p>
          <p
            className={
              conflictCount > 0
                ? 'text-xl font-bold text-status-danger tabular-nums mt-0.5'
                : 'text-xl font-bold text-status-success tabular-nums mt-0.5'
            }
          >
            {conflictCount}
          </p>
        </Card>
      </div>

      {/* Conflicts Section */}
      {conflicts.length > 0 && (
        <Card className="space-y-4 border-status-danger">
          <div className="flex items-center gap-2 text-status-danger">
            <AlertTriangle className="w-5 h-5" />
            <h3 className="text-sm font-bold">
              Multi-Device Sync Conflicts Requiring Owner Review ({conflicts.length})
            </h3>
          </div>

          <div className="space-y-4">
            {conflicts.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-control border border-border-subtle bg-surface-canvas space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <span className="font-bold uppercase">
                    {c.collection} • {c.documentId}
                  </span>
                  <span className="text-ink-muted">
                    Device: {c.deviceId} • {formatDateIN(c.detectedAt)}
                  </span>
                </div>
                {c.conflictReason && (
                  <p className="text-xs text-status-danger font-medium">{c.conflictReason}</p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded bg-surface-card border border-border-subtle overflow-x-auto">
                    <p className="font-bold mb-1">Cloud Version</p>
                    <pre className="whitespace-pre-wrap font-mono text-[11px]">
                      {JSON.stringify(c.serverData, null, 2)}
                    </pre>
                  </div>
                  <div className="p-3 rounded bg-surface-card border border-border-subtle overflow-x-auto">
                    <p className="font-bold mb-1">Local Device Version</p>
                    <pre className="whitespace-pre-wrap font-mono text-[11px]">
                      {JSON.stringify(c.localData, null, 2)}
                    </pre>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!isOnline}
                    onClick={() => void handleResolve(c, 'keepServer')}
                  >
                    Keep Cloud Version
                  </Button>
                  <Button
                    size="sm"
                    disabled={!isOnline}
                    onClick={() => void handleResolve(c, 'keepLocal')}
                  >
                    Apply Local Version
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Pending Outbox Queue */}
      <Card className="space-y-3">
        <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
          Pending Sync Outbox ({outboxItems.length})
        </h3>
        {outboxItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-muted flex flex-col items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-status-success" />
            <span>All local changes are synchronized with Cloud Firestore.</span>
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle text-sm">
            {outboxItems.map((op) => (
              <li key={op.operationId} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    {op.entityType} ({op.action})
                  </p>
                  <p className="text-xs text-ink-muted">
                    ID: {op.documentId.slice(0, 8)} • Retries: {op.retryCount}
                    {op.errorMessage ? ` • ${op.errorMessage}` : ''}
                  </p>
                </div>
                <Badge variant={op.status === 'conflict' || op.status === 'failed' ? 'danger' : 'yellow'}>
                  {op.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => void handleClearCache()}
        title="Clear Local Cached Data"
        message="This clears locally cached records. Unsynchronized pending operations and unresolved conflicts are strictly protected and will block clearing if any exist."
        confirmLabel="Clear Cache"
        isLoading={clearing}
      />
    </div>
  );
}

