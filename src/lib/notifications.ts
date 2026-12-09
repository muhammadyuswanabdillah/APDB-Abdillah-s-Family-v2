import {
  AppNotification,
  BillReminder,
  CategoryBudget,
  FundingSource,
  TransactionItem,
} from '../types/finance';
import { formatRupiah, getCurrentMonthKey } from './constants';

export type ReminderScheduleState =
  | 'paused'
  | 'paid'
  | 'overdue'
  | 'due_today'
  | 'upcoming'
  | 'scheduled';

export interface EvaluatedReminder {
  reminder: BillReminder;
  state: ReminderScheduleState;
  effectiveDueDay: number;
  daysUntilDue: number;
  statusLabel: string;
}

export function getEffectiveDueDay(year: number, monthIndex0: number, dueDay: number): number {
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  return Math.min(Math.max(dueDay, 1), daysInMonth);
}

export function evaluateReminderForToday(
  reminder: BillReminder,
  now: Date = new Date(),
): EvaluatedReminder {
  const year = now.getFullYear();
  const monthIndex0 = now.getMonth();
  const todayDay = now.getDate();
  const currentMonthKey = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
  const effectiveDueDay = getEffectiveDueDay(year, monthIndex0, reminder.dueDay);
  const daysUntilDue = effectiveDueDay - todayDay;

  if (!reminder.isActive) {
    return {
      reminder,
      state: 'paused',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Dijeda',
    };
  }

  if (reminder.lastPaidMonth === currentMonthKey) {
    return {
      reminder,
      state: 'paid',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Lunas bulan ini',
    };
  }

  if (daysUntilDue < 0) {
    return {
      reminder,
      state: 'overdue',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: `Terlewat ${Math.abs(daysUntilDue)} hari`,
    };
  }

  if (daysUntilDue === 0) {
    return {
      reminder,
      state: 'due_today',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: 'Jatuh tempo hari ini',
    };
  }

  if (daysUntilDue <= reminder.remindDaysBefore) {
    return {
      reminder,
      state: 'upcoming',
      effectiveDueDay,
      daysUntilDue,
      statusLabel: `${daysUntilDue} hari lagi`,
    };
  }

  return {
    reminder,
    state: 'scheduled',
    effectiveDueDay,
    daysUntilDue,
    statusLabel: `Setiap tanggal ${effectiveDueDay}`,
  };
}

export function buildLiveNotifications(params: {
  reminders: BillReminder[];
  budgets: CategoryBudget[];
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  now?: Date;
}): AppNotification[] {
  const now = params.now ?? new Date();
  const currentMonth = getCurrentMonthKey();
  const notifications: AppNotification[] = [];

  // 1. Bill reminders (overdue, due today, upcoming)
  for (const rem of params.reminders) {
    const evaluated = evaluateReminderForToday(rem, now);
    if (evaluated.state === 'overdue') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-overdue`,
        severity: 'urgent',
        kind: 'reminder_overdue',
        title: `Tagihan Terlewat: ${rem.title}`,
        message: `Jatuh tempo tanggal ${evaluated.effectiveDueDay} (${evaluated.statusLabel}) · ${rem.category}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    } else if (evaluated.state === 'due_today') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-today`,
        severity: 'urgent',
        kind: 'reminder_due',
        title: `Jatuh Tempo Hari Ini: ${rem.title}`,
        message: `Pos ${rem.category} · Sumber ${rem.fundingSourceName}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    } else if (evaluated.state === 'upcoming') {
      notifications.push({
        id: `rem-${rem.id}-${currentMonth}-upcoming`,
        severity: 'warning',
        kind: 'reminder_due',
        title: `Pengingat Tagihan: ${rem.title}`,
        message: `Jatuh tempo ${evaluated.statusLabel} (tgl ${evaluated.effectiveDueDay}) · ${rem.category}`,
        amount: rem.amount,
        category: rem.category,
        reminderId: rem.id,
      });
    }
  }

  // 2. Current month budget alerts (>= 85% or > 100%)
  const currentExpenses = params.transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(currentMonth),
  );
  for (const b of params.budgets) {
    if (b.monthlyLimit <= 0) continue;
    const spent = currentExpenses
      .filter((t) => t.category === b.category)
      .reduce((sum, t) => sum + t.amount, 0);
    const ratio = (spent / b.monthlyLimit) * 100;
    if (spent > b.monthlyLimit) {
      notifications.push({
        id: `budget-${b.id}-${currentMonth}-over`,
        severity: 'urgent',
        kind: 'budget_over',
        title: `Anggaran Terlampaui: ${b.category}`,
        message: `Terpakai ${formatRupiah(spent)} dari batas ${formatRupiah(b.monthlyLimit)} (${ratio.toFixed(0)}%)`,
        amount: spent - b.monthlyLimit,
        category: b.category,
      });
    } else if (ratio >= 85) {
      notifications.push({
        id: `budget-${b.id}-${currentMonth}-warn`,
        severity: 'warning',
        kind: 'budget_warn',
        title: `Anggaran Mendekati Batas: ${b.category}`,
        message: `Sudah terpakai ${ratio.toFixed(0)}% (${formatRupiah(spent)} / ${formatRupiah(b.monthlyLimit)})`,
        amount: b.monthlyLimit - spent,
        category: b.category,
      });
    }
  }

  // 3. Negative funding source balances
  for (const src of params.fundingSources) {
    const inSum = params.transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const outSum = params.transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const balance = src.initialBalance + inSum - outSum;
    if (balance < 0) {
      notifications.push({
        id: `src-${src.id}-negative`,
        severity: 'warning',
        kind: 'negative_balance',
        title: `Saldo Minus: ${src.name}`,
        message: `Saldo saat ini ${formatRupiah(balance)}. Periksa catatan pemasukan atau penyesuaian saldo.`,
        amount: balance,
      });
    }
  }

  const order: Record<AppNotification['severity'], number> = {
    urgent: 0,
    warning: 1,
    info: 2,
  };
  return notifications.sort((a, b) => order[a.severity] - order[b.severity]);
}

const DISMISSED_KEY = 'kas_keluarga_dismissed_alerts_v1';
const BROWSER_NOTIF_ENABLED_KEY = 'kas_keluarga_browser_notif_v1';

export function getDismissedNotificationIds(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDismissedNotificationIds(ids: string[]): void {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(ids.slice(-100)));
  } catch {
    // ignore storage errors
  }
}

export function isBrowserNotificationEnabled(): boolean {
  try {
    return window.localStorage.getItem(BROWSER_NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBrowserNotificationEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(BROWSER_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export function sendBrowserNotification(title: string, body: string): void {
  if (!isBrowserNotificationSupported()) return;
  if (window.Notification.permission !== 'granted') return;
  try {
    new window.Notification(title, { body });
  } catch {
    // ignore environments where direct Notification constructor is restricted
  }
}
