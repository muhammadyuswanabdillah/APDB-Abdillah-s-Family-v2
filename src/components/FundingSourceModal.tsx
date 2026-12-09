import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, SCHEMA_LIMITS } from '../lib/constants';
import { AccountType, FundingSource } from '../types/finance';
import { FundingSourceInput } from '../lib/firestoreService';

interface FundingSourceModalProps {
  open: boolean;
  editingSource: FundingSource | null;
  onClose: () => void;
  onSave: (input: FundingSourceInput) => Promise<void>;
}

export function FundingSourceModal({
  open,
  editingSource,
  onClose,
  onSave,
}: FundingSourceModalProps) {
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSource) {
      setName(editingSource.name);
      setAccountType(editingSource.accountType);
      setInitialBalance(String(editingSource.initialBalance));
    } else {
      setName('');
      setAccountType('bank');
      setInitialBalance('0');
    }
    setErrorMsg(null);
  }, [open, editingSource]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('Nama sumber dana wajib diisi.');
      return;
    }
    const parsedBalance = Number(initialBalance.replace(/[^\d]/g, '') || '0');
    if (Number.isNaN(parsedBalance) || parsedBalance < 0) {
      setErrorMsg('Saldo awal harus berupa angka nol atau positif.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        name: trimmedName.slice(0, SCHEMA_LIMITS.NAME_MAX),
        accountType,
        initialBalance: parsedBalance,
      });
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMsg('Gagal menyimpan sumber dana. Silakan coba lagi.');
    } finally {
      setSaving(false);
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <h3 className="text-base font-semibold text-ink">
                {editingSource ? 'Ubah Sumber Dana' : 'Tambah Sumber Dana'}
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
                <label htmlFor="source-name" className="block text-xs font-medium text-ink-muted">
                  Nama Sumber Dana
                </label>
                <input
                  id="source-name"
                  type="text"
                  maxLength={SCHEMA_LIMITS.NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Rekening BCA Utama, Dompet Tunai"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="source-type" className="block text-xs font-medium text-ink-muted">
                  Jenis Akun
                </label>
                <select
                  id="source-type"
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as AccountType)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((key) => (
                    <option key={key} value={key}>
                      {ACCOUNT_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="source-balance" className="block text-xs font-medium text-ink-muted">
                  Saldo Awal (Rp)
                </label>
                <input
                  id="source-balance"
                  type="text"
                  inputMode="numeric"
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
                <p className="text-xs text-ink-subtle">
                  Saldo saat ini akan dihitung otomatis dari saldo awal ditambah pemasukan dan dikurangi pengeluaran.
                </p>
              </div>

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
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
