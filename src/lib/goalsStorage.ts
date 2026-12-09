import { GoalCategory, SavingsGoal } from '../types/finance';

export const GOAL_CATEGORIES: GoalCategory[] = [
  'Dana Darurat',
  'Pendidikan',
  'Liburan',
  'Rumah & Renovasi',
  'Kendaraan',
  'Ibadah & Qurban',
  'Lainnya',
];

function storageKey(uid: string): string {
  return `kas_keluarga_goals_v1_${uid}`;
}

export function getSavedGoals(uid: string): SavingsGoal[] {
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGoals(uid: string, goals: SavingsGoal[]): void {
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(goals));
  } catch {
    // ignore storage errors
  }
}

export function calculateMonthsRemaining(targetMonth: string): number | null {
  if (!/^\d{4}-\d{2}$/.test(targetMonth)) return null;
  const now = new Date();
  const [ty, tm] = targetMonth.split('-').map(Number);
  const diff = (ty - now.getFullYear()) * 12 + (tm - (now.getMonth() + 1));
  return Math.max(diff, 1);
}
