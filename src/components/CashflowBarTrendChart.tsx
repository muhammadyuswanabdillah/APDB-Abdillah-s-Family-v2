import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { BarChart3, Plus } from 'lucide-react';
import { formatMonthLabel, formatRupiah, shiftMonthKey } from '../lib/constants';
import { TransactionItem, TransactionType } from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';
import { AnimatedPercent } from './DonutPrimitives';

interface CashflowBarTrendChartProps {
  monthKey: string;
  transactions: TransactionItem[];
  rangeMonths?: 6 | 12;
  title?: string;
  subtitle?: string;
  isCompact?: boolean;
  embedded?: boolean;
  onOpenReports?: () => void;
  onOpenNewTransaction?: (type?: TransactionType) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

function formatCompactRupiahAxis(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `${jt >= 10 ? Math.round(jt) : jt.toFixed(1)}Jt`;
  }
  if (val >= 1_000) return `${Math.round(val / 1_000)}rb`;
  return String(Math.round(val));
}

export function CashflowBarTrendChart({
  monthKey,
  transactions,
  rangeMonths = 6,
  title,
  subtitle,
  isCompact = false,
  embedded = false,
  onOpenReports,
  onOpenNewTransaction,
}: CashflowBarTrendChartProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(monthKey);

  useEffect(() => {
    setSelectedMonthKey(monthKey);
  }, [monthKey, rangeMonths]);

  const monthSeries = useMemo(() => {
    const keys: string[] = [];
    for (let i = rangeMonths - 1; i >= 0; i -= 1) {
      keys.push(shiftMonthKey(monthKey, -i));
    }

    return keys.map((mk) => {
      let income = 0;
      let expense = 0;
      let count = 0;
      for (const tx of transactions) {
        if (!tx.transactionDate.startsWith(mk)) continue;
        count += 1;
        if (tx.type === 'income') income += tx.amount;
        else if (tx.type === 'expense') expense += tx.amount;
      }
      const [y, m] = mk.split('-').map(Number);
      const shortLabel = new Intl.DateTimeFormat('id-ID', {
        month: 'short',
        year: '2-digit',
      }).format(new Date(y, m - 1, 1));

      return {
        monthKey: mk,
        label: formatMonthLabel(mk),
        shortLabel,
        income,
        expense,
        net: income - expense,
        count,
      };
    });
  }, [monthKey, rangeMonths, transactions]);

  const maxBarValue = useMemo(() => {
    let maxVal = 0;
    for (const m of monthSeries) {
      if (m.income > maxVal) maxVal = m.income;
      if (m.expense > maxVal) maxVal = m.expense;
    }
    return maxVal > 0 ? maxVal : 1;
  }, [monthSeries]);

  const hasAnyData = useMemo(
    () => monthSeries.some((m) => m.income > 0 || m.expense > 0),
    [monthSeries],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const m of monthSeries) {
      income += m.income;
      expense += m.expense;
    }
    const net = income - expense;
    const savingRate = income > 0 ? (net / income) * 100 : 0;
    return { income, expense, net, savingRate };
  }, [monthSeries]);

  const activePoint = useMemo(
    () =>
      monthSeries.find((m) => m.monthKey === selectedMonthKey) ??
      monthSeries[monthSeries.length - 1],
    [monthSeries, selectedMonthKey],
  );

  const yTicks = [1, 0.75, 0.5, 0.25, 0];
  const cardPadding = isCompact ? 'p-4 sm:p-5' : 'p-5 sm:p-6';
  const resolvedTitle =
    title ?? `Tren Pemasukan & Pengeluaran ${rangeMonths} Bulan Terakhir`;
  const resolvedSubtitle =
    subtitle ??
    `Perbandingan arus kas periode ${monthSeries[0]?.label ?? ''} – ${monthSeries[monthSeries.length - 1]?.label ?? ''}`;

  const chartBody = (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink truncate">{resolvedTitle}</h2>
            </div>
            <p className="text-xs text-ink-subtle truncate">{resolvedSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="flex items-center gap-4 text-xs text-ink-subtle">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                  aria-hidden="true"
                />
                <span>Pemasukan</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-2.5 rounded-xs bg-red-500 dark:bg-red-400 shrink-0"
                  aria-hidden="true"
                />
                <span>Pengeluaran</span>
              </span>
            </div>

            {onOpenReports && (
              <button
                type="button"
                onClick={onOpenReports}
                className="text-xs font-medium text-brand-ink hover:underline whitespace-nowrap min-h-[36px] px-1"
              >
                Buka Laporan
              </button>
            )}
          </div>
        </div>
      )}

      {!hasAnyData ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-ink-subtle max-w-md mx-auto">
            Belum ada catatan pemasukan atau pengeluaran dalam {rangeMonths} bulan terakhir untuk divisualisasikan.
          </p>
          {onOpenNewTransaction && (
            <button
              type="button"
              onClick={() => onOpenNewTransaction('expense')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Transaksi</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 3-Column Range Summary Strip (shown on Overview for immediate context) */}
          {!embedded && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x divide-line-subtle pb-4 border-b border-line-subtle">
              <div className="space-y-0.5 sm:pr-5">
                <p className="text-xs text-ink-subtle">Total Pemasukan ({rangeMonths} bln)</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  <AnimatedRupiah value={totals.income} />
                </p>
              </div>
              <div className="space-y-0.5 sm:px-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle">
                <p className="text-xs text-ink-subtle">Total Pengeluaran ({rangeMonths} bln)</p>
                <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  <AnimatedRupiah value={totals.expense} />
                </p>
              </div>
              <div className="space-y-0.5 sm:pl-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-line-subtle">
                <p className="text-xs text-ink-subtle">Selisih Bersih &amp; Tabungan</p>
                <div className="flex items-baseline justify-between gap-2">
                  <p
                    className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                      totals.net >= 0
                        ? 'text-brand-ink'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    <AnimatedRupiah value={totals.net} />
                  </p>
                  <AnimatedPercent
                    value={totals.savingRate}
                    decimals={1}
                    className={`text-xs font-mono font-semibold shrink-0 ${
                      totals.savingRate >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Animated Grouped Bar Plot with Y-Axis Gridlines */}
          <div className="overflow-x-auto">
            <div className={rangeMonths > 6 ? 'min-w-[660px]' : 'min-w-[480px]'}>
              <div className="relative flex gap-3 pt-2">
                {/* Y-Axis Labels */}
                <div
                  className="w-11 shrink-0 h-48 flex flex-col justify-between text-right pr-1 select-none"
                  aria-hidden="true"
                >
                  {yTicks.map((ratio) => (
                    <span
                      key={ratio}
                      className="text-[10px] leading-none font-mono tabular-nums text-ink-subtle"
                    >
                      {ratio === 0 ? '0' : formatCompactRupiahAxis(maxBarValue * ratio)}
                    </span>
                  ))}
                </div>

                {/* Bars Area */}
                <div className="relative flex-1">
                  {/* Horizontal Dashed Reference Lines */}
                  <div
                    className="absolute inset-x-0 top-0 h-48 flex flex-col justify-between pointer-events-none"
                    aria-hidden="true"
                  >
                    {yTicks.map((ratio) => (
                      <div
                        key={ratio}
                        className={`w-full border-t ${
                          ratio === 0
                            ? 'border-line'
                            : 'border-dashed border-line-subtle'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Interactive Month Bar Columns */}
                  <LayoutGroup id={`cashflow-bars-${rangeMonths}-${embedded ? 'rep' : 'ovr'}`}>
                    <div className="relative z-10 flex items-end justify-between gap-1.5 sm:gap-2.5">
                      {monthSeries.map((m, idx) => {
                        const incScale =
                          m.income > 0 ? Math.max(m.income / maxBarValue, 0.03) : 0.012;
                        const expScale =
                          m.expense > 0 ? Math.max(m.expense / maxBarValue, 0.03) : 0.012;
                        const isSelected = activePoint?.monthKey === m.monthKey;
                        const isCurrentTarget = m.monthKey === monthKey;

                        return (
                          <motion.button
                            layout
                            key={m.monthKey}
                            type="button"
                            onMouseEnter={() => setSelectedMonthKey(m.monthKey)}
                            onFocus={() => setSelectedMonthKey(m.monthKey)}
                            onClick={() => setSelectedMonthKey(m.monthKey)}
                            aria-pressed={isSelected}
                            aria-label={`${m.label}: Pemasukan ${formatRupiah(m.income)}, Pengeluaran ${formatRupiah(m.expense)}`}
                            className={`flex-1 flex flex-col items-center rounded-lg pt-0 pb-1.5 px-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                              isSelected
                                ? 'bg-surface-hover/85'
                                : 'hover:bg-surface-hover/50'
                            }`}
                          >
                            {/* Paired Vertical Bars (Compositor-only scaleY animation from bottom) */}
                            <div className="w-full h-48 flex items-end justify-center gap-1 sm:gap-1.5">
                              <div className="w-3.5 sm:w-5 h-full flex items-end">
                                <motion.div
                                  initial={{ scaleY: 0, opacity: 0.35 }}
                                  animate={{
                                    scaleY: incScale,
                                    opacity: m.income > 0 ? (isSelected ? 1 : 0.88) : 0.3,
                                  }}
                                  transition={{
                                    duration: shouldReduceMotion ? 0 : 0.56,
                                    delay: shouldReduceMotion ? 0 : idx * 0.045,
                                    ease: EASE_OUT,
                                  }}
                                  className="w-full h-full origin-bottom rounded-t-md bg-emerald-600 dark:bg-emerald-500 will-change-transform"
                                />
                              </div>
                              <div className="w-3.5 sm:w-5 h-full flex items-end">
                                <motion.div
                                  initial={{ scaleY: 0, opacity: 0.35 }}
                                  animate={{
                                    scaleY: expScale,
                                    opacity: m.expense > 0 ? (isSelected ? 1 : 0.88) : 0.3,
                                  }}
                                  transition={{
                                    duration: shouldReduceMotion ? 0 : 0.56,
                                    delay: shouldReduceMotion ? 0 : idx * 0.045 + 0.05,
                                    ease: EASE_OUT,
                                  }}
                                  className="w-full h-full origin-bottom rounded-t-md bg-red-500 dark:bg-red-400 will-change-transform"
                                />
                              </div>
                            </div>

                            {/* Month Label */}
                            <span
                              className={`mt-2 text-[11px] font-mono tabular-nums whitespace-nowrap ${
                                isSelected
                                  ? 'text-brand-ink font-semibold'
                                  : isCurrentTarget
                                    ? 'text-ink font-medium'
                                    : 'text-ink-subtle'
                              }`}
                            >
                              {m.shortLabel}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </LayoutGroup>
                </div>
              </div>
            </div>
          </div>

          {/* Selected / Hovered Month Interactive Detail Strip */}
          {activePoint && (
            <div className="bg-surface-hover border border-line-subtle rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={activePoint.monthKey}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: EASE_OUT }}
                    className="text-xs font-semibold text-ink truncate"
                  >
                    {activePoint.label}
                  </motion.span>
                </AnimatePresence>
                <span className="text-xs text-ink-subtle tabular-nums whitespace-nowrap">
                  · {activePoint.count} transaksi
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span
                    className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-500 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Masuk:</span>
                  <strong className="font-semibold text-emerald-700 dark:text-emerald-400">
                    <AnimatedRupiah value={activePoint.income} />
                  </strong>
                </span>

                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span
                    className="w-2 h-2 rounded-xs bg-red-500 dark:bg-red-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Keluar:</span>
                  <strong className="font-semibold text-red-600 dark:text-red-400">
                    <AnimatedRupiah value={activePoint.expense} />
                  </strong>
                </span>

                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <span>{activePoint.net >= 0 ? 'Surplus:' : 'Defisit:'}</span>
                  <strong
                    className={`font-semibold ${
                      activePoint.net >= 0
                        ? 'text-brand-ink'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    <AnimatedRupiah value={activePoint.net} />
                  </strong>
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  if (embedded) {
    return chartBody;
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.24, delay: 0.06, ease: EASE_OUT }}
      className={`bg-surface border border-line rounded-xl ${cardPadding}`}
      aria-label={resolvedTitle}
    >
      {chartBody}
    </motion.section>
  );
}
