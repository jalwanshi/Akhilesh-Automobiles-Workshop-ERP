export type InvoicePaymentStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface InvoiceLineItem {
  type: 'service' | 'labour' | 'part';
  name: string;
  qty: number;
  ratePaise: number;
  gstRatePercent: number;
  gstAmountPaise: number;
  totalPaise: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  jobCardId: string;
  jobCardNumber?: string;
  customerId: string;
  customerName?: string;
  customerMobile?: string;
  customerAddress?: string;
  bikeId: string;
  bikeRegNumber?: string;
  bikeModelLabel?: string;
  bikeColor?: string;
  odometerKm?: number | null;
  fuelLevel?: string;
  complaintSummary?: string;
  existingDamage?: string;
  accessories?: string;
  deliveredAt?: string | null;
  deliveredBy?: string | null;
  isGst: boolean;
  gstin: string | null;
  gstLegalName: string | null;
  lineItems: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  taxTotalPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  outstandingPaise: number;
  paymentStatus: InvoicePaymentStatus;
  dueDate: string | null;
  isFinalized: boolean;
  finalizedAt: string | null;
  termsAndConditions?: string;
  thankYouMessage?: string;
  shareToken?: string | null;
  isDeleted?: boolean;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  invoiceId: string;
  customerId: string;
  reason: string;
  amountPaise: number;
  createdAt: string;
}

export interface GstBusinessSettings {
  gstEnabled: boolean;
  gstin: string;
  gstLegalName: string;
  termsAndConditions: string;
  thankYouMessage: string;
}

