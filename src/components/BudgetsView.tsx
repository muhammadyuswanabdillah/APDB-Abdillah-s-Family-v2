import { FormEvent, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Luggage,
  Pencil,
  PieChart,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  SCHEMA_LIMITS,
} from '../lib/constants';
import {
  buildSampleMudikPlan,
  EVENT_BUDGET_CATEGORIES,
  EventBudgetCategory,
  EventBudgetItem,
  EventBudgetPlan,
  getSavedEventBudgets,
  saveEventBudgets,
} from '../lib/eventBudgetsStorage';
import { CategoryBudget, LayoutMode, TransactionItem } from '../types/finance';
import { TransactionPrefill } from './TransactionModal';

type BudgetMode = 'monthly' | 'events';

interface BudgetsViewProps {
  uid?: string;
  layout: LayoutMode;
  monthKey: string;
  monthTransactions: TransactionItem[];
  budgets: CategoryBudget[];
  defaultSourceId?: string;
  onSaveBudget: (category: string, monthlyLimit: number, existingId?: string) => Promise<void>;
  onRecordEventExpense?: (prefill: TransactionPrefill) => void;
}

export function BudgetsView({
  uid = 'default',
  layout,
  monthKey,
  monthTransactions,
  budgets,
  defaultSourceId = '',
  onSaveBudget,
  onRecordEventExpense,
}: BudgetsViewProps) {
  const [viewMode, setViewMode] = useState<BudgetMode>('monthly');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [savingCategory, setSavingCategory] = useState<string | null>(null);

  // Event Budgets state
  const [eventPlans, setEventPlans] = useState<EventBudgetPlan[]>(() => getSavedEventBudgets(uid));
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState<EventBudgetCategory>('Mudik & Lebaran');
  const [planDate, setPlanDate] = useState('');
  const [planTargetInput, setPlanTargetInput] = useState('');
  const [planNotes, setPlanNotes] = useState('');

  // Inline item addition per plan
  const [addingItemPlanId, setAddingItemPlanId] = useState<string | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemEstInput, setNewItemEstInput] = useState('');
  const [newItemActInput, setNewItemActInput] = useState('');

  useEffect(() => {
    setEventPlans(getSavedEventBudgets(uid));
  }, [uid]);

  function updatePlans(updater: (prev: EventBudgetPlan[]) => EventBudgetPlan[]) {
    setEventPlans((prev) => {
      const next = updater(prev);
      saveEventBudgets(uid, next);
      return next;
    });
  }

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

  const eventSummary = useMemo(() => {
    let totalTarget = 0;
    let totalActual = 0;
    let totalEstimatedItems = 0;
    for (const p of eventPlans) {
      totalTarget += p.targetBudget;
      for (const it of p.items) {
        totalEstimatedItems += it.estimatedAmount;
        totalActual += it.actualAmount;
      }
    }
    return {
      planCount: eventPlans.length,
      totalTarget,
      totalActual,
      totalEstimatedItems,
    };
  }, [eventPlans]);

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

  function openNewPlanForm() {
    setEditingPlanId(null);
    setPlanTitle('');
    setPlanCategory('Mudik & Lebaran');
    setPlanDate('');
    setPlanTargetInput('');
    setPlanNotes('');
    setShowPlanForm(true);
  }

  function openEditPlanForm(plan: EventBudgetPlan) {
    setEditingPlanId(plan.id);
    setPlanTitle(plan.title);
    setPlanCategory(plan.category);
    setPlanDate(plan.eventDate);
    setPlanTargetInput(String(plan.targetBudget));
    setPlanNotes(plan.notes);
    setShowPlanForm(true);
  }

  function handleSavePlan(e: FormEvent) {
    e.preventDefault();
    if (!planTitle.trim()) return;
    const target = Math.max(
      0,
      Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Number(planTargetInput.replace(/[^\d]/g, '') || '0')),
    );
    if (editingPlanId) {
      updatePlans((prev) =>
        prev.map((p) =>
          p.id === editingPlanId
            ? {
                ...p,
                title: planTitle.trim().slice(0, 80),
                category: planCategory,
                eventDate: planDate,
                targetBudget: target,
                notes: planNotes.trim().slice(0, 140),
              }
            : p,
        ),
      );
    } else {
      const nextPlan: EventBudgetPlan = {
        id: `evt-${Date.now()}`,
        title: planTitle.trim().slice(0, 80),
        category: planCategory,
        eventDate: planDate,
        targetBudget: target,
        notes: planNotes.trim().slice(0, 140),
        items: [],
        createdAt: new Date().toISOString(),
      };
      updatePlans((prev) => [nextPlan, ...prev]);
    }
    setShowPlanForm(false);
    setEditingPlanId(null);
  }

  function handleDeletePlan(planId: string) {
    updatePlans((prev) => prev.filter((p) => p.id !== planId));
  }

  function handleAddSamplePlan() {
    const sample = buildSampleMudikPlan();
    updatePlans((prev) => [sample, ...prev]);
  }

  function handleAddItemToPlan(e: FormEvent, planId: string) {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    const est = Math.max(0, Number(newItemEstInput.replace(/[^\d]/g, '') || '0'));
    const act = Math.max(0, Number(newItemActInput.replace(/[^\d]/g, '') || '0'));
    const item: EventBudgetItem = {
      id: `evti-${Date.now()}`,
      title: newItemTitle.trim().slice(0, 70),
      estimatedAmount: est,
      actualAmount: act,
      paid: act > 0,
    };
    updatePlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, items: [...p.items, item] } : p)),
    );
    setAddingItemPlanId(null);
    setNewItemTitle('');
    setNewItemEstInput('');
    setNewItemActInput('');
  }

  function handleToggleItemPaid(planId: string, itemId: string) {
    updatePlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              items: p.items.map((it) => {
                if (it.id !== itemId) return it;
                const nextPaid = !it.paid;
                return {
                  ...it,
                  paid: nextPaid,
                  actualAmount:
                    nextPaid && it.actualAmount === 0 ? it.estimatedAmount : it.actualAmount,
                };
              }),
            }
          : p,
      ),
    );
  }

  function handleUpdateItemActual(planId: string, itemId: string, rawVal: string) {
    const act = Math.max(0, Number(rawVal.replace(/[^\d]/g, '') || '0'));
    updatePlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              items: p.items.map((it) =>
                it.id === itemId ? { ...it, actualAmount: act, paid: act > 0 ? true : it.paid } : it,
              ),
            }
          : p,
      ),
    );
  }

  function handleDeleteItem(planId: string, itemId: string) {
    updatePlans((prev) =>
      prev.map((p) =>
        p.id === planId ? { ...p, items: p.items.filter((it) => it.id !== itemId) } : p,
      ),
    );
  }

  function handleRecordItemToCashbook(plan: EventBudgetPlan, item: EventBudgetItem) {
    if (!onRecordEventExpense) return;
    const amount = item.actualAmount > 0 ? item.actualAmount : item.estimatedAmount;
    const targetCategory =
      plan.category === 'Mudik & Lebaran' || plan.category === 'Liburan Keluarga'
        ? 'Dana Liburan'
        : 'Keperluan Rumah Tangga';
    if (!item.paid) {
      updatePlans((prev) =>
        prev.map((p) =>
          p.id === plan.id
            ? {
                ...p,
                items: p.items.map((it) =>
                  it.id === item.id
                    ? { ...it, paid: true, actualAmount: amount }
                    : it,
                ),
              }
            : p,
        ),
      );
    }
    onRecordEventExpense({
      type: 'expense',
      category: targetCategory,
      amount,
      fundingSourceId: defaultSourceId,
      description: `${plan.title} — ${item.title}`.slice(0, 140),
    });
  }

  return (
    <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Jenis anggaran keluarga"
          className="grid grid-cols-2 sm:inline-flex p-1 bg-surface border border-line rounded-xl gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'monthly'}
            onClick={() => setViewMode('monthly')}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              viewMode === 'monthly'
                ? 'bg-brand text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <PieChart className="w-3.5 h-3.5 shrink-0" />
            <span>Anggaran Bulanan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'events'}
            onClick={() => setViewMode('events')}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              viewMode === 'events'
                ? 'bg-brand text-white shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Luggage className="w-3.5 h-3.5 shrink-0" />
            <span>Anggaran Acara & Mudik</span>
          </button>
        </div>

        {viewMode === 'events' && (
          <button
            type="button"
            onClick={() => (showPlanForm ? setShowPlanForm(false) : openNewPlanForm())}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {showPlanForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showPlanForm ? 'Tutup Form' : 'Buat Rencana Acara'}</span>
          </button>
        )}
      </div>

      {/* TAB 1: ANGGARAN BULANAN */}
      {viewMode === 'monthly' && (
        <>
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
                  <div
                    key={row.category}
                    className={`${isCompact ? 'px-5 py-3' : 'px-6 py-4'} space-y-2.5`}
                  >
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
        </>
      )}

      {/* TAB 2: ANGGARAN ACARA, MUDIK & LIBURAN */}
      {viewMode === 'events' && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <p className="text-xs font-medium text-ink-subtle">Total Plafon Acara Aktif</p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink mt-1">
                {formatRupiah(eventSummary.totalTarget)}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
                {eventSummary.planCount} rencana acara keluarga
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Total Realisasi Terpakai</p>
              <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                {formatRupiah(eventSummary.totalActual)}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5 tabular-nums">
                Estimasi rincian {formatRupiah(eventSummary.totalEstimatedItems)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Sisa Anggaran Acara</p>
              <p
                className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                  eventSummary.totalTarget - eventSummary.totalActual >= 0
                    ? 'text-brand-ink'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatRupiah(eventSummary.totalTarget - eventSummary.totalActual)}
              </p>
            </div>
          </section>

          {/* Add/Edit Event Plan Form */}
          {showPlanForm && (
            <form
              onSubmit={handleSavePlan}
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-ink">
                {editingPlanId ? 'Ubah Rencana Acara' : 'Buat Rencana Anggaran Acara / Mudik'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Nama Acara</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    placeholder="Mis. Mudik Lebaran / Liburan Sekolah"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Kategori</label>
                  <select
                    value={planCategory}
                    onChange={(e) => setPlanCategory(e.target.value as EventBudgetCategory)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {EVENT_BUDGET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Plafon Anggaran (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={planTargetInput}
                    onChange={(e) => setPlanTargetInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="5000000"
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Tanggal Acara (Opsional)
                  </label>
                  <input
                    type="date"
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink-muted">Catatan</label>
                <input
                  type="text"
                  maxLength={140}
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                  placeholder="Catatan tambahan (mis. kota tujuan atau jumlah peserta)"
                  className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPlanForm(false)}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  {editingPlanId ? 'Simpan Perubahan' : 'Simpan Rencana'}
                </button>
              </div>
            </form>
          )}

          {eventPlans.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-4">
              <Luggage className="w-8 h-8 text-ink-subtle mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-semibold text-ink">
                  Belum Ada Rencana Anggaran Acara
                </h3>
                <p className="text-xs sm:text-sm text-ink-subtle leading-relaxed">
                  Pisahkan anggaran acara khusus seperti mudik, liburan keluarga, syukuran, atau renovasi rumah agar tidak tercampur dengan pos harian.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleAddSamplePlan}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg"
                >
                  <Sparkles className="w-4 h-4 text-brand" />
                  <span>Muat Contoh Rencana Mudik</span>
                </button>
                <button
                  type="button"
                  onClick={openNewPlanForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Rencana Baru</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {eventPlans.map((plan) => {
                const actualSum = plan.items.reduce((s, it) => s + it.actualAmount, 0);
                const estSum = plan.items.reduce((s, it) => s + it.estimatedAmount, 0);
                const ratio = plan.targetBudget > 0 ? (actualSum / plan.targetBudget) * 100 : 0;
                const isOver = plan.targetBudget > 0 && actualSum > plan.targetBudget;
                const isWarn = plan.targetBudget > 0 && !isOver && ratio >= 85;
                const addingHere = addingItemPlanId === plan.id;

                return (
                  <section
                    key={plan.id}
                    className="bg-surface border border-line rounded-xl overflow-hidden"
                  >
                    <div className="p-5 border-b border-line space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
                            <span className="font-medium text-brand-ink">{plan.category}</span>
                            {plan.eventDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>{formatShortDate(plan.eventDate)}</span>
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base font-semibold text-ink">{plan.title}</h3>
                          {plan.notes && <p className="text-xs text-ink-subtle">{plan.notes}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditPlanForm(plan)}
                            className="p-2 text-ink-subtle hover:text-ink rounded-lg"
                            aria-label={`Ubah ${plan.title}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePlan(plan.id)}
                            className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                            aria-label={`Hapus ${plan.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                        <div>
                          <span className="text-ink-subtle">Plafon Target: </span>
                          <strong className="font-mono tabular-nums text-ink">
                            {formatRupiah(plan.targetBudget)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-ink-subtle">Realisasi Terpakai: </span>
                          <strong
                            className={`font-mono tabular-nums ${
                              isOver ? 'text-red-600 dark:text-red-400' : 'text-ink'
                            }`}
                          >
                            {formatRupiah(actualSum)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-ink-subtle">Estimasi Pos: </span>
                          <strong className="font-mono tabular-nums text-ink-muted">
                            {formatRupiah(estSum)}
                          </strong>
                        </div>
                      </div>

                      {plan.targetBudget > 0 && (
                        <div className="space-y-1">
                          <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isOver ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-brand'
                              }`}
                              style={{ width: `${Math.min(100, Math.round(ratio))}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-ink-subtle tabular-nums">
                            {ratio.toFixed(0)}% dari plafon terpakai · Sisa{' '}
                            {formatRupiah(plan.targetBudget - actualSum)}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Itemized Rows */}
                    <div className="divide-y divide-line-subtle">
                      {plan.items.length === 0 ? (
                        <p className="px-5 py-4 text-xs text-ink-subtle">
                          Belum ada rincian pos pengeluaran untuk acara ini.
                        </p>
                      ) : (
                        plan.items.map((item) => (
                          <div
                            key={item.id}
                            className="px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => handleToggleItemPaid(plan.id, item.id)}
                                className="text-brand hover:opacity-80 shrink-0"
                                aria-label={item.paid ? 'Tandai belum dibayar' : 'Tandai sudah dibayar'}
                              >
                                {item.paid ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="w-4 h-4 text-ink-subtle" />
                                )}
                              </button>
                              <div className="min-w-0">
                                <p
                                  className={`font-medium truncate ${
                                    item.paid ? 'text-ink-subtle line-through' : 'text-ink'
                                  }`}
                                >
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-ink-subtle font-mono tabular-nums">
                                  Estimasi {formatRupiah(item.estimatedAmount)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-ink-subtle">Realisasi:</span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  aria-label={`Realisasi ${item.title}`}
                                  value={item.actualAmount > 0 ? String(item.actualAmount) : ''}
                                  onChange={(e) =>
                                    handleUpdateItemActual(plan.id, item.id, e.target.value)
                                  }
                                  placeholder="0"
                                  className="w-28 px-2.5 py-1.5 font-mono text-xs tabular-nums text-ink bg-surface border border-line rounded-md focus:outline-none focus:border-brand"
                                />
                              </div>

                              {onRecordEventExpense && (
                                <button
                                  type="button"
                                  onClick={() => handleRecordItemToCashbook(plan, item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-[11px] font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-md whitespace-nowrap"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span>Catat ke Buku Kas</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteItem(plan.id, item.id)}
                                className="p-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md"
                                aria-label={`Hapus ${item.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add Item Footer */}
                    <div className="px-5 py-3 bg-surface-hover/50 border-t border-line-subtle">
                      {addingHere ? (
                        <form
                          onSubmit={(e) => handleAddItemToPlan(e, plan.id)}
                          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center"
                        >
                          <input
                            type="text"
                            required
                            maxLength={70}
                            value={newItemTitle}
                            onChange={(e) => setNewItemTitle(e.target.value)}
                            placeholder="Nama pos (mis. Tiket)"
                            className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            required
                            value={newItemEstInput}
                            onChange={(e) =>
                              setNewItemEstInput(e.target.value.replace(/[^\d]/g, ''))
                            }
                            placeholder="Estimasi (Rp)"
                            className="px-3 py-2 font-mono text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            value={newItemActInput}
                            onChange={(e) =>
                              setNewItemActInput(e.target.value.replace(/[^\d]/g, ''))
                            }
                            placeholder="Realisasi Rp (opsional)"
                            className="px-3 py-2 font-mono text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="px-3 py-2 text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                            >
                              Tambah Pos
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingItemPlanId(null)}
                              className="px-2.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                            >
                              Batal
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingItemPlanId(plan.id);
                            setNewItemTitle('');
                            setNewItemEstInput('');
                            setNewItemActInput('');
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-ink hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Rincian Pos Pengeluaran</span>
                        </button>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
