import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { formatINR } from '@/utils/format';
import type { Bike, Customer } from '@/types/customer';
import type { Invoice } from '@/types/billing';
import type { Product } from '@/types/inventory';
import type { Supplier } from '@/types/supplier';
import type {
  ErpNotification,
  NotificationPriority,
  NotificationType,
  ServiceReminderItem,
} from '@/types/notification';

const BROWSER_NOTIF_ENABLED_KEY = 'aa_browser_notif_enabled';

export type BrowserNotifSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getBrowserNotificationStatus(): {
  permission: BrowserNotifSupportState;
  enabled: boolean;
} {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', enabled: false };
  }
  const enabled = localStorage.getItem(BROWSER_NOTIF_ENABLED_KEY) !== 'false';
  return {
    permission: window.Notification.permission as BrowserNotifSupportState,
    enabled,
  };
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (window.Notification.permission !== 'default') {
    return window.Notification.permission as BrowserNotifSupportState;
  }
  const result = await window.Notification.requestPermission();
  localStorage.setItem(BROWSER_NOTIF_ENABLED_KEY, result === 'granted' ? 'true' : 'false');
  return result as BrowserNotifSupportState;
}

export function setBrowserNotificationsEnabled(enabled: boolean): void {
  localStorage.setItem(BROWSER_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
}

function maybeSendBrowserNotification(title: string, body: string): void {
  const status = getBrowserNotificationStatus();
  if (status.permission === 'granted' && status.enabled) {
    try {
      new window.Notification(title, { body });
    } catch {
      // Ignore browser-specific Notification constructor restrictions
    }
  }
}

/**
 * Creates a notification only if its deterministic ID does not already exist (prevents duplicates).
 */
export async function emitErpNotification(input: {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedRecordId?: string | null;
  relatedRoute?: string | null;
  priority?: NotificationPriority;
  sendBrowserPush?: boolean;
}): Promise<void> {
  const existing = await db.notifications.get(input.id);
  if (existing) return;

  const notif: ErpNotification = {
    id: input.id,
    type: input.type,
    title: input.title,
    message: input.message,
    createdAt: new Date().toISOString(),
    read: false,
    relatedRecordId: input.relatedRecordId ?? null,
    relatedRoute: input.relatedRoute ?? null,
    priority: input.priority ?? 'medium',
  };

  await db.notifications.put(notif);
  if (input.sendBrowserPush) {
    maybeSendBrowserNotification(notif.title, notif.message);
  }
}

export async function listNotifications(): Promise<ErpNotification[]> {
  const all = await db.notifications.toArray();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markNotificationRead(id: string): Promise<void> {
  await db.notifications.update(id, { read: true });
}

export async function markAllNotificationsRead(): Promise<void> {
  const unread = await db.notifications.filter((n) => !n.read).toArray();
  await Promise.all(unread.map((n) => db.notifications.update(n.id, { read: true })));
}

/**
 * Scans live ERP state to generate non-duplicate operational alerts (Low Stock, Overdue Dues, Supplier Dues).
 */
export async function syncOperationalAlerts(): Promise<ErpNotification[]> {
  if (firestoreDb && navigator.onLine) {
    const todayKey = new Date().toISOString().slice(0, 10);
    const [prodSnap, invSnap, supSnap] = await Promise.all([
      getDocs(collection(firestoreDb, 'products')),
      getDocs(collection(firestoreDb, 'invoices')),
      getDocs(collection(firestoreDb, 'suppliers')),
    ]);

    for (const d of prodSnap.docs) {
      const p = d.data() as Product;
      if (!p.isDeleted && p.currentStock <= p.minStockLevel) {
        await emitErpNotification({
          id: `low_stock_${p.id}_${todayKey}`,
          type: 'LowStock',
          title: 'Low Stock Alert',
          message: `${p.name} (${p.sku}) is at ${p.currentStock} ${p.unit}.`,
          relatedRecordId: p.id,
          relatedRoute: '/inventory',
          priority: p.currentStock <= 0 ? 'high' : 'medium',
        });
      }
    }

    for (const d of invSnap.docs) {
      const inv = d.data() as Invoice;
      if (inv.isFinalized && inv.outstandingPaise > 0 && inv.dueDate && inv.dueDate < todayKey) {
        await emitErpNotification({
          id: `overdue_inv_${inv.id}_${todayKey}`,
          type: 'PaymentPending',
          title: 'Payment Overdue',
          message: `Invoice ${inv.invoiceNumber} (${inv.customerName ?? 'Customer'}) has ${formatINR(inv.outstandingPaise)} overdue.`,
          relatedRecordId: inv.id,
          relatedRoute: `/billing/invoices/${inv.id}`,
          priority: 'high',
        });
      }
    }

    for (const d of supSnap.docs) {
      const sup = d.data() as Supplier;
      if (!sup.isDeleted && sup.payableBalancePaise > 0) {
        await emitErpNotification({
          id: `sup_due_${sup.id}_${todayKey}`,
          type: 'SupplierDue',
          title: 'Supplier Payment Due',
          message: `${sup.name} has ${formatINR(sup.payableBalancePaise)} payable.`,
          relatedRecordId: sup.id,
          relatedRoute: `/suppliers/${sup.id}`,
          priority: 'medium',
        });
      }
    }
  }

  return listNotifications();
}

export async function listServiceReminders(): Promise<ServiceReminderItem[]> {
  if (!firestoreDb) return [];
  const [bikeSnap, custSnap] = await Promise.all([
    getDocs(collection(firestoreDb, 'bikes')),
    getDocs(collection(firestoreDb, 'customers')),
  ]);

  const custMap = new Map<string, Customer>();
  custSnap.forEach((d) => {
    const c = d.data() as Customer;
    if (!c.isDeleted) custMap.set(c.id, c);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const reminders: ServiceReminderItem[] = [];

  bikeSnap.forEach((d) => {
    const b = d.data() as Bike;
    if (b.isDeleted || !b.nextServiceDueDate) return;
    const cust = custMap.get(b.customerId);
    if (!cust) return;
    const due = new Date(b.nextServiceDueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    reminders.push({
      bikeId: b.id,
      registrationNumber: b.registrationNumber,
      bikeModel: `${b.brand} ${b.model}`.trim(),
      customerId: cust.id,
      customerName: cust.name,
      customerMobile: cust.mobile,
      dueDate: b.nextServiceDueDate,
      overdueDays: diffDays > 0 ? diffDays : 0,
      intervalDays: b.serviceIntervalDays,
    });
  });

  return reminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function updateBikeServiceReminder(
  bikeId: string,
  manualDueDate: string | null,
  intervalDays: number | null,
): Promise<void> {
  if (!firestoreDb) return;
  let computedDue = manualDueDate;
  if (!computedDue && intervalDays && intervalDays > 0) {
    const d = new Date();
    d.setDate(d.getDate() + intervalDays);
    computedDue = d.toISOString().slice(0, 10);
  }
  await updateDoc(doc(firestoreDb, 'bikes', bikeId), {
    nextServiceDueDate: computedDue,
    serviceIntervalDays: intervalDays,
    updatedAt: new Date().toISOString(),
  });
}

