import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { formatDateIN, formatINR } from '@/utils/format';
import { getDateRangeBounds, type DashboardFilterPreset } from '@/features/dashboard/dashboardService';
import type { CreditNote, Invoice } from '@/types/billing';
import type { Customer } from '@/types/customer';
import type { ExpenseRecord } from '@/types/finance';
import type { Product } from '@/types/inventory';
import type { JobCard } from '@/types/jobCard';
import type { PaymentRecord, RefundRecord } from '@/types/payment';
import type { PurchaseRecord, Supplier } from '@/types/supplier';

export type ReportTypeKey =
  | 'dailySales'
  | 'weeklySales'
  | 'monthlySales'
  | 'yearlySales'
  | 'serviceRevenue'
  | 'expenses'
  | 'profitLoss'
  | 'customerHistory'
  | 'inventory'
  | 'supplierPurchase'
  | 'outstanding'
  | 'paymentMode'
  | 'rework'
  | 'returns'
  | 'refunds';

export interface ReportFilterState {
  preset: DashboardFilterPreset;
  customStart: string;
  customEnd: string;
  customerId: string;
  serviceName: string;
  productId: string;
  supplierId: string;
  paymentMode: string;
  jobStatus: string;
  invoiceStatus: string;
}

export interface ReportKpiSummary {
  label: string;
  value: string;
}

export interface ReportChartPoint {
  label: string;
  valueRupees: number;
}

export interface ReportResult {
  title: string;
  dateRangeLabel: string;
  kpis: ReportKpiSummary[];
  columns: string[];
  rows: Array<Array<string | number>>;
  chartData: ReportChartPoint[];
  filterOptions: {
    customers: Array<{ id: string; name: string }>;
    suppliers: Array<{ id: string; name: string }>;
    products: Array<{ id: string; name: string }>;
    services: string[];
  };
}

function inDateRange(iso: unknown, startIso: string, endIso: string): boolean {
  if (typeof iso !== 'string') return false;
  return iso >= startIso && iso <= endIso;
}

