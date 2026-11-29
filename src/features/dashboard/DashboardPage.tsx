import { useCallback, useEffect, useState } from 'react';
import {
  IndianRupee,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  RefreshCw,
  Target,
  Plus,
  ArrowUpRight,
  Wrench,
  Users,
  Bike,
  UserPlus,
  PackagePlus,
  BarChart3,
  Calendar,
  Zap,
  Bell,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePreferences } from '@/app/PreferencesContext';
import { formatINR } from '@/utils/format';
import { cn } from '@/utils/cn';
import { BUSINESS_INFO } from '@/constants/business';
import { Card, Badge } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { DailySummaryModal } from './DailySummaryModal';
import { getOutstandingReports } from '@/features/payments/paymentService';
import { useNavigate } from 'react-router-dom';
import workshopBannerImg from '@/assets/dashboard image .png';
import {
  fetchDashboardSnapshot,
  getDateRangeBounds,
  type DashboardFilterPreset,
  type DashboardListItem,
  type DashboardSnapshot,
} from './dashboardService';

const FILTER_OPTIONS: Array<{ key: DashboardFilterPreset; labelKey: string }> = [
  { key: 'today', labelKey: 'dashboard.filters.today' },
  { key: 'yesterday', labelKey: 'dashboard.filters.yesterday' },
  { key: 'thisWeek', labelKey: 'dashboard.filters.thisWeek' },
  { key: 'thisMonth', labelKey: 'dashboard.filters.thisMonth' },
  { key: 'lastMonth', labelKey: 'dashboard.filters.lastMonth' },
  { key: 'thisYear', labelKey: 'dashboard.filters.thisYear' },
  { key: 'custom', labelKey: 'dashboard.filters.custom' },
];

