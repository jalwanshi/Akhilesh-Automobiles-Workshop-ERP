import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { normalizeRegNumber } from '@/utils/format';
import type { Bike, Customer } from '@/types/customer';
import type { BikeFormValues, CustomerFormValues } from '@/schemas/customerSchema';

export interface CustomerProfileData {
  customer: Customer;
  bikes: Bike[];
  jobCards: Array<{
    id: string;
    jobCardNumber: string;
    bikeId: string;
    status: string;
    totalAmountPaise: number;
    createdAt: string;
    complaint: string;
  }>;
  payments: Array<{
    id: string;
    receiptNumber: string;
    amountPaise: number;
    method: string;
    paidAt: string;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    createdAt: string;
    grandTotalPaise: number;
    paidAmountPaise: number;
    outstandingPaise: number;
    paymentStatus: string;
  }>;
  computedTotalSpentPaise: number;
  computedOutstandingPaise: number;
}

function rupeesToPaise(val: string): number {
  if (!val.trim()) return 0;
  return Math.round(Number(val) * 100);
}

export async function listCustomersAndBikes(): Promise<{
  customers: Customer[];
  bikes: Bike[];
}> {
  if (!firestoreDb) {
    const [customers, bikes] = await Promise.all([
      db.customers.toArray(),
      db.bikes.toArray(),
    ]);
    return { customers, bikes };
  }

  const [custSnap, bikeSnap] = await Promise.all([
    getDocs(query(collection(firestoreDb, 'customers'), orderBy('createdAt', 'desc'))),
    getDocs(query(collection(firestoreDb, 'bikes'), orderBy('createdAt', 'desc'))),
  ]);

  const customers: Customer[] = custSnap.docs.map((d) => d.data() as Customer);
  const bikes: Bike[] = bikeSnap.docs.map((d) => d.data() as Bike);

  await Promise.all([db.customers.bulkPut(customers), db.bikes.bulkPut(bikes)]);
  return { customers, bikes };
}

export async function createCustomer(values: CustomerFormValues): Promise<Customer> {
  const mobile = values.mobile.trim();
  const { customers } = await listCustomersAndBikes();
  const duplicate = customers.find((c) => !c.isDeleted && c.mobile === mobile);
  if (duplicate) {
    throw new Error(`A customer with mobile ${mobile} already exists (${duplicate.name}).`);
  }

  const now = new Date().toISOString();
  const openingDuePaise = rupeesToPaise(values.openingDueRupees);
  const customer: Customer = {
    id: crypto.randomUUID(),
    name: values.name.trim(),
    mobile,
    alternateMobile: values.alternateMobile.trim() || null,
    address: values.address.trim(),
    bikeOwnerName: values.bikeOwnerName.trim() || null,
    openingDuePaise,
    totalSpentPaise: 0,
    outstandingPaise: openingDuePaise,
    isDeleted: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    _version: 1,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'customers', customer.id), customer);
  }
  await db.customers.put(customer);
  return customer;
}

export async function updateCustomer(
  existing: Customer,
  values: CustomerFormValues,
): Promise<Customer> {
  const mobile = values.mobile.trim();
  const { customers } = await listCustomersAndBikes();
  const duplicate = customers.find(
    (c) => !c.isDeleted && c.id !== existing.id && c.mobile === mobile,
  );
  if (duplicate) {
    throw new Error(`Another customer already uses mobile ${mobile} (${duplicate.name}).`);
  }

  const openingDuePaise = rupeesToPaise(values.openingDueRupees);
  const openingDiff = openingDuePaise - existing.openingDuePaise;
  const updated: Customer = {
    ...existing,
    name: values.name.trim(),
    mobile,
    alternateMobile: values.alternateMobile.trim() || null,
    address: values.address.trim(),
    bikeOwnerName: values.bikeOwnerName.trim() || null,
    openingDuePaise,
    outstandingPaise: Math.max(0, existing.outstandingPaise + openingDiff),
    updatedAt: new Date().toISOString(),
    _version: existing._version + 1,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'customers', updated.id), updated);
  }
  await db.customers.put(updated);
  return updated;
}

export async function softDeleteCustomer(customerId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'customers', customerId), {
      isDeleted: true,
      deletedAt: now,
      updatedAt: now,
    });
  }
  await db.customers.update(customerId, { isDeleted: true, deletedAt: now, updatedAt: now });
}

export async function restoreCustomer(customerId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'customers', customerId), {
      isDeleted: false,
      deletedAt: null,
      updatedAt: now,
    });
  }
  await db.customers.update(customerId, { isDeleted: false, deletedAt: null, updatedAt: now });
}

export async function createBike(customerId: string, values: BikeFormValues): Promise<Bike> {
  const normalized = normalizeRegNumber(values.registrationNumber);
  const { bikes } = await listCustomersAndBikes();
  const duplicate = bikes.find((b) => !b.isDeleted && b.normalizedRegNumber === normalized);
  if (duplicate) {
    throw new Error(
      `Vehicle ${values.registrationNumber.toUpperCase()} is already registered in the system.`,
    );
  }

  const now = new Date().toISOString();
  const bike: Bike = {
    id: crypto.randomUUID(),
    customerId,
    brand: values.brand.trim(),
    model: values.model.trim(),
    registrationNumber: values.registrationNumber.trim().toUpperCase(),
    normalizedRegNumber: normalized,
    color: values.color.trim(),
    fuelType: values.fuelType,
    currentOdometerKm: values.currentOdometerKm,
    lastServiceDate: null,
    nextServiceDueDate: null,
    serviceIntervalDays: null,
    isDeleted: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    _version: 1,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'bikes', bike.id), bike);
  }
  await db.bikes.put(bike);
  return bike;
}

