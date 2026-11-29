import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firestoreDb } from '@/lib/firebase';
import { BUSINESS_INFO } from '@/constants/business';

export interface BusinessSettingsData {
  businessName: string;
  ownerName: string;
  address: string;
  landmark: string;
  phone: string;
  email: string;
  logoDataUrl: string | null;
  invoiceAccentColor: string;
  openingTime: string; // HH:mm
  closingTime: string; // HH:mm
  financialYearLabel: string; // e.g. "2026-27"
  financialYearStartMonth: number;
  dailyRevenueTargetPaise: number;
  dailyJobCardTarget: number;
}

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettingsData = {
  businessName: BUSINESS_INFO.name,
  ownerName: BUSINESS_INFO.owner,
  address: BUSINESS_INFO.address,
  landmark: BUSINESS_INFO.landmark,
  phone: BUSINESS_INFO.phone,
  email: BUSINESS_INFO.email,
  logoDataUrl: null,
  invoiceAccentColor: '#F5C400',
  openingTime: '09:00',
  closingTime: '20:00',
  financialYearLabel: '2026-27',
  financialYearStartMonth: 4,
  dailyRevenueTargetPaise: 0,
  dailyJobCardTarget: 0,
};

export function formatTime24To12AmPm(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export async function validateAndEncodeLogoFile(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Logo must be a PNG, JPEG, WebP, or SVG image.');
  }
  if (file.size > 150 * 1024) {
    throw new Error('Logo file size must be 150 KB or smaller.');
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read logo file.'));
    reader.readAsDataURL(file);
  });
}

export async function loadBusinessSettings(): Promise<BusinessSettingsData> {
  if (!firestoreDb) return DEFAULT_BUSINESS_SETTINGS;
  const snap = await getDoc(doc(firestoreDb, 'settings', 'business'));
  if (!snap.exists()) return DEFAULT_BUSINESS_SETTINGS;
  const d = snap.data();
  return {
    businessName: String(d.businessName ?? DEFAULT_BUSINESS_SETTINGS.businessName),
    ownerName: String(d.ownerName ?? DEFAULT_BUSINESS_SETTINGS.ownerName),
    address: String(d.address ?? DEFAULT_BUSINESS_SETTINGS.address),
    landmark: String(d.landmark ?? DEFAULT_BUSINESS_SETTINGS.landmark),
    phone: String(d.phone ?? DEFAULT_BUSINESS_SETTINGS.phone),
    email: String(d.email ?? DEFAULT_BUSINESS_SETTINGS.email),
    logoDataUrl: typeof d.logoDataUrl === 'string' ? d.logoDataUrl : null,
    invoiceAccentColor: String(d.invoiceAccentColor ?? '#F5C400'),
    openingTime: String(d.openingTime ?? '09:00'),
    closingTime: String(d.closingTime ?? '20:00'),
    financialYearLabel: String(d.financialYearLabel ?? '2026-27'),
    financialYearStartMonth: Number(d.financialYearStartMonth ?? 4),
    dailyRevenueTargetPaise: Number(d.dailyRevenueTargetPaise ?? 0),
    dailyJobCardTarget: Number(d.dailyJobCardTarget ?? 0),
  };
}

export async function saveBusinessSettings(data: BusinessSettingsData): Promise<void> {
  if (!firestoreDb) throw new Error('Firestore is not configured.');
  if (!data.businessName.trim()) throw new Error('Business name is required.');
  if (!/^[6-9]\d{9}$/.test(data.phone.trim())) {
    throw new Error('Enter a valid 10-digit shop mobile number.');
  }

  await setDoc(
    doc(firestoreDb, 'settings', 'business'),
    {
      ...data,
      businessName: data.businessName.trim(),
      ownerName: data.ownerName.trim(),
      address: data.address.trim(),
      landmark: data.landmark.trim(),
      phone: data.phone.trim(),
      email: data.email.trim(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

