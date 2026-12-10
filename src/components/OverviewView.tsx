import { motion } from 'motion/react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, BellRing, Pencil, Plus, Sparkles, Trash2, Wallet } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
} from '../lib/constants';
import { evaluateReminderForToday } from '../lib/notifications';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  ActiveTab,
  BannerSettings,
  BillReminder,
  CategoryBudget,
  FundingSource,
  LayoutMode,
  TransactionItem,
  TransactionType,
  TransferRecord,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { ExpenseDonutChart } from './ExpenseDonutChart';
import { SlideshowBanner } from './SlideshowBanner';

interface OverviewViewProps {
  layout: LayoutMode;
  monthKey: string;
  loading: boolean;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  fundingSources: FundingSource[];
  transfers?: TransferRecord[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  seeding: boolean;
  bannerSettings: BannerSettings;
  onSeedSample: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenNewSource: () => void;
  onOpenTransfer?: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onNavigateLedgerCategory: (category: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenBannerSettings: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function OverviewView({
  layout,
  monthKey,
  loading,
  transactions,
  monthTransactions,
  fundingSources,
  transfers = [],
  budgets,
  reminders,
  seeding,
  bannerSettings,
  onSeedSample,
  onOpenNewTransaction,
  onOpenNewSource,
  onOpenTransfer,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateLedgerCategory,
  onNavigateTab,
  onOpenBannerSettings,
}: OverviewViewProps) {
  const monthIncomeTx = monthTransactions.filter((t) => t.type === 'income');
  const monthExpenseTx = monthTransactions.filter((t) => t.type === 'expense');

  const monthIncomeTotal = monthIncomeTx.reduce((sum, t) => sum + t.amount, 0);
  const monthExpenseTotal = monthExpenseTx.reduce((sum, t) => sum + t.amount, 0);
  const monthNetCashflow = monthIncomeTotal - monthExpenseTotal;

  const budgetMap = new Map<string, number>();
  budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

  const categoryTotals = EXPENSE_CATEGORIES.map((category) => {
    const spent = monthExpenseTx
      .filter((t) => t.category === category)
      .reduce((sum, t) => sum + t.amount, 0);
    const count = monthExpenseTx.filter((t) => t.category === category).length;
    const share = monthExpenseTotal > 0 ? (spent / monthExpenseTotal) * 100 : 0;
    const limit = budgetMap.get(category) ?? 0;
    return { category, spent, count, share, limit };
  });

  const sortedForChart = [...categoryTotals].sort((a, b) => b.spent - a.spent);

  const incomeCategoryMap = new Map<string, number>();
  monthIncomeTx.forEach((t) => {
    incomeCategoryMap.set(t.category, (incomeCategoryMap.get(t.category) ?? 0) + t.amount);
  });
  const incomeBreakdown = Array.from(incomeCategoryMap.entries()).sort((a, b) => b[1] - a[1]);

  const sourceSummaries = fundingSources.map((src) => ({
    ...src,
    currentBalance: computeFundingSourceStats(src, transactions, transfers).currentBalance,
  }));

  const unlinkedIncome = transactions
    .filter((t) => !t.fundingSourceId && t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const unlinkedExpense = transactions
    .filter((t) => !t.fundingSourceId && t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const totalBalance =
    sourceSummaries.reduce((sum, s) => sum + s.currentBalance, 0) +
    unlinkedIncome -
    unlinkedExpense;

  const recentTransactions = [...monthTransactions]
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
    .slice(0, layout === 'compact' ? 8 : 6);

  const isCompact = layout === 'compact';
  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const kpiPadding = isCompact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5';
  const sectionGap = isCompact ? 'space-y-4' : 'space-y-6';
  const gridGap = isCompact ? 'gap-4' : 'gap-6';

  if (loading) {
    return (
      <div className={sectionGap}>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="bg-surface border border-line rounded-xl p-5 h-28 animate-pulse" />
          ))}
        </div>
        <div className={`grid grid-cols-1 lg:grid-cols-12 ${gridGap}`}>
          <div className="lg:col-span-7 bg-surface border border-line rounded-xl h-96 animate-pulse" />
          <div className="lg:col-span-5 bg-surface border border-line rounded-xl h-96 animate-pulse" />
        </div>
      </div>
    );
  }

  const evaluatedAlerts = reminders
    .map((r) => evaluateReminderForToday(r))
    .filter((e) => e.state === 'overdue' || e.state === 'due_today' || e.state === 'upcoming')
    .sort((a, b) => {
      const rank: Record<string, number> = { overdue: 0, due_today: 1, upcoming: 2 };
      const diff = (rank[a.state] ?? 3) - (rank[b.state] ?? 3);
      return diff !== 0 ? diff : a.daysUntilDue - b.daysUntilDue;
    });

  const urgentAlertCount = evaluatedAlerts.filter(
    (e) => e.state === 'overdue' || e.state === 'due_today',
  ).length;
  const upcomingAlertCount = evaluatedAlerts.length - urgentAlertCount;

  const isBrandNew = transactions.length === 0 && fundingSources.length === 0;

  const currentMonthKey = getCurrentMonthKey();
  const isViewingCurrentMonth = monthKey === currentMonthKey;
  const [mYear, mNum] = monthKey.split('-').map(Number);
  const daysInSelectedMonth =
    Number.isFinite(mYear) && Number.isFinite(mNum) ? new Date(mYear, mNum, 0).getDate() : 30;
  const todayDay = new Date().getDate();
  const daysRemaining = isViewingCurrentMonth
    ? Math.max(1, daysInSelectedMonth - todayDay + 1)
    : daysInSelectedMonth;
  const daysElapsed = isViewingCurrentMonth ? Math.max(1, todayDay) : daysInSelectedMonth;

  const unpaidRemindersTotal = isViewingCurrentMonth
    ? reminders
        .filter((r) => r.isActive && r.lastPaidMonth !== currentMonthKey)
        .reduce((sum, r) => sum + r.amount, 0)
    : 0;
  const projectedMonthEndNet = monthNetCashflow - unpaidRemindersTotal;
  const dailySafeSpend =
    projectedMonthEndNet > 0 ? Math.floor(projectedMonthEndNet / daysRemaining) : 0;
  const avgDailyExpense = Math.round(monthExpenseTotal / daysElapsed);

  const recentTransactionsBlock = (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: 0.14, ease: EASE_OUT }}
      className="bg-surface border border-line rounded-xl overflow-hidden"
    >
      <div
        className={`${
          isCompact ? 'px-4 sm:px-5 py-3.5' : 'px-5 sm:px-6 py-4'
        } border-b border-line flex items-center justify-between gap-4`}
      >
        <div>
          <h2 className="text-base font-semibold text-ink">
            Transaksi Terbaru · {formatMonthLabel(monthKey)}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('ledger')}
          className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
        >
          Lihat Semua
        </button>
      </div>

