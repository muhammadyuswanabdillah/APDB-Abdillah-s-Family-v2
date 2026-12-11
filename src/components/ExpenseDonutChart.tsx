import { useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_COLORS } from '../lib/constants';
import { AnimatedRupiah } from './AnimatedRupiah';
import { AnimatedDonutArc, AnimatedPercent } from './DonutPrimitives';

export interface CategorySlice {
  category: string;
  spent: number;
  share: number;
}

interface ExpenseDonutChartProps {
  items: CategorySlice[];
  totalExpense: number;
  monthLabel?: string;
  onSelectCategory: (category: string) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export function ExpenseDonutChart({
  items,
  totalExpense,
  monthLabel,
  onSelectCategory,
}: ExpenseDonutChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const size = 196;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeItems = useMemo(() => items.filter((item) => item.spent > 0), [items]);

  // Keep a deterministic order along the circle so changing months smoothly morphs every slice
  const ringSegments = useMemo(() => {
    const itemMap = new Map(items.map((item) => [item.category, item]));
    const orderedCategories = Array.from(
      new Set<string>([
        ...EXPENSE_CATEGORIES,
        ...items.map((item) => item.category).sort(),
      ]),
    );
    const activeCount = activeItems.length;
    let cumulativeFraction = 0;

    return orderedCategories.map((category) => {
      const item = itemMap.get(category);
      const spent = item?.spent ?? 0;
      const share = item?.share ?? 0;
      const fraction = totalExpense > 0 && spent > 0 ? spent / totalExpense : 0;
      const gap = activeCount > 1 && spent > 0 ? Math.min(0.008, fraction * 0.25) : 0;
      const visibleLength =
        spent > 0 ? Math.max((fraction - gap) * circumference, 2.5) : 0;
      const strokeDashoffset = -cumulativeFraction * circumference;
      cumulativeFraction += fraction;

      return {
        category,
        spent,
        share,
        color: EXPENSE_CATEGORY_COLORS[category] || '#0F766E',
        visibleLength,
        strokeDashoffset,
      };
    });
  }, [activeItems.length, circumference, items, totalExpense]);

  const legendSegments = useMemo(
    () =>
      activeItems.map((item) => ({
        ...item,
        color: EXPENSE_CATEGORY_COLORS[item.category] || '#0F766E',
      })),
    [activeItems],
  );

  const activeHover = legendSegments.find((s) => s.category === hoveredCategory) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-[196px] h-[196px] shrink-0 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label="Proporsi pengeluaran per kategori"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-surface-muted"
            strokeWidth={strokeWidth}
          />
          {ringSegments.map((seg) => {
            const isZero = seg.spent <= 0;
            const isHovered = !isZero && hoveredCategory === seg.category;
            const isDimmed = !isZero && Boolean(hoveredCategory) && !isHovered;
            return (
              <AnimatedDonutArc
                key={seg.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                circumference={circumference}
                visibleLength={seg.visibleLength}
                strokeDashoffset={seg.strokeDashoffset}
                color={seg.color}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                opacity={isZero ? 0 : isDimmed ? 0.35 : 1}
                isZero={isZero}
                ariaLabel={
                  isZero
                    ? undefined
                    : `${seg.category}: ${seg.share.toFixed(1)}%`
                }
                onMouseEnter={() => !isZero && setHoveredCategory(seg.category)}
                onMouseLeave={() => setHoveredCategory(null)}
                onClick={() => !isZero && onSelectCategory(seg.category)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
          <AnimatePresence mode="wait">
            <motion.span
              key={activeHover ? activeHover.category : `total-${monthLabel ?? 'keluar'}`}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="text-[11px] font-medium text-ink-subtle truncate max-w-[120px]"
            >
              {activeHover ? activeHover.category : 'Total Keluar'}
            </motion.span>
          </AnimatePresence>
          <span className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
            <AnimatedRupiah value={activeHover ? activeHover.spent : totalExpense} />
          </span>
          {activeHover ? (
            <span className="text-[11px] font-mono tabular-nums text-brand-ink mt-0.5">
              <AnimatedPercent value={activeHover.share} decimals={1} />
            </span>
          ) : monthLabel ? (
            <AnimatePresence mode="wait">
              <motion.span
                key={monthLabel}
                initial={{ opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="text-[10px] font-medium text-ink-subtle mt-0.5 truncate max-w-[116px]"
              >
                {monthLabel}
              </motion.span>
            </AnimatePresence>
          ) : null}
        </div>
      </div>

      {activeItems.length === 0 ? (
        <p className="text-xs text-ink-subtle text-center sm:text-left">
          Grafik proporsi akan muncul setelah ada pengeluaran tercatat pada bulan ini.
        </p>
      ) : (
        <LayoutGroup id="overview-donut-legend">
          <div className="w-full grid grid-cols-1 gap-1.5">
            {legendSegments.slice(0, 5).map((seg) => {
              const isHovered = hoveredCategory === seg.category;
              return (
                <motion.button
                  layout
                  key={seg.category}
                  type="button"
                  transition={{ layout: { duration: 0.38, ease: EASE_OUT } }}
                  onMouseEnter={() => setHoveredCategory(seg.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onClick={() => onSelectCategory(seg.category)}
                  className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    isHovered ? 'bg-surface-muted' : 'hover:bg-surface-hover'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-ink-muted truncate">
                      {seg.category}
                    </span>
                  </span>
                  <AnimatedPercent
                    value={seg.share}
                    decimals={1}
                    className="text-xs font-mono text-ink-subtle shrink-0"
                  />
                </motion.button>
              );
            })}
            {legendSegments.length > 5 && (
              <p className="text-[11px] text-ink-subtle px-2.5 pt-0.5">
                +{legendSegments.length - 5} pos lainnya di daftar bawah
              </p>
            )}
          </div>
        </LayoutGroup>
      )}
    </div>
  );
}
