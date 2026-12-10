export type WarrantyCategory =
  | 'Pajak & STNK'
  | 'Garansi Elektronik'
  | 'Asuransi & SIM'
  | 'Dokumen Keluarga';

export const WARRANTY_CATEGORIES: WarrantyCategory[] = [
  'Pajak & STNK',
  'Garansi Elektronik',
  'Asuransi & SIM',
  'Dokumen Keluarga',
];

export interface WarrantyTaxItem {
  id: string;
  name: string;
  category: WarrantyCategory;
  referenceNumber: string;
  expiryDate: string; // YYYY-MM-DD
  estimatedCost: number;
  notes: string;
  updatedAt: string;
}

export type CurrencyCode = 'IDR' | 'USD' | 'SAR' | 'SGD' | 'MYR' | 'JPY' | 'EUR' | 'GBP' | 'AUD';

export interface CurrencyMeta {
  code: Exclude<CurrencyCode, 'IDR'>;
  name: string;
  symbol: string;
  defaultIdrRate: number;
}

export const SUPPORTED_FOREIGN_CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', name: 'Dolar Amerika', symbol: '$', defaultIdrRate: 15_900 },
  { code: 'SAR', name: 'Riyal Arab Saudi', symbol: 'SAR', defaultIdrRate: 4_240 },
  { code: 'SGD', name: 'Dolar Singapura', symbol: 'S$', defaultIdrRate: 11_850 },
  { code: 'MYR', name: 'Ringgit Malaysia', symbol: 'RM', defaultIdrRate: 3_580 },
  { code: 'JPY', name: 'Yen Jepang', symbol: '¥', defaultIdrRate: 105 },
  { code: 'EUR', name: 'Euro Eropa', symbol: '€', defaultIdrRate: 17_200 },
  { code: 'GBP', name: 'Poundsterling Inggris', symbol: '£', defaultIdrRate: 20_100 },
  { code: 'AUD', name: 'Dolar Australia', symbol: 'A$', defaultIdrRate: 10_350 },
];

export type CurrencyRatesToIdr = Record<Exclude<CurrencyCode, 'IDR'>, number>;

const WARRANTY_PREFIX = 'kas_keluarga_warranties_';
const RATES_PREFIX = 'kas_keluarga_fx_rates_';

export function getDefaultCurrencyRates(): CurrencyRatesToIdr {
  return SUPPORTED_FOREIGN_CURRENCIES.reduce((acc, cur) => {
    acc[cur.code] = cur.defaultIdrRate;
    return acc;
  }, {} as CurrencyRatesToIdr);
}

export function getSavedWarrantyItems(uid: string): WarrantyTaxItem[] {
  try {
    const raw = localStorage.getItem(`${WARRANTY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WarrantyTaxItem[]) : [];
  } catch {
    return [];
  }
}

export function saveWarrantyItems(uid: string, items: WarrantyTaxItem[]): void {
  try {
    localStorage.setItem(`${WARRANTY_PREFIX}${uid}`, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function getSavedCurrencyRates(uid: string): CurrencyRatesToIdr {
  const defaults = getDefaultCurrencyRates();
  try {
    const raw = localStorage.getItem(`${RATES_PREFIX}${uid}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CurrencyRatesToIdr>;
    const merged = { ...defaults };
    for (const cur of SUPPORTED_FOREIGN_CURRENCIES) {
      const val = parsed[cur.code];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        merged[cur.code] = val;
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveCurrencyRates(uid: string, rates: CurrencyRatesToIdr): void {
  try {
    localStorage.setItem(`${RATES_PREFIX}${uid}`, JSON.stringify(rates));
  } catch {
    // ignore
  }
}

export function buildSampleWarrantyItems(): WarrantyTaxItem[] {
  const now = new Date();
  const addDays = (days: number) => {
    const d = new Date(now.getTime() + days * 86_400_000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const today = addDays(0);

  return [
    {
      id: `war-${Date.now()}-1`,
      name: 'Pajak Tahunan STNK Motor Keluarga',
      category: 'Pajak & STNK',
      referenceNumber: 'B 1234 XYZ',
      expiryDate: addDays(22),
      estimatedCost: 350_000,
      notes: 'Perlu KTP asli & STNK saat bayar Samsat / Signal.',
      updatedAt: today,
    },
    {
      id: `war-${Date.now()}-2`,
      name: 'Garansi Resmi Kulkas Inverter',
      category: 'Garansi Elektronik',
      referenceNumber: 'SN-INV-2025-881',
      expiryDate: addDays(240),
      estimatedCost: 0,
      notes: 'Simpan nota pembelian toko elektronik untuk klaim kompresor.',
      updatedAt: today,
    },
    {
      id: `war-${Date.now()}-3`,
      name: 'Perpanjangan SIM A & C',
      category: 'Asuransi & SIM',
      referenceNumber: 'SIM-KELUARGA',
      expiryDate: addDays(95),
      estimatedCost: 225_000,
      notes: 'Siapkan surat keterangan sehat & psikologi.',
      updatedAt: today,
    },
  ];
}
