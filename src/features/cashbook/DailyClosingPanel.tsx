import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { formatDateIN, formatINR } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { DailyClosingRecord } from '@/types/finance';
import {
  computeDailyClosingPreview,
  confirmDailyClosing,
  listDailyClosings,
} from '@/features/expenses/financeService';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Skeleton } from '@/components/common/Feedback';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { useToast } from '@/components/common/Toast';

export function DailyClosingPanel() {
  const { showToast } = useToast();
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [preview, setPreview] = useState<DailyClosingRecord | null>(null);
  const [alreadyConfirmed, setAlreadyConfirmed] = useState(false);
  const [unclosedDates, setUnclosedDates] = useState<string[]>([]);
  const [history, setHistory] = useState<DailyClosingRecord[]>([]);
  const [actualCashRupees, setActualCashRupees] = useState('0');
  const [notes, setNotes] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loadClosing = useCallback(async () => {
    setIsLoading(true);
    try {
      const [res, hist] = await Promise.all([
        computeDailyClosingPreview(targetDate),
        listDailyClosings(),
      ]);
      setPreview(res.preview);
      setAlreadyConfirmed(res.alreadyConfirmed);
      setUnclosedDates(res.unclosedPreviousDates);
      setActualCashRupees(String(res.preview.actualCashCountedPaise / 100));
      setNotes(res.preview.notes);
      setHistory(hist);
    } finally {
      setIsLoading(false);
    }
  }, [targetDate]);

  useEffect(() => {
    void loadClosing();
  }, [loadClosing]);

  const handleConfirm = async () => {
    if (!preview) return;
    setConfirming(true);
    try {
      const actualPaise = Math.round((Number(actualCashRupees) || 0) * 100);
      await confirmDailyClosing(preview, actualPaise, notes);
      showToast(`Daily closing for ${formatDateIN(preview.date)} confirmed & locked!`, 'success');
      setConfirmOpen(false);
      await loadClosing();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to confirm closing.', 'error');
    } finally {
      setConfirming(false);
    }
  };

  if (isLoading || !preview) {
    return <Skeleton className="h-64 w-full" />;
  }

  const actualCashPaise = Math.round((Number(actualCashRupees) || 0) * 100);
  const liveDifferencePaise = actualCashPaise - preview.expectedClosingCashPaise;
  const totalCollectionsPaise =
    preview.cashSalesReceivedPaise + preview.upiReceivedPaise + preview.bankReceivedPaise;

  return (
    <div className="space-y-6">
      {unclosedDates.length > 0 && (
        <div className="p-4 rounded-card bg-status-warning-bg text-status-warning text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Unclosed Previous Day(s) Detected</p>
              <p className="text-xs mt-0.5">
                Pending dates: {unclosedDates.map((d) => formatDateIN(d)).join(', ')}. Review and
                close earlier dates so opening cash carries forward accurately.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setTargetDate(unclosedDates[0])}
          >
            Review {formatDateIN(unclosedDates[0])}
          </Button>
        </div>
      )}

      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
          <div>
            <h3 className="text-base font-semibold">Daily Closing &amp; Reconciliation</h3>
            <p className="text-xs text-ink-muted">
              Distinguishes Revenue, Actual Collections, Cash Surplus, and Accounting Profit.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="h-10 px-3 rounded-control border border-border-subtle bg-surface-card text-sm"
            />
            <Badge variant={alreadyConfirmed ? 'success' : 'warning'}>
              {alreadyConfirmed ? 'Locked & Confirmed' : 'Pending Review'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Opening Cash</p>
            <p className="font-bold tabular-nums mt-1">{formatINR(preview.openingCashPaise)}</p>
          </div>
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Cash Sales Received</p>
            <p className="font-bold text-status-success tabular-nums mt-1">
              {formatINR(preview.cashSalesReceivedPaise)}
            </p>
          </div>
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">UPI Received (Net: {formatINR(preview.upiNetPaise)})</p>
            <p className="font-bold text-status-success tabular-nums mt-1">
              {formatINR(preview.upiReceivedPaise)}
            </p>
          </div>
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Bank Received (Net: {formatINR(preview.bankNetPaise)})</p>
            <p className="font-bold text-status-success tabular-nums mt-1">
              {formatINR(preview.bankReceivedPaise)}
            </p>
          </div>

          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Expenses Paid</p>
            <p className="font-bold text-status-danger tabular-nums mt-1">
              {formatINR(preview.expensesPaidPaise)}
            </p>
          </div>
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Refunds Paid</p>
            <p className="font-bold text-status-danger tabular-nums mt-1">
              {formatINR(preview.refundsPaidPaise)}
            </p>
          </div>
          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle">
            <p className="text-xs text-ink-muted">Supplier Payments</p>
            <p className="font-bold text-status-danger tabular-nums mt-1">
              {formatINR(preview.supplierPaymentsPaise)}
            </p>
          </div>
          <div className="p-3 rounded-control bg-brand-yellow-soft">
            <p className="text-xs font-medium text-brand-black dark:text-brand-yellow">
              Expected Closing Cash
            </p>
            <p className="font-extrabold tabular-nums mt-1 text-brand-black dark:text-brand-yellow">
              {formatINR(preview.expectedClosingCashPaise)}
            </p>
          </div>
        </div>

        {/* Accounting vs Cash Distinction */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-control border border-border-subtle bg-surface-muted/30">
          <div>
            <span className="text-ink-muted">Total Sales (Revenue)</span>
            <p className="font-bold text-sm tabular-nums">{formatINR(preview.totalSalesPaise)}</p>
          </div>
          <div>
            <span className="text-ink-muted">Actual Collections</span>
            <p className="font-bold text-sm tabular-nums">{formatINR(totalCollectionsPaise)}</p>
          </div>
          <div>
            <span className="text-ink-muted">Estimated Profit (Rev - Exp)</span>
            <p className="font-bold text-sm tabular-nums">{formatINR(preview.totalProfitPaise)}</p>
          </div>
          <div>
            <span className="text-ink-muted">Total Outstanding Dues</span>
            <p className="font-bold text-sm text-status-danger tabular-nums">
              {formatINR(preview.outstandingDuesPaise)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <Input
            label="Actual Cash Counted in Drawer (₹)"
            type="number"
            step="0.01"
            disabled={alreadyConfirmed}
            value={actualCashRupees}
            onChange={(e) => setActualCashRupees(e.target.value)}
          />
          <div className="p-3 rounded-control border border-border-subtle flex items-center justify-between text-sm">
            <span className="text-ink-muted">Cash Difference</span>
            <span
              className={cn(
                'font-bold tabular-nums',
                liveDifferencePaise === 0
                  ? 'text-status-success'
                  : 'text-status-danger',
              )}
            >
              {formatINR(liveDifferencePaise)}
            </span>
          </div>
        </div>

        <Textarea
          label="Closing Remarks / Reconciliation Notes"
          rows={2}
          disabled={alreadyConfirmed}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        {!alreadyConfirmed ? (
          <div className="flex justify-end">
            <Button
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => setConfirmOpen(true)}
            >
              Review &amp; Confirm Daily Closing
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-status-success font-medium">
            <Lock className="w-4 h-4" />
            <span>
              Locked by owner on {preview.confirmedAt ? formatDateIN(preview.confirmedAt) : ''}.
            </span>
          </div>
        )}
      </Card>

      {history.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold pb-2 border-b border-border-subtle">
            Confirmed Closing History
          </h3>
          <ul className="divide-y divide-border-subtle text-sm">
            {history.map((h) => (
              <li key={h.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{formatDateIN(h.date)}</p>
                  <p className="text-xs text-ink-muted">
                    Sales: {formatINR(h.totalSalesPaise)} • Expenses: {formatINR(h.expensesPaidPaise)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold tabular-nums">
                    Closing Cash: {formatINR(h.actualCashCountedPaise)}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Diff: {formatINR(h.cashDifferencePaise)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirm()}
        title="Confirm Daily Closing"
        message={`Lock daily closing for ${formatDateIN(preview.date)} with Actual Cash ${formatINR(actualCashPaise)} (Difference: ${formatINR(liveDifferencePaise)})? Once confirmed, this snapshot is locked.`}
        confirmLabel="Confirm & Lock"
        variant="primary"
        isLoading={confirming}
      />
    </div>
  );
}

