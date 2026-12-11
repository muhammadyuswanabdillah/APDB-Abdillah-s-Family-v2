import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  INCOME_CATEGORIES,
} from '../lib/constants';
import { exportLedgerToCsv, exportLedgerToExcel } from '../lib/ledgerExport';
import { FundingSource, LayoutMode, TransactionItem, TransactionType } from '../types/finance';

interface LedgerViewProps {
  layout: LayoutMode;
  monthKey: string;
  familyName?: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  memberOptions?: string[];
  initialCategoryFilter: string;
  onClearInitialCategory: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenImportCsv: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDuplicateTransaction?: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onOpenMonthlyPdfReport?: () => void;
}

export function LedgerView({
  layout,
  monthKey,
  familyName,
  transactions,
  fundingSources,
  memberOptions,
  initialCategoryFilter,
  onClearInitialCategory,
  onOpenNewTransaction,
  onOpenImportCsv,
  onEditTransaction,
  onDuplicateTransaction,
  onDeleteTransaction,
  onOpenMonthlyPdfReport,
}: LedgerViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter || 'all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [scopeFilter, setScopeFilter] = useState<'month' | 'all'>('month');
  const [showMemberSummary, setShowMemberSummary] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const activeCategory = initialCategoryFilter || categoryFilter;
  const isCompact = layout === 'compact';

  useEffect(() => {
    if (!exportMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setExportMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [exportMenuOpen]);

  const allMemberChoices = useMemo(() => {
    const set = new Set<string>(
      memberOptions && memberOptions.length > 0 ? memberOptions : [...FAMILY_MEMBERS],
    );
    for (const tx of transactions) {
      if (tx.memberName) set.add(tx.memberName);
    }
    return Array.from(set);
  }, [memberOptions, transactions]);

  const availableSubCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (activeCategory !== 'all' && tx.category !== activeCategory) continue;
      if (tx.subCategory?.trim()) set.add(tx.subCategory.trim());
    }
    return Array.from(set).sort();
  }, [transactions, activeCategory]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (Array.isArray(tx.tags)) {
        tx.tags.forEach((t) => {
          if (t) set.add(t);
        });
      }
    }
    return Array.from(set).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (scopeFilter === 'month' && !tx.transactionDate.startsWith(monthKey)) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (activeCategory !== 'all' && tx.category !== activeCategory) return false;
        if (subCategoryFilter !== 'all' && (tx.subCategory || '') !== subCategoryFilter) {
          return false;
        }
        if (tagFilter !== 'all' && !(tx.tags || []).includes(tagFilter)) return false;
        if (sourceFilter !== 'all' && tx.fundingSourceId !== sourceFilter) return false;
        if (memberFilter !== 'all' && tx.memberName !== memberFilter) return false;
        if (query) {
          const tagsText = Array.isArray(tx.tags) ? tx.tags.map((t) => `#${t}`).join(' ') : '';
          const hay =
            `${tx.description} ${tx.category} ${tx.subCategory || ''} ${tagsText} ${tx.fundingSourceName} ${tx.memberName}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  }, [
    transactions,
    scopeFilter,
    monthKey,
    typeFilter,
    activeCategory,
    subCategoryFilter,
    tagFilter,
    sourceFilter,
    memberFilter,
    searchTerm,
  ]);

  const memberBreakdown = useMemo(() => {
    const map = new Map<string, { income: number; expense: number; count: number }>();
    for (const tx of filtered) {
      const name = tx.memberName || 'Bersama';
      const entry = map.get(name) || { income: 0, expense: 0, count: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else entry.expense += tx.amount;
      entry.count += 1;
      map.set(name, entry);
    }
    return Array.from(map.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.expense + b.income - (a.expense + a.income));
  }, [filtered]);

  const sumIncome = filtered
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const sumExpense = filtered
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthlyArchiveTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.transactionDate.startsWith(monthKey))
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
    [transactions, monthKey],
  );

  const hasCustomFilterActive =
    scopeFilter === 'all' ||
    typeFilter !== 'all' ||
    activeCategory !== 'all' ||
    subCategoryFilter !== 'all' ||
    tagFilter !== 'all' ||
    sourceFilter !== 'all' ||
    memberFilter !== 'all' ||
    searchTerm.trim().length > 0;

  function handleCategoryChange(val: string) {
    onClearInitialCategory();
    setCategoryFilter(val);
    setSubCategoryFilter('all');
  }

  async function triggerExport(format: 'csv' | 'excel', scope: 'month' | 'filtered') {
    const items = scope === 'month' ? monthlyArchiveTransactions : filtered;
    if (items.length === 0) return;
    const periodLabel =
      scope === 'month'
        ? formatMonthLabel(monthKey)
        : scopeFilter === 'month'
          ? `${formatMonthLabel(monthKey)} (Terfilter)`
          : 'Semua Periode (Terfilter)';
    const filenameSlug =
      scope === 'month'
        ? monthKey
        : scopeFilter === 'month'
          ? `${monthKey}-terfilter`
          : 'semua-waktu';

    const filename =
      format === 'excel'
        ? await exportLedgerToExcel(items, { periodLabel, filenameSlug, familyName })
        : exportLedgerToCsv(items, { periodLabel, filenameSlug, familyName });

    setExportMenuOpen(false);
    setExportNotice(`Arsip ${filename} (${items.length} transaksi) berhasil diunduh.`);
    window.setTimeout(() => {
      setExportNotice((prev) => (prev && prev.includes(filename) ? null : prev));
    }, 5000);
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

            <div ref={exportMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                disabled={
                  monthlyArchiveTransactions.length === 0 &&
                  filtered.length === 0 &&
                  !onOpenMonthlyPdfReport
                }
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                <span>Ekspor / Cetak PDF</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-subtle transition-transform ${
                    exportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-72 bg-surface border border-line rounded-xl shadow-xl p-2 z-30 space-y-1.5"
                >
                  <p className="px-2 pt-0.5 text-[11px] font-semibold text-ink-subtle">
                    Arsip Bulanan · {formatMonthLabel(monthKey)} ({monthlyArchiveTransactions.length} trx)
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={monthlyArchiveTransactions.length === 0}
                    onClick={() => triggerExport('excel', 'month')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg disabled:opacity-40 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Unduh Excel (.xlsx)</span>
                    </span>
                    <span className="text-[11px] text-ink-subtle font-mono">2 Sheet</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={monthlyArchiveTransactions.length === 0}
                    onClick={() => triggerExport('csv', 'month')}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg disabled:opacity-40 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-4 h-4 text-brand shrink-0" />
                      <span>Unduh CSV (.csv)</span>
                    </span>
                    <span className="text-[11px] text-ink-subtle font-mono">UTF-8</span>
                  </button>
                  {onOpenMonthlyPdfReport && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onOpenMonthlyPdfReport();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft/70 hover:bg-brand-soft rounded-lg transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Printer className="w-4 h-4 shrink-0" />
                        <span>Cetak Laporan PDF</span>
                      </span>
                      <span className="text-[11px] font-mono">A4 + TTD</span>
                    </button>
                  )}

                  {hasCustomFilterActive && filtered.length > 0 && (
                    <>
                      <div className="my-1 border-t border-line-subtle" />
                      <p className="px-2 pt-0.5 text-[11px] font-semibold text-ink-subtle">
                        Sesuai Filter Tampilan ({filtered.length} trx)
                      </p>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerExport('excel', 'filtered')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg transition-colors text-left"
                      >
                        <span className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Filter ke Excel (.xlsx)</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerExport('csv', 'filtered')}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] text-xs font-medium text-ink hover:bg-surface-hover rounded-lg transition-colors text-left"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="w-4 h-4 text-brand shrink-0" />
                          <span>Filter ke CSV (.csv)</span>
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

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

        {exportNotice && (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-3.5 py-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari keterangan, sub-kategori, atau #tag..."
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

          <select
            aria-label="Filter anggota keluarga"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="w-full px-3 py-2 min-h-[40px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          >
            <option value="all">Semua Anggota</option>
            {allMemberChoices.map((member) => (
              <option key={member} value={member}>
                {member}
              </option>
            ))}
          </select>
        </div>

        {(availableSubCategories.length > 0 || availableTags.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {availableSubCategories.length > 0 && (
              <select
                aria-label="Filter sub-kategori"
                value={subCategoryFilter}
                onChange={(e) => setSubCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-xs text-ink border border-line rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                <option value="all">Semua Sub-Kategori</option>
                {availableSubCategories.map((sub) => (
                  <option key={sub} value={sub}>
                    Sub: {sub}
                  </option>
                ))}
              </select>
            )}
            {availableTags.length > 0 && (
              <select
                aria-label="Filter tag"
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                className="w-full px-3 py-2 min-h-[38px] text-xs font-mono text-ink border border-line rounded-lg bg-surface focus:outline-none focus:border-brand"
              >
                <option value="all">Semua #Tag</option>
                {availableTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </section>

      {/* Summary Strip for Filtered Results */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div
          className={`${
            isCompact ? 'px-4 py-3' : 'px-6 py-4'
          } flex flex-wrap items-center justify-between gap-4 text-sm`}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-ink-muted tabular-nums">
              Menampilkan <strong className="text-ink">{filtered.length}</strong> transaksi
            </span>
            {memberBreakdown.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMemberSummary((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-brand-ink bg-brand-soft rounded-md hover:opacity-90 transition-opacity"
              >
                <Users className="w-3.5 h-3.5" />
                <span>{showMemberSummary ? 'Tutup Rekap Anggota' : 'Rekap per Anggota'}</span>
              </button>
            )}
          </div>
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

        {showMemberSummary && memberBreakdown.length > 0 && (
          <div className="border-t border-line-subtle px-4 sm:px-6 py-4 bg-surface-hover/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {memberBreakdown.map((m) => {
              const isSelected = memberFilter === m.name;
              return (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setMemberFilter((prev) => (prev === m.name ? 'all' : m.name))}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    isSelected
                      ? 'border-brand bg-brand-soft/60'
                      : 'border-line bg-surface hover:border-brand/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink truncate">{m.name}</span>
                    <span className="text-[11px] font-mono tabular-nums text-ink-subtle">
                      {m.count}x
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-0.5 text-xs font-mono tabular-nums">
                    <p className="text-emerald-700 dark:text-emerald-400">
                      +{formatRupiah(m.income)}
                    </p>
                    <p className="text-red-600 dark:text-red-400">
                      -{formatRupiah(m.expense)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ledger Table */}
      <section className="bg-surface border border-line rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-ink-subtle">
              Tidak ada transaksi yang sesuai dengan filter saat ini.
            </p>
            {(activeCategory !== 'all' ||
              subCategoryFilter !== 'all' ||
              tagFilter !== 'all' ||
              typeFilter !== 'all' ||
              searchTerm ||
              sourceFilter !== 'all' ||
              memberFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setTypeFilter('all');
                  handleCategoryChange('all');
                  setSubCategoryFilter('all');
                  setTagFilter('all');
                  setSourceFilter('all');
                  setMemberFilter('all');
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
                      <p className="text-xs text-ink-subtle mt-0.5 truncate">
                        {tx.category}
                        {tx.subCategory ? ` · ${tx.subCategory}` : ''}
                        {' · '}
                        {tx.fundingSourceName}
                      </p>
                      {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                        <p className="text-[11px] font-mono text-brand-ink mt-0.5 truncate">
                          {tx.tags.map((t) => `#${t}`).join(' · ')}
                        </p>
                      )}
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
                      {onDuplicateTransaction && (
                        <button
                          type="button"
                          onClick={() => onDuplicateTransaction(tx)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle hover:text-brand rounded-lg transition-colors"
                          aria-label={`Catat ulang ${tx.description}`}
                          title="Catat ulang transaksi serupa"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      )}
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
                          {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                            <span className="font-mono text-brand-ink">
                              {' · '}
                              {tx.tags.map((t) => `#${t}`).join(' · ')}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-muted whitespace-nowrap`}>
                        <span>{tx.category}</span>
                        {tx.subCategory && (
                          <p className="text-xs text-ink-subtle">{tx.subCategory}</p>
                        )}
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
                          {onDuplicateTransaction && (
                            <button
                              type="button"
                              onClick={() => onDuplicateTransaction(tx)}
                              className="p-2 text-ink-subtle hover:text-brand rounded-md transition-colors"
                              aria-label={`Catat ulang ${tx.description}`}
                              title="Catat ulang transaksi serupa"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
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
