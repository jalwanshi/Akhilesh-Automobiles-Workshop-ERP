export const EXPENSE_CATEGORIES = [
  'Shop Rent',
  'Electricity Bill',
  'Water Bill',
  'Staff Salary / Wages',
  'Tea & Refreshments',
  'Cleaning Expenses',
  'Machine Repair / Maintenance',
  'Shop Supplies',
  'Transportation / Pickup & Drop',
  'Internet / Mobile Recharge',
  'Miscellaneous',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type ExpensePaymentMode = 'Cash' | 'UPI' | 'Bank Transfer';

export interface ExpenseCorrection {
  editedAt: string;
  previousAmountPaise: number;
  previousMode: ExpensePaymentMode;
  reason: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  amountPaise: number;
  mode: ExpensePaymentMode;
  expenseDate: string; // ISO datetime
  notes: string;
  correctionHistory: ExpenseCorrection[];
  createdAt: string;
  updatedAt: string;
}

export type CashbookAccount = 'Cash' | 'UPI' | 'Bank';
export type CashbookSourceType =
  | 'CustomerPayment'
  | 'Refund'
  | 'Expense'
  | 'SupplierPayment'
  | 'OpeningCarryForward';

export interface CashbookEntry {
  id: string;
  sourceType: CashbookSourceType;
  sourceId: string;
  direction: 'In' | 'Out';
  account: CashbookAccount;
  amountPaise: number;
  entryDate: string; // YYYY-MM-DD
  description: string;
  correctionRef?: string;
  createdAt: string;
}

export interface DailyClosingRecord {
  id: string; // YYYY-MM-DD
  date: string;
  openingCashPaise: number;
  cashSalesReceivedPaise: number;
  upiReceivedPaise: number;
  bankReceivedPaise: number;
  expensesPaidPaise: number;
  refundsPaidPaise: number;
  supplierPaymentsPaise: number;
  expectedClosingCashPaise: number;
  actualCashCountedPaise: number;
  cashDifferencePaise: number;
  upiNetPaise: number;
  bankNetPaise: number;
  outstandingDuesPaise: number;
  totalSalesPaise: number;
  totalProfitPaise: number;
  confirmedByOwner: boolean;
  confirmedAt: string | null;
  notes: string;
}

