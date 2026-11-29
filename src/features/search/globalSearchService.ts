import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { formatDateIN, formatINR, normalizeRegNumber } from '@/utils/format';
import type { Invoice } from '@/types/billing';

export interface GlobalSearchResult {
  id: string;
  recordType: 'Customer' | 'Bike' | 'Job Card' | 'Invoice' | 'Product' | 'Supplier';
  identifier: string;
  details: string;
  status: string;
  dateLabel: string;
  route: string;
}

/**
 * Lightweight Global Search:
 * Queries local IndexedDB (Dexie) first for zero-read instant matching across Customers, Bikes,
 * Job Cards, Products, and Suppliers, plus a bounded Firestore query (limit 100) for Invoices.
 */
export async function runGlobalSearch(rawQuery: string): Promise<GlobalSearchResult[]> {
  const q = rawQuery.trim().toLowerCase();
  if (q.length < 2) return [];

  const qNorm = normalizeRegNumber(rawQuery);
  const results: GlobalSearchResult[] = [];

  const [customers, bikes, jobCards, products, suppliers] = await Promise.all([
    db.customers.toArray(),
    db.bikes.toArray(),
    db.jobCards.toArray(),
    db.products.toArray(),
    db.suppliers.toArray(),
  ]);

  customers
    .filter(
      (c) =>
        !c.isDeleted &&
        (c.name.toLowerCase().includes(q) ||
          c.mobile.includes(q) ||
          (c.alternateMobile ?? '').includes(q)),
    )
    .slice(0, 8)
    .forEach((c) => {
      results.push({
        id: c.id,
        recordType: 'Customer',
        identifier: c.name,
        details: `${c.mobile} • ${c.address}`,
        status: c.outstandingPaise > 0 ? `Due ${formatINR(c.outstandingPaise)}` : 'Clear',
        dateLabel: formatDateIN(c.createdAt),
        route: `/customers/${c.id}`,
      });
    });

  bikes
    .filter(
      (b) =>
        !b.isDeleted &&
        (b.registrationNumber.toLowerCase().includes(q) ||
          (qNorm.length >= 2 && b.normalizedRegNumber.includes(qNorm)) ||
          b.model.toLowerCase().includes(q) ||
          b.brand.toLowerCase().includes(q)),
    )
    .slice(0, 8)
    .forEach((b) => {
      results.push({
        id: b.id,
        recordType: 'Bike',
        identifier: b.registrationNumber,
        details: `${b.brand} ${b.model} (${b.color})`,
        status: b.fuelType,
        dateLabel: formatDateIN(b.createdAt),
        route: `/customers/${b.customerId}`,
      });
    });

  jobCards
    .filter(
      (j) =>
        !j.isDeleted &&
        (j.jobCardNumber.toLowerCase().includes(q) ||
          j.customerName.toLowerCase().includes(q) ||
          j.customerMobile.includes(q) ||
          j.bikeRegNumber.toLowerCase().includes(q)),
    )
    .slice(0, 8)
    .forEach((j) => {
      results.push({
        id: j.id,
        recordType: 'Job Card',
        identifier: j.jobCardNumber,
        details: `${j.customerName} • ${j.bikeRegNumber}`,
        status: j.status,
        dateLabel: formatDateIN(j.createdAt),
        route: `/job-cards/${j.id}`,
      });
    });

  products
    .filter(
      (p) =>
        !p.isDeleted &&
        (p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q)),
    )
    .slice(0, 8)
    .forEach((p) => {
      results.push({
        id: p.id,
        recordType: 'Product',
        identifier: `${p.name} (${p.sku})`,
        details: `${p.category} • Stock: ${p.currentStock} ${p.unit}`,
        status: formatINR(p.sellingPricePaise),
        dateLabel: formatDateIN(p.updatedAt),
        route: '/inventory',
      });
    });

  suppliers
    .filter(
      (s) =>
        !s.isDeleted &&
        (s.name.toLowerCase().includes(q) || s.mobile.includes(q)),
    )
    .slice(0, 5)
    .forEach((s) => {
      results.push({
        id: s.id,
        recordType: 'Supplier',
        identifier: s.name,
        details: s.mobile || s.address,
        status: s.payableBalancePaise > 0 ? `Payable ${formatINR(s.payableBalancePaise)}` : 'Settled',
        dateLabel: formatDateIN(s.createdAt),
        route: `/suppliers/${s.id}`,
      });
    });

  // Bounded Firestore query for Invoices if online
  if (firestoreDb && navigator.onLine) {
    try {
      const invSnap = await getDocs(
        query(collection(firestoreDb, 'invoices'), orderBy('createdAt', 'desc'), limit(100)),
      );
      invSnap.docs
        .map((d) => d.data() as Invoice)
        .filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(q) ||
            (inv.customerName ?? '').toLowerCase().includes(q) ||
            (inv.bikeRegNumber ?? '').toLowerCase().includes(q),
        )
        .slice(0, 8)
        .forEach((inv) => {
          results.push({
            id: inv.id,
            recordType: 'Invoice',
            identifier: inv.invoiceNumber,
            details: `${inv.customerName ?? 'Customer'} • ${formatINR(inv.grandTotalPaise)}`,
            status: inv.paymentStatus,
            dateLabel: formatDateIN(inv.createdAt),
            route: `/billing/invoices/${inv.id}`,
          });
        });
    } catch {
      // Offline / read error ignored gracefully
    }
  }

  return results.slice(0, 25);
}

