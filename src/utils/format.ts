/**
 * Formats integer paise to INR currency string (e.g., 150000 -> "₹1,500.00").
 */
export function formatINR(paise: number, showDecimals = true): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

/**
 * Formats ISO date string as DD/MM/YYYY.
 */
export function formatDateIN(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(date.getTime())) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Formats ISO date string as 12-hour time (e.g., "04:35 PM").
 */
export function formatTime12h(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Normalizes a bike registration number for duplicate checks (e.g. "up 45 ab-1234" -> "UP45AB1234").
 */
export function normalizeRegNumber(reg: string): string {
  return reg.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

