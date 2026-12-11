import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Filter,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_COLORS,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  shiftMonthKey,
} from '../lib/constants';
import {
  ActiveTab,
  CategoryBudget,
  TransactionItem,
  TransactionType,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import {
  AnimatedDonutArc,
  AnimatedPercent,
  formatPercentId as formatPercent,
} from './DonutPrimitives';

type AnalysisTab = 'groups' | 'categories' | 'members';
type GroupFilterId = 'all' | 'essentials' | 'housing' | 'transport' | 'family';
type SubSortBy = 'amount' | 'date';

interface MonthlyExpenseAnalysisProps {
  monthKey: string;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  budgets: CategoryBudget[];
  isCompact: boolean;
  onNavigateLedgerCategory: (category: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onEditTransaction?: (tx: TransactionItem) => void;
}

interface HouseholdGroupDef {
  id: Exclude<GroupFilterId, 'all'>;
  label: string;
  shortLabel: string;
  subtitle: string;
  color: string;
  categories: string[];
}

const HOUSEHOLD_GROUPS: HouseholdGroupDef[] = [
  {
    id: 'essentials',
    label: 'Kebutuhan Pokok & Harian',
    shortLabel: 'Pokok',
    subtitle: 'Keperluan Rumah Tangga',
    color: '#0F766E',
    categories: ['Keperluan Rumah Tangga'],
  },
  {
    id: 'housing',
    label: 'Hunian, Cicilan & Utilitas',
    shortLabel: 'Hunian',
    subtitle: 'Angsuran Rumah, Listrik, Internet',
    color: '#4F46E5',
    categories: ['Angsuran Rumah', 'Listrik', 'Tagihan Internet'],
  },
  {
    id: 'transport',
    label: 'Transportasi & Komuter',
    shortLabel: 'Transport',
    subtitle: 'BBM, Tiket Kereta, Parkir Stasiun',
    color: '#0284C7',
    categories: ['BBM', 'Tiket Kereta', 'Parkir Stasiun'],
  },
  {
    id: 'family',
    label: 'Keluarga, Liburan & Lainnya',
    shortLabel: 'Keluarga',
    subtitle: 'Kasih Orang Tua, Dana Liburan & pos lain',
    color: '#D97706',
    categories: ['Kasih Orang Tua', 'Dana Liburan'],
  },
];

const EXPLICIT_FIRST_THREE = new Set(
  HOUSEHOLD_GROUPS.slice(0, 3).flatMap((g) => g.categories),
);

const FALLBACK_CATEGORY_COLORS = [
  '#059669',
  '#D97706',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#0891B2',
];
const MEMBER_COLORS = ['#0F766E', '#0284C7', '#4F46E5', '#D97706', '#64748B'];
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function matchesGroupFilter(category: string, groupId: GroupFilterId): boolean {
  if (groupId === 'all') return true;
  if (groupId === 'family') return !EXPLICIT_FIRST_THREE.has(category);
  const group = HOUSEHOLD_GROUPS.find((g) => g.id === groupId);
  return group ? group.categories.includes(category) : true;
}

function formatSignedPercent(value: number): string {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatPercent(value, 1)}`;
}

function getDeterministicCategoryColor(category: string, orderedCategories: string[]): string {
  if (EXPENSE_CATEGORY_COLORS[category]) return EXPENSE_CATEGORY_COLORS[category];
  const idx = Math.max(0, orderedCategories.indexOf(category));
  return FALLBACK_CATEGORY_COLORS[idx % FALLBACK_CATEGORY_COLORS.length];
}

export function MonthlyExpenseAnalysis({
  monthKey,
  transactions,
  monthTransactions,
  budgets,
  isCompact,
  onNavigateLedgerCategory,
  onNavigateTab,
  onOpenNewTransaction,
  onEditTransaction,
}: MonthlyExpenseAnalysisProps) {
  const [activeView, setActiveView] = useState<AnalysisTab>('groups');
  const [donutGroupFilter, setDonutGroupFilter] = useState<GroupFilterId>('all');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [subMemberFilter, setSubMemberFilter] = useState<string>('all');
  const [subCatBreakdownFilter, setSubCatBreakdownFilter] = useState<string>('all');
  const [subTagFilter, setSubTagFilter] = useState<string>('all');
  const [subSearchQuery, setSubSearchQuery] = useState('');
  const [subSortBy, setSubSortBy] = useState<SubSortBy>('amount');

  const prevMonthKey = useMemo(() => shiftMonthKey(monthKey, -1), [monthKey]);

  const analysis = useMemo(() => {
    const monthIncomeTx = monthTransactions.filter((t) => t.type === 'income');
    const monthExpenseTx = monthTransactions.filter((t) => t.type === 'expense');
    const prevMonthExpenseTx = transactions.filter(
      (t) => t.type === 'expense' && t.transactionDate.startsWith(prevMonthKey),
    );

    const monthIncomeTotal = monthIncomeTx.reduce((sum, t) => sum + t.amount, 0);
    const monthExpenseTotal = monthExpenseTx.reduce((sum, t) => sum + t.amount, 0);
    const prevMonthExpenseTotal = prevMonthExpenseTx.reduce((sum, t) => sum + t.amount, 0);

    const expenseToIncomePct =
      monthIncomeTotal > 0 ? (monthExpenseTotal / monthIncomeTotal) * 100 : null;
    const savingRatePct =
      expenseToIncomePct !== null ? 100 - expenseToIncomePct : null;

    const momDiff = monthExpenseTotal - prevMonthExpenseTotal;
    const momChangePct =
      prevMonthExpenseTotal > 0 ? (momDiff / prevMonthExpenseTotal) * 100 : null;

    const budgetMap = new Map<string, number>();
    budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

    const currCatMap = new Map<string, { spent: number; count: number }>();
    monthExpenseTx.forEach((tx) => {
      const curr = currCatMap.get(tx.category) ?? { spent: 0, count: 0 };
      curr.spent += tx.amount;
      curr.count += 1;
      currCatMap.set(tx.category, curr);
    });

    const prevCatMap = new Map<string, number>();
    prevMonthExpenseTx.forEach((tx) => {
      prevCatMap.set(tx.category, (prevCatMap.get(tx.category) ?? 0) + tx.amount);
    });

    const allCategoryOrder = Array.from(
      new Set<string>([
        ...EXPENSE_CATEGORIES,
        ...Array.from(
          new Set(
            transactions
              .filter((t) => t.type === 'expense')
              .map((t) => t.category),
          ),
        ).sort(),
      ]),
    );

    const categoryRows = Array.from(currCatMap.entries())
      .map(([category, info]) => {
        const prevSpent = prevCatMap.get(category) ?? 0;
        const shareOfExpense =
          monthExpenseTotal > 0 ? (info.spent / monthExpenseTotal) * 100 : 0;
        const shareOfIncome =
          monthIncomeTotal > 0 ? (info.spent / monthIncomeTotal) * 100 : null;
        const momCategoryPct =
          prevSpent > 0 ? ((info.spent - prevSpent) / prevSpent) * 100 : null;
        const limit = budgetMap.get(category) ?? 0;
        const budgetUsedPct = limit > 0 ? (info.spent / limit) * 100 : null;
        return {
          category,
          spent: info.spent,
          count: info.count,
          prevSpent,
          shareOfExpense,
          shareOfIncome,
          momCategoryPct,
          limit,
          budgetUsedPct,
          color: getDeterministicCategoryColor(category, allCategoryOrder),
        };
      })
      .sort((a, b) => b.spent - a.spent);

    const topCategory = categoryRows[0] ?? null;

    const groupRows = HOUSEHOLD_GROUPS.map((group) => {
      const matchingCurr = monthExpenseTx.filter((tx) =>
        matchesGroupFilter(tx.category, group.id),
      );
      const matchingPrev = prevMonthExpenseTx.filter((tx) =>
        matchesGroupFilter(tx.category, group.id),
      );

      const spent = matchingCurr.reduce((sum, tx) => sum + tx.amount, 0);
      const prevSpent = matchingPrev.reduce((sum, tx) => sum + tx.amount, 0);
      const shareOfExpense = monthExpenseTotal > 0 ? (spent / monthExpenseTotal) * 100 : 0;
      const shareOfIncome = monthIncomeTotal > 0 ? (spent / monthIncomeTotal) * 100 : null;
      const momGroupPct = prevSpent > 0 ? ((spent - prevSpent) / prevSpent) * 100 : null;

      return {
        ...group,
        spent,
        prevSpent,
        count: matchingCurr.length,
        shareOfExpense,
        shareOfIncome,
        momGroupPct,
      };
    });

    const memberMap = new Map<string, { spent: number; count: number }>();
    monthExpenseTx.forEach((tx) => {
      const name = tx.memberName?.trim() || 'Bersama';
      const curr = memberMap.get(name) ?? { spent: 0, count: 0 };
      curr.spent += tx.amount;
      curr.count += 1;
      memberMap.set(name, curr);
    });

    const memberRows = Array.from(memberMap.entries())
      .map(([memberName, info], index) => ({
        memberName,
        spent: info.spent,
        count: info.count,
        shareOfExpense: monthExpenseTotal > 0 ? (info.spent / monthExpenseTotal) * 100 : 0,
        shareOfIncome: monthIncomeTotal > 0 ? (info.spent / monthIncomeTotal) * 100 : null,
        color: MEMBER_COLORS[index % MEMBER_COLORS.length],
      }))
      .sort((a, b) => b.spent - a.spent);

    return {
      monthExpenseTx,
      monthIncomeTotal,
      monthExpenseTotal,
      prevMonthExpenseTotal,
      expenseToIncomePct,
      savingRatePct,
      momDiff,
      momChangePct,
      allCategoryOrder,
      categoryRows,
      topCategory,
      groupRows,
      memberRows,
    };
  }, [budgets, monthTransactions, prevMonthKey, transactions]);

  const activeGroupMeta = useMemo(
    () => HOUSEHOLD_GROUPS.find((g) => g.id === donutGroupFilter) ?? null,
    [donutGroupFilter],
  );

  // Scoped categories & total for the active donut group filter
  const scopedCategoryRows = useMemo(() => {
    const filtered = analysis.categoryRows.filter((row) =>
      matchesGroupFilter(row.category, donutGroupFilter),
    );
    const scopedTotal = filtered.reduce((sum, r) => sum + r.spent, 0);
    return filtered.map((row) => ({
      ...row,
      shareInScope: scopedTotal > 0 ? (row.spent / scopedTotal) * 100 : 0,
    }));
  }, [analysis.categoryRows, donutGroupFilter]);

  const scopedExpenseTotal = useMemo(
    () => scopedCategoryRows.reduce((sum, r) => sum + r.spent, 0),
    [scopedCategoryRows],
  );
  const scopedShareOfMonth =
    analysis.monthExpenseTotal > 0
      ? (scopedExpenseTotal / analysis.monthExpenseTotal) * 100
      : 0;

  // Interactive SVG Donut Geometry
  const donutSize = 216;
  const donutStroke = 26;
  const donutRadius = (donutSize - donutStroke) / 2;
  const donutCircumference = 2 * Math.PI * donutRadius;

  // Keep a stable ordered circle list so switching months or filters smoothly morphs arc lengths & offsets
  const donutRingSegments = useMemo(() => {
    const rowByCat = new Map(scopedCategoryRows.map((r) => [r.category, r]));
    const activeCount = scopedCategoryRows.filter((r) => r.spent > 0).length;
    let cumulativeFraction = 0;

    return analysis.allCategoryOrder.map((category) => {
      const row = rowByCat.get(category);
      const spent = row?.spent ?? 0;
      const shareOfExpense = row?.shareOfExpense ?? 0;
      const shareInScope = row?.shareInScope ?? 0;
      const shareOfIncome = row?.shareOfIncome ?? null;
      const count = row?.count ?? 0;
      const color =
        row?.color ?? getDeterministicCategoryColor(category, analysis.allCategoryOrder);

      const fraction =
        scopedExpenseTotal > 0 && spent > 0 ? spent / scopedExpenseTotal : 0;
      const gapFraction =
        activeCount > 1 && spent > 0 ? Math.min(0.006, fraction * 0.25) : 0;
      const visibleLength =
        spent > 0
          ? Math.max((fraction - gapFraction) * donutCircumference, 2.5)
          : 0;
      const strokeDashoffset = -cumulativeFraction * donutCircumference;
      cumulativeFraction += fraction;

      return {
        category,
        spent,
        count,
        shareOfExpense,
        shareInScope,
        shareOfIncome,
        color,
        visibleLength,
        strokeDashoffset,
      };
    });
  }, [
    analysis.allCategoryOrder,
    donutCircumference,
    scopedCategoryRows,
    scopedExpenseTotal,
  ]);

  const donutLegendSegments = useMemo(
    () => scopedCategoryRows.filter((r) => r.spent > 0),
    [scopedCategoryRows],
  );

  const rawActiveCategoryKey = hoveredCategory ?? selectedCategory;
  const activeDonutItem = useMemo(
    () => donutLegendSegments.find((s) => s.category === rawActiveCategoryKey) ?? null,
    [donutLegendSegments, rawActiveCategoryKey],
  );
  const activeCategoryKey = activeDonutItem?.category ?? null;
  const pinnedCategoryItem = useMemo(
    () => donutLegendSegments.find((s) => s.category === selectedCategory) ?? null,
    [donutLegendSegments, selectedCategory],
  );

  // Filtered sub-category transaction details when a category is selected on the donut
  const pinnedCategoryDetails = useMemo(() => {
    if (!pinnedCategoryItem) return null;

    const allInCat = analysis.monthExpenseTx.filter(
      (tx) => tx.category === pinnedCategoryItem.category,
    );

    const memberBreakMap = new Map<string, { spent: number; count: number }>();
    const customSubMap = new Map<string, { spent: number; count: number }>();
    const tagBreakMap = new Map<string, { spent: number; count: number }>();

    allInCat.forEach((tx) => {
      const m = tx.memberName?.trim() || 'Bersama';
      const cur = memberBreakMap.get(m) ?? { spent: 0, count: 0 };
      cur.spent += tx.amount;
      cur.count += 1;
      memberBreakMap.set(m, cur);

      const subLabel = tx.subCategory?.trim() || 'Umum / Tanpa Sub-Kategori';
      const subCur = customSubMap.get(subLabel) ?? { spent: 0, count: 0 };
      subCur.spent += tx.amount;
      subCur.count += 1;
      customSubMap.set(subLabel, subCur);

      if (Array.isArray(tx.tags)) {
        tx.tags.forEach((tag) => {
          const clean = tag.trim();
          if (!clean) return;
          const tCur = tagBreakMap.get(clean) ?? { spent: 0, count: 0 };
          tCur.spent += tx.amount;
          tCur.count += 1;
          tagBreakMap.set(clean, tCur);
        });
      }
    });

    const memberSplits = Array.from(memberBreakMap.entries())
      .map(([name, info]) => ({
        name,
        spent: info.spent,
        count: info.count,
        share: pinnedCategoryItem.spent > 0 ? (info.spent / pinnedCategoryItem.spent) * 100 : 0,
      }))
      .sort((a, b) => b.spent - a.spent);

    const customSubSplits = Array.from(customSubMap.entries())
      .map(([name, info]) => ({
        name,
        spent: info.spent,
        count: info.count,
        share: pinnedCategoryItem.spent > 0 ? (info.spent / pinnedCategoryItem.spent) * 100 : 0,
      }))
      .sort((a, b) => b.spent - a.spent);

    const tagSplits = Array.from(tagBreakMap.entries())
      .map(([tag, info]) => ({
        tag,
        spent: info.spent,
        count: info.count,
      }))
      .sort((a, b) => b.spent - a.spent);

    const hasNamedSubCategories = customSubSplits.some(
      (s) => s.name !== 'Umum / Tanpa Sub-Kategori',
    );

    const normalizedQuery = subSearchQuery.trim().toLowerCase();
    const filteredItems = allInCat
      .filter((tx) => {
        if (subMemberFilter !== 'all') {
          const m = tx.memberName?.trim() || 'Bersama';
          if (m !== subMemberFilter) return false;
        }
        if (subCatBreakdownFilter !== 'all') {
          const subLabel = tx.subCategory?.trim() || 'Umum / Tanpa Sub-Kategori';
          if (subLabel !== subCatBreakdownFilter) return false;
        }
        if (subTagFilter !== 'all') {
          if (!(tx.tags || []).includes(subTagFilter)) return false;
        }
        if (normalizedQuery) {
          const tagText = Array.isArray(tx.tags) ? tx.tags.map((t) => `#${t}`).join(' ') : '';
          const hay =
            `${tx.description} ${tx.subCategory || ''} ${tagText} ${tx.fundingSourceName} ${tx.memberName}`.toLowerCase();
          if (!hay.includes(normalizedQuery)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        subSortBy === 'amount'
          ? b.amount - a.amount
          : b.transactionDate.localeCompare(a.transactionDate),
      );

    return {
      totalCount: allInCat.length,
      memberSplits,
      customSubSplits,
      hasNamedSubCategories,
      tagSplits,
      filteredItems,
    };
  }, [
    analysis.monthExpenseTx,
    pinnedCategoryItem,
    subMemberFilter,
    subCatBreakdownFilter,
    subTagFilter,
    subSearchQuery,
    subSortBy,
  ]);

  const handleSelectGroupFilter = (nextGroup: GroupFilterId) => {
    setDonutGroupFilter(nextGroup);
    setHoveredCategory(null);
    if (selectedCategory && !matchesGroupFilter(selectedCategory, nextGroup)) {
      setSelectedCategory(null);
      setSubMemberFilter('all');
      setSubCatBreakdownFilter('all');
      setSubTagFilter('all');
      setSubSearchQuery('');
    }
  };

  const handleToggleSelectCategory = (category: string) => {
    setSelectedCategory((prev) => {
      const next = prev === category ? null : category;
      setSubMemberFilter('all');
      setSubCatBreakdownFilter('all');
      setSubTagFilter('all');
      setSubSearchQuery('');
      return next;
    });
  };

  const handleResetAllFilters = () => {
    setDonutGroupFilter('all');
    setSelectedCategory(null);
    setHoveredCategory(null);
    setSubMemberFilter('all');
    setSubCatBreakdownFilter('all');
    setSubTagFilter('all');
    setSubSearchQuery('');
  };

  const hasAnyDonutFilter = donutGroupFilter !== 'all' || pinnedCategoryItem !== null;
  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';

  const ratioStatus = useMemo(() => {
    const pct = analysis.expenseToIncomePct;
    const save = analysis.savingRatePct;
    if (pct === null || save === null) {
      return {
        label: 'Belum ada pemasukan tercatat',
        tone: 'text-ink-subtle',
      };
    }
    if (pct <= 50) {
      return {
        label: `Sangat sehat · Tersisa ${formatPercent(save, 1)} pemasukan`,
        tone: 'text-emerald-700 dark:text-emerald-400',
      };
    }
    if (pct <= 75) {
      return {
        label: `Terkendali · Tersisa ${formatPercent(save, 1)} pemasukan`,
        tone: 'text-brand-ink',
      };
    }
    if (pct <= 100) {
      return {
        label: `Mendekati batas · Sisa ${formatPercent(save, 1)} pemasukan`,
        tone: 'text-amber-600 dark:text-amber-400',
      };
    }
    return {
      label: `Defisit · Melampaui pemasukan ${formatPercent(pct - 100, 1)}`,
      tone: 'text-red-600 dark:text-red-400',
    };
  }, [analysis.expenseToIncomePct, analysis.savingRatePct]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: 0.05, ease: EASE_OUT }}
      className={`bg-surface border border-line rounded-xl ${cardPadding} space-y-5`}
      aria-labelledby="monthly-expense-analysis-title"
    >
      {/* Header + Segmented View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="min-w-0">
          <h2 id="monthly-expense-analysis-title" className="text-base font-semibold text-ink">
            Analisis Persentase Pengeluaran Bulanan
          </h2>
          <p className="text-xs text-ink-subtle mt-0.5 flex flex-wrap items-center gap-1">
            <AnimatePresence mode="wait">
              <motion.span
                key={monthKey}
                initial={{ opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="font-medium text-ink-muted"
              >
                {formatMonthLabel(monthKey)}
              </motion.span>
            </AnimatePresence>
            <span>· Saring kelompok atau ketuk segmen donat untuk melihat rincian sub-kategori</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className="inline-flex items-center p-1 bg-surface-muted rounded-lg"
            role="tablist"
            aria-label="Mode analisis persentase pengeluaran"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'groups'}
              onClick={() => {
                setSelectedCategory(null);
                setActiveView('groups');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                activeView === 'groups' && !pinnedCategoryItem
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Kelompok Pos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'categories'}
              onClick={() => {
                setSelectedCategory(null);
                setActiveView('categories');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                activeView === 'categories' && !pinnedCategoryItem
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Per Kategori
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'members'}
              onClick={() => {
                setSelectedCategory(null);
                setActiveView('members');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[34px] ${
                activeView === 'members' && !pinnedCategoryItem
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Per Anggota
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[36px] px-2"
          >
            Buka Laporan
          </button>
        </div>
      </div>

      {analysis.monthExpenseTotal === 0 ? (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm text-ink-subtle max-w-lg mx-auto">
            Belum ada catatan pengeluaran pada {formatMonthLabel(monthKey)} untuk divisualisasikan pada diagram donat dan disaring sub-kategorinya.
          </p>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('expense')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      ) : (
        <>
          {/* 3-Column Executive Percentage Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-0 md:divide-x divide-line-subtle pb-4 border-b border-line-subtle">
            <div className="space-y-1 md:pr-6">
              <p className="text-xs font-medium text-ink-subtle">
                Rasio Pengeluaran / Pemasukan
              </p>
              <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-ink">
                {analysis.expenseToIncomePct !== null ? (
                  <AnimatedPercent value={analysis.expenseToIncomePct} decimals={1} />
                ) : (
                  '—'
                )}
              </p>
              <p className={`text-xs font-medium ${ratioStatus.tone}`}>{ratioStatus.label}</p>
            </div>

            <div className="space-y-1 md:px-6 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle">
              <p className="text-xs font-medium text-ink-subtle">
                Perubahan vs {formatMonthLabel(prevMonthKey)}
              </p>
              <div className="flex items-baseline gap-2">
                <span
                  className={`inline-flex items-center gap-1 text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                    analysis.momChangePct === null
                      ? 'text-ink'
                      : analysis.momChangePct > 0
                        ? 'text-red-600 dark:text-red-400'
                        : analysis.momChangePct < 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-ink'
                  }`}
                >
                  {analysis.momChangePct !== null ? (
                    <>
                      {analysis.momChangePct > 0 ? (
                        <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : analysis.momChangePct < 0 ? (
                        <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Minus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      {formatSignedPercent(analysis.momChangePct)}
                    </>
                  ) : (
                    'Baru'
                  )}
                </span>
              </div>
              <p className="text-xs text-ink-subtle tabular-nums">
                {analysis.prevMonthExpenseTotal > 0
                  ? `Bulan lalu ${formatRupiah(analysis.prevMonthExpenseTotal)} · Selisih ${analysis.momDiff >= 0 ? '+' : ''}${formatRupiah(analysis.momDiff)}`
                  : 'Belum ada pengeluaran pada bulan sebelumnya'}
              </p>
            </div>

            <div className="space-y-1 md:pl-6 pt-3 md:pt-0 border-t md:border-t-0 border-line-subtle">
              <p className="text-xs font-medium text-ink-subtle">
                Pos Pengeluaran Terbesar
              </p>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-base sm:text-lg font-bold text-ink truncate">
                  {analysis.topCategory ? analysis.topCategory.category : '—'}
                </p>
                {analysis.topCategory && (
                  <AnimatedPercent
                    value={analysis.topCategory.shareOfExpense}
                    decimals={1}
                    className="text-lg sm:text-xl font-bold font-mono text-brand-ink shrink-0"
                  />
                )}
              </div>
              <p className="text-xs text-ink-subtle tabular-nums">
                {analysis.topCategory
                  ? `${formatRupiah(analysis.topCategory.spent)} · ${analysis.topCategory.count} transaksi bulan ini`
                  : 'Belum ada pos dominan'}
              </p>
            </div>
          </div>

          {/* 2-Column Interactive Filterable Donut + Filtered Sub-Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-0 lg:divide-x divide-line-subtle items-start">
            {/* Left: Interactive Donut Chart + Group Filter Bar */}
            <div className="lg:col-span-5 lg:pr-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Proporsi & Filter Donat
                  </h3>
                  <p className="text-xs text-ink-subtle">
                    Pilih kelompok atau ketuk segmen untuk menyaring rincian
                  </p>
                </div>
                {hasAnyDonutFilter && (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[32px]"
                  >
                    <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Interactive Group Filter Bar on the Donut */}
              <div
                className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto no-scrollbar"
                role="group"
                aria-label="Filter kelompok pengeluaran pada diagram donat"
              >
                <button
                  type="button"
                  onClick={() => handleSelectGroupFilter('all')}
                  aria-pressed={donutGroupFilter === 'all'}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                    donutGroupFilter === 'all'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Semua
                </button>
                {HOUSEHOLD_GROUPS.map((group) => {
                  const active = donutGroupFilter === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => handleSelectGroupFilter(group.id)}
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                        active
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {group.shortLabel}
                    </button>
                  );
                })}
              </div>

              {scopedExpenseTotal === 0 ? (
                <div className="py-8 px-4 text-center space-y-3 border border-dashed border-line rounded-xl">
                  <p className="text-xs text-ink-subtle">
                    Tidak ada pengeluaran pada kelompok{' '}
                    <span className="font-semibold text-ink">
                      {activeGroupMeta?.label ?? 'terpilih'}
                    </span>{' '}
                    di bulan {formatMonthLabel(monthKey)}.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectGroupFilter('all')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 transition-opacity"
                  >
                    Tampilkan Semua Kategori
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <div className="relative w-[216px] h-[216px] shrink-0 flex items-center justify-center">
                    <svg
                      width={donutSize}
                      height={donutSize}
                      viewBox={`0 0 ${donutSize} ${donutSize}`}
                      className="-rotate-90"
                      role="img"
                      aria-label="Diagram donat interaktif proporsi kategori pengeluaran rumah tangga bulanan"
                    >
                      <circle
                        cx={donutSize / 2}
                        cy={donutSize / 2}
                        r={donutRadius}
                        fill="none"
                        className="stroke-surface-muted"
                        strokeWidth={donutStroke}
                      />
                      {donutRingSegments.map((seg) => {
                        const isZero = seg.spent <= 0;
                        const isActive = !isZero && activeCategoryKey === seg.category;
                        const isDimmed = !isZero && Boolean(activeCategoryKey) && !isActive;
                        return (
                          <AnimatedDonutArc
                            key={seg.category}
                            cx={donutSize / 2}
                            cy={donutSize / 2}
                            r={donutRadius}
                            circumference={donutCircumference}
                            visibleLength={seg.visibleLength}
                            strokeDashoffset={seg.strokeDashoffset}
                            color={seg.color}
                            strokeWidth={isActive ? donutStroke + 5 : donutStroke}
                            opacity={isZero ? 0 : isDimmed ? 0.3 : 1}
                            isZero={isZero}
                            tabIndex={isZero ? -1 : 0}
                            role={isZero ? undefined : 'button'}
                            ariaLabel={
                              isZero
                                ? undefined
                                : `${seg.category}: ${formatPercent(seg.shareInScope, 1)} (${formatRupiah(seg.spent)})`
                            }
                            ariaPressed={isZero ? undefined : selectedCategory === seg.category}
                            onMouseEnter={() => !isZero && setHoveredCategory(seg.category)}
                            onMouseLeave={() => setHoveredCategory(null)}
                            onFocus={() => !isZero && setHoveredCategory(seg.category)}
                            onBlur={() => setHoveredCategory(null)}
                            onClick={() => !isZero && handleToggleSelectCategory(seg.category)}
                            onKeyDown={(e) => {
                              if (!isZero && (e.key === 'Enter' || e.key === ' ')) {
                                e.preventDefault();
                                handleToggleSelectCategory(seg.category);
                              }
                            }}
                          />
                        );
                      })}
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-7 pointer-events-none">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={
                            activeDonutItem
                              ? activeDonutItem.category
                              : activeGroupMeta
                                ? activeGroupMeta.shortLabel
                                : `total-${monthKey}`
                          }
                          initial={{ opacity: 0, y: 2 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -2 }}
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="text-[11px] font-medium text-ink-subtle leading-tight line-clamp-2 max-w-[124px]"
                        >
                          {activeDonutItem
                            ? activeDonutItem.category
                            : activeGroupMeta
                              ? `Kelompok ${activeGroupMeta.shortLabel}`
                              : 'Total Keluar'}
                        </motion.span>
                      </AnimatePresence>
                      <span className="text-sm font-bold font-mono tabular-nums text-ink mt-1">
                        <AnimatedRupiah
                          value={activeDonutItem ? activeDonutItem.spent : scopedExpenseTotal}
                        />
                      </span>
                      <span className="text-xs font-mono font-semibold tabular-nums text-brand-ink mt-0.5">
                        {activeDonutItem ? (
                          <AnimatedPercent value={activeDonutItem.shareInScope} decimals={1} />
                        ) : activeGroupMeta ? (
                          <>
                            <AnimatedPercent value={scopedShareOfMonth} decimals={1} /> dr total
                          </>
                        ) : (
                          `${donutLegendSegments.length} sub-kategori`
                        )}
                      </span>
                      {activeDonutItem ? (
                        <span className="text-[10px] text-ink-subtle tabular-nums mt-0.5">
                          {donutGroupFilter !== 'all'
                            ? `${formatPercent(activeDonutItem.shareOfExpense, 1)} total keluar`
                            : activeDonutItem.shareOfIncome !== null
                              ? `${formatPercent(activeDonutItem.shareOfIncome, 1)} pemasukan`
                              : `${activeDonutItem.count} transaksi`}
                        </span>
                      ) : activeGroupMeta ? (
                        <span className="text-[10px] text-ink-subtle tabular-nums mt-0.5">
                          {donutLegendSegments.length} sub-kategori
                        </span>
                      ) : (
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={monthKey}
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -2 }}
                            transition={{ duration: 0.18, ease: EASE_OUT }}
                            className="text-[10px] text-ink-subtle mt-0.5 truncate max-w-[116px]"
                          >
                            {formatMonthLabel(monthKey)}
                          </motion.span>
                        </AnimatePresence>
                      )}
                    </div>
                  </div>

                  {/* Complete Interactive Sub-Category Legend (Click to Filter Rincian) */}
                  <LayoutGroup id="analysis-donut-legend">
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-1 pt-2 border-t border-line-subtle">
                      {donutLegendSegments.map((seg) => {
                        const isActive = activeCategoryKey === seg.category;
                        const isPinned = selectedCategory === seg.category;
                        return (
                          <motion.button
                            layout
                            key={seg.category}
                            type="button"
                            transition={{ layout: { duration: 0.38, ease: EASE_OUT } }}
                            onMouseEnter={() => setHoveredCategory(seg.category)}
                            onMouseLeave={() => setHoveredCategory(null)}
                            onClick={() => handleToggleSelectCategory(seg.category)}
                            aria-pressed={isPinned}
                            className={`flex items-center justify-between gap-2 px-2 py-1.5 min-h-[36px] rounded-lg text-left transition-colors ${
                              isPinned
                                ? 'bg-brand-soft text-brand-ink'
                                : isActive
                                  ? 'bg-surface-muted'
                                  : 'hover:bg-surface-hover'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: seg.color }}
                                aria-hidden="true"
                              />
                              <span
                                className={`text-xs truncate ${
                                  isPinned
                                    ? 'font-semibold text-brand-ink'
                                    : isActive
                                      ? 'font-semibold text-ink'
                                      : 'font-medium text-ink-muted'
                                }`}
                              >
                                {seg.category}
                              </span>
                            </span>
                            <AnimatedPercent
                              value={seg.shareInScope}
                              decimals={1}
                              className="text-xs font-mono text-ink-subtle shrink-0"
                            />
                          </motion.button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>
              )}
            </div>

            {/* Right: Filtered Sub-Category Rincian OR Scoped Breakdown */}
            <div className="lg:col-span-7 lg:pl-6 space-y-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-line-subtle">
              {pinnedCategoryItem && pinnedCategoryDetails ? (
                /* Filtered Sub-Category Drilldown View */
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-line-subtle">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <Filter className="w-3.5 h-3.5 text-brand-ink shrink-0" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-ink truncate">
                          Rincian Sub-Kategori: {pinnedCategoryItem.category}
                        </h3>
                      </div>
                      <p className="text-xs text-ink-subtle tabular-nums">
                        {pinnedCategoryDetails.totalCount} transaksi ·{' '}
                        <span className="font-mono font-semibold text-ink">
                          {formatRupiah(pinnedCategoryItem.spent)}
                        </span>{' '}
                        · {formatPercent(pinnedCategoryItem.shareOfExpense, 1)} dari total bulan ini
                        {pinnedCategoryItem.budgetUsedPct !== null
                          ? ` · Terpakai ${formatPercent(pinnedCategoryItem.budgetUsedPct, 0)} anggaran`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSelectCategory(pinnedCategoryItem.category)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-ink-muted bg-surface-muted hover:text-ink rounded-lg transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Semua Pos</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateLedgerCategory(pinnedCategoryItem.category)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink hover:underline whitespace-nowrap"
                      >
                        <span>Buku Kas</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Secondary Member Filter + Search/Sort Controls inside Sub-Category */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    {pinnedCategoryDetails.memberSplits.length > 1 ? (
                      <div
                        className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto no-scrollbar"
                        role="group"
                        aria-label="Filter anggota pada sub-kategori"
                      >
                        <button
                          type="button"
                          onClick={() => setSubMemberFilter('all')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[30px] ${
                            subMemberFilter === 'all'
                              ? 'bg-surface text-ink shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Semua ({pinnedCategoryDetails.totalCount})
                        </button>
                        {pinnedCategoryDetails.memberSplits.map((m) => (
                          <button
                            key={m.name}
                            type="button"
                            onClick={() => setSubMemberFilter(m.name)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap min-h-[30px] tabular-nums ${
                              subMemberFilter === m.name
                                ? 'bg-surface text-ink shadow-xs'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {m.name} · {formatPercent(m.share, 0)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-ink-subtle tabular-nums">
                        {pinnedCategoryDetails.memberSplits[0]
                          ? `Dicatat oleh ${pinnedCategoryDetails.memberSplits[0].name}`
                          : ''}
                      </p>
                    )}

                    <div className="flex items-center gap-2 shrink-0">
                      {pinnedCategoryDetails.totalCount > 2 && (
                        <div className="relative flex-1 sm:w-44">
                          <Search
                            className="w-3.5 h-3.5 text-ink-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="search"
                            value={subSearchQuery}
                            onChange={(e) => setSubSearchQuery(e.target.value)}
                            placeholder="Cari rincian..."
                            aria-label="Cari rincian dalam sub-kategori"
                            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-surface-hover border border-line rounded-lg text-ink placeholder:text-ink-subtle focus:outline-none focus:border-brand min-h-[34px]"
                          />
                        </div>
                      )}
                      <div className="inline-flex items-center p-0.5 bg-surface-muted rounded-lg">
                        <button
                          type="button"
                          onClick={() => setSubSortBy('amount')}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap min-h-[30px] ${
                            subSortBy === 'amount'
                              ? 'bg-surface text-ink shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Terbesar
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubSortBy('date')}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap min-h-[30px] ${
                            subSortBy === 'date'
                              ? 'bg-surface text-ink shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          Terbaru
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Custom Sub-Category & #Tag Filter Strip when available */}
                  {(pinnedCategoryDetails.hasNamedSubCategories ||
                    pinnedCategoryDetails.tagSplits.length > 0) && (
                    <div className="space-y-2">
                      {pinnedCategoryDetails.hasNamedSubCategories && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                          <button
                            type="button"
                            onClick={() => setSubCatBreakdownFilter('all')}
                            className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[30px] ${
                              subCatBreakdownFilter === 'all'
                                ? 'bg-brand-soft border-brand text-brand-ink'
                                : 'bg-surface border-line text-ink-muted hover:text-ink'
                            }`}
                          >
                            Semua Sub-Kategori
                          </button>
                          {pinnedCategoryDetails.customSubSplits.map((sub) => (
                            <button
                              key={sub.name}
                              type="button"
                              onClick={() =>
                                setSubCatBreakdownFilter((prev) =>
                                  prev === sub.name ? 'all' : sub.name,
                                )
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[30px] tabular-nums ${
                                subCatBreakdownFilter === sub.name
                                  ? 'bg-brand-soft border-brand text-brand-ink'
                                  : 'bg-surface border-line text-ink-muted hover:text-ink'
                              }`}
                            >
                              {sub.name} · {formatPercent(sub.share, 0)}
                            </button>
                          ))}
                        </div>
                      )}

                      {pinnedCategoryDetails.tagSplits.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                          {pinnedCategoryDetails.tagSplits.map((item) => (
                            <button
                              key={item.tag}
                              type="button"
                              onClick={() =>
                                setSubTagFilter((prev) => (prev === item.tag ? 'all' : item.tag))
                              }
                              className={`px-2.5 py-1 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[28px] tabular-nums ${
                                subTagFilter === item.tag
                                  ? 'bg-brand-soft border-brand text-brand-ink font-semibold'
                                  : 'bg-surface border-line text-ink-subtle hover:text-ink'
                              }`}
                            >
                              #{item.tag} · {item.count}x
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Filtered Expense Items */}
                  {pinnedCategoryDetails.filteredItems.length === 0 ? (
                    <div className="py-6 text-center space-y-2 border border-dashed border-line rounded-lg">
                      <p className="text-xs text-ink-subtle">
                        Tidak ada rincian yang cocok dengan pencarian atau filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSubMemberFilter('all');
                          setSubCatBreakdownFilter('all');
                          setSubTagFilter('all');
                          setSubSearchQuery('');
                        }}
                        className="text-xs font-medium text-brand-ink hover:underline"
                      >
                        Reset filter rincian
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-line-subtle max-h-[340px] overflow-y-auto pr-1">
                      {pinnedCategoryDetails.filteredItems.map((tx) => {
                        const itemShare =
                          pinnedCategoryItem.spent > 0
                            ? (tx.amount / pinnedCategoryItem.spent) * 100
                            : 0;
                        const barScale = Math.max(itemShare / 100, 0.03);
                        return (
                          <div key={tx.id} className="py-2.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-ink truncate">
                                  {tx.description}
                                </p>
                                <p className="text-xs text-ink-subtle tabular-nums truncate">
                                  {formatShortDate(tx.transactionDate)}
                                  {tx.subCategory ? ` · ${tx.subCategory}` : ''}
                                  {' · '}
                                  {tx.memberName} · {tx.fundingSourceName}
                                  {Array.isArray(tx.tags) && tx.tags.length > 0 && (
                                    <span className="font-mono text-brand-ink">
                                      {' · '}
                                      {tx.tags.map((t) => `#${t}`).join(' · ')}
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <div className="text-right">
                                  <p className="font-mono text-sm font-semibold tabular-nums text-ink">
                                    {formatRupiah(tx.amount)}
                                  </p>
                                  <p className="font-mono text-[11px] tabular-nums text-ink-subtle">
                                    {formatPercent(itemShare, 1)} pos ini
                                  </p>
                                </div>
                                {onEditTransaction && (
                                  <button
                                    type="button"
                                    onClick={() => onEditTransaction(tx)}
                                    className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                                    aria-label={`Ubah ${tx.description}`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="h-1 w-full bg-surface-muted rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(barScale * 100, 100)}%`,
                                  backgroundColor: pinnedCategoryItem.color,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* Default or Group-Filtered Breakdown View */
                <>
                  {/* Active Group Filter Banner when donutGroupFilter !== 'all' */}
                  {activeGroupMeta && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line-subtle text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Filter className="w-3.5 h-3.5 text-brand-ink shrink-0" aria-hidden="true" />
                        <span className="text-ink-subtle truncate">
                          Menyaring kelompok:{' '}
                          <strong className="font-semibold text-ink">
                            {activeGroupMeta.label}
                          </strong>{' '}
                          · {formatPercent(scopedShareOfMonth, 1)} dari total pengeluaran
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectGroupFilter('all')}
                        className="font-medium text-brand-ink hover:underline whitespace-nowrap shrink-0"
                      >
                        Tampilkan Semua
                      </button>
                    </div>
                  )}

                  {/* Stacked Proportion Bar */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-ink-subtle">
                      <span>
                        {activeGroupMeta
                          ? `Proporsi sub-kategori di dalam ${activeGroupMeta.label}`
                          : activeView === 'members'
                            ? 'Distribusi porsi pengeluaran per anggota keluarga'
                            : activeView === 'categories'
                              ? 'Komposisi 100% per kategori bulan ini'
                              : 'Komposisi 100% per kelompok rumah tangga'}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-ink">
                        Total: {formatRupiah(activeGroupMeta ? scopedExpenseTotal : analysis.monthExpenseTotal)}
                      </span>
                    </div>

                    <div
                      className="h-3 w-full bg-surface-muted rounded-full overflow-hidden flex gap-0.5"
                      role="img"
                      aria-label="Diagram batang persentase komposisi pengeluaran bulanan"
                    >
                      {(activeGroupMeta || activeView === 'categories'
                        ? scopedCategoryRows
                            .filter((c) => c.shareInScope > 0)
                            .map((c) => ({
                              key: c.category,
                              label: c.category,
                              share: activeGroupMeta ? c.shareInScope : c.shareOfExpense,
                              color: c.color,
                            }))
                        : activeView === 'members'
                          ? analysis.memberRows
                              .filter((m) => m.shareOfExpense > 0)
                              .map((m) => ({
                                key: m.memberName,
                                label: m.memberName,
                                share: m.shareOfExpense,
                                color: m.color,
                              }))
                          : analysis.groupRows
                              .filter((g) => g.shareOfExpense > 0)
                              .map((g) => ({
                                key: g.id,
                                label: g.label,
                                share: g.shareOfExpense,
                                color: g.color,
                              }))
                      ).map((seg) => (
                        <motion.div
                          key={seg.key}
                          initial={false}
                          animate={{ width: `${Math.max(seg.share, 1.5)}%` }}
                          transition={{ duration: 0.56, ease: EASE_OUT }}
                          style={{ backgroundColor: seg.color }}
                          title={`${seg.label}: ${formatPercent(seg.share, 1)}`}
                          className="h-full first:rounded-l-full last:rounded-r-full"
                        />
                      ))}
                    </div>
                  </div>

                  {/* When a Group Filter is active, automatically show filtered Sub-Categories! */}
                  {activeGroupMeta || activeView === 'categories' ? (
                    scopedCategoryRows.length === 0 ? (
                      <div className="py-6 text-center space-y-2">
                        <p className="text-xs text-ink-subtle">
                          Belum ada sub-kategori pengeluaran pada kelompok ini di bulan{' '}
                          {formatMonthLabel(monthKey)}.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-line-subtle">
                        {scopedCategoryRows.map((row) => {
                          const displayShare = activeGroupMeta
                            ? row.shareInScope
                            : row.shareOfExpense;
                          const barScale =
                            row.spent > 0 ? Math.max(displayShare / 100, 0.02) : 0;
                          const isHighlighted = activeCategoryKey === row.category;
                          return (
                            <button
                              key={row.category}
                              type="button"
                              onMouseEnter={() => setHoveredCategory(row.category)}
                              onMouseLeave={() => setHoveredCategory(null)}
                              onClick={() => handleToggleSelectCategory(row.category)}
                              className={`w-full py-2.5 text-left rounded-lg px-2 -mx-2 transition-colors group ${
                                isHighlighted ? 'bg-surface-muted' : 'hover:bg-surface-hover'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                                    style={{ backgroundColor: row.color }}
                                    aria-hidden="true"
                                  />
                                  <span className="text-sm font-medium text-ink group-hover:text-brand-ink transition-colors truncate">
                                    {row.category}
                                  </span>
                                  <span className="text-xs text-ink-subtle tabular-nums shrink-0">
                                    · {row.count}x
                                  </span>
                                </div>

                                <div className="flex items-baseline gap-3 shrink-0">
                                  <span className="font-mono text-xs tabular-nums text-ink-muted hidden sm:inline">
                                    {formatRupiah(row.spent)}
                                  </span>
                                  <AnimatedPercent
                                    value={displayShare}
                                    decimals={1}
                                    className="font-mono text-sm font-bold text-ink w-14 text-right"
                                  />
                                </div>
                              </div>

                              <div className="mt-1.5 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX: barScale }}
                                  transition={{ duration: 0.56, ease: EASE_OUT }}
                                  className="h-full w-full rounded-full origin-left"
                                  style={{ backgroundColor: row.color }}
                                />
                              </div>

                              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle tabular-nums">
                                <span>
                                  <span className="sm:hidden">{formatRupiah(row.spent)} · </span>
                                  {activeGroupMeta
                                    ? `${formatPercent(row.shareOfExpense, 1)} dari total keluar`
                                    : row.shareOfIncome !== null
                                      ? `${formatPercent(row.shareOfIncome, 1)} dari pemasukan`
                                      : 'Ketuk untuk lihat rincian'}
                                  {row.budgetUsedPct !== null
                                    ? ` · Terpakai ${formatPercent(row.budgetUsedPct, 0)} anggaran`
                                    : ''}
                                </span>
                                {row.momCategoryPct !== null && (
                                  <span
                                    className={
                                      row.momCategoryPct > 0
                                        ? 'text-red-600 dark:text-red-400 font-medium'
                                        : row.momCategoryPct < 0
                                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                          : 'text-ink-subtle'
                                    }
                                  >
                                    {formatSignedPercent(row.momCategoryPct)} vs bln lalu
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )
                  ) : activeView === 'groups' ? (
                    <div className="divide-y divide-line-subtle">
                      {analysis.groupRows.map((group) => {
                        const barScale =
                          group.spent > 0 ? Math.max(group.shareOfExpense / 100, 0.02) : 0;
                        return (
                          <button
                            key={group.id}
                            type="button"
                            onClick={() => handleSelectGroupFilter(group.id)}
                            className="w-full py-3 text-left hover:bg-surface-hover rounded-lg px-2 -mx-2 transition-colors group"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0 mt-1.5"
                                  style={{ backgroundColor: group.color }}
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-ink group-hover:text-brand-ink transition-colors truncate">
                                    {group.label}
                                  </p>
                                  <p className="text-xs text-ink-subtle truncate">
                                    {group.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <p className="font-mono text-sm font-bold tabular-nums text-ink">
                                  <AnimatedPercent value={group.shareOfExpense} decimals={1} />
                                </p>
                                <p className="font-mono text-xs tabular-nums text-ink-subtle">
                                  {formatRupiah(group.spent)}
                                </p>
                              </div>
                            </div>

                            <div className="mt-2 h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: barScale }}
                                transition={{ duration: 0.56, ease: EASE_OUT }}
                                className="h-full w-full rounded-full origin-left"
                                style={{ backgroundColor: group.color }}
                              />
                            </div>

                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-ink-subtle tabular-nums">
                              <span>
                                {group.count > 0
                                  ? `${group.count} transaksi · Ketuk untuk saring sub-kategori`
                                  : 'Belum ada pengeluaran'}
                              </span>
                              {group.momGroupPct !== null && (
                                <span
                                  className={
                                    group.momGroupPct > 0
                                      ? 'text-red-600 dark:text-red-400 font-medium'
                                      : group.momGroupPct < 0
                                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                        : 'text-ink-subtle'
                                  }
                                >
                                  {formatSignedPercent(group.momGroupPct)} vs bln lalu
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="divide-y divide-line-subtle">
                      {analysis.memberRows.map((member) => {
                        const barScale =
                          member.spent > 0 ? Math.max(member.shareOfExpense / 100, 0.02) : 0;
                        return (
                          <div key={member.memberName} className="py-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{ backgroundColor: member.color }}
                                  aria-hidden="true"
                                />
                                <span className="text-sm font-semibold text-ink truncate">
                                  {member.memberName}
                                </span>
                                <span className="text-xs text-ink-subtle tabular-nums shrink-0">
                                  · {member.count} transaksi
                                </span>
                              </div>
                              <div className="flex items-baseline gap-3 shrink-0">
                                <span className="font-mono text-xs tabular-nums text-ink-muted">
                                  {formatRupiah(member.spent)}
                                </span>
                                <AnimatedPercent
                                  value={member.shareOfExpense}
                                  decimals={1}
                                  className="font-mono text-sm font-bold text-ink w-14 text-right"
                                />
                              </div>
                            </div>

                            <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: barScale }}
                                transition={{ duration: 0.56, ease: EASE_OUT }}
                                className="h-full w-full rounded-full origin-left"
                                style={{ backgroundColor: member.color }}
                              />
                            </div>

                            {member.shareOfIncome !== null && (
                              <p className="text-[11px] text-ink-subtle tabular-nums">
                                Setara {formatPercent(member.shareOfIncome, 1)} dari total pemasukan bulan ini
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </motion.section>
  );
}
