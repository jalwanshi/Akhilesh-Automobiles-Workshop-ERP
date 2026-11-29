export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Google Pay'
  | 'PhonePe'
  | 'Paytm'
  | 'Bank Transfer'
  | 'Udhar';

export type PaymentType = 'Advance' | 'Partial' | 'Full' | 'DueCollection';

export interface PaymentCorrection {
  editedAt: string;
  previousAmountPaise: number;
  previousMethod: PaymentMethod;
  reason: string;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  invoiceId: string | null;
  invoiceNumber?: string | null;
  customerId: string;
  customerName?: string;
  customerMobile?: string;
  amountPaise: number;
  method: PaymentMethod;
  paymentType: PaymentType;
  paidAt: string;
  notes: string | null;
  correctionHistory: PaymentCorrection[];
  createdAt: string;
  updatedAt: string;
}

export interface RefundRecord {
  id: string;
  paymentId: string;
  invoiceId: string | null;
  customerId: string;
  customerName?: string;
  refundType: 'Full' | 'Partial';
  amountPaise: number;
  method: 'Cash' | 'UPI' | 'Bank Transfer';
  reason: string;
  refundedAt: string;
}

export interface InvoiceDueSummary {
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  grandTotalPaise: number;
  paidAmountPaise: number;
  outstandingPaise: number;
  dueDate: string | null;
  overdueDays: number;
}

export interface CustomerDueSummary {
  customerId: string;
  customerName: string;
  customerMobile: string;
  openingDuePaise: number;
  invoiceDuePaise: number;
  totalDuePaise: number;
  maxOverdueDays: number;
}

