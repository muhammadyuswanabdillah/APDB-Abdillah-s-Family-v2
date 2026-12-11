import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageSquareShare,
  Receipt,
  RotateCcw,
  Send,
  Wallet,
  X,
} from 'lucide-react';
import { formatRupiah } from '../lib/constants';
import {
  buildNotificationsWaText,
  buildWaShareHref,
  fetchMessagingStatus,
  getSavedMessagingPrefs,
  sendTelegramMessage,
} from '../lib/messagingHelper';
import { AppNotification } from '../types/finance';

interface NotificationsModalProps {
  open: boolean;
  uid?: string;
  familyName?: string;
  notifications: AppNotification[];
  dismissedIds: string[];
  onDismiss: (id: string) => void;
  onRestoreDismissed: () => void;
  onPayReminderById: (reminderId: string) => void;
  onMarkReminderPaidById: (reminderId: string) => Promise<void>;
  onNavigateTab: (tab: 'reminders' | 'budgets' | 'sources') => void;
  onClose: () => void;
}

export function NotificationsModal({
  open,
  uid = 'default',
  familyName = 'Keluarga Saya',
  notifications,
  dismissedIds,
  onDismiss,
  onRestoreDismissed,
  onPayReminderById,
  onMarkReminderPaidById,
  onNavigateTab,
  onClose,
}: NotificationsModalProps) {
  const [copiedWa, setCopiedWa] = useState(false);
  const [telegramReady, setTelegramReady] = useState(false);
  const [sendingTg, setSendingTg] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const activeNotifications = useMemo(
    () => notifications.filter((n) => !dismissedIds.includes(n.id)),
    [notifications, dismissedIds],
  );
  const dismissedCount = notifications.length - activeNotifications.length;

  const prefs = useMemo(() => getSavedMessagingPrefs(uid), [uid, open]);

  const waShareText = useMemo(
    () => buildNotificationsWaText(activeNotifications, familyName),
    [activeNotifications, familyName],
  );
  const waHref = useMemo(
    () => buildWaShareHref(waShareText, prefs.defaultWaPhone),
    [waShareText, prefs.defaultWaPhone],
  );

  useEffect(() => {
    if (!open) return;
    setShareFeedback(null);
    let mounted = true;
    void fetchMessagingStatus()
      .then((status) => {
        if (mounted) setTelegramReady(status.telegramConfigured);
      })
      .catch(() => {
        if (mounted) setTelegramReady(false);
      });
    return () => {
      mounted = false;
    };
  }, [open]);

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(waShareText);
      setCopiedWa(true);
      window.setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSendTelegram() {
    if (!prefs.telegramChatId) return;
    setSendingTg(true);
    setShareFeedback(null);
    try {
      await sendTelegramMessage(prefs.telegramChatId, waShareText);
      setShareFeedback('Ringkasan notifikasi berhasil dikirim ke Telegram.');
    } catch (err) {
      setShareFeedback(err instanceof Error ? err.message : 'Gagal mengirim ke Telegram.');
    } finally {
      setSendingTg(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-xl w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="pt-3 sm:hidden flex justify-center">
              <div className="w-10 h-1.5 bg-line rounded-full" aria-hidden="true" />
            </div>

            <div className="px-5 sm:px-6 py-4 border-b border-line-subtle flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-brand shrink-0" />
                <div>
                  <h3 className="text-base font-semibold text-ink">Pusat Notifikasi & Pengingat</h3>
                  <p className="text-xs text-ink-subtle tabular-nums">
                    {activeNotifications.length > 0
                      ? `${activeNotifications.length} perhatian aktif bulan ini`
                      : 'Semua tagihan dan anggaran terpantau aman'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup notifikasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Instant WhatsApp & Telegram Share Bar */}
            <div className="px-5 sm:px-6 py-2.5 border-b border-line-subtle bg-surface-muted/40 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                >
                  <MessageSquareShare className="w-3.5 h-3.5" />
                  <span>Kirim ke WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors"
                >
                  {copiedWa ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedWa ? 'Tersalin' : 'Salin Ringkasan'}</span>
                </button>

                {telegramReady && prefs.telegramChatId && (
                  <button
                    type="button"
                    disabled={sendingTg}
                    onClick={handleSendTelegram}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingTg ? 'Mengirim...' : 'Kirim ke Telegram'}</span>
                  </button>
                )}
              </div>

              {shareFeedback && (
                <p className="text-[11px] font-medium text-brand-ink w-full sm:w-auto">
                  {shareFeedback}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-line-subtle">
              {activeNotifications.length === 0 ? (
                <div className="px-6 py-12 text-center space-y-3">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-sm font-semibold text-ink">Tidak Ada Pengingat Mendesak</p>
                  <p className="text-xs text-ink-subtle max-w-sm mx-auto leading-relaxed">
                    Saat ada tagihan mendekati jatuh tempo, terlewat, atau pos anggaran mendekati batas, ringkasannya akan muncul otomatis di sini.
                  </p>
                </div>
              ) : (
                activeNotifications.map((item) => {
                  const isUrgent = item.severity === 'urgent';
                  const Icon =
                    item.kind === 'negative_balance'
                      ? Wallet
                      : isUrgent
                        ? AlertTriangle
                        : Clock;

                  return (
                    <div key={item.id} className="p-4 sm:px-6 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isUrgent
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-ink">{item.title}</p>
                            <p className="text-xs text-ink-muted leading-relaxed">{item.message}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDismiss(item.id)}
                          className="min-h-[36px] min-w-[36px] -mr-1 -mt-1 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors shrink-0"
                          aria-label={`Abaikan ${item.title}`}
                          title="Sembunyikan sementara"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pl-7">
                        {typeof item.amount === 'number' && (
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                            {formatRupiah(item.amount)}
                          </span>
                        )}

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          {item.reminderId && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onPayReminderById(item.reminderId!);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>Catat Bayar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onMarkReminderPaidById(item.reminderId!)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>Tandai Lunas</span>
                              </button>
                            </>
                          )}

                          {(item.kind === 'budget_over' || item.kind === 'budget_warn') && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onNavigateTab('budgets');
                              }}
                              className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
                            >
                              Lihat Anggaran
                            </button>
                          )}

                          {item.kind === 'negative_balance' && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onNavigateTab('sources');
                              }}
                              className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
                            >
                              Cek Sumber Dana
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-line-subtle bg-surface-hover flex flex-wrap items-center justify-between gap-3">
              {dismissedCount > 0 ? (
                <button
                  type="button"
                  onClick={onRestoreDismissed}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink min-h-[36px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Tampilkan {dismissedCount} yang disembunyikan</span>
                </button>
              ) : (
                <span className="text-xs text-ink-subtle">Jadwal tagihan tersinkron otomatis</span>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab('reminders');
                }}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                Kelola Jadwal Pengingat
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
