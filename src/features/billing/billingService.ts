import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import {
  allocateSequenceInTransaction,
  prepareSequenceInTransaction,
} from '@/services/numberingService';
import type { CreditNote, GstBusinessSettings, Invoice, InvoiceLineItem } from '@/types/billing';
import type { JobCard } from '@/types/jobCard';
import type { Product, StockMovement } from '@/types/inventory';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const DEFAULT_GST_SETTINGS: GstBusinessSettings = {
  gstEnabled: false,
  gstin: '',
  gstLegalName: '',
  termsAndConditions:
    'All repairs and spare parts are subject to workshop terms. Please verify vehicle condition before delivery.',
  thankYouMessage: 'Thank you for choosing Akhilesh Automobiles!',
};

export function validateGstConfig(settings: GstBusinessSettings): void {
  if (!settings.gstEnabled) return;
  const cleanGstin = settings.gstin.trim().toUpperCase();
  if (!GSTIN_REGEX.test(cleanGstin)) {
    throw new Error('Valid 15-character GSTIN is required before generating GST invoices.');
  }
  if (!settings.gstLegalName.trim()) {
    throw new Error('GST Registered Legal Name is required before enabling GST.');
  }
}

export async function getGstSettings(): Promise<GstBusinessSettings> {
  if (!firestoreDb) return DEFAULT_GST_SETTINGS;
  const snap = await getDoc(doc(firestoreDb, 'settings', 'business'));
  if (!snap.exists()) return DEFAULT_GST_SETTINGS;
  const d = snap.data();
  return {
    gstEnabled: Boolean(d.gstEnabled),
    gstin: String(d.gstin ?? ''),
    gstLegalName: String(d.gstLegalName ?? ''),
    termsAndConditions: String(d.termsAndConditions ?? DEFAULT_GST_SETTINGS.termsAndConditions),
    thankYouMessage: String(d.thankYouMessage ?? DEFAULT_GST_SETTINGS.thankYouMessage),
  };
}