function toIndianKey(iso: string, mode: 'day' | 'week' | 'month' | 'year'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  if (mode === 'year') return String(d.getFullYear());
  if (mode === 'month') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (mode === 'week') {
    const startOfYear = new Date(d.getFullYear(), 0, 1);
    const days = Math.floor((d.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
    const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
    return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
  }
  return formatDateIN(d);
}

export async function generateReport(
  reportKey: ReportTypeKey,
  filters: ReportFilterState,
): Promise<ReportResult> {
  const bounds = getDateRangeBounds(filters.preset, filters.customStart, filters.customEnd);
  const dateRangeLabel = `${formatDateIN(bounds.startIso)} – ${formatDateIN(bounds.endIso)}`;

  if (!firestoreDb) {
    return {
      title: 'Report',
      dateRangeLabel,
      kpis: [],
      columns: [],
      rows: [],
      chartData: [],
      filterOptions: { customers: [], suppliers: [], products: [], services: [] },
    };
  }

  // Bounded queries to respect Spark Plan 50k reads/day quota
  const [
    invSnap,
    cnSnap,
    paySnap,
    refSnap,
    expSnap,
    jcSnap,
    custSnap,
    prodSnap,
    supSnap,
    purSnap,
    retSnap,
  ] = await Promise.all([
    getDocs(query(collection(firestoreDb, 'invoices'), orderBy('createdAt', 'desc'), limit(500))),
    getDocs(query(collection(firestoreDb, 'creditNotes'), limit(300))),
    getDocs(query(collection(firestoreDb, 'payments'), orderBy('paidAt', 'desc'), limit(500))),
    getDocs(query(collection(firestoreDb, 'refunds'), orderBy('refundedAt', 'desc'), limit(300))),
    getDocs(query(collection(firestoreDb, 'expenses'), orderBy('expenseDate', 'desc'), limit(500))),
    getDocs(query(collection(firestoreDb, 'jobCards'), orderBy('createdAt', 'desc'), limit(500))),
    getDocs(query(collection(firestoreDb, 'customers'), limit(500))),
    getDocs(query(collection(firestoreDb, 'products'), limit(500))),
    getDocs(query(collection(firestoreDb, 'suppliers'), limit(300))),
    getDocs(query(collection(firestoreDb, 'purchases'), orderBy('purchaseDate', 'desc'), limit(500))),
    getDocs(query(collection(firestoreDb, 'partsReturns'), limit(300))),
  ]);

  const invoices = invSnap.docs.map((d) => d.data() as Invoice);
  const creditNotes = cnSnap.docs.map((d) => d.data() as CreditNote);
  const payments = paySnap.docs.map((d) => d.data() as PaymentRecord);
  const refunds = refSnap.docs.map((d) => d.data() as RefundRecord);
  const expenses = expSnap.docs.map((d) => d.data() as ExpenseRecord);
  const jobCards = jcSnap.docs.map((d) => d.data() as JobCard).filter((j) => !j.isDeleted);
  const customers = custSnap.docs.map((d) => d.data() as Customer).filter((c) => !c.isDeleted);
  const products = prodSnap.docs.map((d) => d.data() as Product).filter((p) => !p.isDeleted);
  const suppliers = supSnap.docs.map((d) => d.data() as Supplier).filter((s) => !s.isDeleted);
  const purchases = purSnap.docs.map((d) => d.data() as PurchaseRecord);
  const returns = retSnap.docs.map((d) => d.data() as Record<string, unknown>);

  const serviceSet = new Set<string>();
  jobCards.forEach((j) => j.selectedServices.forEach((s) => serviceSet.add(s.name)));

  const filterOptions = {
    customers: customers.map((c) => ({ id: c.id, name: c.name })),
    suppliers: suppliers.map((s) => ({ id: s.id, name: s.name })),
    products: products.map((p) => ({ id: p.id, name: p.name })),
    services: Array.from(serviceSet).sort(),
  };

  const filteredInvoices = invoices.filter((inv) => {
    if (!inDateRange(inv.createdAt, bounds.startIso, bounds.endIso)) return false;
    if (filters.customerId !== 'all' && inv.customerId !== filters.customerId) return false;
    if (filters.invoiceStatus !== 'all' && inv.paymentStatus !== filters.invoiceStatus) return false;
    return true;
  });

  const filteredPayments = payments.filter((p) => {
    if (!inDateRange(p.paidAt, bounds.startIso, bounds.endIso)) return false;
    if (filters.customerId !== 'all' && p.customerId !== filters.customerId) return false;
    if (filters.paymentMode !== 'all' && p.method !== filters.paymentMode) return false;
    return true;
  });

  const filteredExpenses = expenses.filter((e) => {
    if (!inDateRange(e.expenseDate, bounds.startIso, bounds.endIso)) return false;
    if (filters.paymentMode !== 'all' && e.mode !== filters.paymentMode) return false;
    return true;
  });

  const filteredRefunds = refunds.filter((r) =>
    inDateRange(r.refundedAt, bounds.startIso, bounds.endIso),
  );

  // Helper for Sales Reports (Daily, Weekly, Monthly, Yearly)
  const buildSalesGrouping = (mode: 'day' | 'week' | 'month' | 'year', title: string): ReportResult => {
    const finalized = filteredInvoices.filter((i) => i.isFinalized);
    const map = new Map<string, { count: number; rev: number; paid: number; due: number }>();

    finalized.forEach((inv) => {
      const k = toIndianKey(inv.createdAt, mode);
      const cur = map.get(k) ?? { count: 0, rev: 0, paid: 0, due: 0 };
      cur.count += 1;
      cur.rev += inv.grandTotalPaise;
      cur.paid += inv.paidAmountPaise;
      cur.due += inv.outstandingPaise;
      map.set(k, cur);
    });

    const totalRev = finalized.reduce((s, i) => s + i.grandTotalPaise, 0);
    const totalPaid = finalized.reduce((s, i) => s + i.paidAmountPaise, 0);
    const totalDue = finalized.reduce((s, i) => s + i.outstandingPaise, 0);

    const entries = Array.from(map.entries());
    return {
      title,
      dateRangeLabel,
      kpis: [
        { label: 'Finalized Invoices', value: String(finalized.length) },
        { label: 'Invoice Revenue', value: formatINR(totalRev) },
        { label: 'Amount Received', value: formatINR(totalPaid) },
        { label: 'Outstanding Dues', value: formatINR(totalDue) },
      ],
      columns: ['Period', 'Invoices', 'Revenue', 'Received', 'Outstanding'],
      rows: entries.map(([period, v]) => [
        period,
        v.count,
        formatINR(v.rev),
        formatINR(v.paid),
        formatINR(v.due),
      ]),
      chartData: entries.map(([label, v]) => ({
        label,
        valueRupees: Math.round(v.rev / 100),
      })),
      filterOptions,
    };
  };

  switch (reportKey) {
    case 'dailySales':
      return buildSalesGrouping('day', 'Daily Sales Report');
    case 'weeklySales':
      return buildSalesGrouping('week', 'Weekly Sales Report');
    case 'monthlySales':
      return buildSalesGrouping('month', 'Monthly Sales Report');
    case 'yearlySales':
      return buildSalesGrouping('year', 'Yearly Sales Report');

    case 'serviceRevenue': {
      const map = new Map<string, { count: number; rev: number }>();
      jobCards
        .filter((j) => inDateRange(j.createdAt, bounds.startIso, bounds.endIso) && j.status !== 'Cancelled')
        .forEach((j) => {
          j.selectedServices.forEach((s) => {
            if (filters.serviceName !== 'all' && s.name !== filters.serviceName) return;
            const cur = map.get(s.name) ?? { count: 0, rev: 0 };
            cur.count += 1;
            cur.rev += s.ratePaise;
            map.set(s.name, cur);
          });
        });
      const list = Array.from(map.entries()).sort((a, b) => b[1].rev - a[1].rev);
      return {
        title: 'Service-Wise Revenue Report',
        dateRangeLabel,
        kpis: [
          { label: 'Distinct Services', value: String(list.length) },
          {
            label: 'Total Service Revenue',
            value: formatINR(list.reduce((s, [, v]) => s + v.rev, 0)),
          },
        ],
        columns: ['Service Name', 'Jobs Count', 'Revenue'],
        rows: list.map(([name, v]) => [name, v.count, formatINR(v.rev)]),
        chartData: list.slice(0, 8).map(([label, v]) => ({
          label,
          valueRupees: Math.round(v.rev / 100),
        })),
        filterOptions,
      };
    }

    case 'expenses': {
      const totalExp = filteredExpenses.reduce((s, e) => s + e.amountPaise, 0);
      const catMap = new Map<string, number>();
      filteredExpenses.forEach((e) =>
        catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amountPaise),
      );
      return {
        title: 'Expense Report',
        dateRangeLabel,
        kpis: [
          { label: 'Expense Entries', value: String(filteredExpenses.length) },
          { label: 'Total Operating Expenses', value: formatINR(totalExp) },
        ],
        columns: ['Date', 'Title', 'Category', 'Mode', 'Amount'],
        rows: filteredExpenses.map((e) => [
          formatDateIN(e.expenseDate),
          e.title,
          e.category,
          e.mode,
          formatINR(e.amountPaise),
        ]),
        chartData: Array.from(catMap.entries()).map(([label, amt]) => ({
          label,
          valueRupees: Math.round(amt / 100),
        })),
        filterOptions,
      };
    }

    case 'profitLoss': {
      const finalized = filteredInvoices.filter((i) => i.isFinalized);
      const grossRev = finalized.reduce((s, i) => s + i.grandTotalPaise, 0);
      const cnDeduction = creditNotes
        .filter((cn) => inDateRange(cn.createdAt, bounds.startIso, bounds.endIso))
        .reduce((s, cn) => s + cn.amountPaise, 0);
      const netRevenue = Math.max(0, grossRev - cnDeduction);

      // COGS from parts used on invoiced/delivered job cards in range
      const invoicedJobIds = new Set(finalized.map((i) => i.jobCardId));
      const cogsPaise = jobCards
        .filter((j) => invoicedJobIds.has(j.id))
        .reduce(
          (sum, j) =>
            sum + j.partsUsed.reduce((ps, p) => ps + p.quantity * p.unitCostPaise, 0),
          0,
        );

      const operatingExpenses = filteredExpenses.reduce((s, e) => s + e.amountPaise, 0);
      const accountingProfit = netRevenue - cogsPaise - operatingExpenses;

      const collections = filteredPayments.reduce((s, p) => s + p.amountPaise, 0);
      const refundsTotal = filteredRefunds.reduce((s, r) => s + r.amountPaise, 0);
      const supPayTotal = purchases
        .filter((p) => inDateRange(p.purchaseDate, bounds.startIso, bounds.endIso))
        .reduce((s, p) => s + p.paidAmountPaise, 0);
      const cashSurplus = collections - refundsTotal - operatingExpenses - supPayTotal;

      return {
        title: 'Profit & Loss Report (Accounting)',
        dateRangeLabel,
        kpis: [
          { label: 'Net Invoice Revenue', value: formatINR(netRevenue) },
          { label: 'Parts COGS', value: formatINR(cogsPaise) },
          { label: 'Operating Expenses', value: formatINR(operatingExpenses) },
          { label: 'Accounting Net Profit', value: formatINR(accountingProfit) },
        ],
        columns: ['Financial Metric', 'Amount'],
        rows: [
          ['Gross Finalized Invoice Revenue', formatINR(grossRev)],
          ['Less: Credit Notes', formatINR(cnDeduction)],
          ['Net Revenue', formatINR(netRevenue)],
          ['Less: Parts Cost (COGS)', formatINR(cogsPaise)],
          ['Gross Profit', formatINR(netRevenue - cogsPaise)],
          ['Less: Operating Expenses', formatINR(operatingExpenses)],
          ['Accounting Net Profit', formatINR(accountingProfit)],
          ['--- Cash Flow Separation ---', '---'],
          ['Actual Collections Received', formatINR(collections)],
          ['Less: Refunds Paid', formatINR(refundsTotal)],
          ['Net Cash Surplus (After Exp & Sup Pay)', formatINR(cashSurplus)],
        ],
        chartData: [
          { label: 'Net Revenue', valueRupees: Math.round(netRevenue / 100) },
          { label: 'COGS', valueRupees: Math.round(cogsPaise / 100) },
          { label: 'Expenses', valueRupees: Math.round(operatingExpenses / 100) },
          { label: 'Net Profit', valueRupees: Math.round(accountingProfit / 100) },
        ],
        filterOptions,
      };
    }

    case 'customerHistory': {
      const custFiltered =
        filters.customerId === 'all'
          ? customers
          : customers.filter((c) => c.id === filters.customerId);

      // Compute live spent & outstanding from finalized invoices + opening dues
      const spentMap = new Map<string, number>();
      const invDueMap = new Map<string, number>();
      invoices
        .filter((i) => i.isFinalized)
        .forEach((i) => {
          spentMap.set(i.customerId, (spentMap.get(i.customerId) ?? 0) + i.grandTotalPaise);
          invDueMap.set(i.customerId, (invDueMap.get(i.customerId) ?? 0) + i.outstandingPaise);
        });

      const totalOutstanding = custFiltered.reduce(
        (s, c) => s + c.openingDuePaise + (invDueMap.get(c.id) ?? 0),
        0,
      );

      return {
        title: 'Customer History Report',
        dateRangeLabel,
        kpis: [
          { label: 'Customers', value: String(custFiltered.length) },
          { label: 'Total Outstanding', value: formatINR(totalOutstanding) },
        ],
        columns: ['Customer', 'Mobile', 'Total Spent', 'Outstanding Due'],
        rows: custFiltered.map((c) => [
          c.name,
          c.mobile,
          formatINR(spentMap.get(c.id) ?? 0),
          formatINR(c.openingDuePaise + (invDueMap.get(c.id) ?? 0)),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'inventory': {
      const prodFiltered =
        filters.productId === 'all'
          ? products
          : products.filter((p) => p.id === filters.productId);
      const valuation = prodFiltered.reduce(
        (s, p) => s + (p.currentStock > 0 ? p.currentStock * p.purchasePricePaise : 0),
        0,
      );
      return {
        title: 'Inventory / Stock Report',
        dateRangeLabel,
        kpis: [
          { label: 'Total SKUs', value: String(prodFiltered.length) },
          { label: 'Total Valuation', value: formatINR(valuation) },
        ],
        columns: ['SKU', 'Product', 'Category', 'Stock', 'Avg Cost', 'Valuation'],
        rows: prodFiltered.map((p) => [
          p.sku,
          p.name,
          p.category,
          `${p.currentStock} ${p.unit}`,
          formatINR(p.purchasePricePaise),
          formatINR(p.currentStock > 0 ? p.currentStock * p.purchasePricePaise : 0),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'supplierPurchase': {
      const purFiltered = purchases.filter((p) => {
        if (!inDateRange(p.purchaseDate, bounds.startIso.slice(0, 10), bounds.endIso.slice(0, 10))) {
          return false;
        }
        if (filters.supplierId !== 'all' && p.supplierId !== filters.supplierId) return false;
        return true;
      });
      return {
        title: 'Supplier Purchase Report',
        dateRangeLabel,
        kpis: [
          { label: 'Purchases', value: String(purFiltered.length) },
          {
            label: 'Total Purchased',
            value: formatINR(purFiltered.reduce((s, p) => s + p.totalAmountPaise, 0)),
          },
          {
            label: 'Payable Remaining',
            value: formatINR(purFiltered.reduce((s, p) => s + p.remainingPayablePaise, 0)),
          },
        ],
        columns: ['Purchase #', 'Date', 'Supplier', 'Bill #', 'Total', 'Payable'],
        rows: purFiltered.map((p) => [
          p.purchaseNumber,
          formatDateIN(p.purchaseDate),
          p.supplierName,
          p.invoiceNumber,
          formatINR(p.totalAmountPaise),
          formatINR(p.remainingPayablePaise),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'outstanding': {
      const unpaid = invoices.filter((i) => i.isFinalized && i.outstandingPaise > 0);
      return {
        title: 'Outstanding / Udhar Report',
        dateRangeLabel,
        kpis: [
          { label: 'Unpaid Invoices', value: String(unpaid.length) },
          {
            label: 'Total Invoice Dues',
            value: formatINR(unpaid.reduce((s, i) => s + i.outstandingPaise, 0)),
          },
        ],
        columns: ['Invoice #', 'Customer', 'Total', 'Paid', 'Outstanding'],
        rows: unpaid.map((i) => [
          i.invoiceNumber,
          i.customerName ?? '—',
          formatINR(i.grandTotalPaise),
          formatINR(i.paidAmountPaise),
          formatINR(i.outstandingPaise),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'paymentMode': {
      const modeMap = new Map<string, { count: number; total: number }>();
      filteredPayments.forEach((p) => {
        const cur = modeMap.get(p.method) ?? { count: 0, total: 0 };
        cur.count += 1;
        cur.total += p.amountPaise;
        modeMap.set(p.method, cur);
      });
      const list = Array.from(modeMap.entries());
      return {
        title: 'Payment Mode Report',
        dateRangeLabel,
        kpis: [
          { label: 'Payments', value: String(filteredPayments.length) },
          {
            label: 'Total Collected',
            value: formatINR(filteredPayments.reduce((s, p) => s + p.amountPaise, 0)),
          },
        ],
        columns: ['Payment Mode', 'Transactions', 'Total Collected'],
        rows: list.map(([mode, v]) => [mode, v.count, formatINR(v.total)]),
        chartData: list.map(([label, v]) => ({
          label,
          valueRupees: Math.round(v.total / 100),
        })),
        filterOptions,
      };
    }

    case 'rework': {
      const reworks = jobCards.filter(
        (j) => Boolean(j.reworkOfJobCardId) && inDateRange(j.createdAt, bounds.startIso, bounds.endIso),
      );
      return {
        title: 'Rework Report',
        dateRangeLabel,
        kpis: [{ label: 'Rework Job Cards', value: String(reworks.length) }],
        columns: ['Job Card #', 'Date', 'Customer', 'Bike', 'Status', 'Total'],
        rows: reworks.map((j) => [
          j.jobCardNumber,
          formatDateIN(j.createdAt),
          j.customerName,
          j.bikeRegNumber,
          j.status,
          formatINR(j.totalAmountPaise),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'returns': {
      const filteredRet = returns.filter((r) =>
        inDateRange(r.createdAt, bounds.startIso, bounds.endIso),
      );
      return {
        title: 'Parts Returns Report',
        dateRangeLabel,
        kpis: [{ label: 'Return Entries', value: String(filteredRet.length) }],
        columns: ['Date', 'Job Card', 'Product', 'Qty', 'Refunded', 'Reason'],
        rows: filteredRet.map((r) => [
          formatDateIN(String(r.createdAt ?? '')),
          String(r.jobCardId ?? '—'),
          String(r.productName ?? r.productId ?? '—'),
          Number(r.quantity ?? 0),
          formatINR(Number(r.refundAmountPaise ?? 0)),
          String(r.reason ?? '—'),
        ]),
        chartData: [],
        filterOptions,
      };
    }

    case 'refunds': {
      return {
        title: 'Refund Report',
        dateRangeLabel,
        kpis: [
          { label: 'Refunds Issued', value: String(filteredRefunds.length) },
          {
            label: 'Total Refunded',
            value: formatINR(filteredRefunds.reduce((s, r) => s + r.amountPaise, 0)),
          },
        ],
        columns: ['Date', 'Customer', 'Type', 'Mode', 'Amount', 'Reason'],
        rows: filteredRefunds.map((r) => [
          formatDateIN(r.refundedAt),
          r.customerName ?? '—',
          r.refundType,
          r.method,
          formatINR(r.amountPaise),
          r.reason,
        ]),
        chartData: [],
        filterOptions,
      };
    }
  }
}

