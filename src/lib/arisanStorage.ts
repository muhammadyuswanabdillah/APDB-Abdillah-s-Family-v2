import { ArisanGroup } from '../types/finance';

function getStorageKey(uid: string): string {
  return `kas_keluarga_arisan_${uid || 'default'}`;
}

export function getSavedArisanGroups(uid: string): ArisanGroup[] {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ArisanGroup[]) : [];
  } catch {
    return [];
  }
}

export function saveArisanGroups(uid: string, groups: ArisanGroup[]): void {
  try {
    window.localStorage.setItem(getStorageKey(uid), JSON.stringify(groups));
  } catch {
    // ignore storage errors
  }
}