export async function saveGstSettings(settings: GstBusinessSettings): Promise<void> {
  validateGstConfig(settings);
  if (!firestoreDb) return;
  await setDoc(
    doc(firestoreDb, 'settings', 'business'),
    {
      gstEnabled: settings.gstEnabled,
      gstin: settings.gstin.trim().toUpperCase(),
      gstLegalName: settings.gstLegalName.trim(),
      termsAndConditions: settings.termsAndConditions.trim(),
      thankYouMessage: settings.thankYouMessage.trim(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

export async function listInvoices(): Promise<Invoice[]> {
  if (!firestoreDb) return [];
  const snap = await getDocs(query(collection(firestoreDb, 'invoices'), orderBy('createdAt', 'desc')));
  return snap.docs
    .map((d) => d.data() as Invoice)
    .filter((inv) => !inv.isDeleted);
}

export async function softDeleteInvoice(invoice: Invoice): Promise<void> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  const now = new Date().toISOString();
  await updateDoc(doc(firestoreDb, 'invoices', invoice.id), {
    isDeleted: true,
    deletedAt: now,
    updatedAt: now,
  });
  if (invoice.shareToken) {
    try {
      await updateDoc(doc(firestoreDb, 'publicInvoices', invoice.shareToken), {
        revoked: true,
        updatedAt: now,
      });
    } catch {
      // Non-fatal
    }
  }
  if (invoice.jobCardId) {
    try {
      await updateDoc(doc(firestoreDb, 'jobCards', invoice.jobCardId), {
        invoiceId: null,
        updatedAt: now,
      });
    } catch {
      // Non-fatal if linked job card was already deleted
    }
  }
}

function generateShareToken(): string {
  const partA = crypto.randomUUID().replace(/-/g, '');
  const partB = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${partA}${partB}`;
}

export interface PublicInvoicePayload {
  invoice: Invoice;
  creditNotes: CreditNote[];
  revoked?: boolean;
}

/**
 * Creates or refreshes a secure unguessable public bill snapshot at `publicInvoices/{token}`
 * so customers can open and download their invoice PDF without logging in.
 */
export async function ensurePublicInvoiceLink(
  invoice: Invoice,
  creditNotes: CreditNote[],
): Promise<string> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  const token = invoice.shareToken || generateShareToken();
  const now = new Date().toISOString();

  const sanitizedInvoice: Invoice = {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    jobCardId: invoice.jobCardId,
    jobCardNumber: invoice.jobCardNumber ?? '',
    customerId: invoice.customerId,
    customerName: invoice.customerName ?? 'Workshop Customer',
    customerMobile: invoice.customerMobile ?? '',
    customerAddress: invoice.customerAddress ?? '',
    bikeId: invoice.bikeId,
    bikeRegNumber: invoice.bikeRegNumber ?? '',
    bikeModelLabel: invoice.bikeModelLabel ?? '',
    bikeColor: invoice.bikeColor ?? '',
    odometerKm: invoice.odometerKm ?? null,
    fuelLevel: invoice.fuelLevel ?? '',
    complaintSummary: invoice.complaintSummary ?? '',
    existingDamage: invoice.existingDamage ?? '',
    accessories: invoice.accessories ?? '',
    deliveredAt: invoice.deliveredAt ?? null,
    deliveredBy: invoice.deliveredBy ?? null,
    isGst: invoice.isGst,
    gstin: invoice.gstin ?? null,
    gstLegalName: invoice.gstLegalName ?? null,
    lineItems: invoice.lineItems,
    subtotalPaise: invoice.subtotalPaise,
    discountPaise: invoice.discountPaise,
    taxTotalPaise: invoice.taxTotalPaise,
    grandTotalPaise: invoice.grandTotalPaise,
    paidAmountPaise: invoice.paidAmountPaise,
    outstandingPaise: invoice.outstandingPaise,
    paymentStatus: invoice.paymentStatus,
    dueDate: invoice.dueDate ?? null,
    isFinalized: invoice.isFinalized,
    finalizedAt: invoice.finalizedAt ?? null,
    termsAndConditions: invoice.termsAndConditions ?? '',
    thankYouMessage: invoice.thankYouMessage ?? '',
    shareToken: token,
    createdAt: invoice.createdAt,
    updatedAt: now,
  };

  await setDoc(
    doc(firestoreDb, 'publicInvoices', token),
    {
      token,
      invoice: sanitizedInvoice,
      creditNotes,
      revoked: false,
      updatedAt: now,
    },
    { merge: true },
  );

  if (invoice.shareToken !== token) {
    await updateDoc(doc(firestoreDb, 'invoices', invoice.id), {
      shareToken: token,
      updatedAt: now,
    });
  }

  return token;
}

export async function getPublicInvoiceByToken(
  token: string,
): Promise<PublicInvoicePayload | null> {
  if (!firestoreDb || !token.trim()) return null;
  const snap = await getDoc(doc(firestoreDb, 'publicInvoices', token.trim()));
  if (!snap.exists()) return null;
  const data = snap.data() as PublicInvoicePayload;
  if (data.revoked || data.invoice?.isDeleted) return null;
  return data;
}

export async function getInvoiceWithDetails(invoiceId: string): Promise<{
  invoice: Invoice;
  creditNotes: CreditNote[];
} | null> {
  if (!firestoreDb) return null;
  const invSnap = await getDoc(doc(firestoreDb, 'invoices', invoiceId));
  if (!invSnap.exists()) return null;

  const invoice = invSnap.data() as Invoice;

  // Hydrate Bill To, Vehicle, Odometer & Job Card Intake Details from linked records if missing
  if (
    invoice.jobCardId &&
    (!invoice.customerName ||
      !invoice.bikeRegNumber ||
      !invoice.jobCardNumber ||
      invoice.odometerKm === undefined ||
      !invoice.fuelLevel)
  ) {
    try {
      const [jcSnap, bikeSnap, custSnap] = await Promise.all([
        getDoc(doc(firestoreDb, 'jobCards', invoice.jobCardId)),
        invoice.bikeId ? getDoc(doc(firestoreDb, 'bikes', invoice.bikeId)) : Promise.resolve(null),
        invoice.customerId
          ? getDoc(doc(firestoreDb, 'customers', invoice.customerId))
          : Promise.resolve(null),
      ]);
      if (jcSnap.exists()) {
        const jc = jcSnap.data() as JobCard;
        invoice.jobCardNumber = invoice.jobCardNumber ?? jc.jobCardNumber;
        invoice.customerName = invoice.customerName ?? jc.customerName;
        invoice.customerMobile = invoice.customerMobile ?? jc.customerMobile;
        invoice.bikeRegNumber = invoice.bikeRegNumber ?? jc.bikeRegNumber;
        invoice.bikeModelLabel = invoice.bikeModelLabel ?? jc.bikeModelLabel;
        invoice.fuelLevel = invoice.fuelLevel ?? jc.receivingCondition?.fuelLevel;
        invoice.complaintSummary =
          invoice.complaintSummary ?? jc.receivingCondition?.complaintAndWorkDescription;
        invoice.existingDamage =
          invoice.existingDamage ?? jc.receivingCondition?.existingDamage;
        invoice.accessories = invoice.accessories ?? jc.receivingCondition?.accessories;
        invoice.deliveredAt = invoice.deliveredAt ?? jc.deliveredAt;
        invoice.deliveredBy = invoice.deliveredBy ?? jc.deliveredBy;
      }
      if (bikeSnap?.exists()) {
        const b = bikeSnap.data() as { currentOdometerKm?: number; color?: string };
        if (invoice.odometerKm === undefined && typeof b.currentOdometerKm === 'number') {
          invoice.odometerKm = b.currentOdometerKm;
        }
        invoice.bikeColor = invoice.bikeColor ?? b.color;
      }
      if (custSnap?.exists()) {
        const c = custSnap.data() as { address?: string };
        invoice.customerAddress = invoice.customerAddress ?? c.address;
      }
    } catch {
      // Non-fatal fallback
    }
  }

  const cnSnap = await getDocs(
    query(collection(firestoreDb, 'creditNotes'), where('invoiceId', '==', invoiceId)),
  );
  const creditNotes = cnSnap.docs.map((d) => d.data() as CreditNote);
  creditNotes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    invoice,
    creditNotes,
  };
}

export interface DirectBillLineInput {
  productId?: string | null;
  type: 'service' | 'labour' | 'part';
  name: string;
  qty: number;
  ratePaise: number;
}

export interface DirectInvoiceInput {
  customerName: string;
  customerMobile: string;
  bikeRegNumber: string;
  bikeModelLabel: string;
  odometerKm: number | null;
  items: DirectBillLineInput[];
  discountPaise: number;
  useGst: boolean;
  gstRatePercent: number;
  paymentMode: 'Cash' | 'UPI' | 'Google Pay' | 'PhonePe' | 'Paytm' | 'Bank Transfer' | 'Udhar';
  amountPaidPaise: number;
  finalizeImmediately: boolean;
  note?: string;
}

/**
 * Creates a direct walk-in / counter invoice without requiring a prior Customer, Bike, or Job Card.
 * Optionally deducts stock for inventory-linked products and records counter payment + cashbook entry.
 */
export async function createDirectInvoice(input: DirectInvoiceInput): Promise<Invoice> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (input.items.length === 0) {
    throw new Error('Add at least one product, service, or labour item.');
  }

  const gstSettings = await getGstSettings();
  if (input.useGst) {
    validateGstConfig(gstSettings);
  }

  const now = new Date().toISOString();
  const invoiceId = crypto.randomUUID();
  const rate = input.useGst ? input.gstRatePercent : 0;

  const lineItems: InvoiceLineItem[] = input.items.map((item) => {
    const base = Math.round(item.qty * item.ratePaise);
    const gstAmount = input.useGst ? Math.round((base * rate) / 100) : 0;
    return {
      type: item.type,
      name: item.name.trim(),
      qty: item.qty,
      ratePaise: item.ratePaise,
      gstRatePercent: rate,
      gstAmountPaise: gstAmount,
      totalPaise: base + gstAmount,
    };
  });

  const subtotalPaise = lineItems.reduce((s, i) => s + i.qty * i.ratePaise, 0);
  const taxTotalPaise = lineItems.reduce((s, i) => s + i.gstAmountPaise, 0);
  const discountPaise = Math.max(0, input.discountPaise);
  const grandTotalPaise = Math.max(0, subtotalPaise + taxTotalPaise - discountPaise);

  const paidPaise =
    input.paymentMode === 'Udhar'
      ? 0
      : Math.max(0, Math.min(input.amountPaidPaise, grandTotalPaise));
  const outstandingPaise = Math.max(0, grandTotalPaise - paidPaise);
  const paymentStatus =
    outstandingPaise === 0 ? 'Paid' : paidPaise > 0 ? 'Partial' : 'Unpaid';

  // Aggregate product quantities to deduct from inventory
  const productQtyMap = new Map<string, number>();
  input.items.forEach((item) => {
    if (item.productId) {
      productQtyMap.set(item.productId, (productQtyMap.get(item.productId) ?? 0) + item.qty);
    }
  });
  const productIds = Array.from(productQtyMap.keys());

  const invoice = await runTransaction(firestoreDb, async (tx) => {
    // 1. ALL READS FIRST
    const productSnaps = await Promise.all(
      productIds.map((pid) => tx.get(doc(firestoreDb!, 'products', pid))),
    );
    const invoiceSeq = await prepareSequenceInTransaction(tx, 'invoice');
    const receiptSeq =
      paidPaise > 0 && input.paymentMode !== 'Udhar'
        ? await prepareSequenceInTransaction(tx, 'receipt')
        : null;

    // 2. ALL WRITES AFTER
    invoiceSeq.commit();
    receiptSeq?.commit();

    const invNum = invoiceSeq.number;

    // Deduct stock for inventory-linked products
    productIds.forEach((pid, idx) => {
      const snap = productSnaps[idx];
      if (!snap.exists()) return;
      const prod = snap.data() as Product;
      const deductQty = productQtyMap.get(pid) ?? 0;
      if (deductQty <= 0) return;

      const nextStock = prod.currentStock - deductQty;
      tx.update(doc(firestoreDb!, 'products', pid), {
        currentStock: nextStock,
        updatedAt: now,
        _version: prod._version + 1,
      });

      const movId = crypto.randomUUID();
      const movement: StockMovement = {
        id: movId,
        productId: pid,
        productName: prod.name,
        type: 'ManualDecrease',
        quantityDelta: -deductQty,
        previousStock: prod.currentStock,
        newStock: nextStock,
        unitCostPaise: prod.purchasePricePaise,
        referenceId: invoiceId,
        reason: `Direct Counter Bill ${invNum}`,
        createdBy: 'Owner',
        createdAt: now,
      };
      tx.set(doc(firestoreDb!, 'stockMovements', movId), movement);
    });

    const created: Invoice = {
      id: invoiceId,
      invoiceNumber: invNum,
      jobCardId: '',
      jobCardNumber: 'Direct Bill',
      customerId: 'walkin',
      customerName: input.customerName.trim() || 'Walk-in Customer',
      customerMobile: input.customerMobile.trim(),
      customerAddress: '',
      bikeId: '',
      bikeRegNumber: input.bikeRegNumber.trim().toUpperCase(),
      bikeModelLabel: input.bikeModelLabel.trim(),
      odometerKm: input.odometerKm,
      isGst: input.useGst,
      gstin: input.useGst ? gstSettings.gstin : null,
      gstLegalName: input.useGst ? gstSettings.gstLegalName : null,
      lineItems,
      subtotalPaise,
      discountPaise,
      taxTotalPaise,
      grandTotalPaise,
      paidAmountPaise: paidPaise,
      outstandingPaise,
      paymentStatus,
      dueDate: null,
      isFinalized: input.finalizeImmediately || paidPaise > 0,
      finalizedAt: input.finalizeImmediately || paidPaise > 0 ? now : null,
      termsAndConditions: gstSettings.termsAndConditions,
      thankYouMessage: gstSettings.thankYouMessage,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(doc(firestoreDb!, 'invoices', invoiceId), created);

    if (receiptSeq) {
      const paymentId = crypto.randomUUID();
      const rcpNum = receiptSeq.number;
      tx.set(doc(firestoreDb!, 'payments', paymentId), {
        id: paymentId,
        receiptNumber: rcpNum,
        invoiceId,
        customerId: 'walkin',
        amountPaise: paidPaise,
        method: input.paymentMode,
        paymentType: outstandingPaise === 0 ? 'Full' : 'Partial',
        paidAt: now,
        notes: input.note?.trim() || `Direct bill payment for ${invNum}`,
        correctionHistory: [],
        createdAt: now,
        updatedAt: now,
      });

      const account =
        input.paymentMode === 'Cash'
          ? 'Cash'
          : input.paymentMode === 'Bank Transfer'
            ? 'Bank'
            : 'UPI';
      tx.set(doc(firestoreDb!, 'cashbookEntries', `cb_pay_${paymentId}`), {
        id: `cb_pay_${paymentId}`,
        sourceType: 'CustomerPayment',
        sourceId: paymentId,
        direction: 'In',
        account,
        amountPaise: paidPaise,
        entryDate: now.slice(0, 10),
        description: `Direct Bill ${rcpNum} (${invNum})`,
        createdAt: now,
      });
    }

    return created;
  });

  return invoice;
}

export async function createDraftInvoiceFromJobCard(
  jobCard: JobCard,
  useGst: boolean,
  gstRatePercent = 0,
): Promise<Invoice> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  const gstSettings = await getGstSettings();
  if (useGst) {
    if (!gstSettings.gstEnabled) {
      throw new Error('GST is currently disabled in Settings. Enable and configure GSTIN first.');
    }
    validateGstConfig(gstSettings);
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  const lineItems: InvoiceLineItem[] = [
    ...jobCard.selectedServices.map((s) => {
      const gstAmt = useGst ? Math.round((s.ratePaise * gstRatePercent) / 100) : 0;
      return {
        type: 'service' as const,
        name: s.name,
        qty: 1,
        ratePaise: s.ratePaise,
        gstRatePercent: useGst ? gstRatePercent : 0,
        gstAmountPaise: gstAmt,
        totalPaise: s.ratePaise + gstAmt,
      };
    }),
    ...jobCard.labourEntries.map((l) => {
      const gstAmt = useGst ? Math.round((l.amountPaise * gstRatePercent) / 100) : 0;
      return {
        type: 'labour' as const,
        name: l.description || 'Labour',
        qty: 1,
        ratePaise: l.amountPaise,
        gstRatePercent: useGst ? gstRatePercent : 0,
        gstAmountPaise: gstAmt,
        totalPaise: l.amountPaise + gstAmt,
      };
    }),
    ...jobCard.partsUsed.map((p) => {
      const base = p.totalPaise;
      const gstAmt = useGst ? Math.round((base * gstRatePercent) / 100) : 0;
      return {
        type: 'part' as const,
        name: p.name,
        qty: p.quantity,
        ratePaise: p.sellingRatePaise,
        gstRatePercent: useGst ? gstRatePercent : 0,
        gstAmountPaise: gstAmt,
        totalPaise: base + gstAmt,
      };
    }),
  ];

  const subtotalPaise = lineItems.reduce((s, i) => s + i.qty * i.ratePaise, 0);
  const taxTotalPaise = lineItems.reduce((s, i) => s + i.gstAmountPaise, 0);
  const grandTotalPaise = Math.max(0, subtotalPaise + taxTotalPaise - jobCard.discountPaise);

  const [bikeSnap, custSnap] = await Promise.all([
    jobCard.bikeId ? getDoc(doc(firestoreDb, 'bikes', jobCard.bikeId)) : Promise.resolve(null),
    jobCard.customerId
      ? getDoc(doc(firestoreDb, 'customers', jobCard.customerId))
      : Promise.resolve(null),
  ]);
  const bikeData = bikeSnap?.exists()
    ? (bikeSnap.data() as { currentOdometerKm?: number; color?: string })
    : null;
  const custData = custSnap?.exists() ? (custSnap.data() as { address?: string }) : null;

  const invoice = await runTransaction(firestoreDb, async (tx) => {
    const invNum = await allocateSequenceInTransaction(tx, 'invoice');
    const created: Invoice = {
      id,
      invoiceNumber: invNum,
      jobCardId: jobCard.id,
      jobCardNumber: jobCard.jobCardNumber,
      customerId: jobCard.customerId,
      customerName: jobCard.customerName,
      customerMobile: jobCard.customerMobile,
      customerAddress: custData?.address ?? '',
      bikeId: jobCard.bikeId,
      bikeRegNumber: jobCard.bikeRegNumber,
      bikeModelLabel: jobCard.bikeModelLabel,
      bikeColor: bikeData?.color ?? '',
      odometerKm: bikeData?.currentOdometerKm ?? null,
      fuelLevel: jobCard.receivingCondition?.fuelLevel ?? '',
      complaintSummary: jobCard.receivingCondition?.complaintAndWorkDescription ?? '',
      existingDamage: jobCard.receivingCondition?.existingDamage ?? '',
      accessories: jobCard.receivingCondition?.accessories ?? '',
      deliveredAt: jobCard.deliveredAt,
      deliveredBy: jobCard.deliveredBy,
      isGst: useGst,
      gstin: useGst ? gstSettings.gstin : null,
      gstLegalName: useGst ? gstSettings.gstLegalName : null,
      lineItems,
      subtotalPaise,
      discountPaise: jobCard.discountPaise,
      taxTotalPaise,
      grandTotalPaise,
      paidAmountPaise: 0,
      outstandingPaise: grandTotalPaise,
      paymentStatus: 'Unpaid',
      dueDate: null,
      isFinalized: false,
      finalizedAt: null,
      termsAndConditions: gstSettings.termsAndConditions,
      thankYouMessage: gstSettings.thankYouMessage,
      createdAt: now,
      updatedAt: now,
    };

    tx.set(doc(firestoreDb!, 'invoices', id), created);
    tx.update(doc(firestoreDb!, 'jobCards', jobCard.id), {
      invoiceId: id,
      updatedAt: now,
    });
    return created;
  });

  return invoice;
}

export async function finalizeInvoice(invoice: Invoice): Promise<Invoice> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (invoice.isFinalized) return invoice;
  if (invoice.isGst) {
    const gstSettings = await getGstSettings();
    validateGstConfig(gstSettings);
  }

  const now = new Date().toISOString();
  await updateDoc(doc(firestoreDb, 'invoices', invoice.id), {
    isFinalized: true,
    finalizedAt: now,
    updatedAt: now,
  });

  return {
    ...invoice,
    isFinalized: true,
    finalizedAt: now,
    updatedAt: now,
  };
}

export async function issueCreditNote(
  invoice: Invoice,
  reason: string,
  amountPaise: number,
): Promise<CreditNote> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (!invoice.isFinalized) {
    throw new Error('Only finalized invoices require a Credit Note.');
  }
  if (amountPaise <= 0 || amountPaise > invoice.grandTotalPaise) {
    throw new Error('Credit note amount must be between ₹0.01 and the invoice total.');
  }
  if (!reason.trim()) {
    throw new Error('Adjustment reason is required.');
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  return runTransaction(firestoreDb, async (tx) => {
    const cnNumber = await allocateSequenceInTransaction(tx, 'creditNote');
    const cn: CreditNote = {
      id,
      creditNoteNumber: cnNumber,
      invoiceId: invoice.id,
      customerId: invoice.customerId,
      reason: reason.trim(),
      amountPaise,
      createdAt: now,
    };
    tx.set(doc(firestoreDb!, 'creditNotes', id), cn);

    const newOutstanding = Math.max(0, invoice.outstandingPaise - amountPaise);
    const paymentStatus =
      newOutstanding === 0 ? 'Paid' : invoice.paidAmountPaise > 0 ? 'Partial' : 'Unpaid';
    tx.update(doc(firestoreDb!, 'invoices', invoice.id), {
      outstandingPaise: newOutstanding,
      paymentStatus,
      updatedAt: now,
    });

    return cn;
  });
}

