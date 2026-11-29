import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';

export type DashboardFilterPreset =
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'custom';

export interface DateRangeBounds {
  startIso: string;
  endIso: string;
}

export interface DashboardKPIs {
  revenuePaise: number;
  expensesPaise: number;
  netProfitPaise: number;
  bikesReceived: number;
  pendingJobs: number;
  inProgressJobs: number;
  readyForDelivery: number;
  deliveredBikes: number;
  totalCustomers: number;
  inventoryValuePaise: number;
  lowStockProducts: number;
  outstandingDuesPaise: number;
}

export interface DashboardTargets {
  revenueTargetPaise: number;
  jobCardTarget: number;
  revenueAchievementPct: number;
  jobCardAchievementPct: number;
}

export interface ChartPoint {
  dateLabel: string;
  revenueRupees: number;
  expensesRupees: number;
}

export interface DashboardListItem {
  id: string;
  title: string;
  subtitle: string;
  valueText?: string;
  status?: string;
}

export interface DashboardSnapshot {
  kpis: DashboardKPIs;
  targets: DashboardTargets;
  chartSeries: ChartPoint[];
  recentJobCards: DashboardListItem[];
  recentPayments: DashboardListItem[];
  recentExpenses: DashboardListItem[];
  recentPurchases: DashboardListItem[];
  lowStockAlerts: DashboardListItem[];
  serviceReminders: DashboardListItem[];
  supplierDues: DashboardListItem[];
}

