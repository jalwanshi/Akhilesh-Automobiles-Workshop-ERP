import { useEffect, useState } from 'react';
import { CalendarCheck2 } from 'lucide-react';
import { db } from '@/lib/dexie';
import { formatINR } from '@/utils/format';
import { Modal } from '@/components/common/Modal';
import { Button } from '@/components/common/Button';
import type { DashboardKPIs } from './dashboardService';

const DAILY_SUMMARY_KEY = 'aa_last_daily_summary_date';

export function DailySummaryModal({ kpis }: { kpis: DashboardKPIs }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const todayStr = new Date().toISOString().slice(0, 10);

    const checkFirstVisitToday = async () => {
      const record = await db.localMeta.get(DAILY_SUMMARY_KEY);
      if (active && record?.value !== todayStr) {
        setOpen(true);
        await db.localMeta.put({ key: DAILY_SUMMARY_KEY, value: todayStr });
      }
    };

    void checkFirstVisitToday();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Modal
      isOpen={open}
      onClose={() => setOpen(false)}
      title="Today's Workshop Summary"
      description="Shown once on your first dashboard visit each day."
      size="md"
      footer={
        <Button variant="primary" onClick={() => setOpen(false)}>
          Start Workshop Day
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-3 rounded-control bg-brand-yellow-soft text-brand-black dark:text-brand-yellow">
          <CalendarCheck2 className="w-5 h-5 shrink-0" />
          <span className="text-sm font-medium">
            Good morning, Akhilesh Nishad! Here is your live workshop snapshot.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="p-3 rounded-control border border-border-subtle">
            <p className="text-xs text-ink-muted">Pending Jobs</p>
            <p className="text-lg font-bold tabular-nums">{kpis.pendingJobs}</p>
          </div>
          <div className="p-3 rounded-control border border-border-subtle">
            <p className="text-xs text-ink-muted">Ready for Delivery</p>
            <p className="text-lg font-bold tabular-nums">{kpis.readyForDelivery}</p>
          </div>
          <div className="p-3 rounded-control border border-border-subtle">
            <p className="text-xs text-ink-muted">Low Stock Items</p>
            <p className="text-lg font-bold tabular-nums text-status-warning">
              {kpis.lowStockProducts}
            </p>
          </div>
          <div className="p-3 rounded-control border border-border-subtle">
            <p className="text-xs text-ink-muted">Outstanding Dues</p>
            <p className="text-lg font-bold tabular-nums text-status-danger">
              {formatINR(kpis.outstandingDuesPaise)}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

