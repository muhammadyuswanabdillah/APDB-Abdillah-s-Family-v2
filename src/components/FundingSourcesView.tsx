import { motion } from 'motion/react';
import { ArrowRightLeft, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, formatRupiah, formatShortDate } from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import { FundingSource, TransactionItem, TransferRecord } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

interface FundingSourcesViewProps {
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers: TransferRecord[];
  onOpenNewSource: () => void;
  onOpenTransfer: () => void;
  onEditSource: (source: FundingSource) => void;
  onDeleteSource: (source: FundingSource) => void;
  onDeleteTransfer: (id: string) => void;
}

export function FundingSourcesView({
  fundingSources,
  transactions,
  transfers,
  onOpenNewSource,
  onOpenTransfer,
  onEditSource,
  onDeleteSource,
  onDeleteTransfer,
}: FundingSourcesViewProps) {
  const enrichedSources = fundingSources.map((src) => ({
    ...src,
    ...computeFundingSourceStats(src, transactions, transfers),
  }));

  const totalCurrentAll = enrichedSources.reduce((s, x) => s + x.currentBalance, 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden bg-gradient-to-br from-hero-from via-hero-via to-hero-to text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <p className="text-xs font-medium text-white/80">Total Akumulasi Sumber Dana Terdaftar</p>
          <p className="text-2xl font-bold font-mono">
            <AnimatedRupiah value={totalCurrentAll} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {fundingSources.length >= 2 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenTransfer}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer Saldo</span>
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onOpenNewSource}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Sumber Dana</span>
          </motion.button>
        </div>
      </section>

      {enrichedSources.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-12 text-center space-y-3">
          <Wallet className="w-8 h-8 text-ink-subtle mx-auto" />
          <h3 className="text-base font-semibold text-ink">Belum Ada Sumber Dana</h3>
          <p className="text-sm text-ink-subtle max-w-md mx-auto">
            Catat rekening bank, dompet tunai, atau tabungan keluarga untuk memantau keluar masuknya dana dari masing-masing sumber.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenNewSource}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
            >
              Buat Sumber Dana Pertama
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enrichedSources.map((src, idx) => (
            <motion.div
              key={src.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -2 }}
              className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between space-y-5 transition-shadow hover:shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-ink truncate">{src.name}</h3>
                  <p className="text-xs text-ink-subtle mt-0.5">
                    {ACCOUNT_TYPE_LABELS[src.accountType]} · {src.txCount} mutasi
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditSource(src)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                    aria-label={`Ubah ${src.name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSource(src)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                    aria-label={`Hapus ${src.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs text-ink-subtle">Saldo Saat Ini</p>
                <p
                  className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    src.currentBalance >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatRupiah(src.currentBalance)}
                </p>
              </div>

              <div className="pt-3 border-t border-line-subtle grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-ink-subtle">Saldo Awal</p>
                  <p className="font-mono tabular-nums text-ink-muted font-medium mt-0.5">
                    {formatRupiah(src.initialBalance)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Masuk</p>
                  <p className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium mt-0.5">
                    +{formatRupiah(src.totalIn + src.transferIn)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Keluar</p>
                  <p className="font-mono tabular-nums text-red-600 dark:text-red-400 font-medium mt-0.5">
                    -{formatRupiah(src.totalOut + src.transferOut)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </section>
      )}

      {transfers.length > 0 && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
            <div>
              <h3 className="text-base font-semibold text-ink">
                Riwayat Transfer Antar Sumber Dana
              </h3>
              <p className="text-xs text-ink-subtle">
                Mutasi pindah saldo antar rekening/dompet tanpa memengaruhi total pengeluaran bulanan.
              </p>
            </div>
            {fundingSources.length >= 2 && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
              >
                + Transfer Baru
              </button>
            )}
          </div>

          <div className="divide-y divide-line-subtle">
            {transfers.map((tr) => (
              <div key={tr.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">
                    {tr.fromSourceName} → {tr.toSourceName}
                  </p>
                  <p className="text-xs text-ink-subtle truncate">
                    {formatShortDate(tr.transferDate)} · {tr.memberName} · {tr.notes}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-semibold tabular-nums text-ink">
                    {formatRupiah(tr.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTransfer(tr.id)}
                    className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                    aria-label={`Hapus transfer ${tr.notes}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
