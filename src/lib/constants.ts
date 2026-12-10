import { AccountType } from '../types/finance';

export const EXPENSE_CATEGORIES = [
  'Keperluan Rumah Tangga',
  'Angsuran Rumah',
  'Kasih Orang Tua',
  'Dana Liburan',
  'Listrik',
  'Tagihan Internet',
  'BBM',
  'Tiket Kereta',
  'Parkir Stasiun',
] as const;

export const INCOME_CATEGORIES = [
  'Gaji Bulanan',
  'Usaha & Sampingan',
  'Bonus & Tunjangan',
  'Investasi & Dividen',
  'Sumber Dana Lainnya',
] as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Rekening Bank',
  cash: 'Uang Tunai',
  ewallet: 'Dompet Digital',
  savings: 'Tabungan Keluarga',
};

export const FAMILY_MEMBERS = ['Ayah', 'Ibu', 'Bersama'] as const;

export const SCHEMA_LIMITS = {
  NAME_MAX: 60,
  FAMILY_NAME_MAX: 100,
  DESCRIPTION_MAX: 160,
  CATEGORY_MAX: 60,
  MEMBER_MAX: 60,
  REMINDER_TITLE_MAX: 80,
  MAX_AMOUNT: 100_000_000_000,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  MONTH_PATTERN: /^\d{4}-\d{2}$/,
} as const;

export const EXPENSE_CATEGORY_COLORS: Record<string, string> = {
  'Keperluan Rumah Tangga': '#0F766E',
  'Angsuran Rumah': '#1E293B',
  'Kasih Orang Tua': '#0369A1',
  'Dana Liburan': '#0D9488',
  'Listrik': '#B45309',
  'Tagihan Internet': '#4338CA',
  'BBM': '#475569',
  'Tiket Kereta': '#1D4ED8',
  'Parkir Stasiun': '#64748B',
};

let privacyMaskEnabled = false;

export function setPrivacyMaskEnabled(enabled: boolean): void {
  privacyMaskEnabled = enabled;
}

export function isPrivacyMaskEnabled(): boolean {
  return privacyMaskEnabled;
}

export function formatRupiah(amount: number): string {
  if (privacyMaskEnabled) {
    return amount < 0 ? '-Rp ••••••' : 'Rp ••••••';
  }
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
}

export function formatShortDate(dateStr: string): string {
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(y, m - 1, d),
  );
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayDateString().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const next = new Date(y, m - 1 + delta, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}
