import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  BarChart2,
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListChecks,
  PauseCircle,
  Pencil,
  Play,
  PlayCircle,
  Plus,
  Receipt,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
  getTodayDateString,
  INCOME_CATEGORIES,
  shiftMonthKey,
} from '../lib/constants';
import {
  evaluateReminderForToday,
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  ReminderScheduleState,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../lib/notifications';
import {
  getCustomSubCategories,
  getSubCategorySuggestions,
  normalizeTagLabel,
} from '../lib/subCategoriesStorage';
import {
  BillReminder,
  DebtReceivableItem,
  FundingSource,
  LayoutMode,
  RecurringRule,
  TransactionItem,
  TransactionType,
} from '../types/finance';

type ReminderSubTab = 'list' | 'recurring' | 'calendar' | 'audit';

interface RemindersViewProps {
  layout: LayoutMode;
  monthKey: string;
  uid?: string;
  reminders: BillReminder[];
  transactions: TransactionItem[];
  debts: DebtReceivableItem[];
  fundingSources?: FundingSource[];
  memberOptions?: string[];
  recurringRules?: RecurringRule[];
  onSaveRecurringRules?: (rules: RecurringRule[]) => void;
  onRunRecurringNow?: (rule?: RecurringRule) => Promise<number>;
  browserNotifEnabled: boolean;
  onToggleBrowserNotif: (enabled: boolean) => void;
  seeding: boolean;
  onSeedSampleReminders: () => void;
  onOpenNewReminder: () => void;
  onEditReminder: (reminder: BillReminder) => void;
  onDeleteReminder: (reminder: BillReminder) => void;
  onPayReminder: (reminder: BillReminder) => void;
  onTogglePaidThisMonth: (reminder: BillReminder, paid: boolean) => Promise<void>;
  onToggleActive: (reminder: BillReminder) => Promise<void>;
  onQuickAddOnDate?: (dateStr: string) => void;
  onQuickAddIncomeOnDate?: (dateStr: string) => void;
}

const STATE_SORT_ORDER: Record<ReminderScheduleState, number> = {
  overdue: 0,
  due_today: 1,
  upcoming: 2,
  scheduled: 3,
  paid: 4,
  paused: 5,
};

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function getDaysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function getMondayFirstOffset(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  const jsDay = new Date(y, m - 1, 1).getDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7; // 0=Mon..6=Sun
}

export function RemindersView({
  layout,
  monthKey,
  uid = 'guest',
  reminders,
  transactions,
  debts,
  fundingSources = [],
  memberOptions = [...FAMILY_MEMBERS],
  recurringRules = [],
  onSaveRecurringRules,
  onRunRecurringNow,
  browserNotifEnabled,
  onToggleBrowserNotif,
  seeding,
  onSeedSampleReminders,
  onOpenNewReminder,
  onEditReminder,
  onDeleteReminder,
  onPayReminder,
  onTogglePaidThisMonth,
  onToggleActive,
  onQuickAddOnDate,
  onQuickAddIncomeOnDate,
}: RemindersViewProps) {
  const [subTab, setSubTab] = useState<ReminderSubTab>('list');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission(),
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  // Recurring Auto-Post form state
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [showRecForm, setShowRecForm] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<TransactionType>('expense');
  const [recCategory, setRecCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [recSubCategory, setRecSubCategory] = useState('');
  const [recTagsText, setRecTagsText] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDay, setRecDay] = useState(5);
  const [recSourceId, setRecSourceId] = useState('');
  const [recMember, setRecMember] = useState('Bersama');
  const [recRunning, setRecRunning] = useState(false);
  const [recNotice, setRecNotice] = useState<string | null>(null);

  const [paydayDay, setPaydayDay] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('kas_keluarga_payday_day') || '25');
      return Number.isFinite(saved) && saved >= 1 && saved <= 31 ? saved : 25;
    } catch {
      return 25;
    }
  });

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState<string>(monthKey || getCurrentMonthKey());
  const todayStr = getTodayDateString();
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const tMonth = todayStr.slice(0, 7);
    if (tMonth === (monthKey || getCurrentMonthKey())) {
      return Number(todayStr.slice(8, 10));
    }
    return 1;
  });

  useEffect(() => {
    setCalendarMonth(monthKey);
    const tMonth = todayStr.slice(0, 7);
    setSelectedDay(tMonth === monthKey ? Number(todayStr.slice(8, 10)) : 1);
  }, [monthKey, todayStr]);

  const isCompact = layout === 'compact';
  const currentMonth = getCurrentMonthKey();

  const evaluated = reminders
    .map((r) => evaluateReminderForToday(r))
    .sort((a, b) => {
      const diff = STATE_SORT_ORDER[a.state] - STATE_SORT_ORDER[b.state];
      if (diff !== 0) return diff;
      return a.effectiveDueDay - b.effectiveDueDay;
    });

  const activeItems = evaluated.filter((e) => e.state !== 'paused');
  const unpaidItems = activeItems.filter((e) => e.state !== 'paid');
  const paidItems = activeItems.filter((e) => e.state === 'paid');

  const totalUnpaid = unpaidItems.reduce((s, e) => s + e.reminder.amount, 0);
  const totalPaid = paidItems.reduce((s, e) => s + e.reminder.amount, 0);
  const totalMonthly = activeItems.reduce((s, e) => s + e.reminder.amount, 0);

  // Calendar Grid Data
  const calendarData = useMemo(() => {
    const daysInMonth = getDaysInMonth(calendarMonth);
    const leadingEmpty = getMondayFirstOffset(calendarMonth);
    const safeSelected = Math.min(selectedDay, daysInMonth);

    const txByDate = new Map<string, TransactionItem[]>();
    for (const tx of transactions) {
      if (tx.transactionDate.startsWith(calendarMonth)) {
        const list = txByDate.get(tx.transactionDate) || [];
        list.push(tx);
        txByDate.set(tx.transactionDate, list);
      }
    }

    const debtByDate = new Map<string, DebtReceivableItem[]>();
    for (const d of debts) {
      if (d.dueDate && d.dueDate.startsWith(calendarMonth) && d.totalAmount > d.paidAmount) {
        const list = debtByDate.get(d.dueDate) || [];
        list.push(d);
        debtByDate.set(d.dueDate, list);
      }
    }

    const remindersByDay = new Map<number, BillReminder[]>();
    for (const r of reminders) {
      if (!r.isActive) continue;
      const clampedDay = Math.min(Math.max(1, r.dueDay), daysInMonth);
      const list = remindersByDay.get(clampedDay) || [];
      list.push(r);
      remindersByDay.set(clampedDay, list);
    }

    const days = Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const dateStr = `${calendarMonth}-${String(day).padStart(2, '0')}`;
      const dayTx = txByDate.get(dateStr) || [];
      const dayReminders = remindersByDay.get(day) || [];
      const dayDebts = debtByDate.get(dateStr) || [];
      const income = dayTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = dayTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        day,
        dateStr,
        dayTx,
        dayReminders,
        dayDebts,
        income,
        expense,
      };
    });

    return {
      daysInMonth,
      leadingEmpty,
      days,
      selectedInfo: days[safeSelected - 1] || days[0],
    };
  }, [calendarMonth, selectedDay, transactions, debts, reminders]);

  // Annual Audit Data
  const auditStats = useMemo(() => {
    const active = reminders.filter((r) => r.isActive);
    const paused = reminders.filter((r) => !r.isActive);
    const activeMonthly = active.reduce((s, r) => s + r.amount, 0);
    const activeAnnual = activeMonthly * 12;
    const pausedMonthly = paused.reduce((s, r) => s + r.amount, 0);
    const pausedAnnual = pausedMonthly * 12;

    const incomeMonths = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'income') {
        const ym = tx.transactionDate.slice(0, 7);
        incomeMonths.set(ym, (incomeMonths.get(ym) || 0) + tx.amount);
      }
    }
    const avgMonthlyIncome =
      incomeMonths.size > 0
        ? Array.from(incomeMonths.values()).reduce((s, v) => s + v, 0) / incomeMonths.size
        : 0;

    const incomeRatioPct =
      avgMonthlyIncome > 0 ? Math.min(999, (activeMonthly / avgMonthlyIncome) * 100) : null;

    const sortedAll = [...reminders].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return b.amount - a.amount;
    });

    return {
      activeMonthly,
      activeAnnual,
      pausedMonthly,
      pausedAnnual,
      avgMonthlyIncome,
      incomeRatioPct,
      sortedAll,
    };
  }, [reminders, transactions]);

  async function handleEnableBrowserNotifications() {
    setNotifFeedback(null);
    if (!isBrowserNotificationSupported()) {
      setPermission('unsupported');
      setNotifFeedback('Browser ini tidak mendukung notifikasi sistem.');
      return;
    }

    if (browserNotifEnabled && permission === 'granted') {
      onToggleBrowserNotif(false);
      setNotifFeedback('Notifikasi browser dimatikan. Pengingat tetap tampil di dalam aplikasi.');
      return;
    }

    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      onToggleBrowserNotif(true);
      sendBrowserNotification(
        'Kas Keluarga',
        'Pengingat tagihan browser aktif. Anda akan diberi tahu saat ada tagihan jatuh tempo.',
      );
      setNotifFeedback('Notifikasi browser aktif.');
    } else if (res === 'denied') {
      onToggleBrowserNotif(false);
      setNotifFeedback(
        'Izin notifikasi diblokir oleh browser. Aktifkan izin notifikasi di pengaturan situs browser bila diperlukan.',
      );
    } else {
      setNotifFeedback('Permintaan izin notifikasi belum disetujui.');
    }
  }

  async function handleQuickTogglePaid(rem: BillReminder, currentlyPaid: boolean) {
    setBusyId(rem.id);
    try {
      await onTogglePaidThisMonth(rem, !currentlyPaid);
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickToggleActive(rem: BillReminder) {
    setBusyId(rem.id);
    try {
      await onToggleActive(rem);
    } finally {
      setBusyId(null);
    }
  }

  const customSubMap = useMemo(() => getCustomSubCategories(uid), [uid]);
  const recSubSuggestions = useMemo(
    () => getSubCategorySuggestions(recCategory, customSubMap, recType),
    [recCategory, customSubMap, recType],
  );

  function openNewRecurringForm() {
    setEditingRecId(null);
    setRecTitle('');
    setRecType('expense');
    setRecCategory(EXPENSE_CATEGORIES[0]);
    setRecSubCategory('');
    setRecTagsText('');
    setRecAmount('');
    setRecDay(5);
    setRecSourceId(fundingSources[0]?.id || '');
    setRecMember('Bersama');
    setShowRecForm(true);
    setRecNotice(null);
  }

  function handleConvertReminderToRecurring(rem: BillReminder) {
    setEditingRecId(null);
    setRecTitle(rem.title);
    setRecType('expense');
    setRecCategory(rem.category);
    setRecSubCategory('');
    setRecTagsText('rutin');
    setRecAmount(String(rem.amount));
    setRecDay(rem.dueDay);
    setRecSourceId(rem.fundingSourceId || fundingSources[0]?.id || '');
    setRecMember('Bersama');
    setSubTab('recurring');
    setShowRecForm(true);
    setRecNotice(`Lengkapi & simpan jadwal otomatis untuk "${rem.title}".`);
  }

  function openEditRecurringForm(rule: RecurringRule) {
    setEditingRecId(rule.id);
    setRecTitle(rule.title);
    setRecType(rule.type);
    setRecCategory(rule.category);
    setRecSubCategory(rule.subCategory || '');
    setRecTagsText((rule.tags || []).join(', '));
    setRecAmount(String(rule.amount));
    setRecDay(rule.dayOfMonth);
    setRecSourceId(rule.fundingSourceId || '');
    setRecMember(rule.memberName || 'Bersama');
    setShowRecForm(true);
    setRecNotice(null);
  }

  function handleSaveRecurringRule() {
    if (!onSaveRecurringRules) return;
    const numericAmount = Number(recAmount.replace(/[^\d]/g, '') || '0');
    const cleanTitle = recTitle.trim().slice(0, 80);
    if (!cleanTitle || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setRecNotice('Isi judul dan nominal lebih dari Rp 0.');
      return;
    }
    const src = fundingSources.find((s) => s.id === recSourceId);
    const parsedTags = recTagsText
      .split(/[,\s]+/)
      .map(normalizeTagLabel)
      .filter(Boolean)
      .slice(0, 8);

    const existingRule = editingRecId
      ? recurringRules.find((r) => r.id === editingRecId)
      : undefined;

    const nextRule: RecurringRule = {
      id: editingRecId || `rec-${Date.now()}`,
      title: cleanTitle,
      type: recType,
      category: recCategory,
      subCategory: recSubCategory.trim().slice(0, 60),
      tags: parsedTags,
      amount: Math.round(numericAmount),
      fundingSourceId: src ? src.id : '',
      fundingSourceName: src ? src.name : 'Kas Umum',
      memberName: recMember || 'Bersama',
      dayOfMonth: Math.min(31, Math.max(1, Math.round(recDay) || 1)),
      isActive: existingRule ? existingRule.isActive : true,
      lastPostedMonth: existingRule?.lastPostedMonth || '',
      lastPostedDate: existingRule?.lastPostedDate || '',
      createdAt: existingRule?.createdAt || getTodayDateString(),
    };

    const nextList = editingRecId
      ? recurringRules.map((r) => (r.id === editingRecId ? nextRule : r))
      : [nextRule, ...recurringRules];
    onSaveRecurringRules(nextList);
    setShowRecForm(false);
    setEditingRecId(null);
    setRecNotice(`Jadwal auto-post "${cleanTitle}" tersimpan.`);
  }

  function handleToggleRecurringActive(id: string) {
    if (!onSaveRecurringRules) return;
    onSaveRecurringRules(
      recurringRules.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r)),
    );
  }

  function handleDeleteRecurring(id: string) {
    if (!onSaveRecurringRules) return;
    onSaveRecurringRules(recurringRules.filter((r) => r.id !== id));
  }

  async function handleTriggerRecurring(rule?: RecurringRule) {
    if (!onRunRecurringNow) return;
    setRecRunning(true);
    setRecNotice(null);
    try {
      const postedCount = await onRunRecurringNow(rule);
      if (postedCount > 0) {
        setRecNotice(`${postedCount} transaksi rutin berhasil diposting ke Buku Kas.`);
      } else {
        setRecNotice('Semua jadwal aktif yang sudah masuk tanggal jatuh tempo bulan ini telah diposting.');
      }
    } catch {
      setRecNotice('Gagal memposting transaksi berulang ke Buku Kas.');
    } finally {
      setRecRunning(false);
    }
  }

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      {/* Summary Strip */}
      <section
        className={`bg-surface border border-line rounded-xl ${
          isCompact ? 'p-4 sm:p-5' : 'p-6'
        } grid grid-cols-1 sm:grid-cols-3 gap-6`}
      >
        <div>
          <p className="text-xs font-medium text-ink-subtle">
            Tagihan Menunggu · {formatMonthLabel(currentMonth)}
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {formatRupiah(totalUnpaid)}
          </p>
          <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
            {unpaidItems.length} pengingat belum lunas
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-subtle">Sudah Lunas Bulan Ini</p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {formatRupiah(totalPaid)}
          </p>
          <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
            {paidItems.length} pengingat selesai
          </p>
        </div>

        <div>
          <p className="text-xs font-medium text-ink-subtle">Total Komitmen Rutin Aktif</p>
          <p className="text-xl font-bold font-mono tabular-nums text-ink mt-1">
            {formatRupiah(totalMonthly)}
          </p>
          <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
            {activeItems.length} jadwal aktif · {formatRupiah(totalMonthly * 12)}/tahun
          </p>
        </div>
      </section>

      {/* Sub-navigation Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan pengingat & arus kas"
          className="grid grid-cols-2 sm:inline-flex p-1 bg-surface border border-line rounded-xl gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'list'}
            onClick={() => setSubTab('list')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'list' ? 'bg-brand text-white shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 shrink-0" />
            <span>Daftar Tagihan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'recurring'}
            onClick={() => setSubTab('recurring')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'recurring'
                ? 'bg-brand text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Repeat className="w-3.5 h-3.5 shrink-0" />
            <span>Auto-Post ({recurringRules.filter((r) => r.isActive).length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'calendar'}
            onClick={() => setSubTab('calendar')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'calendar' ? 'bg-brand text-white shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>Kalender Arus Kas</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'audit'}
            onClick={() => setSubTab('audit')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'audit' ? 'bg-brand text-white shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5 shrink-0" />
            <span>Audit Tahunan</span>
          </button>
        </div>

        <button
          type="button"
          onClick={subTab === 'recurring' ? openNewRecurringForm : onOpenNewReminder}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>
            {subTab === 'recurring'
              ? 'Buat Jadwal Auto-Post'
              : 'Tambah Pengingat / Langganan'}
          </span>
        </button>
      </div>

      {/* TAB 1: LIST */}
      {subTab === 'list' && (
        <>
          <section
            className={`bg-surface border border-line rounded-xl ${
              isCompact ? 'p-4' : 'p-5'
            } flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
          >
            <div className="flex items-start gap-3">
              {browserNotifEnabled && permission === 'granted' ? (
                <BellRing className="w-5 h-5 text-brand shrink-0 mt-0.5" />
              ) : (
                <Bell className="w-5 h-5 text-ink-subtle shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <h2 className="text-sm font-semibold text-ink">Pengingat Browser & Lonceng Aplikasi</h2>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Notifikasi jatuh tempo dan peringatan anggaran selalu tampil di lonceng aplikasi. Anda juga dapat mengaktifkan notifikasi pop-up browser saat membuka Kas Keluarga.
                </p>
                {notifFeedback && (
                  <p className="text-xs font-medium text-brand-ink pt-1" role="status">
                    {notifFeedback}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleEnableBrowserNotifications}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                browserNotifEnabled && permission === 'granted'
                  ? 'bg-brand-soft text-brand-ink border border-brand/30 hover:opacity-90'
                  : 'bg-surface border border-line text-ink hover:bg-surface-hover'
              }`}
            >
              {browserNotifEnabled && permission === 'granted' ? (
                <>
                  <BellOff className="w-4 h-4" />
                  <span>Matikan Notifikasi Browser</span>
                </>
              ) : (
                <>
                  <BellRing className="w-4 h-4 text-brand" />
                  <span>Aktifkan Notifikasi Browser</span>
                </>
              )}
            </button>
          </section>

          <section className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className={`${isCompact ? 'px-5 py-3.5' : 'px-6 py-4'} border-b border-line`}>
              <h2 className="text-base font-semibold text-ink">Jadwal Pengingat Tagihan & Langganan</h2>
              <p className="text-xs text-ink-subtle mt-0.5">
                Pantau angsuran, listrik, internet, dan langganan rutin keluarga agar tidak terlewat.
              </p>
            </div>

            {evaluated.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-4">
                <Clock className="w-8 h-8 text-ink-subtle mx-auto" />
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="text-base font-semibold text-ink">Belum Ada Pengingat Tagihan</h3>
                  <p className="text-sm text-ink-subtle leading-relaxed">
                    Buat jadwal pengingat bulanan untuk cicilan KPR, listrik, internet, atau langganan streaming agar Anda menerima peringatan sebelum jatuh tempo.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onSeedSampleReminders}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity"
                  >
                    <Sparkles className="w-4 h-4 text-brand" />
                    <span>{seeding ? 'Memuat...' : 'Muat Contoh Pengingat'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenNewReminder}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Buat Pengingat Sendiri</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-line-subtle">
                {evaluated.map((item) => {
                  const { reminder, state, effectiveDueDay, statusLabel } = item;
                  const isPaid = state === 'paid';
                  const isOverdue = state === 'overdue';
                  const isDueToday = state === 'due_today';
                  const isUpcoming = state === 'upcoming';
                  const isPaused = state === 'paused';
                  const isBusy = busyId === reminder.id;

                  let statusClass = 'text-ink-subtle';
                  let StatusIcon = Clock;
                  if (isPaid) {
                    statusClass = 'text-emerald-700 dark:text-emerald-400';
                    StatusIcon = CheckCircle2;
                  } else if (isOverdue || isDueToday) {
                    statusClass = 'text-red-600 dark:text-red-400';
                    StatusIcon = AlertTriangle;
                  } else if (isUpcoming) {
                    statusClass = 'text-amber-600 dark:text-amber-400';
                    StatusIcon = BellRing;
                  } else if (isPaused) {
                    statusClass = 'text-ink-subtle';
                    StatusIcon = PauseCircle;
                  }

                  return (
                    <motion.div
                      key={reminder.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className={`${
                        isCompact ? 'px-5 py-3.5' : 'px-6 py-4'
                      } flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        isPaused ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <h3 className="text-sm font-semibold text-ink">{reminder.title}</h3>
                          <span className={`inline-flex items-center gap-1 text-xs font-medium ${statusClass}`}>
                            <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{statusLabel}</span>
                          </span>
                        </div>
                        <p className="text-xs text-ink-subtle">
                          {reminder.category} · {reminder.fundingSourceName} · Jatuh tempo tiap tgl{' '}
                          {effectiveDueDay} · Ingatkan H-{reminder.remindDaysBefore}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                        <span className="font-mono text-sm font-bold tabular-nums text-ink mr-1">
                          {formatRupiah(reminder.amount)}
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          {!isPaid && !isPaused && (
                            <button
                              type="button"
                              onClick={() => onPayReminder(reminder)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Receipt className="w-3.5 h-3.5" />
                              <span>Catat Bayar</span>
                            </button>
                          )}

                          {!isPaused && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickTogglePaid(reminder, isPaid)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{isPaid ? 'Batal Lunas' : 'Tandai Lunas'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleQuickToggleActive(reminder)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                            aria-label={
                              reminder.isActive
                                ? `Jeda pengingat ${reminder.title}`
                                : `Aktifkan pengingat ${reminder.title}`
                            }
                            title={reminder.isActive ? 'Jeda sementara' : 'Aktifkan kembali'}
                          >
                            {reminder.isActive ? (
                              <PauseCircle className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4 text-brand" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleConvertReminderToRecurring(reminder)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-brand-ink rounded-lg transition-colors"
                            aria-label={`Jadikan Auto-Post ${reminder.title}`}
                            title="Jadikan transaksi berulang otomatis (Auto-Post)"
                          >
                            <Repeat className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditReminder(reminder)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                            aria-label={`Ubah ${reminder.title}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteReminder(reminder)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                            aria-label={`Hapus ${reminder.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 1B: TRANSAKSI BERULANG OTOMATIS (AUTO-POST) */}
      {subTab === 'recurring' && (
        <div className="space-y-5">
          <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Transaksi Berulang Otomatis (Auto-Post Bulanan)
                </h2>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Atur gaji, cicilan, listrik, atau internet agar otomatis dicatat ke Buku Kas saat tanggal jatuh tempo tiba setiap bulan.
                </p>
              </div>
              {recurringRules.length > 0 && onRunRecurringNow && (
                <button
                  type="button"
                  disabled={recRunning}
                  onClick={() => void handleTriggerRecurring()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{recRunning ? 'Memposting...' : 'Cek & Post Yang Jatuh Tempo'}</span>
                </button>
              )}
            </div>

            {recNotice && (
              <p
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2"
                role="status"
              >
                {recNotice}
              </p>
            )}

            {showRecForm && (
              <div className="p-4 bg-surface-hover border border-line rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    {editingRecId ? 'Ubah Jadwal Auto-Post' : 'Jadwal Auto-Post Baru'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowRecForm(false)}
                    className="text-xs text-ink-subtle hover:text-ink"
                  >
                    Tutup
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Nama Transaksi Rutin
                    </label>
                    <input
                      type="text"
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      maxLength={80}
                      placeholder="Contoh: Gaji Bulanan Ayah / Wi-Fi Biznet"
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">Jenis</label>
                    <select
                      value={recType}
                      onChange={(e) => {
                        const nt: TransactionType =
                          e.target.value === 'income' ? 'income' : 'expense';
                        setRecType(nt);
                        setRecCategory(
                          nt === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                        );
                        setRecSubCategory('');
                      }}
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      <option value="expense">Pengeluaran Rutin</option>
                      <option value="income">Pemasukan Rutin</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">Kategori</label>
                    <select
                      value={recCategory}
                      onChange={(e) => {
                        setRecCategory(e.target.value);
                        setRecSubCategory('');
                      }}
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      {(recType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Sub-Kategori (Opsional)
                    </label>
                    <select
                      value={recSubCategory}
                      onChange={(e) => setRecSubCategory(e.target.value)}
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      <option value="">— Tanpa sub-kategori —</option>
                      {recSubSuggestions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Nominal (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        recAmount
                          ? new Intl.NumberFormat('id-ID').format(
                              Number(recAmount.replace(/[^\d]/g, '') || '0'),
                            )
                          : ''
                      }
                      onChange={(e) => setRecAmount(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="420.000"
                      className="w-full px-3 py-2 min-h-[40px] font-mono text-xs text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Tanggal Auto-Post (Tiap Bulan)
                    </label>
                    <select
                      value={recDay}
                      onChange={(e) => setRecDay(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 min-h-[40px] font-mono text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>
                          Tanggal {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Sumber Dana
                    </label>
                    <select
                      value={recSourceId}
                      onChange={(e) => setRecSourceId(e.target.value)}
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      <option value="">Kas Umum</option>
                      {fundingSources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-ink-muted">Anggota</label>
                    <select
                      value={recMember}
                      onChange={(e) => setRecMember(e.target.value)}
                      className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                    >
                      {memberOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-3">
                    <label className="block text-[11px] font-medium text-ink-muted">
                      Tag (#tag, pisahkan dengan koma)
                    </label>
                    <input
                      type="text"
                      value={recTagsText}
                      onChange={(e) => setRecTagsText(e.target.value)}
                      placeholder="contoh: rutin, kpr, bulanan"
                      className="w-full px-3 py-2 min-h-[38px] font-mono text-xs text-ink bg-surface border border-line rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRecForm(false)}
                    className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveRecurringRule}
                    className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                  >
                    Simpan Jadwal Auto-Post
                  </button>
                </div>
              </div>
            )}

            {recurringRules.length === 0 ? (
              <div className="py-10 text-center space-y-3 border border-dashed border-line rounded-xl">
                <Repeat className="w-8 h-8 text-ink-subtle mx-auto" />
                <div className="space-y-1 max-w-md mx-auto px-4">
                  <p className="text-sm font-semibold text-ink">
                    Belum Ada Transaksi Berulang Otomatis
                  </p>
                  <p className="text-xs text-ink-subtle">
                    Buat jadwal gajian, KPR, internet, atau listrik agar tercatat otomatis setiap bulan tanpa input berulang.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewRecurringForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Buat Jadwal Pertama</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-line-subtle border border-line rounded-xl overflow-hidden">
                {recurringRules.map((rule) => {
                  const postedThisMonth = rule.lastPostedMonth === currentMonth;
                  return (
                    <div
                      key={rule.id}
                      className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        !rule.isActive ? 'opacity-60 bg-surface-hover/40' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink">{rule.title}</h3>
                          <span
                            className={`text-xs font-medium ${
                              !rule.isActive
                                ? 'text-ink-subtle'
                                : postedThisMonth
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {!rule.isActive
                              ? 'Dijeda'
                              : postedThisMonth
                                ? `Sudah diposting (${formatShortDate(rule.lastPostedDate || `${currentMonth}-01`)})`
                                : `Menunggu tanggal ${rule.dayOfMonth}`}
                          </span>
                        </div>
                        <p className="text-xs text-ink-subtle">
                          {rule.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {rule.category}
                          {rule.subCategory ? ` · ${rule.subCategory}` : ''} · {rule.fundingSourceName} ·{' '}
                          {rule.memberName} · Tiap tgl {rule.dayOfMonth}
                          {Array.isArray(rule.tags) && rule.tags.length > 0 && (
                            <span className="font-mono text-brand-ink">
                              {' · '}
                              {rule.tags.map((t) => `#${t}`).join(' ')}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums mr-1 ${
                            rule.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-ink'
                          }`}
                        >
                          {rule.type === 'income' ? '+' : '-'}
                          {formatRupiah(rule.amount)}
                        </span>

                        {!postedThisMonth && onRunRecurringNow && (
                          <button
                            type="button"
                            disabled={recRunning}
                            onClick={() => void handleTriggerRecurring(rule)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" />
                            <span>Post Sekarang</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleRecurringActive(rule.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                          aria-label={rule.isActive ? `Jeda ${rule.title}` : `Aktifkan ${rule.title}`}
                        >
                          {rule.isActive ? (
                            <PauseCircle className="w-4 h-4" />
                          ) : (
                            <PlayCircle className="w-4 h-4 text-brand" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditRecurringForm(rule)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                          aria-label={`Ubah ${rule.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecurring(rule.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                          aria-label={`Hapus ${rule.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: KALENDER ARUS KAS & JATUH TEMPO */}
      {subTab === 'calendar' && (
        <div className="space-y-5">
          <section className="bg-surface border border-line rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">Kalender Arus Kas & Jatuh Tempo</h2>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Ketuk tanggal mana saja untuk melihat transaksi masuk/keluar, tagihan rutin, dan jatuh tempo hutang.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] rounded-lg border border-line bg-surface-hover text-xs text-ink-muted">
                  <span className="whitespace-nowrap">Tgl Gajian:</span>
                  <select
                    aria-label="Tanggal jadwal gajian bulanan"
                    value={paydayDay}
                    onChange={(e) => {
                      const next = Math.min(31, Math.max(1, Number(e.target.value) || 25));
                      setPaydayDay(next);
                      try {
                        localStorage.setItem('kas_keluarga_payday_day', String(next));
                      } catch {
                        // ignore storage quota errors
                      }
                    }}
                    className="bg-transparent font-mono font-semibold text-ink focus:outline-none"
                  >
                    {Array.from({ length: 31 }, (_, idx) => idx + 1).map((dayNum) => (
                      <option key={dayNum} value={dayNum}>
                        Tgl {dayNum}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center border border-line rounded-lg bg-surface-hover">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((prev) => shiftMonthKey(prev, -1))}
                    className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink"
                    aria-label="Bulan sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-xs font-semibold text-ink tabular-nums min-w-[126px] text-center">
                    {formatMonthLabel(calendarMonth)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((prev) => shiftMonthKey(prev, 1))}
                    className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink"
                    aria-label="Bulan berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span>Pemasukan</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-600" />
                <span>Pengeluaran</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Tagihan / Hutang Jatuh Tempo</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                <span>Jadwal Gajian (Tgl {Math.min(paydayDay, calendarData.daysInMonth)})</span>
              </span>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="py-1.5 text-center text-[11px] font-semibold text-ink-subtle"
                >
                  {wd}
                </div>
              ))}

              {Array.from({ length: calendarData.leadingEmpty }).map((_, i) => (
                <div key={`empty-${i}`} className="min-h-[60px] sm:min-h-[78px] rounded-lg bg-surface-hover/40" />
              ))}

              {calendarData.days.map((d) => {
                const isSelected = calendarData.selectedInfo?.day === d.day;
                const isToday = d.dateStr === todayStr;
                const hasDue = d.dayReminders.length > 0 || d.dayDebts.length > 0;
                const effectivePayday = Math.min(paydayDay, calendarData.daysInMonth);
                const isPayday = d.day === effectivePayday;
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setSelectedDay(d.day)}
                    className={`min-h-[60px] sm:min-h-[78px] p-1.5 sm:p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-brand bg-brand-soft/60'
                        : isToday
                          ? 'border-brand/50 bg-surface-hover'
                          : isPayday
                            ? 'border-teal-500/40 bg-teal-50/40 dark:bg-teal-950/25 hover:bg-surface-hover'
                            : 'border-line bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold ${
                          isToday ? 'text-brand-ink' : 'text-ink'
                        }`}
                      >
                        {d.day}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {isPayday && <span className="w-2 h-2 rounded-full bg-teal-600" title="Jadwal Gajian" />}
                        {hasDue && <span className="w-2 h-2 rounded-full bg-amber-500" title="Tagihan Jatuh Tempo" />}
                      </span>
                    </div>

                    <div className="space-y-0.5 w-full overflow-hidden">
                      {isPayday && (
                        <p className="text-[10px] font-semibold text-teal-700 dark:text-teal-300 truncate">
                          Gajian
                        </p>
                      )}
                      {d.income > 0 && (
                        <p className="text-[10px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
                          <span className="hidden sm:inline">+</span>
                          {formatRupiah(d.income).replace('Rp ', '')}
                        </p>
                      )}
                      {d.expense > 0 && (
                        <p className="text-[10px] font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
                          <span className="hidden sm:inline">-</span>
                          {formatRupiah(d.expense).replace('Rp ', '')}
                        </p>
                      )}
                      {hasDue && (
                        <p className="text-[10px] font-medium text-amber-700 dark:text-amber-300 truncate">
                          {d.dayReminders.length + d.dayDebts.length} tempo
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Detail */}
          {calendarData.selectedInfo && (
            <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line-subtle">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Rincian Tanggal {formatShortDate(calendarData.selectedInfo.dateStr)}
                  </h3>
                  <p className="text-xs text-ink-subtle font-mono tabular-nums mt-0.5">
                    Masuk {formatRupiah(calendarData.selectedInfo.income)} · Keluar{' '}
                    {formatRupiah(calendarData.selectedInfo.expense)}
                  </p>
                </div>
                {onQuickAddOnDate && (
                  <button
                    type="button"
                    onClick={() => onQuickAddOnDate(calendarData.selectedInfo.dateStr)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Catat Transaksi di Tanggal Ini</span>
                  </button>
                )}
              </div>

              {calendarData.selectedInfo.day === Math.min(paydayDay, calendarData.daysInMonth) && (
                <div className="p-3.5 rounded-lg border border-teal-500/35 bg-teal-50/60 dark:bg-teal-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                      Jadwal Gajian Bulanan Keluarga
                    </p>
                    <p className="text-xs text-ink-muted">
                      Tanggal {calendarData.selectedInfo.day} adalah jadwal gajian rutin Anda.
                    </p>
                  </div>
                  {onQuickAddIncomeOnDate && (
                    <button
                      type="button"
                      onClick={() => onQuickAddIncomeOnDate(calendarData.selectedInfo.dateStr)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Catat Gajian</span>
                    </button>
                  )}
                </div>
              )}

              {calendarData.selectedInfo.dayReminders.length === 0 &&
              calendarData.selectedInfo.dayDebts.length === 0 &&
              calendarData.selectedInfo.dayTx.length === 0 ? (
                <p className="text-xs text-ink-subtle py-4 text-center">
                  Belum ada tagihan jatuh tempo maupun transaksi tercatat pada tanggal ini.
                </p>
              ) : (
                <div className="space-y-4">
                  {calendarData.selectedInfo.dayReminders.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        Tagihan Rutin Jatuh Tempo
                      </p>
                      <div className="divide-y divide-line-subtle border border-line rounded-lg">
                        {calendarData.selectedInfo.dayReminders.map((rem) => {
                          const paidForCalMonth = rem.lastPaidMonth === calendarMonth;
                          const isBusy = busyId === rem.id;
                          return (
                            <div
                              key={rem.id}
                              className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-ink">{rem.title}</p>
                                <p className="text-ink-subtle">
                                  {rem.category} · {rem.fundingSourceName}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono font-semibold tabular-nums text-ink mr-1">
                                  {formatRupiah(rem.amount)}
                                </span>
                                {paidForCalMonth ? (
                                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                    Lunas
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onPayReminder(rem)}
                                      className="px-2.5 py-1.5 text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-md"
                                    >
                                      Catat Bayar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleQuickTogglePaid(rem, false)}
                                      className="px-2.5 py-1.5 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-md disabled:opacity-50"
                                    >
                                      Tandai Lunas
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {calendarData.selectedInfo.dayDebts.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-ink">
                        Jatuh Tempo Hutang / Piutang
                      </p>
                      <div className="divide-y divide-line-subtle border border-line rounded-lg">
                        {calendarData.selectedInfo.dayDebts.map((debt) => (
                          <div
                            key={debt.id}
                            className="p-3 flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-ink">{debt.title}</p>
                              <p className="text-ink-subtle">
                                {debt.kind === 'debt' ? 'Hutang ke' : 'Piutang dari'}{' '}
                                {debt.counterparty}
                              </p>
                            </div>
                            <span className="font-mono font-semibold tabular-nums text-ink">
                              Sisa {formatRupiah(Math.max(0, debt.totalAmount - debt.paidAmount))}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {calendarData.selectedInfo.dayTx.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-ink">Transaksi Buku Kas</p>
                      <div className="divide-y divide-line-subtle border border-line rounded-lg">
                        {calendarData.selectedInfo.dayTx.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-3 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-ink truncate">{tx.description}</p>
                              <p className="text-ink-subtle truncate">
                                {tx.category} · {tx.fundingSourceName} · {tx.memberName}
                              </p>
                            </div>
                            <span
                              className={`font-mono font-semibold tabular-nums shrink-0 ${
                                tx.type === 'income'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatRupiah(tx.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* TAB 3: AUDIT LANGGANAN & BIAYA RUTIN TAHUNAN */}
      {subTab === 'audit' && (
        <div className="space-y-5">
          <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <p className="text-xs font-medium text-ink-subtle">Beban Rutin per Tahun (Aktif)</p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink mt-1">
                {formatRupiah(auditStats.activeAnnual)}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
                {formatRupiah(auditStats.activeMonthly)} / bulan × 12
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Porsi dari Rata-Rata Pemasukan</p>
              <p className="text-xl font-bold font-mono tabular-nums text-brand-ink mt-1">
                {auditStats.incomeRatioPct !== null
                  ? `${auditStats.incomeRatioPct.toFixed(1)}%`
                  : 'Belum Ada Pemasukan'}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5">
                {auditStats.incomeRatioPct !== null
                  ? auditStats.incomeRatioPct > 45
                    ? 'Cukup tinggi — evaluasi langganan non-esensial'
                    : 'Masih dalam batas wajar'
                  : 'Catat pemasukan di Buku Kas untuk rasio otomatis'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Penghematan dari Pos Dijeda</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {formatRupiah(auditStats.pausedAnnual)}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
                {formatRupiah(auditStats.pausedMonthly)} / bulan dihemat
              </p>
            </div>
          </section>

          <section className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Audit Dampak Biaya Tahunan (Urut Terbesar)
                </h2>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Biaya kecil per bulan sering terasa ringan, tetapi terlihat dampaknya bila dihitung 12 bulan. Jeda pos yang jarang dipakai.
                </p>
              </div>
            </div>

            {auditStats.sortedAll.length === 0 ? (
              <div className="p-10 text-center text-sm text-ink-subtle">
                Belum ada tagihan atau langganan tercatat untuk diaudit.
              </div>
            ) : (
              <div className="divide-y divide-line-subtle">
                {auditStats.sortedAll.map((rem) => {
                  const annualCost = rem.amount * 12;
                  const sharePct =
                    auditStats.activeMonthly > 0 && rem.isActive
                      ? Math.round((rem.amount / auditStats.activeMonthly) * 100)
                      : 0;
                  const isBusy = busyId === rem.id;

                  return (
                    <div
                      key={rem.id}
                      className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        !rem.isActive ? 'opacity-65 bg-surface-hover/40' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink">{rem.title}</h3>
                          <span
                            className={`text-[11px] font-medium ${
                              rem.isActive
                                ? 'text-brand-ink'
                                : 'text-ink-subtle'
                            }`}
                          >
                            {rem.isActive ? `Aktif · ${sharePct}% beban rutin` : 'Dijeda'}
                          </span>
                        </div>
                        <p className="text-xs text-ink-subtle">
                          {rem.category} · {formatRupiah(rem.amount)}/bulan · Jatuh tempo tgl {rem.dueDay}
                        </p>
                        {rem.isActive && auditStats.activeMonthly > 0 && (
                          <div className="h-1.5 max-w-xs bg-surface-muted rounded-full overflow-hidden mt-1">
                            <div
                              className="h-full bg-brand rounded-full"
                              style={{ width: `${Math.max(4, sharePct)}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] text-ink-subtle">Total 1 Tahun</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-ink">
                            {formatRupiah(annualCost)}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleQuickToggleActive(rem)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                            rem.isActive
                              ? 'border-line text-ink hover:bg-surface-hover'
                              : 'border-brand/30 bg-brand-soft text-brand-ink hover:opacity-90'
                          }`}
                        >
                          {rem.isActive ? (
                            <>
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>Jeda</span>
                            </>
                          ) : (
                            <>
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
