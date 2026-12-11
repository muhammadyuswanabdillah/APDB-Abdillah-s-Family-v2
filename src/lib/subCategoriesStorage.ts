import { TransactionType } from '../types/finance';

export const DEFAULT_SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  'Keperluan Rumah Tangga': [
    'Belanja Dapur & Sembako',
    'Kebutuhan Anak & Susu',
    'Kebersihan & Sabun',
    'Galon & Gas LPG',
    'Makan Luar & Jajan',
    'Kesehatan & Obat',
  ],
  'Angsuran Rumah': [
    'Cicilan Pokok KPR',
    'Kontrakan / Sewa Rumah',
    'IPL & Keamanan',
    'Perawatan & Perbaikan',
  ],
  'Kasih Orang Tua': [
    'Kiriman Orang Tua',
    'Kiriman Mertua',
    'Santunan & Sosial',
  ],
  'Dana Liburan': [
    'Tiket & Transportasi',
    'Penginapan & Hotel',
    'Kuliner & Wisata',
  ],
  Listrik: [
    'Token Listrik Prabayar',
    'Tagihan Listrik Pascabayar',
  ],
  'Tagihan Internet': [
    'Wi-Fi / Fiber Rumah',
    'Paket Data & Pulsa HP',
    'Langganan Streaming',
  ],
  BBM: [
    'Bensin Mobil Keluarga',
    'Bensin Motor Harian',
    'Tol & E-Toll',
  ],
  'Tiket Kereta': [
    'KRL Commuter Line',
    'MRT / LRT / TransJakarta',
    'Kereta Jarak Jauh',
  ],
  'Parkir Stasiun': [
    'Parkir Harian Stasiun',
    'Langganan Parkir Bulanan',
    'Parkir Mall / Umum',
  ],
  'Gaji Bulanan': [
    'Gaji Pokok',
    'Gaji Pasangan',
    'Uang Makan & Transport',
  ],
  'Usaha & Sampingan': [
    'Penjualan Marketplace',
    'Jasa / Freelance',
    'Laba Usaha Rumah',
  ],
  'Bonus & Tunjangan': [
    'THR / Bonus Tahunan',
    'Insentif / Lembur',
    'Reimburse Kantor',
  ],
  'Investasi & Dividen': [
    'Dividen / Kupon SBN',
    'Bagi Hasil Deposito',
    'Keuntungan Reksadana / Emas',
  ],
  'Sumber Dana Lainnya': [
    'Hadiah / Kado',
    'Pengembalian Piutang',
    'Pendapatan Lainnya',
  ],
};

export const BUILTIN_QUICK_TAGS: string[] = [
  'rutin',
  'promo',
  'anak',
  'kesehatan',
  'darurat',
  'reimburse',
  'akhir-pekan',
  'hemat',
];

export type CustomSubCategoryMap = Record<string, string[]>;

function getSubCatStorageKey(uid: string): string {
  return `kas_keluarga_subcats_${uid}`;
}

function getTagStorageKey(uid: string): string {
  return `kas_keluarga_tags_${uid}`;
}

export function normalizeTagLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9\-_]/g, '')
    .slice(0, 30);
}

export function getCustomSubCategories(uid: string): CustomSubCategoryMap {
  try {
    const raw = window.localStorage.getItem(getSubCatStorageKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: CustomSubCategoryMap = {};
    for (const [cat, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        cleaned[cat] = list
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 60))
          .slice(0, 25);
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function saveCustomSubCategories(uid: string, map: CustomSubCategoryMap): void {
  try {
    window.localStorage.setItem(getSubCatStorageKey(uid), JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function addCustomSubCategory(
  uid: string,
  category: string,
  subCategory: string,
): CustomSubCategoryMap {
  const clean = subCategory.trim().slice(0, 60);
  const current = getCustomSubCategories(uid);
  if (!clean) return current;
  const existing = current[category] || [];
  const defaults = DEFAULT_SUBCATEGORIES_BY_CATEGORY[category] || [];
  const already = [...existing, ...defaults].some(
    (item) => item.toLowerCase() === clean.toLowerCase(),
  );
  if (already) return current;
  const next: CustomSubCategoryMap = {
    ...current,
    [category]: [clean, ...existing].slice(0, 25),
  };
  saveCustomSubCategories(uid, next);
  return next;
}

export function removeCustomSubCategory(
  uid: string,
  category: string,
  subCategory: string,
): CustomSubCategoryMap {
  const current = getCustomSubCategories(uid);
  const existing = current[category] || [];
  const nextList = existing.filter((s) => s.toLowerCase() !== subCategory.toLowerCase());
  const next: CustomSubCategoryMap = { ...current };
  if (nextList.length > 0) {
    next[category] = nextList;
  } else {
    delete next[category];
  }
  saveCustomSubCategories(uid, next);
  return next;
}

export function getSubCategorySuggestions(
  category: string,
  customMap: CustomSubCategoryMap,
  _type?: TransactionType,
): string[] {
  const defaults = DEFAULT_SUBCATEGORIES_BY_CATEGORY[category] || [];
  const custom = customMap[category] || [];
  const seen = new Set<string>();
  const combined: string[] = [];
  for (const item of [...custom, ...defaults]) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }
  return combined;
}

export function getSavedCustomTags(uid: string): string[] {
  try {
    const raw = window.localStorage.getItem(getTagStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => (typeof item === 'string' ? normalizeTagLabel(item) : ''))
      .filter(Boolean)
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function saveCustomTags(uid: string, tags: string[]): void {
  try {
    const unique = Array.from(new Set(tags.map(normalizeTagLabel).filter(Boolean))).slice(0, 40);
    window.localStorage.setItem(getTagStorageKey(uid), JSON.stringify(unique));
  } catch {
    // ignore quota errors
  }
}

export function registerUsedTags(uid: string, usedTags: string[]): string[] {
  const current = getSavedCustomTags(uid);
  const builtins = new Set(BUILTIN_QUICK_TAGS);
  const nextSet = new Set(current);
  let changed = false;
  for (const raw of usedTags) {
    const norm = normalizeTagLabel(raw);
    if (norm && !builtins.has(norm) && !nextSet.has(norm)) {
      nextSet.add(norm);
      changed = true;
    }
  }
  const next = Array.from(nextSet).slice(0, 40);
  if (changed) saveCustomTags(uid, next);
  return next;
}
