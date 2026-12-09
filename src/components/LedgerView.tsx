import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  INCOME_CATEGORIES,
} from '../lib/constants';
import { FundingSource, LayoutMode, TransactionItem, TransactionType } from '../types/finance';

interface LedgerViewProps {
  layout: LayoutMode;
  monthKey: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  initialCategoryFilter: string;
  onClearInitialCategory: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenImportCsv: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
}

export function LedgerView({
  layout,
  monthKey,
  transactions,
  fundingSources,
  initialCategoryFilter,
  onClearInitialCategory,
  onOpenNewTransaction,
  onOpenImportCsv,
  onEditTransaction,
  onDeleteTransaction,
}: LedgerViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter || 'all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'month' | 'all'>('month');

  const activeCategory = initialCategoryFilter || categoryFilter;
  const isCompact = layout === 'compact';

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (scopeFilter === 'month' && !tx.transactionDate.startsWith(monthKey)) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (activeCategory !== 'all' && tx.category !== activeCategory) return false;
        if (sourceFilter !== 'all' && tx.fundingSourceId !== sourceFilter) return false;
        if (query) {
          const hay = `${tx.description} ${tx.category} ${tx.fundingSourceName} ${tx.memberName}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  }, [transactions, scopeFilter, monthKey, typeFilter, activeCategory, sourceFilter, searchTerm]);

  const sumIncome = filtered
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const sumExpense = filtered
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  function handleCategoryChange(val: string) {
    onClearInitialCategory();
    setCategoryFilter(val);
  }

  function handleExportCsv() {
    const headers = [
      'Tanggal',
      'Jenis',
      'Kategori',
      'Sumber Dana',
      'Anggota',
      'Keterangan',
      'Nominal (Rp)',
    ];
    const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filtered.map((tx) => [
      tx.transactionDate,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      tx.category,
      tx.fundingSourceName,
      tx.memberName,
      tx.description,
      tx.type === 'income' ? tx.amount : -tx.amount,
    ]);
    const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kas-keluarga-${scopeFilter === 'month' ? monthKey : 'semua'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      {/* Filter Toolbar */}
      <section className={`bg-surface border border-line rounded-xl ${isCompact ? 'p-4' : 'p-5'} space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg max-w-full overflow-x-auto">
              {(
                [
                  ['all', 'Semua'],
                  ['income', 'Pemasukan'],
                  ['expense', 'Pengeluaran'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === val
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setScopeFilter('month')}
                className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'month'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {formatMonthLabel(monthKey)}
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className={`px-3 py-2 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  scopeFilter === 'all'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Semua Waktu
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenImportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Impor CSV / Marketplace</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenNewTransaction()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Baru</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari keterangan atau anggota..."
              className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
          </div>

          <select
            aria-label="Filter kategori"
            value={activeCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="w-full px-3 py-2 min-h-[40px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="all">Semua Kategori</option>
            <optgroup label="Pengeluaran Keluarga">
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </optgroup>
            <optgroup label="Pemasukan / Sumber Dana">
              {INCOME_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </optgroup>
          </select>

          <select
            aria-label="Filter sumber dana"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="w-full px-3 py-2 min-h-[40px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="all">Semua Sumber Dana</option>
            {fundingSources.map((src) => (
              <option key={src.id} value={src.id}>
                {src.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Summary Strip for Filtered Results */}
      <div
        className={`bg-surface border border-line rounded-xl ${
          isCompact ? 'px-4 py-3' : 'px-6 py-4'
        } flex flex-wrap items-center justify-between gap-4 text-sm`}
      >
        <span className="text-ink-muted tabular-nums">
          Menampilkan <strong className="text-ink">{filtered.length}</strong> transaksi
        </span>
        <div className="flex flex-wrap items-center gap-6 tabular-nums">
          <span className="text-ink-muted">
            Total Masuk:{' '}
            <strong className="font-mono text-emerald-700 dark:text-emerald-400">
              {formatRupiah(sumIncome)}
            </strong>
          </span>
          <span className="text-ink-muted">
            Total Keluar:{' '}
            <strong className="font-mono text-red-600 dark:text-red-400">
              {formatRupiah(sumExpense)}
            </strong>
          </span>
          <span className="text-ink-muted">
            Selisih:{' '}
            <strong className="font-mono text-ink">{formatRupiah(sumIncome - sumExpense)}</strong>
          </span>
        </div>
      </div>

      {/* Ledger Table */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-ink-subtle">
              Tidak ada transaksi yang sesuai dengan filter saat ini.
            </p>
            {(activeCategory !== 'all' || typeFilter !== 'all' || searchTerm || sourceFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setTypeFilter('all');
                  handleCategoryChange('all');
                  setSourceFilter('all');
                }}
                className="px-4 py-2 text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 transition-opacity"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-line-subtle">
              {filtered.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{tx.description}</p>
                      <p className="text-xs text-ink-subtle mt-0.5">
                        {tx.category} · {tx.fundingSourceName}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono tabular-nums text-ink-subtle">
                      {formatShortDate(tx.transactionDate)} · {tx.memberName}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                        aria-label={`Ubah ${tx.description}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(tx)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                        aria-label={`Hapus ${tx.description}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-subtle">
                    <th className={`${isCompact ? 'py-2.5 px-4' : 'py-3 px-6'} whitespace-nowrap`}>
                      Tanggal
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'}`}>Keterangan</th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      Kategori
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      Sumber Dana
                    </th>
                    <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                      Anggota
                    </th>
                    <th
                      className={`${
                        isCompact ? 'py-2.5 px-3' : 'py-3 px-4'
                      } text-right whitespace-nowrap`}
                    >
                      Nominal
                    </th>
                    <th
                      className={`${
                        isCompact ? 'py-2.5 px-4' : 'py-3 px-6'
                      } text-right whitespace-nowrap`}
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle text-sm">
                  {filtered.map((tx) => (
                    <tr key={tx.id} className="hover:bg-surface-hover transition-colors">
                      <td
                        className={`${
                          isCompact ? 'py-2 px-4' : 'py-3 px-6'
                        } font-mono text-xs tabular-nums text-ink-subtle whitespace-nowrap`}
                      >
                        {formatShortDate(tx.transactionDate)}
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'}`}>
                        <p className="font-medium text-ink">{tx.description}</p>
                        <p className="text-xs text-ink-subtle">
                          {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                        </p>
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-muted whitespace-nowrap`}>
                        {tx.category}
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                        {tx.fundingSourceName}
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                        {tx.memberName}
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-right whitespace-nowrap`}>
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {tx.type === 'income' ? '+' : '-'}
                          {formatRupiah(tx.amount)}
                        </span>
                      </td>
                      <td className={`${isCompact ? 'py-2 px-4' : 'py-3 px-6'} text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="p-2 text-ink-subtle hover:text-ink rounded-md transition-colors"
                            aria-label={`Ubah ${tx.description}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md transition-colors"
                            aria-label={`Hapus ${tx.description}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
