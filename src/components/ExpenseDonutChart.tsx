import { useState } from 'react';
import { motion } from 'motion/react';
import { EXPENSE_CATEGORY_COLORS, formatRupiah } from '../lib/constants';

export interface CategorySlice {
  category: string;
  spent: number;
  share: number;
}

interface ExpenseDonutChartProps {
  items: CategorySlice[];
  totalExpense: number;
  onSelectCategory: (category: string) => void;
}

export function ExpenseDonutChart({
  items,
  totalExpense,
  onSelectCategory,
}: ExpenseDonutChartProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const activeItems = items.filter((item) => item.spent > 0);
  const size = 196;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = activeItems.map((item) => {
    const fraction = totalExpense > 0 ? item.spent / totalExpense : 0;
    const gap = activeItems.length > 1 ? 0.008 : 0;
    const visibleFraction = Math.max(fraction - gap, 0.004);
    const strokeDasharray = `${visibleFraction * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...item,
      color: EXPENSE_CATEGORY_COLORS[item.category] || '#0F766E',
      strokeDasharray,
      strokeDashoffset,
    };
  });

  const activeHover = segments.find((s) => s.category === hoveredCategory) || null;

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
          {segments.map((seg, idx) => {
            const isHovered = hoveredCategory === seg.category;
            return (
              <motion.circle
                key={seg.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={seg.strokeDasharray}
                strokeDashoffset={seg.strokeDashoffset}
                strokeLinecap="butt"
                className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                style={{
                  opacity: hoveredCategory && !isHovered ? 0.35 : 1,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: hoveredCategory && !isHovered ? 0.35 : 1 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
                onMouseEnter={() => setHoveredCategory(seg.category)}
                onMouseLeave={() => setHoveredCategory(null)}
                onClick={() => onSelectCategory(seg.category)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
          <span className="text-[11px] font-medium text-ink-subtle truncate max-w-[120px]">
            {activeHover ? activeHover.category : 'Total Keluar'}
          </span>
          <span className="text-sm font-bold font-mono tabular-nums text-ink mt-0.5">
            {formatRupiah(activeHover ? activeHover.spent : totalExpense)}
          </span>
          {activeHover && (
            <span className="text-[11px] font-mono tabular-nums text-brand-ink mt-0.5">
              {activeHover.share.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      {activeItems.length === 0 ? (
        <p className="text-xs text-ink-subtle text-center sm:text-left">
          Grafik proporsi akan muncul setelah ada pengeluaran tercatat pada bulan ini.
        </p>
      ) : (
        <div className="w-full grid grid-cols-1 gap-1.5">
          {segments.slice(0, 5).map((seg) => {
            const isHovered = hoveredCategory === seg.category;
            return (
              <button
                key={seg.category}
                type="button"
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
                <span className="text-xs font-mono tabular-nums text-ink-subtle shrink-0">
                  {seg.share.toFixed(0)}%
                </span>
              </button>
            );
          })}
          {segments.length > 5 && (
            <p className="text-[11px] text-ink-subtle px-2.5 pt-0.5">
              +{segments.length - 5} pos lainnya di daftar bawah
            </p>
          )}
        </div>
      )}
    </div>
  );
}
