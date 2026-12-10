import { DebtReceivableItem } from '../types/finance';

function debtsStorageKey(uid: string): string {
  return `kas_keluarga_debts_v1_${uid}`;
}

export function getSavedDebts(uid: string): DebtReceivableItem[] {
  try {
    const raw = window.localStorage.getItem(debtsStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DebtReceivableItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        (item.kind === 'debt' || item.kind === 'receivable') &&
        typeof item.counterparty === 'string' &&
        typeof item.totalAmount === 'number',
    );
  } catch {
    return [];
  }
}

export function saveDebts(uid: string, items: DebtReceivableItem[]): void {
  try {
    window.localStorage.setItem(debtsStorageKey(uid), JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}
