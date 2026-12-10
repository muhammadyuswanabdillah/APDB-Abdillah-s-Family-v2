import { AssetCategory, FamilyAssetItem } from '../types/finance';

export const ASSET_CATEGORIES: AssetCategory[] = [
  'Emas & Logam Mulia',
  'Properti & Tanah',
  'Kendaraan',
  'Investasi & Reksadana',
  'Deposito & Lainnya',
];

function assetsStorageKey(uid: string): string {
  return `kas_keluarga_assets_v1_${uid}`;
}

function goldPriceStorageKey(uid: string): string {
  return `kas_keluarga_gold_price_v1_${uid}`;
}

export function getSavedAssets(uid: string): FamilyAssetItem[] {
  try {
    const raw = window.localStorage.getItem(assetsStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FamilyAssetItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.estimatedValue === 'number',
    );
  } catch {
    return [];
  }
}

export function saveAssets(uid: string, items: FamilyAssetItem[]): void {
  try {
    window.localStorage.setItem(assetsStorageKey(uid), JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function getSavedGoldPricePerGram(uid: string): number {
  try {
    const raw = window.localStorage.getItem(goldPriceStorageKey(uid));
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 100_000 ? parsed : 1_550_000;
  } catch {
    return 1_550_000;
  }
}

export function saveGoldPricePerGram(uid: string, price: number): void {
  try {
    window.localStorage.setItem(goldPriceStorageKey(uid), String(Math.max(100_000, Math.round(price))));
  } catch {
    // ignore storage errors
  }
}