      {recentTransactions.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-3">
          <p className="text-sm text-ink-subtle">
            Belum ada transaksi pada bulan {formatMonthLabel(monthKey)}.
          </p>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
          >
            Catat Transaksi
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-line-subtle">
            {recentTransactions.map((tx) => (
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
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'}`}>
                    Keterangan & Detail
                  </th>
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                    Kategori
                  </th>
                  <th className={`${isCompact ? 'py-2.5 px-3' : 'py-3 px-4'} whitespace-nowrap`}>
                    Sumber Dana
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
                {recentTransactions.map((tx) => (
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
                        {tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {tx.memberName}
                      </p>
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-muted whitespace-nowrap`}>
                      {tx.category}
                    </td>
                    <td className={`${isCompact ? 'py-2 px-3' : 'py-3 px-4'} text-ink-subtle whitespace-nowrap`}>
                      {tx.fundingSourceName}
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
    </motion.section>
  );

  const leftBreakdownSpan = layout === 'topnav' ? 'lg:col-span-6' : 'lg:col-span-7';
  const rightBreakdownSpan = layout === 'topnav' ? 'lg:col-span-6' : 'lg:col-span-5';

  const breakdownSection = (
    <section className={`grid grid-cols-1 lg:grid-cols-12 ${gridGap} items-stretch`}>
      {/* Interactive Donut + 9 Expense Categories */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: 0.08, ease: EASE_OUT }}
        className={`${leftBreakdownSpan} bg-surface border border-line rounded-xl ${cardPadding} flex flex-col justify-between space-y-5`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Pengeluaran per Kategori</h2>
            <p className="text-xs text-ink-subtle mt-0.5">
              {formatMonthLabel(monthKey)} · Sentuh grafik atau pos untuk lihat rincian
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('budgets')}
            className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
          >
            Atur Anggaran
          </button>
        </div>

        <ExpenseDonutChart
          items={sortedForChart}
          totalExpense={monthExpenseTotal}
          onSelectCategory={onNavigateLedgerCategory}
        />

        <div className="divide-y divide-line-subtle border-t border-line-subtle pt-2">
          {categoryTotals.map((item, idx) => {
            const barColor = EXPENSE_CATEGORY_COLORS[item.category] || '#0F766E';
            const hasBudget = item.limit > 0;
            const ratio = hasBudget ? Math.min((item.spent / item.limit) * 100, 100) : item.share;
            const overBudget = hasBudget && item.spent > item.limit;
            const scaleFactor = item.spent > 0 ? Math.max(ratio / 100, 0.02) : 0;

            return (
              <button
                key={item.category}
                type="button"
                onClick={() => onNavigateLedgerCategory(item.category)}
                className={`w-full ${
                  isCompact ? 'py-2 min-h-[44px]' : 'py-3 min-h-[48px]'
                } text-left hover:bg-surface-hover transition-colors rounded-lg px-2 -mx-2 group`}
              >
                <div className="flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-ink group-hover:text-brand-ink transition-colors">
                      {item.category}
                    </span>
                    <span className="ml-2 text-xs text-ink-subtle tabular-nums">
                      {item.count > 0 ? `${item.count}x` : 'Belum ada'}
                    </span>
                  </div>
                  <div className="text-right shrink-0 flex items-baseline gap-2.5">
                    <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                      {formatRupiah(item.spent)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-ink-subtle w-10 text-right">
                      {item.share.toFixed(0)}%
                    </span>
                  </div>
                </div>

                <div className="mt-2 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: scaleFactor }}
                    transition={{ duration: 0.45, delay: 0.05 + idx * 0.02, ease: EASE_OUT }}
                    className="h-full w-full rounded-full origin-left"
                    style={{
                      backgroundColor: overBudget ? '#DC2626' : barColor,
                    }}
                  />
                </div>

                {hasBudget && (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-ink-subtle tabular-nums">
                    <span>Batas anggaran: {formatRupiah(item.limit)}</span>
                    <span
                      className={
                        overBudget ? 'text-red-600 dark:text-red-400 font-medium' : 'text-ink-subtle'
                      }
                    >
                      {overBudget
                        ? `Melebihi ${formatRupiah(item.spent - item.limit)}`
                        : `Sisa ${formatRupiah(item.limit - item.spent)}`}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Sumber Dana & Pemasukan */}
      <div className={`${rightBreakdownSpan} flex flex-col ${gridGap}`}>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.12, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} space-y-4`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Sumber Dana Keluarga</h2>
              <p className="text-xs text-ink-subtle mt-0.5">Saldo terkini per rekening dan kas</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {fundingSources.length >= 2 && onOpenTransfer && (
                <button
                  type="button"
                  onClick={onOpenTransfer}
                  className="text-xs font-medium text-ink-muted hover:text-ink whitespace-nowrap min-h-[40px] px-1"
                >
                  Transfer
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('sources')}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[40px] px-1"
              >
                Kelola
              </button>
            </div>
          </div>

          {sourceSummaries.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-ink-subtle">Belum ada sumber dana terdaftar.</p>
              <button
                type="button"
                onClick={onOpenNewSource}
                className="px-4 py-2 min-h-[44px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
              >
                + Tambah Rekening / Tunai
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line-subtle">
              {sourceSummaries.map((src) => (
                <div
                  key={src.id}
                  className={`${isCompact ? 'py-2' : 'py-3'} flex items-center justify-between gap-4`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink truncate">{src.name}</p>
                    <p className="text-xs text-ink-subtle">
                      {ACCOUNT_TYPE_LABELS[src.accountType]}
                    </p>
                  </div>
                  <p
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      src.currentBalance >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatRupiah(src.currentBalance)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.16, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} space-y-4 flex-1`}
        >
          <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Rincian Pemasukan</h2>
              <p className="text-xs text-ink-subtle mt-0.5">{formatMonthLabel(monthKey)}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTransaction('income')}
              className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[40px] px-2"
            >
              + Tambah
            </button>
          </div>

          {incomeBreakdown.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-sm text-ink-subtle">
                Belum ada pemasukan tercatat di bulan ini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line-subtle">
              {incomeBreakdown.map(([cat, amt]) => (
                <div
                  key={cat}
                  className={`${isCompact ? 'py-2' : 'py-2.5'} flex items-center justify-between gap-4`}
                >
                  <span className="text-sm text-ink-muted">{cat}</span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    +{formatRupiah(amt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );

  return (
    <div className={sectionGap}>
      {/* Interactive Slideshow Banner */}
      <SlideshowBanner
        settings={bannerSettings}
        onNavigateTab={onNavigateTab}
        onOpenBannerSettings={onOpenBannerSettings}
      />

      {/* 4-Column KPI Strip with Focal Balance Card */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className={`relative overflow-hidden bg-gradient-to-br from-hero-from via-hero-via to-hero-to text-white rounded-xl ${kpiPadding} space-y-1.5 sm:space-y-2 shadow-sm`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 200 120"
            className="absolute -right-6 -bottom-6 w-36 h-24 text-white/10 pointer-events-none"
          >
            <circle cx="140" cy="70" r="62" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="140" cy="70" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <p className="text-xs font-medium text-white/80">Total Saldo Dana</p>
          <p className="text-lg sm:text-2xl font-bold font-mono truncate">
            <AnimatedRupiah value={totalBalance} />
          </p>
          <p className="text-xs text-white/85 tabular-nums">
            {fundingSources.length} sumber dana aktif
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className={`bg-surface border border-line rounded-xl ${kpiPadding} space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs`}
        >
          <p className="text-xs font-medium text-ink-subtle truncate">
            Pemasukan · {formatMonthLabel(monthKey)}
          </p>
          <p className="text-lg sm:text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 truncate">
            <AnimatedRupiah value={monthIncomeTotal} />
          </p>
          <p className="text-xs text-ink-subtle tabular-nums">
            {monthIncomeTx.length} catatan pemasukan
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.08, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className={`bg-surface border border-line rounded-xl ${kpiPadding} space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs`}
        >
          <p className="text-xs font-medium text-ink-subtle truncate">
            Pengeluaran · {formatMonthLabel(monthKey)}
          </p>
          <p className="text-lg sm:text-2xl font-bold font-mono text-red-600 dark:text-red-400 truncate">
            <AnimatedRupiah value={monthExpenseTotal} />
          </p>
          <p className="text-xs text-ink-subtle tabular-nums">
            {monthExpenseTx.length} catatan pengeluaran
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.12, ease: EASE_OUT }}
          whileHover={{ y: -2 }}
          className={`bg-surface border border-line rounded-xl ${kpiPadding} space-y-1.5 sm:space-y-2 transition-shadow hover:shadow-xs`}
        >
          <p className="text-xs font-medium text-ink-subtle">Arus Kas Bersih</p>
          <p
            className={`text-lg sm:text-2xl font-bold font-mono truncate ${
              monthNetCashflow >= 0
                ? 'text-brand-ink'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            <AnimatedRupiah value={monthNetCashflow} />
          </p>
          <p className="text-xs text-ink-subtle">
            {monthNetCashflow >= 0 ? 'Status: Surplus' : 'Status: Defisit'}
          </p>
        </motion.div>
      </section>

      {/* Daily Safe-to-Spend & End-of-Month Cashflow Forecast */}
      {!isBrandNew && (
        <section
          className={`bg-surface border border-line rounded-xl ${
            isCompact ? 'p-4' : 'p-4 sm:p-5'
          } grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6`}
        >
          <div className="space-y-1">
            <p className="text-xs font-medium text-ink-subtle">
              {isViewingCurrentMonth
                ? `Batas Belanja Harian Aman (${daysRemaining} hari lagi)`
                : 'Rata-rata Pengeluaran Harian'}
            </p>
            <p
              className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                isViewingCurrentMonth
                  ? dailySafeSpend > 0
                    ? 'text-brand-ink'
                    : 'text-red-600 dark:text-red-400'
                  : 'text-ink'
              }`}
            >
              {formatRupiah(isViewingCurrentMonth ? dailySafeSpend : avgDailyExpense)}
              <span className="text-xs font-normal text-ink-subtle"> / hari</span>
            </p>
            <p className="text-xs text-ink-subtle tabular-nums">
              Rata-rata keluar bulan ini: {formatRupiah(avgDailyExpense)}/hari
            </p>
          </div>

          <div className="space-y-1 md:border-l md:border-line-subtle md:pl-6">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-subtle">
                Tagihan Rutin Tersisa Bulan Ini
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('reminders')}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
              >
                Cek Tagihan
              </button>
            </div>
            <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatRupiah(unpaidRemindersTotal)}
            </p>
            <p className="text-xs text-ink-subtle">
              {isViewingCurrentMonth
                ? 'Akumulasi jadwal aktif yang belum lunas'
                : 'Khusus periode bulan berjalan'}
            </p>
          </div>

          <div className="space-y-1 md:border-l md:border-line-subtle md:pl-6">
            <p className="text-xs font-medium text-ink-subtle">
              Proyeksi Sisa Kas Akhir Bulan
            </p>
            <p
              className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                projectedMonthEndNet >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatRupiah(projectedMonthEndNet)}
            </p>
            <p className="text-xs text-ink-subtle">
              {projectedMonthEndNet >= 0
                ? 'Arus kas bersih setelah sisa tagihan'
                : 'Pengeluaran + tagihan melebihi pemasukan'}
            </p>
          </div>
        </section>
      )}

      {/* Onboarding Empty State */}
      {isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} flex flex-col xl:flex-row xl:items-center justify-between gap-5`}
        >
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <h2 className="text-base font-semibold text-ink">
              Mulai Catat Keuangan Keluarga Anda
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Tambahkan rekening atau dompet sebagai sumber dana, catat pemasukan pertama, atau muat contoh data keluarga untuk langsung melihat ringkasan kategori rumah tangga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-brand" />
              <span>{seeding ? 'Memuat Contoh...' : 'Muat Contoh Data'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenNewSource}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4" />
              <span>Tambah Sumber Dana</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenNewTransaction('income')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Pemasukan</span>
            </motion.button>
          </div>
        </motion.section>
      )}

      {/* Bill Reminder Alert Banner */}
      {evaluatedAlerts.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.06, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${
            isCompact ? 'p-4' : 'p-4 sm:p-5'
          } space-y-3`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {urgentAlertCount > 0 ? (
                <AlertTriangle
                  className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
              ) : (
                <BellRing
                  className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-ink">
                  {urgentAlertCount > 0
                    ? `${urgentAlertCount} Tagihan Perlu Segera Dibayar`
                    : `${upcomingAlertCount} Tagihan Jatuh Tempo Sebentar Lagi`}
                </h2>
                <p className="text-xs text-ink-subtle">
                  {urgentAlertCount > 0 && upcomingAlertCount > 0
                    ? `Juga ada ${upcomingAlertCount} tagihan mendatang dalam jadwal pengingat Anda.`
                    : 'Catat pembayaran langsung dari menu Pengingat agar status bulan ini lunas.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reminders')}
              className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap self-start sm:self-center shrink-0"
            >
              Kelola Pengingat
            </button>
          </div>

          <div className="divide-y divide-line-subtle border-t border-line-subtle">
            {evaluatedAlerts.slice(0, 3).map((item) => (
              <div
                key={item.reminder.id}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">{item.reminder.title}</p>
                  <p className="text-xs text-ink-subtle truncate">
                    {item.reminder.category} ·{' '}
                    <span
                      className={
                        item.state === 'overdue' || item.state === 'due_today'
                          ? 'text-red-600 dark:text-red-400 font-medium'
                          : 'text-amber-600 dark:text-amber-400 font-medium'
                      }
                    >
                      {item.statusLabel}
                    </span>
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-ink shrink-0">
                  {formatRupiah(item.reminder.amount)}
                </span>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Compact mode elevates recent transactions right below KPIs for spreadsheet-first scanning */}
      {isCompact ? (
        <>
          {recentTransactionsBlock}
          {breakdownSection}
        </>
      ) : (
        <>
          {breakdownSection}
          {recentTransactionsBlock}
        </>
      )}
    </div>
  );
}
