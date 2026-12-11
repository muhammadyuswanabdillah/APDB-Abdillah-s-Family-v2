import { motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  BellRing,
  Download,
  FileSpreadsheet,
  Minus,
  Pencil,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
  shiftMonthKey,
} from '../lib/constants';
import { exportLedgerToCsv, exportLedgerToExcel } from '../lib/ledgerExport';
import { calculateFinancialHealth } from '../lib/financialHealth';
import { evaluateReminderForToday } from '../lib/notifications';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  ActiveTab,
  BannerSettings,
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FundingSource,
  LayoutMode,
  SavingsGoal,
  SinkingFundEnvelope,
  TransactionItem,
  TransactionType,
  TransferRecord,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { CashflowBarTrendChart } from './CashflowBarTrendChart';
import { AnimatedPercent } from './DonutPrimitives';
import { ExpenseDonutChart } from './ExpenseDonutChart';
import { MarketplaceQuickGrid } from './MarketplaceMenu';
import { MonthlyExpenseAnalysis } from './MonthlyExpenseAnalysis';
import { SlideshowBanner } from './SlideshowBanner';

interface OverviewViewProps {
  layout: LayoutMode;
  monthKey: string;
  familyName?: string;
  loading: boolean;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  fundingSources: FundingSource[];
  transfers?: TransferRecord[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  goals?: SavingsGoal[];
  debts?: DebtReceivableItem[];
  sinkingFunds?: SinkingFundEnvelope[];
  seeding: boolean;
  bannerSettings: BannerSettings;
  activeNotifCount?: number;
  onSeedSample: () => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenNewSource: () => void;
  onOpenTransfer?: () => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onNavigateLedgerCategory: (category: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenBannerSettings: () => void;
  onOpenImportMarketplace?: () => void;
  onOpenAllMenus?: () => void;
  onOpenMonthlyPdfReport?: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function OverviewView({
  layout,
  monthKey,
  familyName,
  loading,
  transactions,
  monthTransactions,
  fundingSources,
  transfers = [],
  budgets,
  reminders,
  goals = [],
  debts = [],
  sinkingFunds = [],
  seeding,
  bannerSettings,
  activeNotifCount = 0,
  onSeedSample,
  onOpenNewTransaction,
  onOpenNewSource,
  onOpenTransfer,
  onEditTransaction,
  onDeleteTransaction,
  onNavigateLedgerCategory,
  onNavigateTab,
  onOpenBannerSettings,
  onOpenImportMarketplace,
  onOpenAllMenus,
  onOpenMonthlyPdfReport,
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

  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevMonthExpenseTx = transactions.filter(
    (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
  );
  const prevMonthExpenseTotal = prevMonthExpenseTx.reduce((sum, t) => sum + t.amount, 0);

  const currCatTotalsMap = new Map<string, { spent: number; count: number }>();
  monthExpenseTx.forEach((tx) => {
    const entry = currCatTotalsMap.get(tx.category) ?? { spent: 0, count: 0 };
    entry.spent += tx.amount;
    entry.count += 1;
    currCatTotalsMap.set(tx.category, entry);
  });

  const prevCatTotalsMap = new Map<string, number>();
  prevMonthExpenseTx.forEach((tx) => {
    prevCatTotalsMap.set(tx.category, (prevCatTotalsMap.get(tx.category) ?? 0) + tx.amount);
  });

  const comparisonCategoryKeys = Array.from(
    new Set<string>([...currCatTotalsMap.keys(), ...prevCatTotalsMap.keys()]),
  );

  const topComparisonRows = comparisonCategoryKeys
    .map((category) => {
      const curr = currCatTotalsMap.get(category) ?? { spent: 0, count: 0 };
      const prevSpent = prevCatTotalsMap.get(category) ?? 0;
      const diff = curr.spent - prevSpent;
      const changePct = prevSpent > 0 ? (diff / prevSpent) * 100 : null;
      return {
        category,
        currSpent: curr.spent,
        currCount: curr.count,
        prevSpent,
        diff,
        changePct,
        color: EXPENSE_CATEGORY_COLORS[category] || '#0F766E',
      };
    })
    .filter((row) => row.currSpent > 0 || row.prevSpent > 0)
    .sort((a, b) => {
      if (b.currSpent !== a.currSpent) return b.currSpent - a.currSpent;
      return b.prevSpent - a.prevSpent;
    })
    .slice(0, 5);

  const maxComparisonScale = Math.max(
    ...topComparisonRows.flatMap((r) => [r.currSpent, r.prevSpent]),
    1,
  );
  const overallMomExpenseDiff = monthExpenseTotal - prevMonthExpenseTotal;
  const overallMomExpensePct =
    prevMonthExpenseTotal > 0 ? (overallMomExpenseDiff / prevMonthExpenseTotal) * 100 : null;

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

  const healthSummary = calculateFinancialHealth({
    monthKey,
    transactions,
    monthTransactions,
    fundingSources,
    transfers,
    budgets,
    reminders,
    goals,
    debts,
    sinkingFunds,
  });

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
        } border-b border-line flex flex-wrap items-center justify-between gap-3`}
      >
        <div>
          <h2 className="text-base font-semibold text-ink">
            Transaksi Terbaru · {formatMonthLabel(monthKey)}
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {monthTransactions.length > 0 && (
            <>
              <button
                type="button"
                onClick={() =>
                  void exportLedgerToExcel(monthTransactions, {
                    periodLabel: formatMonthLabel(monthKey),
                    filenameSlug: monthKey,
                    familyName,
                  })
                }
                title={`Ekspor arsip buku kas ${formatMonthLabel(monthKey)} ke Excel (.xlsx)`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportLedgerToCsv(monthTransactions, {
                    periodLabel: formatMonthLabel(monthKey),
                    filenameSlug: monthKey,
                    familyName,
                  })
                }
                title={`Ekspor arsip buku kas ${formatMonthLabel(monthKey)} ke CSV (.csv)`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                <span>CSV</span>
              </button>
            </>
          )}
          {onOpenMonthlyPdfReport && (
            <button
              type="button"
              onClick={onOpenMonthlyPdfReport}
              title={`Cetak laporan keuangan ${formatMonthLabel(monthKey)} (PDF + Tanda Tangan)`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>PDF</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0 min-h-[36px] px-2"
          >
            Lihat Semua
          </button>
        </div>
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
          monthLabel={formatMonthLabel(monthKey)}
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
                    <span className="font-mono text-xs tabular-nums text-ink-subtle w-12 text-right">
                      <AnimatedPercent value={item.share} decimals={0} />
                    </span>
                  </div>
                </div>

                <div className="mt-2 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: scaleFactor }}
                    transition={{ duration: 0.56, delay: 0.03 + idx * 0.015, ease: EASE_OUT }}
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

      {/* Marketplace Quick Icon Grid (Mobile & Tablet only) */}
      <MarketplaceQuickGrid
        activeTab="overview"
        activeNotifCount={activeNotifCount}
        hasTransfers={fundingSources.length >= 2}
        onNavigateTab={onNavigateTab}
        onOpenNewTransaction={onOpenNewTransaction}
        onOpenTransfer={onOpenTransfer}
        onOpenImportMarketplace={onOpenImportMarketplace}
        onOpenAllMenus={() => (onOpenAllMenus ? onOpenAllMenus() : onNavigateTab('ledger'))}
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

      {/* Financial Health Score (0-100) */}
      {!isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${
            isCompact ? 'p-4' : 'p-5 sm:p-6'
          } space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono tabular-nums border ${
                  healthSummary.totalScore >= 80
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                    : healthSummary.totalScore >= 65
                      ? 'bg-brand-soft border-brand/25 text-brand-ink'
                      : healthSummary.totalScore >= 45
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                        : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-600 dark:text-red-400'
                }`}
              >
                <span className="text-lg font-bold leading-none">{healthSummary.totalScore}</span>
                <span className="text-[9px] font-medium opacity-75">/100</span>
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-ink">
                    Skor Kesehatan Keuangan
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      healthSummary.totalScore >= 80
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : healthSummary.totalScore >= 65
                          ? 'text-brand-ink'
                          : healthSummary.totalScore >= 45
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{healthSummary.gradeLabel}</span>
                  </span>
                </div>
                <p className="text-xs text-ink-subtle">
                  Penilaian otomatis 5 pilar kas keluarga untuk periode {formatMonthLabel(monthKey)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('goals')}
                className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
              >
                Target & Sinking Fund
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('budgets')}
                className="px-3 py-1.5 min-h-[36px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity"
              >
                Atur Anggaran
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {healthSummary.pillars.map((p) => {
              const pct = Math.round((p.score / p.maxScore) * 100);
              return (
                <div
                  key={p.id}
                  className="bg-surface-hover/60 border border-line-subtle rounded-lg p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ink truncate">{p.label}</span>
                    <span className="font-mono font-semibold tabular-nums text-ink shrink-0">
                      {p.score}/{p.maxScore}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 75
                          ? 'bg-emerald-600'
                          : pct >= 50
                            ? 'bg-brand'
                            : 'bg-amber-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-ink-subtle truncate">{p.statusText}</p>
                </div>
              );
            })}
          </div>

          {healthSummary.tips.length > 0 && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-3.5 py-2.5 text-xs text-ink-muted space-y-1">
              <p className="font-semibold text-ink">Saran Perbaikan Prioritas:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {healthSummary.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </motion.section>
      )}

      {/* Onboarding Empty State */}
      {isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} flex flex-col xl:flex-row xl:items-center justify-between gap-4 xl:gap-6`}
        >
          <div className="space-y-1.5 min-w-0 xl:max-w-md">
            <h2 className="text-base font-semibold text-ink">
              Mulai Catat Keuangan Keluarga Anda
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Tambahkan rekening atau dompet sebagai sumber dana, catat pemasukan pertama, atau muat contoh data keluarga untuk langsung melihat ringkasan kategori rumah tangga.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 xl:flex xl:items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-brand shrink-0" />
              <span>{seeding ? 'Memuat Contoh...' : 'Muat Contoh Data'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onOpenNewSource}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Tambah Sumber Dana</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenNewTransaction('income')}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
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

      {/* Top Categories vs Last Month Comparison Card */}
      {!isBrandNew && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.04, ease: EASE_OUT }}
          className={`bg-surface border border-line rounded-xl ${cardPadding} space-y-4`}
          aria-labelledby="top-category-mom-title"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
                <h2 id="top-category-mom-title" className="text-base font-semibold text-ink">
                  Kategori Teratas vs {formatMonthLabel(prevMonthKey)}
                </h2>
              </div>
              <p className="text-xs text-ink-subtle">
                Perbandingan pos pengeluaran terbesar bulan {formatMonthLabel(monthKey)} terhadap bulan lalu
                {overallMomExpensePct !== null && (
                  <>
                    {' · Total '}
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        overallMomExpenseDiff > 0
                          ? 'text-red-600 dark:text-red-400'
                          : overallMomExpenseDiff < 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-ink'
                      }`}
                    >
                      {overallMomExpenseDiff > 0 ? '+' : ''}
                      {overallMomExpensePct.toFixed(1)}%
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-subtle shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-brand shrink-0" />
                <span>{formatMonthLabel(monthKey)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/55 dark:bg-slate-500/60 shrink-0" />
                <span>{formatMonthLabel(prevMonthKey)}</span>
              </span>
            </div>
          </div>

          {topComparisonRows.length === 0 ? (
            <p className="text-xs sm:text-sm text-ink-subtle py-3">
              Belum ada catatan pengeluaran pada {formatMonthLabel(monthKey)} maupun {formatMonthLabel(prevMonthKey)} untuk dibandingkan.
            </p>
          ) : (
            <div className="divide-y divide-line-subtle">
              {topComparisonRows.map((item) => {
                const currBarWidth =
                  item.currSpent > 0 ? Math.max((item.currSpent / maxComparisonScale) * 100, 3) : 0;
                const prevBarWidth =
                  item.prevSpent > 0 ? Math.max((item.prevSpent / maxComparisonScale) * 100, 3) : 0;
                const isIncrease = item.diff > 0;
                const isDecrease = item.diff < 0;

                return (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onNavigateLedgerCategory(item.category)}
                    className="w-full py-3.5 first:pt-1 last:pb-1 text-left group hover:bg-surface-hover/60 rounded-lg px-2 -mx-2 transition-colors grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center"
                  >
                    {/* Category Label & Count */}
                    <div className="md:col-span-4 flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink group-hover:text-brand-ink transition-colors truncate">
                          {item.category}
                        </p>
                        <p className="text-[11px] text-ink-subtle tabular-nums">
                          {item.currCount > 0
                            ? `${item.currCount} transaksi bulan ini`
                            : 'Tidak ada transaksi bulan ini'}
                        </p>
                      </div>
                    </div>

                    {/* Paired Proportional Bars */}
                    <div className="md:col-span-5 space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${currBarWidth}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                        <span className="w-28 text-right text-xs font-mono font-semibold tabular-nums text-ink shrink-0">
                          {formatRupiah(item.currSpent)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-slate-400/55 dark:bg-slate-500/60 transition-all duration-300"
                            style={{ width: `${prevBarWidth}%` }}
                          />
                        </div>
                        <span className="w-28 text-right text-[11px] font-mono tabular-nums text-ink-subtle shrink-0">
                          {formatRupiah(item.prevSpent)}
                        </span>
                      </div>
                    </div>

                    {/* Delta Percentage & Nominal Change */}
                    <div className="md:col-span-3 flex md:flex-col items-center md:items-end justify-between md:justify-center gap-1 font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          item.changePct === null
                            ? 'text-brand-ink'
                            : isIncrease
                              ? 'text-red-600 dark:text-red-400'
                              : isDecrease
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-ink-muted'
                        }`}
                      >
                        {item.changePct === null ? (
                          'Pos Baru'
                        ) : (
                          <>
                            {isIncrease ? (
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : isDecrease ? (
                              <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            {item.changePct > 0 ? '+' : ''}
                            {item.changePct.toFixed(1)}%
                          </>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-subtle">
                        {item.diff > 0 ? '+' : ''}
                        {formatRupiah(item.diff)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      )}

      {/* Monthly Household Expense Percentage Analysis Summary */}
      <MonthlyExpenseAnalysis
        monthKey={monthKey}
        transactions={transactions}
        monthTransactions={monthTransactions}
        budgets={budgets}
        isCompact={isCompact}
        onNavigateLedgerCategory={onNavigateLedgerCategory}
        onNavigateTab={onNavigateTab}
        onOpenNewTransaction={onOpenNewTransaction}
        onEditTransaction={onEditTransaction}
      />

      {/* Animated 6-Month Income vs Expense Trend Comparison Bar Chart */}
      {!isBrandNew && (
        <CashflowBarTrendChart
          monthKey={monthKey}
          transactions={transactions}
          rangeMonths={6}
          isCompact={isCompact}
          onOpenReports={() => onNavigateTab('reports')}
          onOpenNewTransaction={onOpenNewTransaction}
        />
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
