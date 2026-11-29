import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/dexie';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { getLastSyncTimestamp, runSyncCycle } from './syncEngine';

interface SyncContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  triggerSync: () => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useNetworkStatus();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const pendingCount = useLiveQuery(() => db.syncOutbox.count(), [], 0);
  const conflictCount = useLiveQuery(
    () => db.syncConflicts.filter((c) => !c.resolved).count(),
    [],
    0,
  );

  const triggerSync = useCallback(async () => {
    if (!navigator.onLine || isSyncing) return;
    setIsSyncing(true);
    setLastSyncError(null);
    try {
      const res = await runSyncCycle();
      if (res.failedCount > 0) {
        setLastSyncError(`${res.failedCount} operation(s) failed to sync.`);
      }
      setLastSyncedAt(await getLastSyncTimestamp());
    } catch (err: unknown) {
      setLastSyncError(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  useEffect(() => {
    void getLastSyncTimestamp().then(setLastSyncedAt);
  }, []);

  // Auto-sync when app starts online or internet returns
  useEffect(() => {
    if (isOnline && pendingCount > 0) {
      void triggerSync();
    }
  }, [isOnline, pendingCount, triggerSync]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        isSyncing,
        pendingCount,
        conflictCount,
        lastSyncedAt,
        lastSyncError,
        triggerSync,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}