export async function updateBike(existing: Bike, values: BikeFormValues): Promise<Bike> {
  const normalized = normalizeRegNumber(values.registrationNumber);
  const { bikes } = await listCustomersAndBikes();
  const duplicate = bikes.find(
    (b) => !b.isDeleted && b.id !== existing.id && b.normalizedRegNumber === normalized,
  );
  if (duplicate) {
    throw new Error(
      `Another bike already has registration number ${values.registrationNumber.toUpperCase()}.`,
    );
  }

  const updated: Bike = {
    ...existing,
    brand: values.brand.trim(),
    model: values.model.trim(),
    registrationNumber: values.registrationNumber.trim().toUpperCase(),
    normalizedRegNumber: normalized,
    color: values.color.trim(),
    fuelType: values.fuelType,
    currentOdometerKm: values.currentOdometerKm,
    updatedAt: new Date().toISOString(),
    _version: existing._version + 1,
  };

  if (firestoreDb) {
    await setDoc(doc(firestoreDb, 'bikes', updated.id), updated);
  }
  await db.bikes.put(updated);
  return updated;
}

export async function softDeleteBike(bikeId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'bikes', bikeId), {
      isDeleted: true,
      deletedAt: now,
      updatedAt: now,
    });
  }
  await db.bikes.update(bikeId, { isDeleted: true, deletedAt: now, updatedAt: now });
}

export async function restoreBike(bikeId: string): Promise<void> {
  const now = new Date().toISOString();
  if (firestoreDb) {
    await updateDoc(doc(firestoreDb, 'bikes', bikeId), {
      isDeleted: false,
      deletedAt: null,
      updatedAt: now,
    });
  }
  await db.bikes.update(bikeId, { isDeleted: false, deletedAt: null, updatedAt: now });
}

export async function fetchCustomerProfile(customerId: string): Promise<CustomerProfileData | null> {
  let customer: Customer | undefined;
  if (firestoreDb) {
    const snap = await getDoc(doc(firestoreDb, 'customers', customerId));
    if (snap.exists()) customer = snap.data() as Customer;
  } else {
    customer = await db.customers.get(customerId);
  }
  if (!customer) return null;

  let bikes: Bike[] = [];
  const jobCards: CustomerProfileData['jobCards'] = [];
  const payments: CustomerProfileData['payments'] = [];
  const invoices: CustomerProfileData['invoices'] = [];
  let invoiceTotalPaise = 0;
  let invoiceOutstandingPaise = 0;

  if (firestoreDb) {
    const [bikeSnap, jcSnap, invSnap, paySnap] = await Promise.all([
      getDocs(query(collection(firestoreDb, 'bikes'), where('customerId', '==', customerId))),
      getDocs(query(collection(firestoreDb, 'jobCards'), where('customerId', '==', customerId))),
      getDocs(query(collection(firestoreDb, 'invoices'), where('customerId', '==', customerId))),
      getDocs(query(collection(firestoreDb, 'payments'), where('customerId', '==', customerId))),
    ]);

    bikes = bikeSnap.docs.map((d) => d.data() as Bike).filter((b) => !b.isDeleted);

    jcSnap.forEach((d) => {
      const data = d.data();
      if (data.isDeleted) return;
      jobCards.push({
        id: d.id,
        jobCardNumber: String(data.jobCardNumber ?? d.id),
        bikeId: String(data.bikeId ?? ''),
        status: String(data.status ?? ''),
        totalAmountPaise: Number(data.totalAmountPaise ?? 0),
        createdAt: String(data.createdAt ?? ''),
        complaint: String(data.receivingCondition?.complaintAndWorkDescription ?? '—'),
      });
    });

    invSnap.forEach((d) => {
      const data = d.data();
      if (data.isFinalized) {
        const grandTotalPaise = Number(data.grandTotalPaise ?? 0);
        const outstandingPaise = Number(data.outstandingPaise ?? 0);
        invoiceTotalPaise += grandTotalPaise;
        invoiceOutstandingPaise += outstandingPaise;
        invoices.push({
          id: d.id,
          invoiceNumber: String(data.invoiceNumber ?? d.id),
          createdAt: String(data.createdAt ?? ''),
          grandTotalPaise,
          paidAmountPaise: Number(data.paidAmountPaise ?? 0),
          outstandingPaise,
          paymentStatus: String(data.paymentStatus ?? 'Unpaid'),
        });
      }
    });

    paySnap.forEach((d) => {
      const data = d.data();
      payments.push({
        id: d.id,
        receiptNumber: String(data.receiptNumber ?? d.id),
        amountPaise: Number(data.amountPaise ?? 0),
        method: String(data.method ?? ''),
        paidAt: String(data.paidAt ?? data.createdAt ?? ''),
      });
    });
  } else {
    bikes = (await db.bikes.where('customerId').equals(customerId).toArray()).filter(
      (b) => !b.isDeleted,
    );
  }

  jobCards.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  payments.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  invoices.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    customer,
    bikes,
    jobCards,
    payments,
    invoices,
    computedTotalSpentPaise: invoiceTotalPaise,
    computedOutstandingPaise: customer.openingDuePaise + invoiceOutstandingPaise,
  };
}