export function getDateRangeBounds(
  preset: DashboardFilterPreset,
  customStart?: string,
  customEnd?: string,
): DateRangeBounds {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  let start = startOfDay(now);
  let end = endOfDay(now);

  switch (preset) {
    case 'today':
      break;
    case 'yesterday': {
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      start = startOfDay(y);
      end = endOfDay(y);
      break;
    }
    case 'thisWeek': {
      const day = now.getDay();
      const diffToMonday = day === 0 ? 6 : day - 1;
      const mon = new Date(now);
      mon.setDate(now.getDate() - diffToMonday);
      start = startOfDay(mon);
      break;
    }
    case 'thisMonth':
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      break;
    case 'lastMonth':
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;
    case 'thisYear':
      start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      break;
    case 'custom': {
      if (customStart) start = startOfDay(new Date(customStart));
      if (customEnd) end = endOfDay(new Date(customEnd));
      break;
    }
  }

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function inRange(iso: unknown, bounds: DateRangeBounds): boolean {
  if (typeof iso !== 'string') return false;
  return iso >= bounds.startIso && iso <= bounds.endIso;
}

function formatPaiseShort(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function fetchDashboardSnapshot(bounds: DateRangeBounds): Promise<DashboardSnapshot> {
  const empty: DashboardSnapshot = {
    kpis: {
      revenuePaise: 0,
      expensesPaise: 0,
      netProfitPaise: 0,
      bikesReceived: 0,
      pendingJobs: 0,
      inProgressJobs: 0,
      readyForDelivery: 0,
      deliveredBikes: 0,
      totalCustomers: 0,
      inventoryValuePaise: 0,
      lowStockProducts: 0,
      outstandingDuesPaise: 0,
    },
    targets: {
      revenueTargetPaise: 0,
      jobCardTarget: 0,
      revenueAchievementPct: 0,
      jobCardAchievementPct: 0,
    },
    chartSeries: [],
    recentJobCards: [],
    recentPayments: [],
    recentExpenses: [],
    recentPurchases: [],
    lowStockAlerts: [],
    serviceReminders: [],
    supplierDues: [],
  };

  if (!firestoreDb) return empty;

  const [
    settingsSnap,
    invoicesSnap,
    expensesSnap,
    jobCardsSnap,
    customersSnap,
    productsSnap,
    paymentsSnap,
    purchasesSnap,
    suppliersSnap,
    bikesSnap,
  ] = await Promise.all([
    getDoc(doc(firestoreDb, 'settings', 'business')),
    getDocs(query(collection(firestoreDb, 'invoices'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(query(collection(firestoreDb, 'expenses'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(query(collection(firestoreDb, 'jobCards'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(query(collection(firestoreDb, 'customers'), limit(500))),
    getDocs(query(collection(firestoreDb, 'products'), limit(500))),
    getDocs(query(collection(firestoreDb, 'payments'), orderBy('createdAt', 'desc'), limit(20))),
    getDocs(query(collection(firestoreDb, 'purchases'), orderBy('createdAt', 'desc'), limit(20))),
    getDocs(query(collection(firestoreDb, 'suppliers'), limit(200))),
    getDocs(query(collection(firestoreDb, 'bikes'), limit(200))),
  ]);

  let revenuePaise = 0;
  let outstandingDuesPaise = 0;
  const chartMap = new Map<string, { revenue: number; expenses: number }>();

  invoicesSnap.forEach((d) => {
    const data = d.data();
    if (data.isFinalized) {
      const due = Number(data.outstandingPaise ?? 0);
      if (due > 0) outstandingDuesPaise += due;
      if (inRange(data.createdAt, bounds)) {
        const total = Number(data.grandTotalPaise ?? 0);
        revenuePaise += total;
        const dayKey = String(data.createdAt).slice(0, 10);
        const cur = chartMap.get(dayKey) ?? { revenue: 0, expenses: 0 };
        cur.revenue += total;
        chartMap.set(dayKey, cur);
      }
    }
  });

  let expensesPaise = 0;
  const recentExpenses: DashboardListItem[] = [];
  expensesSnap.forEach((d) => {
    const data = d.data();
    const amt = Number(data.amountPaise ?? 0);
    if (inRange(data.expenseDate ?? data.createdAt, bounds)) {
      expensesPaise += amt;
      const dayKey = String(data.expenseDate ?? data.createdAt).slice(0, 10);
      const cur = chartMap.get(dayKey) ?? { revenue: 0, expenses: 0 };
      cur.expenses += amt;
      chartMap.set(dayKey, cur);
    }
    if (recentExpenses.length < 5) {
      recentExpenses.push({
        id: d.id,
        title: String(data.title ?? 'Expense'),
        subtitle: String(data.category ?? ''),
        valueText: formatPaiseShort(amt),
      });
    }
  });

  let bikesReceived = 0;
  let pendingJobs = 0;
  let inProgressJobs = 0;
  let readyForDelivery = 0;
  let deliveredBikes = 0;
  const recentJobCards: DashboardListItem[] = [];

  jobCardsSnap.forEach((d) => {
    const data = d.data();
    if (data.isDeleted) return;
    const status = String(data.status ?? '');
    if (inRange(data.createdAt, bounds)) bikesReceived += 1;
    if (status === 'Pending' || status === 'Received') pendingJobs += 1;
    if (status === 'In Progress' || status === 'Washing') inProgressJobs += 1;
    if (status === 'Ready') readyForDelivery += 1;
    if (status === 'Delivered' && inRange(data.deliveredAt ?? data.updatedAt, bounds)) {
      deliveredBikes += 1;
    }
    if (recentJobCards.length < 5) {
      recentJobCards.push({
        id: d.id,
        title: String(data.jobCardNumber ?? d.id),
        subtitle: String(data.receivingCondition?.complaintAndWorkDescription ?? 'Workshop job'),
        status,
        valueText: formatPaiseShort(Number(data.totalAmountPaise ?? 0)),
      });
    }
  });

  let totalCustomers = 0;
  customersSnap.forEach((d) => {
    const data = d.data();
    if (!data.isDeleted) {
      totalCustomers += 1;
      outstandingDuesPaise += Number(data.openingDuePaise ?? 0);
    }
  });

  let inventoryValuePaise = 0;
  let lowStockProducts = 0;
  const lowStockAlerts: DashboardListItem[] = [];

  productsSnap.forEach((d) => {
    const data = d.data();
    if (data.isDeleted) return;
    const stock = Number(data.currentStock ?? 0);
    const minStock = Number(data.minStockLevel ?? 0);
    const cost = Number(data.purchasePricePaise ?? 0);
    if (stock > 0) inventoryValuePaise += stock * cost;
    if (stock <= minStock) {
      lowStockProducts += 1;
      if (lowStockAlerts.length < 5) {
        lowStockAlerts.push({
          id: d.id,
          title: String(data.name ?? 'Product'),
          subtitle: `SKU: ${String(data.sku ?? '—')}`,
          valueText: `${stock} ${String(data.unit ?? 'pcs')}`,
          status: stock <= 0 ? 'Out of Stock' : 'Low Stock',
        });
      }
    }
  });

  const recentPayments: DashboardListItem[] = [];
  paymentsSnap.forEach((d) => {
    if (recentPayments.length >= 5) return;
    const data = d.data();
    recentPayments.push({
      id: d.id,
      title: String(data.receiptNumber ?? 'Payment'),
      subtitle: String(data.method ?? ''),
      valueText: formatPaiseShort(Number(data.amountPaise ?? 0)),
    });
  });

  const recentPurchases: DashboardListItem[] = [];
  purchasesSnap.forEach((d) => {
    if (recentPurchases.length >= 5) return;
    const data = d.data();
    recentPurchases.push({
      id: d.id,
      title: String(data.invoiceNumber ?? 'Purchase'),
      subtitle: String(data.purchaseDate ?? ''),
      valueText: formatPaiseShort(Number(data.totalAmountPaise ?? 0)),
    });
  });

  const supplierDues: DashboardListItem[] = [];
  suppliersSnap.forEach((d) => {
    const data = d.data();
    if (data.isDeleted) return;
    const payable = Number(data.payableBalancePaise ?? 0);
    if (payable > 0 && supplierDues.length < 5) {
      supplierDues.push({
        id: d.id,
        title: String(data.name ?? 'Supplier'),
        subtitle: String(data.mobile ?? ''),
        valueText: formatPaiseShort(payable),
      });
    }
  });

  const serviceReminders: DashboardListItem[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);
  bikesSnap.forEach((d) => {
    const data = d.data();
    if (data.isDeleted || !data.nextServiceDueDate) return;
    if (String(data.nextServiceDueDate) >= todayIso && serviceReminders.length < 5) {
      serviceReminders.push({
        id: d.id,
        title: String(data.registrationNumber ?? 'Bike'),
        subtitle: `${String(data.brand ?? '')} ${String(data.model ?? '')}`.trim(),
        valueText: String(data.nextServiceDueDate),
      });
    }
  });

  const settingsData = settingsSnap.exists() ? settingsSnap.data() : {};
  const revenueTargetPaise = Number(settingsData.dailyRevenueTargetPaise ?? 0);
  const jobCardTarget = Number(settingsData.dailyJobCardTarget ?? 0);

  const revenueAchievementPct =
    revenueTargetPaise > 0 ? Math.min(100, Math.round((revenuePaise / revenueTargetPaise) * 100)) : 0;
  const jobCardAchievementPct =
    jobCardTarget > 0 ? Math.min(100, Math.round((bikesReceived / jobCardTarget) * 100)) : 0;

  const chartSeries: ChartPoint[] = Array.from(chartMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateLabel, vals]) => ({
      dateLabel,
      revenueRupees: Math.round(vals.revenue / 100),
      expensesRupees: Math.round(vals.expenses / 100),
    }));

  return {
    kpis: {
      revenuePaise,
      expensesPaise,
      netProfitPaise: revenuePaise - expensesPaise,
      bikesReceived,
      pendingJobs,
      inProgressJobs,
      readyForDelivery,
      deliveredBikes,
      totalCustomers,
      inventoryValuePaise,
      lowStockProducts,
      outstandingDuesPaise,
    },
    targets: {
      revenueTargetPaise,
      jobCardTarget,
      revenueAchievementPct,
      jobCardAchievementPct,
    },
    chartSeries,
    recentJobCards,
    recentPayments,
    recentExpenses,
    recentPurchases,
    lowStockAlerts,
    serviceReminders,
    supplierDues,
  };
}

