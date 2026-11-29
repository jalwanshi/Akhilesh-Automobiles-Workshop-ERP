import { doc, setDoc } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { db } from '@/lib/dexie';
import { ensureInitialServices } from '@/features/services/catalogService';
import type { Bike, Customer } from '@/types/customer';
import type { Product, StockMovement } from '@/types/inventory';
import type { Supplier, PurchaseRecord } from '@/types/supplier';
import type { JobCard } from '@/types/jobCard';
import type { Invoice } from '@/types/billing';
import type { PaymentRecord } from '@/types/payment';
import type { CashbookEntry, ExpenseRecord } from '@/types/finance';

export interface DemoSeedSummary {
  customers: number;
  bikes: number;
  products: number;
  suppliers: number;
  jobCards: number;
  invoices: number;
  payments: number;
  expenses: number;
}

/**
 * Seeds realistic sample data across every ERP module (Customers, Bikes, Inventory,
 * Suppliers, Purchases, Job Cards, Invoices, Payments, Cashbook, Expenses, Services)
 * using deterministic `demo_*` IDs so it is safe to re-run without duplicates.
 */
export async function seedAllModulesDemoData(): Promise<DemoSeedSummary> {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  await ensureInitialServices();

  const customers: Customer[] = [
    {
      id: 'demo_cust_1',
      name: 'Rajesh Verma',
      mobile: '9876543210',
      alternateMobile: '9415012345',
      address: 'Alambagh, Lucknow',
      bikeOwnerName: 'Rajesh Verma',
      openingDuePaise: 0,
      outstandingPaise: 30000,
      totalSpentPaise: 95000,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_cust_2',
      name: 'Amit Kumar',
      mobile: '9811223344',
      alternateMobile: '',
      address: 'Gomti Nagar, Lucknow',
      bikeOwnerName: 'Amit Kumar',
      openingDuePaise: 50000,
      outstandingPaise: 50000,
      totalSpentPaise: 0,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
  ];

  const bikes: Bike[] = [
    {
      id: 'demo_bike_1',
      customerId: 'demo_cust_1',
      brand: 'Honda',
      model: 'Activa 6G',
      registrationNumber: 'UP32AB1234',
      normalizedRegNumber: 'UP32AB1234',
      color: 'Matte Black',
      fuelType: 'Petrol',
      currentOdometerKm: 14250,
      lastServiceDate: null,
      nextServiceDueDate: null,
      serviceIntervalDays: 90,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_bike_2',
      customerId: 'demo_cust_1',
      brand: 'Hero',
      model: 'Splendor Plus',
      registrationNumber: 'UP32CD5678',
      normalizedRegNumber: 'UP32CD5678',
      color: 'Black Silver',
      fuelType: 'Petrol',
      currentOdometerKm: 28600,
      lastServiceDate: today,
      nextServiceDueDate: null,
      serviceIntervalDays: 90,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_bike_3',
      customerId: 'demo_cust_2',
      brand: 'TVS',
      model: 'Apache RTR 160',
      registrationNumber: 'UP32EF9012',
      normalizedRegNumber: 'UP32EF9012',
      color: 'Racing Red',
      fuelType: 'Petrol',
      currentOdometerKm: 19800,
      lastServiceDate: null,
      nextServiceDueDate: null,
      serviceIntervalDays: 90,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
  ];

  const products: Product[] = [
    {
      id: 'demo_prod_1',
      name: 'Castrol Activ 4T 20W-40 (1L)',
      sku: 'OIL-CAS-01',
      category: 'Engine Oil & Lubricants',
      brand: 'Castrol',
      purchasePricePaise: 31000,
      lastPurchasePricePaise: 31000,
      sellingPricePaise: 42000,
      currentStock: 18,
      minStockLevel: 5,
      unit: 'Bottle',
      supplierId: 'demo_sup_1',
      barcode: '8901725123451',
      description: '4-stroke motorcycle engine oil 1 Litre',
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_prod_2',
      name: 'Front Brake Pad Set',
      sku: 'BRK-PAD-02',
      category: 'Brake Shoes/Pads',
      brand: 'ASK',
      purchasePricePaise: 14000,
      lastPurchasePricePaise: 14000,
      sellingPricePaise: 24000,
      currentStock: 3,
      minStockLevel: 5,
      unit: 'Set',
      supplierId: 'demo_sup_1',
      barcode: '8901725123468',
      description: 'Compatible with Activa / Splendor',
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_prod_3',
      name: 'Air Filter Element (Apache RTR)',
      sku: 'FLT-AIR-03',
      category: 'Air Filters',
      brand: 'TVS Genuine',
      purchasePricePaise: 11000,
      lastPurchasePricePaise: 11000,
      sellingPricePaise: 19500,
      currentStock: 0,
      minStockLevel: 4,
      unit: 'Piece',
      supplierId: 'demo_sup_1',
      barcode: '8901725123475',
      description: 'Foam air filter for TVS Apache RTR 160',
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
  ];

  const stockMovements: StockMovement[] = [
    {
      id: 'demo_mov_1',
      productId: 'demo_prod_1',
      productName: 'Castrol Activ 4T 20W-40 (1L)',
      type: 'Purchase',
      quantityDelta: 18,
      previousStock: 0,
      newStock: 18,
      unitCostPaise: 31000,
      reason: 'Demo initial stock',
      referenceId: 'demo_pur_1',
      createdAt: now,
    },
    {
      id: 'demo_mov_2',
      productId: 'demo_prod_2',
      productName: 'Front Brake Pad Set',
      type: 'Purchase',
      quantityDelta: 3,
      previousStock: 0,
      newStock: 3,
      unitCostPaise: 14000,
      reason: 'Demo initial low stock',
      referenceId: 'demo_pur_1',
      createdAt: now,
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'demo_sup_1',
      name: 'Shree Ganesh Auto Spares',
      mobile: '9839011223',
      address: 'Transport Nagar, Lucknow',
      gstNumber: '09AABCS1234A1Z5',
      openingBalancePaise: 0,
      payableBalancePaise: 250000,
      totalPurchasesPaise: 550000,
      totalPaidPaise: 300000,
      lastPurchaseDate: now,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
  ];

  const purchases: PurchaseRecord[] = [
    {
      id: 'demo_pur_1',
      purchaseNumber: 'AA-PUR-DEMO-01',
      supplierId: 'demo_sup_1',
      supplierName: 'Shree Ganesh Auto Spares',
      purchaseDate: today,
      invoiceNumber: 'SGAS-441',
      items: [
        {
          productId: 'demo_prod_1',
          productName: 'Castrol Activ 4T 20W-40 (1L)',
          sku: 'OIL-CAS-01',
          quantity: 10,
          purchaseRatePaise: 31000,
          lineTotalPaise: 310000,
        },
        {
          productId: 'demo_prod_2',
          productName: 'Front Brake Pad Set',
          sku: 'BRK-PAD-02',
          quantity: 10,
          purchaseRatePaise: 14000,
          lineTotalPaise: 140000,
        },
      ],
      notes: 'Demo wholesale stock purchase',
      totalAmountPaise: 550000,
      paidAmountPaise: 300000,
      remainingPayablePaise: 250000,
      status: 'Partial',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const jobCards: JobCard[] = [
    {
      id: 'demo_jc_1',
      jobCardNumber: 'AA-DEMO-101',
      customerId: 'demo_cust_1',
      customerName: 'Rajesh Verma',
      customerMobile: '9876543210',
      bikeId: 'demo_bike_1',
      bikeRegNumber: 'UP32AB1234',
      bikeModelLabel: 'Honda Activa 6G',
      reworkOfJobCardId: null,
      status: 'In Progress',
      receivingCondition: {
        fuelLevel: 'Half',
        existingDamage: 'Minor scratch on front mudguard',
        complaintAndWorkDescription: 'Periodic general service, engine oil change & front brake check',
        accessories: 'Helmet + RC Copy',
        keyReceived: true,
        notes: 'Customer requested evening delivery',
      },
      selectedServices: [
        {
          serviceId: 'svc_general',
          name: 'General Service',
          ratePaise: 35000,
          isWashingPackage: false,
          isCustom: false,
        },
      ],
      labourEntries: [
        {
          id: 'demo_lab_1',
          description: 'Brake Caliper Cleaning',
          amountPaise: 9000,
        },
      ],
      partsUsed: [
        {
          productId: 'demo_prod_1',
          sku: 'OIL-CAS-01',
          name: 'Castrol Activ 4T 20W-40 (1L)',
          quantity: 1,
          unitCostPaise: 31000,
          sellingRatePaise: 42000,
          totalPaise: 42000,
          stockDeducted: false,
        },
      ],
      discountPaise: 0,
      totalAmountPaise: 86000,
      expectedDeliveryDate: today,
      deliveredAt: null,
      deliveredBy: null,
      invoiceId: null,
      statusTimeline: [
        { status: 'Received', timestamp: now, note: 'Bike received for service' },
        { status: 'In Progress', timestamp: now, note: 'Service started' },
      ],
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_jc_2',
      jobCardNumber: 'AA-DEMO-102',
      customerId: 'demo_cust_2',
      customerName: 'Amit Kumar',
      customerMobile: '9811223344',
      bikeId: 'demo_bike_3',
      bikeRegNumber: 'UP32EF9012',
      bikeModelLabel: 'TVS Apache RTR 160',
      reworkOfJobCardId: null,
      status: 'Ready',
      receivingCondition: {
        fuelLevel: 'Quarter',
        existingDamage: '',
        complaintAndWorkDescription: 'Chain tightening, lube & foam wash',
        accessories: 'Key only',
        keyReceived: true,
        notes: 'Ready for delivery & payment test',
      },
      selectedServices: [
        {
          serviceId: 'svc_wash',
          name: 'Foam Wash & Polish',
          ratePaise: 25000,
          isWashingPackage: true,
          isCustom: false,
        },
      ],
      labourEntries: [
        {
          id: 'demo_lab_2',
          description: 'Chain Adjustment & Lubrication',
          amountPaise: 30000,
        },
      ],
      partsUsed: [],
      discountPaise: 0,
      totalAmountPaise: 55000,
      expectedDeliveryDate: today,
      deliveredAt: null,
      deliveredBy: null,
      invoiceId: null,
      statusTimeline: [
        { status: 'Received', timestamp: now, note: 'Bike received' },
        { status: 'Ready', timestamp: now, note: 'Ready for delivery' },
      ],
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
    {
      id: 'demo_jc_3',
      jobCardNumber: 'AA-DEMO-103',
      customerId: 'demo_cust_1',
      customerName: 'Rajesh Verma',
      customerMobile: '9876543210',
      bikeId: 'demo_bike_2',
      bikeRegNumber: 'UP32CD5678',
      bikeModelLabel: 'Hero Splendor Plus',
      reworkOfJobCardId: null,
      status: 'Delivered',
      receivingCondition: {
        fuelLevel: 'Three-Quarter',
        existingDamage: '',
        complaintAndWorkDescription: 'Full engine tune-up, oil change & brake pad replacement',
        accessories: 'Tool kit',
        keyReceived: true,
        notes: 'Delivered to customer',
      },
      selectedServices: [
        {
          serviceId: 'svc_tune',
          name: 'Engine Tune-Up',
          ratePaise: 29000,
          isWashingPackage: false,
          isCustom: false,
        },
      ],
      labourEntries: [],
      partsUsed: [
        {
          productId: 'demo_prod_1',
          sku: 'OIL-CAS-01',
          name: 'Castrol Activ 4T 20W-40 (1L)',
          quantity: 1,
          unitCostPaise: 31000,
          sellingRatePaise: 42000,
          totalPaise: 42000,
          stockDeducted: false,
        },
        {
          productId: 'demo_prod_2',
          sku: 'BRK-PAD-02',
          name: 'Front Brake Pad Set',
          quantity: 1,
          unitCostPaise: 14000,
          sellingRatePaise: 24000,
          totalPaise: 24000,
          stockDeducted: false,
        },
      ],
      discountPaise: 0,
      totalAmountPaise: 95000,
      expectedDeliveryDate: today,
      deliveredAt: now,
      deliveredBy: 'Akhilesh Nishad',
      invoiceId: 'demo_inv_1',
      statusTimeline: [
        { status: 'Received', timestamp: now, note: 'Bike received' },
        { status: 'Delivered', timestamp: now, note: 'Delivered by Akhilesh Nishad' },
      ],
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      _version: 1,
    },
  ];

  const invoices: Invoice[] = [
    {
      id: 'demo_inv_1',
      invoiceNumber: 'AA-INV-DEMO-01',
      jobCardId: 'demo_jc_3',
      jobCardNumber: 'AA-DEMO-103',
      customerId: 'demo_cust_1',
      customerName: 'Rajesh Verma',
      customerMobile: '9876543210',
      customerAddress: 'Alambagh, Lucknow',
      bikeId: 'demo_bike_2',
      bikeRegNumber: 'UP32CD5678',
      bikeModelLabel: 'Hero Splendor Plus',
      bikeColor: 'Black Silver',
      odometerKm: 28600,
      fuelLevel: 'Three-Quarter',
      complaintSummary: 'Full engine tune-up, oil change & brake pad replacement',
      existingDamage: '',
      accessories: 'Tool kit',
      deliveredAt: now,
      deliveredBy: 'Akhilesh Nishad',
      isGst: false,
      gstin: null,
      gstLegalName: null,
      lineItems: [
        {
          type: 'service',
          name: 'Engine Tune-Up',
          qty: 1,
          ratePaise: 29000,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: 29000,
        },
        {
          type: 'part',
          name: 'Castrol Activ 4T 20W-40 (1L)',
          qty: 1,
          ratePaise: 42000,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: 42000,
        },
        {
          type: 'part',
          name: 'Front Brake Pad Set',
          qty: 1,
          ratePaise: 24000,
          gstRatePercent: 0,
          gstAmountPaise: 0,
          totalPaise: 24000,
        },
      ],
      subtotalPaise: 95000,
      discountPaise: 0,
      taxTotalPaise: 0,
      grandTotalPaise: 95000,
      paidAmountPaise: 65000,
      outstandingPaise: 30000,
      paymentStatus: 'Partial',
      dueDate: today,
      isFinalized: true,
      finalizedAt: now,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const payments: PaymentRecord[] = [
    {
      id: 'demo_pay_1',
      receiptNumber: 'AA-RCP-DEMO-01',
      invoiceId: 'demo_inv_1',
      customerId: 'demo_cust_1',
      amountPaise: 65000,
      method: 'UPI',
      paymentType: 'Partial',
      paidAt: now,
      notes: 'Partial UPI payment for Hero Splendor service',
      correctionHistory: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const expenses: ExpenseRecord[] = [
    {
      id: 'demo_exp_1',
      title: 'Workshop Tea & Cleaning Supplies',
      category: 'Tea & Refreshments',
      amountPaise: 25000,
      mode: 'Cash',
      expenseDate: now,
      notes: 'Daily workshop refreshment & cloth',
      correctionHistory: [],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const cashbookEntries: CashbookEntry[] = [
    {
      id: 'cb_pay_demo_pay_1',
      sourceType: 'CustomerPayment',
      sourceId: 'demo_pay_1',
      direction: 'In',
      account: 'UPI',
      amountPaise: 65000,
      entryDate: today,
      description: 'Payment AA-RCP-DEMO-01 (AA-DEMO-103)',
      createdAt: now,
    },
    {
      id: 'cb_exp_demo_exp_1',
      sourceType: 'Expense',
      sourceId: 'demo_exp_1',
      direction: 'Out',
      account: 'Cash',
      amountPaise: 25000,
      entryDate: today,
      description: 'Expense: Workshop Tea & Cleaning Supplies',
      createdAt: now,
    },
  ];

  if (firestoreDb) {
    await Promise.all([
      ...customers.map((c) => setDoc(doc(firestoreDb!, 'customers', c.id), c, { merge: true })),
      ...bikes.map((b) => setDoc(doc(firestoreDb!, 'bikes', b.id), b, { merge: true })),
      ...products.map((p) => setDoc(doc(firestoreDb!, 'products', p.id), p, { merge: true })),
      ...stockMovements.map((m) =>
        setDoc(doc(firestoreDb!, 'stockMovements', m.id), m, { merge: true }),
      ),
      ...suppliers.map((s) => setDoc(doc(firestoreDb!, 'suppliers', s.id), s, { merge: true })),
      ...purchases.map((p) => setDoc(doc(firestoreDb!, 'purchases', p.id), p, { merge: true })),
      ...jobCards.map((j) => setDoc(doc(firestoreDb!, 'jobCards', j.id), j, { merge: true })),
      ...invoices.map((i) => setDoc(doc(firestoreDb!, 'invoices', i.id), i, { merge: true })),
      ...payments.map((p) => setDoc(doc(firestoreDb!, 'payments', p.id), p, { merge: true })),
      ...expenses.map((e) => setDoc(doc(firestoreDb!, 'expenses', e.id), e, { merge: true })),
      ...cashbookEntries.map((cb) =>
        setDoc(doc(firestoreDb!, 'cashbookEntries', cb.id), cb, { merge: true }),
      ),
    ]);
  }

  await Promise.all([
    db.customers.bulkPut(customers),
    db.bikes.bulkPut(bikes),
    db.products.bulkPut(products),
    db.stockMovements.bulkPut(stockMovements),
    db.jobCards.bulkPut(jobCards),
  ]);

  return {
    customers: customers.length,
    bikes: bikes.length,
    products: products.length,
    suppliers: suppliers.length,
    jobCards: jobCards.length,
    invoices: invoices.length,
    payments: payments.length,
    expenses: expenses.length,
  };
}

