import { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatMonthLabel, formatRupiah, getCurrentMonthKey } from '../lib/constants';
import {
  evaluateReminderForToday,
  getBrowserNotificationPermission,
  isBrowserNotificationSupported,
  ReminderScheduleState,
  requestBrowserNotificationPermission,
  sendBrowserNotification,
} from '../lib/notifications';
import { BillReminder, LayoutMode } from '../types/finance';

interface RemindersViewProps {
  layout: LayoutMode;
  reminders: BillReminder[];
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
}

const STATE_SORT_ORDER: Record<ReminderScheduleState, number> = {
  overdue: 0,
  due_today: 1,
  upcoming: 2,
  scheduled: 3,
  paid: 4,
  paused: 5,
};

export function RemindersView({
  layout,
  reminders,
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
}: RemindersViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission(),
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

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
            {activeItems.length} jadwal aktif per bulan
          </p>
        </div>
      </section>

      {/* Browser Push Notification Preference Bar */}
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

      {/* Reminder List */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden">
        <div
          className={`${
            isCompact ? 'px-5 py-3.5' : 'px-6 py-4'
          } border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
        >
          <div>
            <h2 className="text-base font-semibold text-ink">Jadwal Pengingat Tagihan Rutin</h2>
            <p className="text-xs text-ink-subtle mt-0.5">
              Pantau angsuran, listrik, internet, dan pos rutin keluarga agar tidak terlewat.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewReminder}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pengingat</span>
          </button>
        </div>

        {evaluated.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-4">
            <Clock className="w-8 h-8 text-ink-subtle mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-semibold text-ink">Belum Ada Pengingat Tagihan</h3>
              <p className="text-sm text-ink-subtle leading-relaxed">
                Buat jadwal pengingat bulanan untuk cicilan KPR, listrik, internet, atau kiriman orang tua agar Anda menerima peringatan sebelum jatuh tempo.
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
    </div>
  );
}
