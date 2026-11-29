import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, RotateCcw } from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { JobCard } from '@/types/jobCard';
import type { RefundRecord } from '@/types/payment';
import { listJobCards } from '@/features/jobCards/jobCardService';
import { listRefunds } from '@/features/payments/paymentService';
import { listPartsReturns, type PartsReturnRecord } from './returnsReworkService';
import { PartsReturnModal } from './PartsReturnModal';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Feedback';

export function ReturnsReworkPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'rework' | 'returns' | 'refunds'>('rework');
  const [reworks, setReworks] = useState<JobCard[]>([]);
  const [returns, setReturns] = useState<PartsReturnRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [returnModalOpen, setReturnModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [jcList, retList, refList] = await Promise.all([
        listJobCards(),
        listPartsReturns(),
        listRefunds(),
      ]);
      setReworks(jcList.filter((j) => Boolean(j.reworkOfJobCardId)));
      setReturns(retList);
      setRefunds(refList);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Returns, Refunds & Rework"
        subtitle="Track linked rework Job Cards, spare parts returns, and customer refunds"
        actions={
          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setReturnModalOpen(true)}
          >
            Record Part Return
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'rework', label: `Rework Jobs (${reworks.length})` },
            { key: 'returns', label: `Parts Returns (${returns.length})` },
            { key: 'refunds', label: `Customer Refunds (${refunds.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'px-3.5 py-1.5 rounded-control text-xs font-medium',
              tab === t.key
                ? 'bg-brand-yellow text-brand-black font-semibold'
                : 'text-ink-secondary hover:bg-surface-muted',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : tab === 'rework' ? (
        <Card>
          {reworks.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">
              No rework Job Cards recorded. Open a Delivered Job Card to create a linked rework.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {reworks.map((j) => (
                <li
                  key={j.id}
                  onClick={() => navigate(`/job-cards/${j.id}`)}
                  className="py-3 flex items-center justify-between cursor-pointer hover:bg-surface-muted/40 px-2 rounded"
                >
                  <div>
                    <p className="font-bold tabular-nums">{j.jobCardNumber}</p>
                    <p className="text-xs text-ink-muted">
                      {j.customerName} • {j.bikeRegNumber} • {formatDateIN(j.createdAt)}
                    </p>
                  </div>
                  <Badge variant="yellow">{j.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : tab === 'returns' ? (
        <Card>
          {returns.length === 0 ? (
            <p className="text-xs text-ink-muted py-8 text-center">
              No spare parts returns recorded.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {returns.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {r.productName} (Qty: {r.quantity})
                    </p>
                    <p className="text-xs text-ink-muted">
                      {r.referenceType} {r.referenceNumber} • {r.returnReason} •{' '}
                      {formatDateIN(r.returnDate)}
                    </p>
                  </div>
                  <Badge variant={r.approvedForRestock ? 'success' : 'danger'}>
                    {r.stockCondition} {r.approvedForRestock ? '• Restocked' : '• Not Restocked'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <Card>
          {refunds.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <RotateCcw className="w-6 h-6 mx-auto text-ink-muted" />
              <p className="text-xs text-ink-muted">
                No refunds recorded. Issue refunds from Billing &amp; Payments → Payments &amp;
                Receipts.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {refunds.map((r) => (
                <li key={r.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold">
                      {r.customerName ?? 'Customer'} ({r.refundType})
                    </p>
                    <p className="text-xs text-ink-muted">
                      {r.method} • {formatDateIN(r.refundedAt)} • {r.reason}
                    </p>
                  </div>
                  <span className="font-bold text-status-danger tabular-nums">
                    - {formatINR(r.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <PartsReturnModal
        isOpen={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        onSaved={() => void loadAll()}
      />
    </div>
  );
}

