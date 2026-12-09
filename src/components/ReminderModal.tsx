import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { EXPENSE_CATEGORIES, SCHEMA_LIMITS } from '../lib/constants';
import { BillReminderInput } from '../lib/firestoreService';
import { BillReminder, FundingSource } from '../types/finance';

interface ReminderModalProps {
  open: boolean;
  editingReminder: BillReminder | null;
  fundingSources: FundingSource[];
  onClose: () => void;
  onSave: (input: BillReminderInput) => Promise<void>;
}

const REMIND_BEFORE_OPTIONS = [
  { value: 0, label: 'Tepat di hari jatuh tempo (H-0)' },
  { value: 1, label: '1 hari sebelum jatuh tempo (H-1)' },
  { value: 2, label: '2 hari sebelum jatuh tempo (H-2)' },
  { value: 3, label: '3 hari sebelum jatuh tempo (H-3)' },
  { value: 5, label: '5 hari sebelum jatuh tempo (H-5)' },
  { value: 7, label: '7 hari sebelum jatuh tempo (H-7)' },
];

export function ReminderModal({
  open,
  editingReminder,
  fundingSources,
  onClose,
  onSave,
}: ReminderModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [amountInput, setAmountInput] = useState('');
  const [dueDay, setDueDay] = useState('5');
  const [remindDaysBefore, setRemindDaysBefore] = useState('3');
  const [fundingSourceId, setFundingSourceId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingReminder) {
      setTitle(editingReminder.title);
      setCategory(editingReminder.category);
      setAmountInput(String(editingReminder.amount));
      setDueDay(String(editingReminder.dueDay));
      setRemindDaysBefore(String(editingReminder.remindDaysBefore));
      const exists = fundingSources.some((s) => s.id === editingReminder.fundingSourceId);
      setFundingSourceId(exists ? editingReminder.fundingSourceId : '');
      setIsActive(editingReminder.isActive);
    } else {
      setTitle('');
      setCategory(EXPENSE_CATEGORIES[1]);
      setAmountInput('');
      setDueDay('5');
      setRemindDaysBefore('3');
      setFundingSourceId(fundingSources[0]?.id || '');
      setIsActive(true);
    }
    setErrorMsg(null);
  }, [open, editingReminder, fundingSources]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Nama tagihan atau pengingat wajib diisi.');
      return;
    }

    const numericAmount = Number(amountInput.replace(/[^\d]/g, '') || '0');
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Perkiraan nominal harus lebih besar dari Rp 0.');
      return;
    }

    const parsedDueDay = Number(dueDay);
    if (Number.isNaN(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31) {
      setErrorMsg('Tanggal jatuh tempo harus antara tanggal 1 hingga 31.');
      return;
    }

    const selectedSource = fundingSources.find((s) => s.id === fundingSourceId);

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        title: trimmedTitle.slice(0, SCHEMA_LIMITS.REMINDER_TITLE_MAX),
        category,
        amount: numericAmount,
        dueDay: Math.round(parsedDueDay),
        remindDaysBefore: Number(remindDaysBefore),
        fundingSourceId: selectedSource ? selectedSource.id : '',
        fundingSourceName: selectedSource ? selectedSource.name : 'Kas Umum',
        isActive,
        lastPaidMonth: editingReminder ? editingReminder.lastPaidMonth : '',
      });
      onClose();
    } catch (err) {
      console.error(err);
      setErrorMsg('Gagal menyimpan pengingat. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const formattedPreview = amountInput
    ? new Intl.NumberFormat('id-ID').format(Number(amountInput.replace(/[^\d]/g, '') || '0'))
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <h3 className="text-base font-semibold text-ink">
                {editingReminder ? 'Ubah Pengingat Tagihan' : 'Tambah Pengingat Tagihan'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="rem-title" className="block text-xs font-medium text-ink-muted">
                  Nama Pengingat / Tagihan
                </label>
                <input
                  id="rem-title"
                  type="text"
                  maxLength={SCHEMA_LIMITS.REMINDER_TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Angsuran KPR Rumah, Listrik PLN, Wi-Fi"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="rem-category" className="block text-xs font-medium text-ink-muted">
                    Kategori Pengeluaran
                  </label>
                  <select
                    id="rem-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rem-amount" className="block text-xs font-medium text-ink-muted">
                    Perkiraan Nominal (Rp)
                  </label>
                  <input
                    id="rem-amount"
                    type="text"
                    inputMode="numeric"
                    value={formattedPreview}
                    onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 650.000"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="rem-dueday" className="block text-xs font-medium text-ink-muted">
                    Tanggal Jatuh Tempo (Tiap Bulan)
                  </label>
                  <select
                    id="rem-dueday"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <option key={day} value={String(day)}>
                        Tanggal {day}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="rem-before" className="block text-xs font-medium text-ink-muted">
                    Waktu Pengingat
                  </label>
                  <select
                    id="rem-before"
                    value={remindDaysBefore}
                    onChange={(e) => setRemindDaysBefore(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {REMIND_BEFORE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="rem-source" className="block text-xs font-medium text-ink-muted">
                  Sumber Dana Pembayaran
                </label>
                <select
                  id="rem-source"
                  value={fundingSourceId}
                  onChange={(e) => setFundingSourceId(e.target.value)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="">Kas Umum (Tanpa Rekening)</option>
                  {fundingSources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.name}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-3 pt-1 cursor-pointer select-none min-h-[44px]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-brand rounded"
                />
                <span className="text-sm text-ink-muted">
                  Aktifkan pengingat otomatis setiap bulan
                </span>
              </label>

              {errorMsg && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover transition-colors"
                >
                  Batal
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.98 }}
                  disabled={saving}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Pengingat'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
