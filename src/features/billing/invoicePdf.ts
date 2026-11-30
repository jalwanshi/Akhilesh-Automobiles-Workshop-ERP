import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN } from '@/utils/format';
import type { CreditNote, Invoice } from '@/types/billing';
import logoImg from '@/assets/logo.png';

let cachedLogoDataUrl: string | null = null;

function preloadLogoDataUrl(): void {
  if (cachedLogoDataUrl || typeof window === 'undefined') return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 320;
      canvas.height = img.naturalHeight || 120;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        cachedLogoDataUrl = canvas.toDataURL('image/png');
      }
    } catch {
      // Ignore canvas taint if any
    }
  };
  img.src = logoImg;
}

preloadLogoDataUrl();

function paiseToPdfRs(paise: number): string {
  return `Rs. ${(paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generates an ink-efficient, white-background, yellow-black branded PDF invoice.
 */
function buildInvoicePdfDoc(invoice: Invoice, creditNotes: CreditNote[] = []): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Top Yellow-Black Accent Bar
  doc.setFillColor(245, 196, 0);
  doc.rect(0, 0, 210, 4, 'F');
  doc.setFillColor(23, 23, 23);
  doc.rect(0, 4, 210, 1.5, 'F');

  // Shop Header (Ink-efficient white background with dark logo badge)
  if (cachedLogoDataUrl) {
    doc.setFillColor(16, 17, 19);
    doc.roundedRect(14, 8.5, 48, 15, 2, 2, 'F');
    doc.addImage(cachedLogoDataUrl, 'PNG', 16, 9.5, 44, 13);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(`${BUSINESS_INFO.address} (${BUSINESS_INFO.landmark})`, 14, 27.5);
    doc.text(`Phone: ${BUSINESS_INFO.phone} | Email: ${BUSINESS_INFO.email}`, 14, 32);
    if (invoice.isGst && invoice.gstin) {
      doc.setTextColor(23, 23, 23);
      doc.setFont('helvetica', 'bold');
      doc.text(`GSTIN: ${invoice.gstin}${invoice.gstLegalName ? ` (${invoice.gstLegalName})` : ''}`, 14, 36.5);
    }
  } else {
    doc.setTextColor(23, 23, 23);
    doc.setFontSize(17);
    doc.setFont('helvetica', 'bold');
    doc.text(BUSINESS_INFO.name.toUpperCase(), 14, 15);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(`${BUSINESS_INFO.address} (${BUSINESS_INFO.landmark})`, 14, 21);
    doc.text(`Phone: ${BUSINESS_INFO.phone} | Email: ${BUSINESS_INFO.email}`, 14, 26);
    if (invoice.isGst && invoice.gstin) {
      doc.setTextColor(23, 23, 23);
      doc.setFont('helvetica', 'bold');
      doc.text(`GSTIN: ${invoice.gstin}${invoice.gstLegalName ? ` (${invoice.gstLegalName})` : ''}`, 14, 31);
    }
  }

  // Invoice Meta (Right aligned)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(23, 23, 23);
  doc.text(invoice.isGst ? 'TAX INVOICE' : 'WORKSHOP INVOICE', 196, 15, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, 196, 21, { align: 'right' });
  doc.text(`Date: ${formatDateIN(invoice.createdAt)}`, 196, 26, { align: 'right' });
  if (invoice.jobCardNumber) {
    doc.text(`Job Card #: ${invoice.jobCardNumber}`, 196, 31, { align: 'right' });
  }

  // Divider
  doc.setDrawColor(210, 210, 210);
  doc.line(14, 39, 196, 39);

  // Customer & Bike Details
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('BILL TO:', 14, 44);
  doc.text('VEHICLE:', 110, 44);

  doc.setFont('helvetica', 'normal');
  doc.text(invoice.customerName ?? 'Workshop Customer', 14, 49);
  if (invoice.customerMobile) doc.text(`Mobile: ${invoice.customerMobile}`, 14, 54);
  if (invoice.customerAddress) doc.text(invoice.customerAddress.slice(0, 50), 14, 59);

  const modelText = [invoice.bikeModelLabel, invoice.bikeColor].filter(Boolean).join(' • ') || '—';
  const odoText =
    invoice.odometerKm != null ? `${invoice.odometerKm.toLocaleString('en-IN')} km` : '—';
  doc.text(`Reg No: ${invoice.bikeRegNumber ?? '—'}`, 110, 49);
  doc.text(`Model: ${modelText}`, 110, 54);
  doc.text(`Odometer: ${odoText}${invoice.fuelLevel ? `  |  Fuel: ${invoice.fuelLevel}` : ''}`, 110, 59);

  let nextY = 65;
  if (invoice.complaintSummary) {
    doc.setFont('helvetica', 'bold');
    doc.text('Work / Complaint:', 14, nextY);
    doc.setFont('helvetica', 'normal');
    const splitComplaint = doc.splitTextToSize(invoice.complaintSummary, 145);
    doc.text(splitComplaint, 46, nextY);
    nextY += splitComplaint.length * 4.5 + 2;
  }

  // Line Items Table
  const head = invoice.isGst
    ? [['#', 'Description', 'Type', 'Qty', 'Rate', 'GST %', 'Tax', 'Amount']]
    : [['#', 'Description', 'Type', 'Qty', 'Rate', 'Amount']];

  const body = invoice.lineItems.map((item, idx) => {
    const typeLabel =
      item.type === 'service' ? 'Service' : item.type === 'labour' ? 'Labour' : 'Part';
    if (invoice.isGst) {
      return [
        idx + 1,
        item.name,
        typeLabel,
        item.qty,
        paiseToPdfRs(item.ratePaise),
        `${item.gstRatePercent}%`,
        paiseToPdfRs(item.gstAmountPaise),
        paiseToPdfRs(item.totalPaise),
      ];
    }
    return [
      idx + 1,
      item.name,
      typeLabel,
      item.qty,
      paiseToPdfRs(item.ratePaise),
      paiseToPdfRs(item.totalPaise),
    ];
  });

  autoTable(doc, {
    startY: nextY,
    head,
    body,
    styles: { fontSize: 8.5, textColor: [23, 23, 23], cellPadding: 2.5 },
    headStyles: { fillColor: [23, 23, 23], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [250, 250, 250] },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 8;

  // Totals Summary
  const creditTotalPaise = creditNotes.reduce((s, cn) => s + cn.amountPaise, 0);
  const correctedGrandTotal = Math.max(0, invoice.grandTotalPaise - creditTotalPaise);
  const correctedOutstanding = Math.max(0, correctedGrandTotal - invoice.paidAmountPaise);

  let y = finalY;
  const printTotalRow = (label: string, value: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9);
    doc.text(label, 140, y);
    doc.text(value, 196, y, { align: 'right' });
    y += 5.5;
  };

  printTotalRow('Subtotal:', paiseToPdfRs(invoice.subtotalPaise));
  if (invoice.isGst) printTotalRow('GST Total:', paiseToPdfRs(invoice.taxTotalPaise));
  if (invoice.discountPaise > 0) printTotalRow('Discount:', `- ${paiseToPdfRs(invoice.discountPaise)}`);
  printTotalRow('Invoice Total:', paiseToPdfRs(invoice.grandTotalPaise), true);
  if (creditTotalPaise > 0) {
    printTotalRow('Credit Notes:', `- ${paiseToPdfRs(creditTotalPaise)}`);
    printTotalRow('Corrected Total:', paiseToPdfRs(correctedGrandTotal), true);
  }
  printTotalRow('Paid Amount:', paiseToPdfRs(invoice.paidAmountPaise));
  printTotalRow('Balance Due:', paiseToPdfRs(correctedOutstanding), true);

  // Terms & Thank You
  y += 6;
  doc.setDrawColor(220, 220, 220);
  doc.line(14, y, 196, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Terms & Conditions:', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    invoice.termsAndConditions ||
      'All repairs and spare parts are subject to workshop terms. Please check vehicle before delivery.',
    14,
    y + 4.5,
    { maxWidth: 180 },
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    invoice.thankYouMessage || 'Thank you for choosing Akhilesh Automobiles!',
    105,
    y + 16,
    { align: 'center' },
  );

  return doc;
}

export function downloadInvoicePdf(invoice: Invoice, creditNotes: CreditNote[] = []): void {
  const doc = buildInvoicePdfDoc(invoice, creditNotes);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export function getInvoicePdfFile(invoice: Invoice, creditNotes: CreditNote[] = []): File {
  const doc = buildInvoicePdfDoc(invoice, creditNotes);
  const blob = doc.output('blob');
  return new File([blob], `${invoice.invoiceNumber}.pdf`, { type: 'application/pdf' });
}

