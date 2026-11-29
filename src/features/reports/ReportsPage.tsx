import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/utils/cn';
import type { DashboardFilterPreset } from '@/features/dashboard/dashboardService';
import {
  generateReport,
  type ReportFilterState,
  type ReportResult,
  type ReportTypeKey,
} from './reportsService';
import {
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
} from './reportExports';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';

const REPORT_MENU: Array<{ key: ReportTypeKey; label: string }> = [
  { key: 'dailySales', label: '1. Daily Sales' },
  { key: 'weeklySales', label: '2. Weekly Sales' },
  { key: 'monthlySales', label: '3. Monthly Sales' },
  { key: 'yearlySales', label: '4. Yearly Sales' },
  { key: 'serviceRevenue', label: '5. Service-wise Revenue' },
  { key: 'expenses', label: '6. Expense Report' },
  { key: 'profitLoss', label: '7. Profit & Loss' },
  { key: 'customerHistory', label: '8. Customer History' },
  { key: 'inventory', label: '9. Inventory / Stock' },
  { key: 'supplierPurchase', label: '10. Supplier Purchase' },
  { key: 'outstanding', label: '11. Outstanding / Udhar' },
  { key: 'paymentMode', label: '12. Payment Mode' },
  { key: 'rework', label: '13. Rework Report' },
  { key: 'returns', label: '14. Returns Report' },
  { key: 'refunds', label: '15. Refund Report' },
];

const DATE_PRESETS: Array<{ key: DashboardFilterPreset; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'thisWeek', label: 'This Week' },
  { key: 'thisMonth', label: 'This Month' },
  { key: 'lastMonth', label: 'Last Month' },
  { key: 'thisYear', label: 'This Year' },
  { key: 'custom', label: 'Custom' },
];

export function ReportsPage() {
  const [reportKey, setReportKey] = useState<ReportTypeKey>('dailySales');
  const [filters, setFilters] = useState<ReportFilterState>({
    preset: 'thisMonth',
    customStart: '',
    customEnd: '',
    customerId: 'all',
    serviceName: 'all',
    productId: 'all',
    supplierId: 'all',
    paymentMode: 'all',
    jobStatus: 'all',
    invoiceStatus: 'all',
  });
  const [result, setResult] = useState<ReportResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (filters.preset === 'custom' && (!filters.customStart || !filters.customEnd)) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await generateReport(reportKey, filters);
      setResult(data);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setIsLoading(false);
    }
  }, [reportKey, filters]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const exportPayload = result
    ? {
        reportKey,
        reportTitle: result.title,
        dateRangeLabel: result.dateRangeLabel,
        columns: result.columns,
        rows: result.rows,
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title={result?.title ?? 'Reports & Analytics'}
          subtitle={`Range: ${result?.dateRangeLabel ?? '—'} • Live accounting-accurate reporting`}
          actions={
            exportPayload && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<FileText className="w-4 h-4" />}
                  onClick={() => exportReportPdf(exportPayload)}
                >
                  PDF
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<FileSpreadsheet className="w-4 h-4" />}
                  onClick={() => void exportReportExcel(exportPayload)}
                >
                  Excel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Download className="w-4 h-4" />}
                  onClick={() => exportReportCsv(exportPayload)}
                >
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Printer className="w-4 h-4" />}
                  onClick={() => window.print()}
                >
                  Print
                </Button>
              </div>
            )
          }
        />
      </div>

      {/* Report Selector */}
      <div className="flex flex-wrap gap-1.5 no-print">
        {REPORT_MENU.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setReportKey(r.key)}
            className={cn(
              'px-3 py-1.5 rounded-control text-xs font-medium border transition-colors',
              reportKey === r.key
                ? 'bg-brand-yellow text-brand-black border-brand-yellow font-semibold'
                : 'bg-surface-card text-ink-secondary border-border-subtle hover:bg-surface-muted',
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Date & Entity Filters */}
      <Card className="space-y-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, preset: p.key }))}
              className={cn(
                'px-2.5 py-1 rounded-full text-xs font-medium border',
                filters.preset === p.key
                  ? 'bg-brand-black text-white border-brand-black dark:bg-brand-yellow dark:text-brand-black'
                  : 'bg-surface-canvas text-ink-secondary border-border-subtle',
              )}
            >
              {p.label}
            </button>
          ))}
          {filters.preset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.customStart}
                onChange={(e) => setFilters((f) => ({ ...f, customStart: e.target.value }))}
                className="h-8 px-2 rounded border border-border-subtle bg-surface-card text-xs"
              />
              <span className="text-xs text-ink-muted">to</span>
              <input
                type="date"
                value={filters.customEnd}
                onChange={(e) => setFilters((f) => ({ ...f, customEnd: e.target.value }))}
                className="h-8 px-2 rounded border border-border-subtle bg-surface-card text-xs"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <select
            value={filters.customerId}
            onChange={(e) => setFilters((f) => ({ ...f, customerId: e.target.value }))}
            className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs"
          >
            <option value="all">All Customers</option>
            {result?.filterOptions.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filters.supplierId}
            onChange={(e) => setFilters((f) => ({ ...f, supplierId: e.target.value }))}
            className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs"
          >
            <option value="all">All Suppliers</option>
            {result?.filterOptions.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={filters.productId}
            onChange={(e) => setFilters((f) => ({ ...f, productId: e.target.value }))}
            className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs"
          >
            <option value="all">All Products</option>
            {result?.filterOptions.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filters.paymentMode}
            onChange={(e) => setFilters((f) => ({ ...f, paymentMode: e.target.value }))}
            className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs"
          >
            <option value="all">All Payment Modes</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Google Pay">Google Pay</option>
            <option value="PhonePe">PhonePe</option>
            <option value="Paytm">Paytm</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>

          <select
            value={filters.invoiceStatus}
            onChange={(e) => setFilters((f) => ({ ...f, invoiceStatus: e.target.value }))}
            className="h-9 px-2.5 rounded-control border border-border-subtle bg-surface-card text-xs"
          >
            <option value="all">All Invoice Status</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>
      </Card>

      {errorMsg && (
        <div className="p-3.5 rounded-control bg-status-danger-bg text-status-danger text-sm">
          {errorMsg}
        </div>
      )}

      {isLoading || !result ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          {/* KPI Summary */}
          {result.kpis.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {result.kpis.map((kpi) => (
                <Card key={kpi.label}>
                  <p className="text-xs text-ink-muted">{kpi.label}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{kpi.value}</p>
                </Card>
              ))}
            </div>
          )}

          {/* Chart */}
          {result.chartData.length > 0 && (
            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-brand-yellow" />
                <h3 className="text-sm font-semibold">{result.title} Chart (₹)</h3>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="valueRupees" name="Amount (₹)" fill="#F5C400" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {/* Data Table */}
          {result.rows.length === 0 ? (
            <EmptyState
              title="No data for selected filters"
              description="Adjust the date range or filters, or record transactions to populate this report."
            />
          ) : (
            <div className="overflow-x-auto border border-border-subtle rounded-card bg-surface-card">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-surface-muted/60">
                    {result.columns.map((col) => (
                      <th
                        key={col}
                        className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ink-muted"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {result.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-3 tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

