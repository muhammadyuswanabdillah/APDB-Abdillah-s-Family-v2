import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Pencil } from 'lucide-react';
import { EXPENSE_CATEGORIES, formatMonthLabel, formatRupiah } from '../lib/constants';
import { CategoryBudget, LayoutMode, TransactionItem } from '../types/finance';

interface BudgetsViewProps {
  layout: LayoutMode;
  monthKey: string;
  monthTransactions: TransactionItem[];
  budgets: CategoryBudget[];
  onSaveBudget: (category: string, monthlyLimit: number, existingId?: string) => Promise<void>;
}

export function BudgetsView({
  layout,
  monthKey,
  monthTransactions,
  budgets,
  onSaveBudget,
}: BudgetsViewProps) {
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [savingCategory, setSavingCategory] = useState<string | null>(null);

  const isCompact = layout === 'compact';

  const budgetByCategory = new Map<string, CategoryBudget>();
  budgets.forEach((b) => budgetByCategory.set(b.category, b));

  const monthExpenses = monthTransactions.filter((t) => t.type === 'expense');

  const rows = EXPENSE_CATEGORIES.map((category) => {
    const spent = monthExpenses
      .filter((t) => t.category === category)
      .reduce((sum, t) => sum + t.amount, 0);
    const budgetDoc = budgetByCategory.get(category);
    const limit = budgetDoc?.monthlyLimit ?? 0;
    return {
      category,
      spent,
      limit,
      budgetId: budgetDoc?.id,
    };
  });

  const totalBudget = rows.reduce((s, r) => s + r.limit, 0);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);

  function startEdit(category: string, currentLimit: number) {
    setEditingCategory(category);
    setLimitInput(currentLimit > 0 ? String(currentLimit) : '');
  }

  async function handleSave(category: string, existingId?: string) {
    const parsed = Number(limitInput.replace(/[^\d]/g, '') || '0');
    setSavingCategory(category);
    try {
      await onSaveBudget(category, parsed, existingId);
      setEditingCategory(null);
    } finally {
      setSavingCategory(null);
    }
  }

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      <section
        className={`bg-surface border border-line rounded-xl ${
          isCompact ? 'p-4 sm:p-5' : 'p-6'
        } grid grid-cols-1 sm:grid-cols-3 gap-6`}
      >
        <div>
          <p className="text-xs font-medium text-ink-subtle">Total Anggaran Diatur</p>
          <p className="text-xl font-bold font-mono tabular-nums text-ink mt-1">
            {formatRupiah(totalBudget)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-ink-subtle">
            Realisasi · {formatMonthLabel(monthKey)}
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {formatRupiah(totalSpent)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-ink-subtle">Sisa Ruang Anggaran</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              totalBudget - totalSpent >= 0
                ? 'text-brand-ink'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {totalBudget > 0 ? formatRupiah(totalBudget - totalSpent) : 'Belum Diatur'}
          </p>
        </div>
      </section>

      <section className="bg-surface border border-line rounded-xl overflow-hidden">
        <div className={`${isCompact ? 'px-5 py-3.5' : 'px-6 py-4'} border-b border-line`}>
          <h2 className="text-base font-semibold text-ink">
            Target Anggaran Bulanan per Pos Pengeluaran
          </h2>
          <p className="text-xs text-ink-subtle mt-0.5">
            Tetapkan batas bulanan untuk menjaga pengeluaran rumah tangga tetap terkendali.
          </p>
        </div>

        <div className="divide-y divide-line-subtle">
          {rows.map((row) => {
            const isEditing = editingCategory === row.category;
            const hasLimit = row.limit > 0;
            const ratio = hasLimit ? (row.spent / row.limit) * 100 : 0;
            const isOver = hasLimit && row.spent > row.limit;
            const isWarn = hasLimit && !isOver && ratio >= 85;

            let statusText = 'Belum diatur';
            let statusColor = 'text-ink-subtle';
            if (hasLimit) {
              if (isOver) {
                statusText = 'Melebihi batas';
                statusColor = 'text-red-600 dark:text-red-400';
              } else if (isWarn) {
                statusText = 'Mendekati batas';
                statusColor = 'text-amber-600 dark:text-amber-400';
              } else {
                statusText = 'Aman';
                statusColor = 'text-emerald-700 dark:text-emerald-400';
              }
            }

            return (
              <div key={row.category} className={`${isCompact ? 'px-5 py-3' : 'px-6 py-4'} space-y-2.5`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{row.category}</p>
                    <p className={`text-xs font-medium ${statusColor}`}>
                      {statusText}
                      {hasLimit && ` · ${ratio.toFixed(0)}% terpakai`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4">
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-ink-subtle">Terpakai</p>
                      <p className="text-sm font-mono font-semibold tabular-nums text-ink">
                        {formatRupiah(row.spent)}
                      </p>
                    </div>

                    {isEditing ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="Nominal Rp"
                          className="w-36 px-3 py-2 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSave(row.category, row.budgetId)}
                          disabled={savingCategory === row.category}
                          className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Simpan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCategory(null)}
                          className="px-3 py-2 min-h-[44px] text-xs font-medium text-ink-muted hover:text-ink"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="text-right min-w-[100px]">
                          <p className="text-xs text-ink-subtle">Batas Bulanan</p>
                          <p className="text-sm font-mono font-semibold tabular-nums text-ink-muted">
                            {hasLimit ? formatRupiah(row.limit) : '—'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEdit(row.category, row.limit)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{hasLimit ? 'Ubah' : 'Atur'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {hasLimit && (
                  <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.min(ratio / 100, 1) }}
                      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full w-full rounded-full origin-left ${
                        isOver ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-brand'
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
