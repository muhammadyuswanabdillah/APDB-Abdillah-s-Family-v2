import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRightLeft, X } from 'lucide-react';
import { FAMILY_MEMBERS, formatRupiah, getTodayDateString, SCHEMA_LIMITS } from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import { FundingSource, TransactionItem, TransferRecord } from '../types/finance';

interface TransferModalProps {
  open: boolean;
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers: TransferRecord[];
  memberOptions?: string[];
  onClose: () => void;
  onSaveTransfer: (record: Omit<TransferRecord, 'id' | 'createdAt'>) => void;
}

export function TransferModal({
  open,
  fundingSources,
  transactions,
  transfers,
  memberOptions,
  onClose,
  onSaveTransfer,
}: TransferModalProps) {
  const [fromSourceId, setFromSourceId] = useState('');
  const [toSourceId, setToSourceId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayDateString());
  const [memberName, setMemberName] = useState('Bersama');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveMembers = useMemo(() => {
    return memberOptions && memberOptions.length > 0 ? memberOptions : [...FAMILY_MEMBERS];
  }, [memberOptions]);

  const sourceBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of fundingSources) {
      map.set(s.id, computeFundingSourceStats(s, transactions, transfers).currentBalance);
    }
    return map;
  }, [fundingSources, transactions, transfers]);

  useEffect(() => {
    if (!open) return;
    setFromSourceId(fundingSources[0]?.id || '');
    setToSourceId(fundingSources[1]?.id || fundingSources[0]?.id || '');
    setAmountInput('');
    setTransferDate(getTodayDateString());
    setMemberName('Bersama');
    setNotes('');
    setErrorMsg(null);
  }, [open, fundingSources]);

  const formattedPreview = amountInput
    ? new Intl.NumberFormat('id-ID').format(Number(amountInput.replace(/[^\d]/g, '') || '0'))
    : '';

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (fundingSources.length < 2) {
      setErrorMsg('Tambahkan minimal 2 sumber dana terlebih dahulu untuk melakukan transfer.');
      return;
    }
    if (!fromSourceId || !toSourceId || fromSourceId === toSourceId) {
      setErrorMsg('Sumber asal dan sumber tujuan harus berbeda.');
      return;
    }
    const amount = Number(amountInput.replace(/[^\d]/g, '') || '0');
    if (amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
      setErrorMsg('Nominal transfer harus lebih besar dari Rp 0.');
      return;
    }
    const fromSrc = fundingSources.find((s) => s.id === fromSourceId);
    const toSrc = fundingSources.find((s) => s.id === toSourceId);
    if (!fromSrc || !toSrc) {
      setErrorMsg('Sumber dana tidak ditemukan.');
      return;
    }

    onSaveTransfer({
      fromSourceId: fromSrc.id,
      fromSourceName: fromSrc.name,
      toSourceId: toSrc.id,
      toSourceName: toSrc.name,
      amount,
      transferDate: SCHEMA_LIMITS.DATE_PATTERN.test(transferDate)
        ? transferDate
        : getTodayDateString(),
      memberName: memberName || 'Bersama',
      notes: notes.trim().slice(0, 120) || `Transfer ${fromSrc.name} ke ${toSrc.name}`,
    });
    onClose();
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
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <div className="flex items-center gap-2.5">
                <ArrowRightLeft className="w-5 h-5 text-brand shrink-0" />
                <div>
                  <h3 className="text-base font-semibold text-ink">Transfer Antar Sumber Dana</h3>
                  <p className="text-xs text-ink-subtle">
                    Pindahkan saldo tanpa menambah total pengeluaran atau pemasukan bulanan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup modal transfer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tr-from" className="block text-xs font-medium text-ink-muted">
                    Dari Sumber Dana (Asal)
                  </label>
                  <select
                    id="tr-from"
                    value={fromSourceId}
                    onChange={(e) => setFromSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface"
                  >
                    {fundingSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.name} ({formatRupiah(sourceBalanceMap.get(src.id) || 0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tr-to" className="block text-xs font-medium text-ink-muted">
                    Ke Sumber Dana (Tujuan)
                  </label>
                  <select
                    id="tr-to"
                    value={toSourceId}
                    onChange={(e) => setToSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface"
                  >
                    {fundingSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.name} ({formatRupiah(sourceBalanceMap.get(src.id) || 0)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tr-amount" className="block text-xs font-medium text-ink-muted">
                    Nominal Transfer (Rp)
                  </label>
                  <input
                    id="tr-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    value={formattedPreview}
                    onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 1.000.000"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tr-date" className="block text-xs font-medium text-ink-muted">
                    Tanggal Transfer
                  </label>
                  <input
                    id="tr-date"
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tr-member" className="block text-xs font-medium text-ink-muted">
                    Dilakukan oleh
                  </label>
                  <select
                    id="tr-member"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface"
                  >
                    {effectiveMembers.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tr-notes" className="block text-xs font-medium text-ink-muted">
                    Catatan (Opsional)
                  </label>
                  <input
                    id="tr-notes"
                    type="text"
                    maxLength={120}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mis. Tarik tunai ATM / Top-up e-wallet"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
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
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover"
                >
                  Simpan Transfer
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
