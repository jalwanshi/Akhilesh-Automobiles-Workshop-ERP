import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatDateIN, formatTime12h } from '@/utils/format';
import {
  authorizeGoogleDrive,
  cleanupExpiredDriveBackups,
  downloadDriveBackup,
  hasDriveToken,
  isGoogleDriveConfigured,
  listDriveBackups,
  uploadBackupToDrive,
  type DriveBackupFile,
} from '@/lib/googleDrive';
import {
  createFullBackupPayload,
  executeRestore,
  getBackupStatusMeta,
  recordBackupFailure,
  recordBackupSuccess,
  triggerJsonDownload,
  validateBackupJson,
  type BackupPayload,
  type BackupStatusMeta,
} from './backupService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { Input } from '@/components/common/Input';
import { useToast } from '@/components/common/Toast';

export function BackupsPage() {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusMeta, setStatusMeta] = useState<BackupStatusMeta | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveConnected, setDriveConnected] = useState(hasDriveToken());
  const [isBackingUp, setIsBackingUp] = useState(false);

  // Restore Confirmation State
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [confirmText, setConfirmText] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);

  const driveConfigured = isGoogleDriveConfigured();

  const refreshMeta = useCallback(async () => {
    setStatusMeta(await getBackupStatusMeta());
    if (hasDriveToken()) {
      try {
        setDriveFiles(await listDriveBackups());
      } catch {
        // Ignore listing errors if token expired
      }
    }
  }, []);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  const handleManualJsonBackup = async () => {
    setIsBackingUp(true);
    try {
      const { jsonString, totalRecords } = await createFullBackupPayload();
      const filename = `aa-erp-backup-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      triggerJsonDownload(filename, jsonString);
      await recordBackupSuccess('Local JSON', new Blob([jsonString]).size, totalRecords);
      showToast(`JSON backup downloaded (${totalRecords} records).`, 'success');
      await refreshMeta();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Manual JSON backup failed.';
      await recordBackupFailure(msg);
      showToast(msg, 'error');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleDriveAuthorize = async () => {
    try {
      await authorizeGoogleDrive();
      setDriveConnected(true);
      showToast('Google Drive authorized.', 'success');
      await refreshMeta();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Google Drive auth failed.', 'error');
    }
  };

  const handleDriveBackup = async () => {
    setIsBackingUp(true);
    try {
      const { jsonString, totalRecords } = await createFullBackupPayload();
      const filename = `aa-erp-backup-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      const uploaded = await uploadBackupToDrive(filename, jsonString);
      await recordBackupSuccess('Google Drive', uploaded.sizeBytes, totalRecords);
      showToast(`Google Drive backup confirmed (${uploaded.name}).`, 'success');
      await refreshMeta();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Drive backup failed.';
      await recordBackupFailure(msg);
      showToast(msg, 'error');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRetentionCleanup = async () => {
    try {
      const deleted = await cleanupExpiredDriveBackups();
      showToast(`90-day cleanup complete: ${deleted} expired backup(s) removed.`, 'info');
      await refreshMeta();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Cleanup failed.', 'error');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validated = await validateBackupJson(text);
      setPendingRestore(validated);
      setConfirmText('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Invalid backup file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleDriveRestoreClick = async (fileId: string) => {
    try {
      const text = await downloadDriveBackup(fileId);
      const validated = await validateBackupJson(text);
      setPendingRestore(validated);
      setConfirmText('');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to load Drive backup.', 'error');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    if (restoreMode === 'replace' && confirmText !== 'RESTORE') {
      showToast('Type RESTORE to confirm full replace restore.', 'warning');
      return;
    }
    setIsRestoring(true);
    try {
      const res = await executeRestore(pendingRestore, restoreMode);
      showToast(
        `Restore complete: ${res.writtenCount} records written, ${res.skippedImmutableCount} immutable financial records preserved.`,
        'success',
      );
      setPendingRestore(null);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Backup & Restore"
        subtitle="Google Drive cloud backup, manual JSON export, and validated disaster recovery"
        actions={
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => void handleFileSelected(e)}
            />
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Upload className="w-4 h-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Restore from JSON
            </Button>
            <Button
              size="sm"
              isLoading={isBackingUp}
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => void handleManualJsonBackup()}
            >
              Download JSON Backup
            </Button>
          </div>
        }
      />

      {/* Free-Tier Honest Disclosure */}
      <div className="p-3.5 rounded-card bg-status-info-bg text-status-info text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Free-Tier Architecture Note:</strong> On a ₹0 serverless stack (no paid Cloud
          Functions or cron servers), unattended 24/7 background backups when the browser is closed
          are not supported. Use 1-click Google Drive / JSON backups daily and run the 90-day
          retention cleanup below.
        </span>
      </div>

      {/* Backup Status Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-ink-muted">Last Successful Backup</p>
          <p className="font-bold text-sm mt-1">
            {statusMeta?.lastSuccessAt
              ? `${formatDateIN(statusMeta.lastSuccessAt)} ${formatTime12h(statusMeta.lastSuccessAt)}`
              : 'Never'}
          </p>
          {statusMeta?.lastDestination && (
            <Badge variant="success" className="mt-1.5">
              {statusMeta.lastDestination}
            </Badge>
          )}
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Backup Size &amp; Records</p>
          <p className="font-bold text-sm tabular-nums mt-1">
            {statusMeta?.lastTotalRecords ?? 0} records (
            {Math.round((statusMeta?.lastSizeBytes ?? 0) / 1024)} KB)
          </p>
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Last Failed Attempt</p>
          <p className="font-bold text-sm text-status-danger mt-1">
            {statusMeta?.lastFailedAt ? formatDateIN(statusMeta.lastFailedAt) : 'None'}
          </p>
          {statusMeta?.lastError && (
            <p className="text-[11px] text-ink-muted truncate mt-1">{statusMeta.lastError}</p>
          )}
        </Card>
        <Card>
          <p className="text-xs text-ink-muted">Retention Policy</p>
          <p className="font-bold text-sm mt-1">90 Days (Min 3 kept)</p>
        </Card>
      </div>

      {/* Google Drive Integration */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-brand-yellow" />
            <div>
              <h3 className="text-base font-semibold">Google Drive Cloud Backup</h3>
              <p className="text-xs text-ink-muted">
                Scope: <code className="font-mono">drive.file</code> (accesses only ERP backup
                files).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!driveConnected ? (
              <Button
                size="sm"
                disabled={!driveConfigured}
                onClick={() => void handleDriveAuthorize()}
              >
                Authorize Google Drive
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Trash2 className="w-4 h-4" />}
                  onClick={() => void handleRetentionCleanup()}
                >
                  Run 90-Day Cleanup
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<RefreshCw className="w-4 h-4" />}
                  onClick={() => void refreshMeta()}
                >
                  Refresh
                </Button>
                <Button
                  size="sm"
                  isLoading={isBackingUp}
                  leftIcon={<HardDrive className="w-4 h-4" />}
                  onClick={() => void handleDriveBackup()}
                >
                  Backup to Drive Now
                </Button>
              </>
            )}
          </div>
        </div>

        {!driveConfigured && (
          <p className="text-xs text-status-warning">
            Set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in{' '}
            <code className="font-mono">.env.local</code> to enable Google Drive OAuth. Manual JSON
            backups work without it.
          </p>
        )}

        {driveConnected && (
          <div className="space-y-2">
            {driveFiles.length === 0 ? (
              <p className="text-xs text-ink-muted py-4 text-center">
                No backups found in Google Drive folder yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle text-sm">
                {driveFiles.map((f) => (
                  <li key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{f.name}</p>
                      <p className="text-xs text-ink-muted">
                        {formatDateIN(f.createdTime)} • {Math.round(f.sizeBytes / 1024)} KB
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDriveRestoreClick(f.id)}
                    >
                      Restore
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* Restore Confirmation Modal */}
      <Modal
        isOpen={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        title="Confirm Backup Restore"
        description="A safety JSON backup of your current database is automatically downloaded before restore."
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingRestore(null)} disabled={isRestoring}>
              Cancel
            </Button>
            <Button
              variant={restoreMode === 'replace' ? 'danger' : 'primary'}
              isLoading={isRestoring}
              onClick={() => void handleConfirmRestore()}
            >
              Execute {restoreMode === 'replace' ? 'Replace' : 'Merge'} Restore
            </Button>
          </>
        }
      >
        {pendingRestore && (
          <div className="space-y-4 text-sm">
            <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle text-xs space-y-1">
              <p>
                <strong>Backup Date:</strong> {formatDateIN(pendingRestore.createdAt)}
              </p>
              <p>
                <strong>Schema:</strong> v{pendingRestore.schemaVersion} (SHA-256 Verified)
              </p>
              <p>
                <strong>Record Counts:</strong>{' '}
                {Object.entries(pendingRestore.recordCounts)
                  .filter(([, count]) => count > 0)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(', ') || '0 records'}
              </p>
            </div>

            <div className="space-y-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-1 accent-brand-yellow"
                />
                <div>
                  <p className="font-semibold">Merge Mode (Recommended)</p>
                  <p className="text-xs text-ink-muted">
                    Adds missing records by UUID and preserves existing immutable financial records.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-1 accent-brand-yellow"
                />
                <div>
                  <p className="font-semibold text-status-danger">Replace Mode</p>
                  <p className="text-xs text-ink-muted">
                    Overwrites matching records with the backup snapshot.
                  </p>
                </div>
              </label>
            </div>

            {restoreMode === 'replace' && (
              <Input
                label='Type "RESTORE" to confirm'
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="RESTORE"
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