export function DashboardPage() {
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [preset, setPreset] = useState<DashboardFilterPreset>('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [overdueCount, setOverdueCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const bounds = getDateRangeBounds(preset, customStart, customEnd);
      const [data, duesReport] = await Promise.all([
        fetchDashboardSnapshot(bounds),
        getOutstandingReports(),
      ]);
      setSnapshot(data);
      setOverdueCount(duesReport.overdueCount);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    if (preset === 'custom' && (!customStart || !customEnd)) return;
    void loadData();
  }, [loadData, preset, customStart, customEnd]);

  const now = new Date();
  const dateString = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timeString = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const jobBreakdown = snapshot
    ? [
      { name: 'Pending', value: snapshot.kpis.pendingJobs, color: '#f59e0b' },
      { name: 'In Progress', value: snapshot.kpis.inProgressJobs, color: '#F5C400' },
      { name: 'Ready', value: snapshot.kpis.readyForDelivery, color: '#22c55e' },
      { name: 'Delivered', value: snapshot.kpis.deliveredBikes, color: '#3b82f6' },
    ]
    : [];

  const totalPipelineJobs = jobBreakdown.reduce((sum, d) => sum + d.value, 0);

  const recentActivityItems: DashboardListItem[] = snapshot
    ? [...snapshot.recentJobCards.slice(0, 3), ...snapshot.recentPayments.slice(0, 2)].slice(0, 4)
    : [];

  const alertReminderItems: DashboardListItem[] = snapshot
    ? [
      ...snapshot.serviceReminders.slice(0, 2),
      ...snapshot.lowStockAlerts.slice(0, 1),
      ...snapshot.supplierDues.slice(0, 1),
    ].slice(0, 4)
    : [];

  return (
    <div className="space-y-5">
      {/* Cinematic Automotive Welcome Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-border-subtle bg-[#101217] text-white shadow-elevated min-h-[188px] sm:min-h-[214px] flex items-center">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-brand-yellow via-brand-yellow/45 to-transparent z-20" />
        <img
          src={workshopBannerImg}
          alt="Akhilesh Automobiles Workshop"
          className="absolute right-0 top-0 h-full w-full lg:w-[62%] object-cover object-[72%_center] opacity-40 sm:opacity-85 transition-opacity"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, #101217 0%, rgba(16,18,23,0.96) 38%, rgba(16,18,23,0.62) 60%, rgba(16,18,23,0.08) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none lg:hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,18,23,0.55) 0%, rgba(16,18,23,0.85) 100%)',
          }}
        />

        <div className="relative z-10 w-full p-5 sm:p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-brand-yellow/10 border border-brand-yellow/25 text-[11px] font-semibold text-brand-yellow">
              <span className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
              <span>{BUSINESS_INFO.name} • Live</span>
            </div>
            <h1 className="font-heading text-2xl sm:text-[28px] lg:text-[32px] font-bold tracking-[-0.025em] text-white">
              {BUSINESS_INFO.owner}
            </h1>
            <p className="text-[13px] sm:text-sm text-neutral-300 font-normal leading-relaxed">
              {t('dashboard.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <Button
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => navigate('/job-cards/new')}
            >
              New Job Card
            </Button>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-xs">
              <Calendar className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
              <span className="font-semibold text-white">{dateString}</span>
              <span className="text-neutral-400">•</span>
              <span className="text-neutral-300 font-mono tabular-nums">{timeString}</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="bg-black/50 backdrop-blur-md border-white/15 text-white hover:bg-white/10 hover:text-white"
              leftIcon={<RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />}
              onClick={() => void loadData()}
            >
              Refresh Data
            </Button>
          </div>

          {snapshot && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5 max-w-xl">
              <button
                type="button"
                onClick={() => navigate('/job-cards')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs transition-colors"
              >
                <Wrench className="w-3.5 h-3.5 text-brand-yellow" />
                <span className="text-neutral-300">Active Jobs</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {totalPipelineJobs}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs transition-colors"
              >
                <IndianRupee className="w-3.5 h-3.5 text-status-success" />
                <span className="text-neutral-300">Revenue</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {formatINR(snapshot.kpis.revenuePaise)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-status-warning" />
                <span className="text-neutral-300">Low Stock</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {snapshot.kpis.lowStockProducts}
                </span>
              </button>
            </div>
          )}
          </div>

          {/* Right-Side Glassmorphic Workshop HUD Card */}
          {snapshot && (
            <div className="w-full sm:w-auto lg:w-64 shrink-0 rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 p-3.5 space-y-2.5 shadow-elevated">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
                  Workshop Pulse
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-status-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-status-success animate-pulse" />
                  Live
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-400">Net Profit</span>
                  <span
                    className={cn(
                      'font-mono tabular-nums font-semibold',
                      snapshot.kpis.netProfitPaise >= 0
                        ? 'text-status-success'
                        : 'text-status-danger',
                    )}
                  >
                    {formatINR(snapshot.kpis.netProfitPaise)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-400">Delivered</span>
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {snapshot.kpis.deliveredBikes} bikes
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-400">Pending Dues</span>
                  <span className="font-mono tabular-nums font-semibold text-brand-yellow">
                    {formatINR(snapshot.kpis.outstandingDuesPaise)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/reports')}
                className="w-full pt-2 border-t border-white/10 text-[11px] font-semibold text-brand-yellow hover:text-brand-yellow-hover flex items-center justify-between transition-colors"
              >
                <span>Open Reports</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Segmented Date Range Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex overflow-x-auto no-scrollbar sm:inline-flex sm:flex-wrap items-center gap-1 p-1 rounded-xl bg-surface-card border border-border-subtle w-full sm:w-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setPreset(opt.key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150',
                preset === opt.key
                  ? 'bg-brand-yellow text-brand-black font-semibold shadow-sm'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-surface-muted/60',
              )}
            >
              {t(opt.labelKey)}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs text-ink-primary"
            />
            <span className="text-xs text-ink-muted">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs text-ink-primary"
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-control bg-status-danger-bg text-status-danger text-sm border border-status-danger/20">
          {errorMsg}
        </div>
      )}

      {overdueCount > 0 && (
        <div className="p-3.5 rounded-xl bg-status-danger-bg border border-status-danger/25 text-status-danger text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              {overdueCount} overdue invoice(s) past their due date. Send a WhatsApp reminder or
              record collection.
            </span>
          </div>
          <Button size="sm" variant="danger" onClick={() => navigate('/billing')}>
            View Overdue
          </Button>
        </div>
      )}

      {isLoading || !snapshot ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 sm:h-24 w-full" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Skeleton className="h-72 lg:col-span-5 w-full" />
            <Skeleton className="h-72 lg:col-span-4 w-full" />
            <Skeleton className="h-72 lg:col-span-3 w-full" />
          </div>
        </div>
      ) : (
        <>
          <DailySummaryModal kpis={snapshot.kpis} />

          {/* Top 4 Hero Metric Cards */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
            <Card padding="sm" className="sm:p-5 flex items-center gap-2.5 sm:gap-4 hover:border-brand-yellow/40 transition-colors">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-brand-yellow text-brand-black flex items-center justify-center shrink-0 shadow-sm">
                <Wrench className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                  {t('dashboard.kpi.bikesReceived')}
                </p>
                <p className="type-metric text-lg sm:text-2xl text-ink-primary mt-0.5">
                  {snapshot.kpis.bikesReceived}
                </p>
              </div>
            </Card>

            <Card padding="sm" className="sm:p-5 flex items-center gap-2.5 sm:gap-4 hover:border-status-info/40 transition-colors">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-status-info-bg text-status-info flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                  {t('dashboard.kpi.totalCustomers')}
                </p>
                <p className="type-metric text-lg sm:text-2xl text-ink-primary mt-0.5">
                  {snapshot.kpis.totalCustomers}
                </p>
              </div>
            </Card>

            <Card padding="sm" className="sm:p-5 flex items-center gap-2.5 sm:gap-4 hover:border-status-success/40 transition-colors">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-status-success-bg text-status-success flex items-center justify-center shrink-0">
                <Bike className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                  {t('dashboard.kpi.deliveredBikes')}
                </p>
                <p className="type-metric text-lg sm:text-2xl text-ink-primary mt-0.5">
                  {snapshot.kpis.deliveredBikes}
                </p>
              </div>
            </Card>

            <Card padding="sm" className="sm:p-5 flex items-center gap-2.5 sm:gap-4 hover:border-brand-yellow/40 transition-colors">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <IndianRupee className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                  {t('dashboard.kpi.revenue')}
                </p>
                <p className="type-metric text-lg sm:text-2xl text-ink-primary mt-0.5 truncate">
                  {formatINR(snapshot.kpis.revenuePaise)}
                </p>
              </div>
            </Card>
          </div>

          {/* Secondary Financial & Stock Strip (Preserving all ERP KPIs cleanly) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="px-4 py-3 rounded-xl bg-surface-card border border-border-subtle flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-ink-muted">{t('dashboard.kpi.expenses')}</p>
                <p className="text-sm sm:text-base font-bold tabular-nums text-ink-primary mt-0.5">
                  {formatINR(snapshot.kpis.expensesPaise)}
                </p>
              </div>
              <TrendingDown className="w-4 h-4 text-status-warning shrink-0" />
            </div>
            <div className="px-4 py-3 rounded-xl bg-surface-card border border-border-subtle flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-ink-muted">{t('dashboard.kpi.netProfit')}</p>
                <p
                  className={cn(
                    'text-sm sm:text-base font-bold tabular-nums mt-0.5',
                    snapshot.kpis.netProfitPaise >= 0 ? 'text-status-success' : 'text-status-danger',
                  )}
                >
                  {formatINR(snapshot.kpis.netProfitPaise)}
                </p>
              </div>
              <TrendingUp className="w-4 h-4 text-status-success shrink-0" />
            </div>
            <button
              type="button"
              onClick={() => navigate('/billing')}
              className="px-4 py-3 rounded-xl bg-surface-card border border-border-subtle flex items-center justify-between gap-2 text-left hover:border-border-strong transition-colors"
            >
              <div>
                <p className="text-[11px] text-ink-muted">{t('dashboard.kpi.outstandingDues')}</p>
                <p
                  className={cn(
                    'text-sm sm:text-base font-bold tabular-nums mt-0.5',
                    snapshot.kpis.outstandingDuesPaise > 0 ? 'text-status-danger' : 'text-ink-primary',
                  )}
                >
                  {formatINR(snapshot.kpis.outstandingDuesPaise)}
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-ink-muted shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/inventory')}
              className="px-4 py-3 rounded-xl bg-surface-card border border-border-subtle flex items-center justify-between gap-2 text-left hover:border-border-strong transition-colors"
            >
              <div>
                <p className="text-[11px] text-ink-muted">
                  {t('dashboard.kpi.inventoryValue')} ({snapshot.kpis.lowStockProducts} low)
                </p>
                <p className="text-sm sm:text-base font-bold tabular-nums text-ink-primary mt-0.5">
                  {formatINR(snapshot.kpis.inventoryValuePaise)}
                </p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-ink-muted shrink-0" />
            </button>
          </div>

          {/* Live Workshop Pulse Widgets: Service Bays | Financial Health | Attention Required */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {/* Widget 1: Live Service Bay Pipeline */}
            <Card className="space-y-3 hover:border-brand-yellow/40 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-yellow animate-pulse" />
                  <h3 className="type-card-title text-sm">Live Service Bays</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/job-cards')}
                  className="text-xs font-semibold text-brand-yellow hover:underline"
                >
                  Open Board →
                </button>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden flex">
                {totalPipelineJobs > 0 ? (
                  jobBreakdown.map((stage) =>
                    stage.value > 0 ? (
                      <div
                        key={stage.name}
                        style={{
                          width: `${(stage.value / totalPipelineJobs) * 100}%`,
                          backgroundColor: stage.color,
                        }}
                        title={`${stage.name}: ${stage.value}`}
                      />
                    ) : null,
                  )
                ) : (
                  <div className="w-full bg-surface-muted" />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {jobBreakdown.slice(0, 4).map((stage) => (
                  <button
                    key={stage.name}
                    type="button"
                    onClick={() => navigate('/job-cards')}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-canvas/70 border border-border-subtle hover:border-border-strong text-xs transition-colors"
                  >
                    <span className="flex items-center gap-1.5 text-ink-secondary truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="truncate">{stage.name}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-ink-primary">
                      {stage.value}
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            {/* Widget 2: Financial Health & Collection Meter */}
            {(() => {
              const rev = snapshot.kpis.revenuePaise;
              const dues = snapshot.kpis.outstandingDuesPaise;
              const totalBilled = rev + dues;
              const collectionPct = totalBilled > 0 ? Math.round((rev / totalBilled) * 100) : 100;
              const marginPct =
                rev > 0 ? Math.round((snapshot.kpis.netProfitPaise / rev) * 100) : 0;
              return (
                <Card className="space-y-3 hover:border-status-success/40 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-status-success" />
                      <h3 className="type-card-title text-sm">Cash &amp; Margin Health</h3>
                    </div>
                    <Badge variant={marginPct >= 0 ? 'success' : 'danger'}>
                      {marginPct}% Margin
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-muted">Collection Rate</span>
                      <span className="font-mono tabular-nums font-semibold text-ink-primary">
                        {collectionPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-status-success transition-all duration-300"
                        style={{ width: `${collectionPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-0.5 text-xs">
                    <div className="px-2.5 py-1.5 rounded-lg bg-surface-canvas/70 border border-border-subtle">
                      <p className="text-[11px] text-ink-muted">Collected</p>
                      <p className="font-mono tabular-nums font-semibold text-status-success mt-0.5 truncate">
                        {formatINR(rev)}
                      </p>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-surface-canvas/70 border border-border-subtle">
                      <p className="text-[11px] text-ink-muted">Pending Dues</p>
                      <p className="font-mono tabular-nums font-semibold text-status-warning mt-0.5 truncate">
                        {formatINR(dues)}
                      </p>
                    </div>
                  </div>
                </Card>
              );
            })()}

            {/* Widget 3: Workshop Attention & Alerts */}
            <Card className="space-y-3 hover:border-status-warning/40 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-brand-yellow" />
                  <h3 className="type-card-title text-sm">Needs Attention</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/notifications')}
                  className="text-xs font-semibold text-brand-yellow hover:underline"
                >
                  Alerts →
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => navigate('/inventory')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-surface-canvas/70 border border-border-subtle hover:border-border-strong transition-colors"
                >
                  <span className="text-ink-secondary font-medium">Low Stock Spare Parts</span>
                  <Badge variant={snapshot.kpis.lowStockProducts > 0 ? 'warning' : 'success'}>
                    {snapshot.kpis.lowStockProducts} items
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/billing')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-surface-canvas/70 border border-border-subtle hover:border-border-strong transition-colors"
                >
                  <span className="text-ink-secondary font-medium">Overdue Invoices</span>
                  <Badge variant={overdueCount > 0 ? 'danger' : 'success'}>
                    {overdueCount} due
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/job-cards')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-surface-canvas/70 border border-border-subtle hover:border-border-strong transition-colors"
                >
                  <span className="text-ink-secondary font-medium">Active Workshop Jobs</span>
                  <Badge variant="yellow">{totalPipelineJobs} total</Badge>
                </button>
              </div>
            </Card>
          </div>

          {/* Middle 3-Column Bento Grid: Revenue Overview | Job Breakdown | Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Revenue Overview Chart */}
            <Card className="lg:col-span-5 flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-brand-yellow" />
                  <h3 className="text-sm font-semibold text-ink-primary">
                    {t('dashboard.sections.revenueChart')}
                  </h3>
                </div>
                <span className="text-xs font-bold tabular-nums text-brand-yellow">
                  {formatINR(snapshot.kpis.revenuePaise)}
                </span>
              </div>
              {snapshot.chartSeries.length === 0 ? (
                <div className="py-10">
                  <EmptyState
                    title={t('common.noRecords')}
                    description="Revenue and expense trend chart populates automatically from invoices & expenses."
                  />
                </div>
              ) : (
                <div className="h-60 pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={snapshot.chartSeries}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#F5C400" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#F5C400" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                      <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} width={42} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--surface-card)',
                          borderColor: 'var(--border-subtle)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenueRupees"
                        name="Revenue (₹)"
                        stroke="#F5C400"
                        strokeWidth={2.2}
                        fill="url(#revGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="expensesRupees"
                        name="Expenses (₹)"
                        stroke="#ef4444"
                        strokeWidth={1.6}
                        fill="#ef4444"
                        fillOpacity={0.08}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            {/* Workshop Job Breakdown Donut + Targets */}
            <Card className="lg:col-span-4 flex flex-col justify-between">
              <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-brand-yellow" />
                  <h3 className="text-sm font-semibold text-ink-primary">Job Breakdown</h3>
                </div>
                <span className="text-xs text-ink-muted tabular-nums">
                  {totalPipelineJobs} total
                </span>
              </div>

              <div className="grid grid-cols-2 items-center gap-2 py-2">
                <div className="h-40 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={totalPipelineJobs > 0 ? jobBreakdown : [{ name: 'Empty', value: 1, color: 'var(--surface-muted)' }]}
                        dataKey="value"
                        innerRadius={38}
                        outerRadius={58}
                        paddingAngle={totalPipelineJobs > 0 ? 3 : 0}
                        stroke="none"
                      >
                        {(totalPipelineJobs > 0 ? jobBreakdown : [{ name: 'Empty', value: 1, color: 'var(--surface-muted)' }]).map(
                          (entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ),
                        )}
                      </Pie>
                      {totalPipelineJobs > 0 && (
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface-card)',
                            borderColor: 'var(--border-subtle)',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                      )}
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-lg font-bold tabular-nums text-ink-primary">
                      {totalPipelineJobs}
                    </span>
                    <span className="text-[10px] text-ink-muted">Jobs</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {jobBreakdown.map((item) => (
                    <div key={item.name} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-ink-secondary truncate">{item.name}</span>
                      </div>
                      <span className="font-bold tabular-nums text-ink-primary">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-border-subtle space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-ink-muted">{t('dashboard.targets.revenueTarget')}</span>
                  <span className="font-semibold tabular-nums">
                    {snapshot.targets.revenueAchievementPct}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full bg-brand-yellow transition-all duration-300"
                    style={{ width: `${Math.min(100, snapshot.targets.revenueAchievementPct)}%` }}
                  />
                </div>
              </div>
            </Card>

            {/* Quick Actions 2x2 Grid */}
            <Card className="lg:col-span-3 flex flex-col justify-between">
              <div className="flex items-center gap-2 pb-3 border-b border-border-subtle">
                <Zap className="w-4 h-4 text-brand-yellow" />
                <h3 className="text-sm font-semibold text-ink-primary">Quick Actions</h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-3 flex-1">
                {[
                  { label: 'New Job Card', icon: Plus, to: '/job-cards/new', accent: 'bg-brand-yellow text-brand-black' },
                  { label: 'Customers', icon: UserPlus, to: '/customers', accent: 'bg-brand-yellow/15 text-brand-yellow' },
                  { label: 'Add Stock', icon: PackagePlus, to: '/inventory', accent: 'bg-brand-yellow/15 text-brand-yellow' },
                  { label: 'View Reports', icon: BarChart3, to: '/reports', accent: 'bg-brand-yellow/15 text-brand-yellow' },
                ].map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => navigate(act.to)}
                      className="rounded-xl border border-border-subtle bg-surface-muted/40 hover:bg-surface-muted hover:border-brand-yellow/45 p-3 flex flex-col items-center justify-center text-center gap-2 transition-all duration-150 cursor-pointer"
                    >
                      <span
                        className={cn(
                          'w-9 h-9 rounded-lg flex items-center justify-center',
                          act.accent,
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-semibold text-ink-primary">{act.label}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Bottom 3-Column Row: Recent Activity | Upcoming Reminders & Alerts | Workshop CTA Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card padding="none" className="lg:col-span-5 overflow-hidden">
              <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink-primary">Recent Activity</h3>
                <button
                  type="button"
                  onClick={() => navigate('/job-cards')}
                  className="text-xs font-semibold text-brand-yellow hover:underline inline-flex items-center gap-0.5"
                >
                  View All →
                </button>
              </div>
              {recentActivityItems.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-ink-muted">
                  {t('common.noRecords')}
                </div>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {recentActivityItems.map((item) => (
                    <li
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm hover:bg-surface-muted/30"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-brand-yellow shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-ink-primary truncate">{item.title}</p>
                          <p className="text-[11px] text-ink-muted truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      {item.valueText && (
                        <span className="font-semibold tabular-nums text-xs shrink-0 text-ink-primary">
                          {item.valueText}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="none" className="lg:col-span-4 overflow-hidden">
              <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-brand-yellow" />
                  <h3 className="text-sm font-semibold text-ink-primary">Alerts &amp; Reminders</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/notifications')}
                  className="text-xs font-semibold text-brand-yellow hover:underline"
                >
                  View All →
                </button>
              </div>
              {alertReminderItems.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-ink-muted">
                  {t('common.noRecords')}
                </div>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {alertReminderItems.map((item) => (
                    <li
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-surface-muted/30"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink-primary truncate">{item.title}</p>
                        <p className="text-[11px] text-ink-muted truncate">{item.subtitle}</p>
                      </div>
                      {item.status && <Badge variant="warning">{item.status}</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Workshop Visual Quick-Dispatch Card */}
            <div className="lg:col-span-3 relative rounded-card overflow-hidden border border-border-subtle bg-[#13151a] text-white min-h-[180px] flex flex-col justify-between p-5">
              <img
                src={workshopBannerImg}
                alt="Workshop Service"
                className="absolute inset-0 w-full h-full object-cover object-right opacity-45"
              />
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(16,18,23,0.94) 0%, rgba(16,18,23,0.65) 60%, rgba(16,18,23,0.2) 100%)',
                }}
              />
              <div className="relative z-10 space-y-1">
                <p className="text-lg font-extrabold italic leading-tight">
                  Drive Safe
                  <span className="block text-brand-yellow">Ride Happy</span>
                </p>
                <p className="text-[11px] text-neutral-300">Fast job card &amp; billing dispatch</p>
              </div>
              <div className="relative z-10 pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/job-cards/new')}
                  className="px-4 py-2 rounded-full bg-brand-yellow hover:bg-brand-yellow-hover text-brand-black text-xs font-bold inline-flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
                >
                  <span>New Job Card</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
