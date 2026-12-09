import { ShoppingPriority, ShoppingWishlistItem } from '../types/finance';

function shoppingKey(uid: string): string {
  return `kas_keluarga_shopping_v1_${uid}`;
}

export const SHOPPING_PRIORITIES: ShoppingPriority[] = ['Penting', 'Bulanan', 'Wishlist'];

export function getSavedShoppingItems(uid: string): ShoppingWishlistItem[] {
  try {
    const raw = window.localStorage.getItem(shoppingKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveShoppingItems(uid: string, items: ShoppingWishlistItem[]): void {
  try {
    window.localStorage.setItem(shoppingKey(uid), JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}
