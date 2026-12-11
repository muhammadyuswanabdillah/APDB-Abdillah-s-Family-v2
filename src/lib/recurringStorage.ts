import { RecurringRule } from '../types/finance';

function getRecurringStorageKey(uid: string): string {
  return `kas_keluarga_recurring_v1_${uid}`;
}

export function getDaysInMonthKey(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 28;
  return new Date(y, m, 0).getDate();
}

export function buildRecurringTransactionDate(monthKey: string, dayOfMonth: number): string {
  const maxDay = getDaysInMonthKey(monthKey);
  const safeDay = Math.min(Math.max(1, Math.round(dayOfMonth || 1)), maxDay);
  return `${monthKey}-${String(safeDay).padStart(2, '0')}`;
}

export function getSavedRecurringRules(uid: string): RecurringRule[] {
  try {
    const raw = window.localStorage.getItem(getRecurringStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r): r is RecurringRule => Boolean(r && typeof r === 'object' && typeof (r as RecurringRule).title === 'string'))
      .map((r) => ({
        id: String(r.id || `rec-${Date.now()}`),
        title: String(r.title).slice(0, 80),
        type: r.type === 'income' ? 'income' : 'expense',
        category: String(r.category || 'Keperluan Rumah Tangga').slice(0, 60),
        subCategory: typeof r.subCategory === 'string' ? r.subCategory.slice(0, 60) : '',
        tags: Array.isArray(r.tags) ? r.tags.slice(0, 8).map((t) => String(t).slice(0, 30)) : [],
        amount: Math.max(1, Math.round(Number(r.amount) || 1)),
        fundingSourceId: String(r.fundingSourceId || ''),
        fundingSourceName: String(r.fundingSourceName || 'Kas Umum').slice(0, 60),
        memberName: String(r.memberName || 'Bersama').slice(0, 60),
        dayOfMonth: Math.min(31, Math.max(1, Math.round(Number(r.dayOfMonth) || 1))),
        isActive: r.isActive !== false,
        lastPostedMonth: typeof r.lastPostedMonth === 'string' ? r.lastPostedMonth : '',
        lastPostedDate: typeof r.lastPostedDate === 'string' ? r.lastPostedDate : '',
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString().slice(0, 10),
      }));
  } catch {
    return [];
  }
}

export function saveRecurringRules(uid: string, rules: RecurringRule[]): void {
  try {
    window.localStorage.setItem(getRecurringStorageKey(uid), JSON.stringify(rules.slice(0, 50)));
  } catch {
    // ignore quota errors
  }
}

export function getDueRecurringRulesForMonth(
  rules: RecurringRule[],
  currentMonthKey: string,
  todayDay: number,
): RecurringRule[] {
  const maxDay = getDaysInMonthKey(currentMonthKey);
  return rules.filter((rule) => {
    if (!rule.isActive) return false;
    if (rule.lastPostedMonth === currentMonthKey) return false;
    const effectiveDay = Math.min(Math.max(1, rule.dayOfMonth), maxDay);
    return effectiveDay <= todayDay;
  });
}
