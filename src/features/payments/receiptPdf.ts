import { jsPDF } from 'jspdf';
import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN, formatTime12h } from '@/utils/format';
import type { PaymentRecord } from '@/types/payment';

function paiseToPdfRs(paise: number): string {
  return `Rs. ${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadPaymentReceiptPdf(payment: PaymentRecord): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(245, 196, 0);
  doc.rect(0, 0, 148, 4, 'F');
  doc.setFillColor(23, 23, 23);
  doc.rect(0, 4, 148, 1.5, 'F');

  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(BUSINESS_INFO.name.toUpperCase(), 12, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text(BUSINESS_INFO.address, 12, 20);
  doc.text(`Phone: ${BUSINESS_INFO.phone}`, 12, 24.5);

  doc.setDrawColor(210, 210, 210);
  doc.line(12, 28, 136, 28);

  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PAYMENT RECEIPT', 12, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const rows: Array<[string, string]> = [
    ['Receipt #:', payment.receiptNumber],
    ['Date & Time:', `${formatDateIN(payment.paidAt)} ${formatTime12h(payment.paidAt)}`],
    ['Customer:', payment.customerName ?? '—'],
    ['Mobile:', payment.customerMobile ?? '—'],
    ['Invoice #:', payment.invoiceNumber ?? 'Opening Due / Advance'],
    ['Payment Type:', payment.paymentType],
    ['Payment Mode:', payment.method],
    ['Amount Paid:', paiseToPdfRs(payment.amountPaise)],
  ];

  let y = 44;
  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 12, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value, 56, y);
    y += 7;
  });

  if (payment.notes) {
    doc.setFontSize(8);
    doc.setTextColor(90, 90, 90);
    doc.text(`Notes: ${payment.notes}`, 12, y + 4, { maxWidth: 124 });
  }

  doc.setFontSize(8.5);
  doc.setTextColor(23, 23, 23);
  doc.text('Thank you for your payment!', 74, 185, { align: 'center' });

  doc.save(`${payment.receiptNumber}.pdf`);
}

