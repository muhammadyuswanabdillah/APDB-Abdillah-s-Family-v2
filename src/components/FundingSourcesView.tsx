import { motion } from 'motion/react';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { ACCOUNT_TYPE_LABELS, formatRupiah } from '../lib/constants';
import { FundingSource, TransactionItem } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

interface FundingSourcesViewProps {
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  onOpenNewSource: () => void;
  onEditSource: (source: FundingSource) => void;
  onDeleteSource: (source: FundingSource) => void;
}

export function FundingSourcesView({
  fundingSources,
  transactions,
  onOpenNewSource,
  onEditSource,
  onDeleteSource,
}: FundingSourcesViewProps) {
  const enrichedSources = fundingSources.map((src) => {
    const totalIn = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const totalOut = transactions
      .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const txCount = transactions.filter((t) => t.fundingSourceId === src.id).length;
    return {
      ...src,
      totalIn,
      totalOut,
      txCount,
      currentBalance: src.initialBalance + totalIn - totalOut,
    };
  });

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
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onOpenNewSource}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Sumber Dana</span>
        </motion.button>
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
                    {ACCOUNT_TYPE_LABELS[src.accountType]} · {src.txCount} transaksi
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
                    +{formatRupiah(src.totalIn)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-subtle">Keluar</p>
                  <p className="font-mono tabular-nums text-red-600 dark:text-red-400 font-medium mt-0.5">
                    -{formatRupiah(src.totalOut)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </section>
      )}
    </div>
  );
}
