import { BUSINESS_INFO } from '@/constants/business';
import { formatDateIN, formatINR } from '@/utils/format';

export type WhatsAppTemplateKey =
  | 'jobCardCreated'
  | 'bikeReady'
  | 'paymentReceipt'
  | 'bikeDelivered'
  | 'paymentDue'
  | 'serviceDue';

export function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidIndianPhone(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianPhone(phone));
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const clean = normalizeIndianPhone(phone);
  if (!/^[6-9]\d{9}$/.test(clean)) {
    throw new Error('Valid 10-digit Indian mobile number is required for WhatsApp.');
  }
  return `https://wa.me/91${clean}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppTemplate(
  key: WhatsAppTemplateKey,
  ctx: {
    customerName: string;
    bikeReg?: string;
    jobCardNumber?: string;
    services?: string[];
    jobStatus?: string;
    expectedDeliveryDate?: string | null;
    amountPaise?: number;
    receiptNumber?: string;
    dueDate?: string | null;
    shopPhone?: string;
  },
): string {
  const contact = ctx.shopPhone || BUSINESS_INFO.phone;
  const header = `*${BUSINESS_INFO.name}*\n`;

  switch (key) {
    case 'jobCardCreated':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Your Job Card has been created:\n` +
        `Job Card #: ${ctx.jobCardNumber ?? '—'}\n` +
        `Bike Reg #: ${ctx.bikeReg ?? '—'}\n` +
        `Services: ${ctx.services?.length ? ctx.services.join(', ') : 'General Checkup'}\n` +
        `Status: ${ctx.jobStatus ?? 'Received'}\n` +
        `Expected Delivery: ${ctx.expectedDeliveryDate ? formatDateIN(ctx.expectedDeliveryDate) : 'To be confirmed'}\n` +
        `Shop Contact: ${contact}`
      );
    case 'bikeReady':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Your bike (${ctx.bikeReg ?? '—'}) for Job Card ${ctx.jobCardNumber ?? ''} is *READY FOR DELIVERY*.\n` +
        `${ctx.amountPaise !== undefined ? `Bill Amount: ${formatINR(ctx.amountPaise)}\n` : ''}` +
        `Please visit ${BUSINESS_INFO.address} (${BUSINESS_INFO.landmark}).\n` +
        `Contact: ${contact}`
      );
    case 'paymentReceipt':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Thank you for your payment of *${formatINR(ctx.amountPaise ?? 0)}*.\n` +
        `Receipt #: ${ctx.receiptNumber ?? '—'}\n` +
        `Shop Contact: ${contact}`
      );
    case 'bikeDelivered':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Your bike (${ctx.bikeReg ?? '—'}) has been delivered against Job Card ${ctx.jobCardNumber ?? ''}.\n` +
        `Thank you for choosing ${BUSINESS_INFO.name}! Contact: ${contact}`
      );
    case 'paymentDue':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Friendly reminder: A balance of *${formatINR(ctx.amountPaise ?? 0)}* is pending` +
        `${ctx.dueDate ? ` (Due: ${formatDateIN(ctx.dueDate)})` : ''}.\n` +
        `Please clear at your convenience. Contact: ${contact}`
      );
    case 'serviceDue':
      return (
        `${header}Namaste ${ctx.customerName},\n` +
        `Your bike (${ctx.bikeReg ?? '—'}) is due for periodic service` +
        `${ctx.dueDate ? ` on ${formatDateIN(ctx.dueDate)}` : ''}.\n` +
        `Visit ${BUSINESS_INFO.name} for smooth performance. Contact: ${contact}`
      );
  }
}

