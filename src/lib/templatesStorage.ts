import { TransactionType } from '../types/finance';

export interface QuickTransactionTemplate {
  id: string;
  label: string;
  type: TransactionType;
  category: string;
  amount: number;
  description: string;
  memberName: string;
  isBuiltin?: boolean;
}

export const BUILTIN_QUICK_TEMPLATES: QuickTransactionTemplate[] = [
  {
    id: 'tpl-listrik',
    label: 'Token Listrik 200rb',
    type: 'expense',
    category: 'Listrik',
    amount: 200_000,
    description: 'Token Listrik Rumah',
    memberName: 'Bersama',
    isBuiltin: true,
  },
  {
    id: 'tpl-bbm',
    label: 'Isi BBM 150rb',
    type: 'expense',
    category: 'BBM',
    amount: 150_000,
    description: 'Isi BBM Kendaraan',
    memberName: 'Ayah',
    isBuiltin: true,
  },
  {
    id: 'tpl-pasar',
    label: 'Belanja Dapur 100rb',
    type: 'expense',
    category: 'Keperluan Rumah Tangga',
    amount: 100_000,
    description: 'Belanja Keperluan Dapur & Harian',
    memberName: 'Ibu',
    isBuiltin: true,
  },
  {
    id: 'tpl-kereta',
    label: 'Tiket & Parkir 35rb',
    type: 'expense',
    category: 'Tiket Kereta',
    amount: 35_000,
    description: 'Transportasi KRL Harian',
    memberName: 'Ayah',
    isBuiltin: true,
  },
  {
    id: 'tpl-ortu',
    label: 'Kiriman Orang Tua 500rb',
    type: 'expense',
    category: 'Kasih Orang Tua',
    amount: 500_000,
    description: 'Kiriman Bulanan Orang Tua',
    memberName: 'Bersama',
    isBuiltin: true,
  },
];

function templatesStorageKey(uid: string): string {
  return `kas_keluarga_tx_templates_v1_${uid}`;
}

export function getSavedCustomTemplates(uid: string): QuickTransactionTemplate[] {
  try {
    const raw = window.localStorage.getItem(templatesStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is QuickTransactionTemplate =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        typeof item.amount === 'number' &&
        item.amount > 0,
    );
  } catch {
    return [];
  }
}

export function saveCustomTemplates(uid: string, items: QuickTransactionTemplate[]): void {
  try {
    window.localStorage.setItem(templatesStorageKey(uid), JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}
