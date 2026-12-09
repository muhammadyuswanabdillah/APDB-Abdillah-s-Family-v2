import { FormEvent, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Pencil, PiggyBank, Plus, Target, Trash2 } from 'lucide-react';
import { formatMonthLabel, formatRupiah } from '../lib/constants';
import { calculateMonthsRemaining, GOAL_CATEGORIES } from '../lib/goalsStorage';
import { FundingSource, GoalCategory, SavingsGoal, TransactionItem } from '../types/finance';

interface GoalsViewProps {
  goals: SavingsGoal[];
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  onSaveGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
  onRecordContribution: (goal: SavingsGoal, addAmount: number) => void;
}

export function GoalsView({
  goals,
  fundingSources,
  transactions,
  onSaveGoal,
  onDeleteGoal,
  onRecordContribution,
}: GoalsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Dana Darurat');
  const [targetInput, setTargetInput] = useState('');
  const [savedInput, setSavedInput] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [linkedSourceId, setLinkedSourceId] = useState('');
  const [notes, setNotes] = useState('');

  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [depositInput, setDepositInput] = useState('');

  const sourceBalances = useMemo(() => {
    const map = new Map<string, number>();
    fundingSources.forEach((src) => {
      const inSum = transactions
        .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const outSum = transactions
        .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      map.set(src.id, Math.max(0, src.initialBalance + inSum - outSum));
    });
    return map;
  }, [fundingSources, transactions]);

  const enrichedGoals = useMemo(() => {
    return goals.map((g) => {
      const effectiveSaved =
        g.linkedSourceId && sourceBalances.has(g.linkedSourceId)
          ? sourceBalances.get(g.linkedSourceId) || 0
          : g.savedAmount;
      const pct = g.targetAmount > 0 ? Math.min((effectiveSaved / g.targetAmount) * 100, 100) : 0;
      const remaining = Math.max(0, g.targetAmount - effectiveSaved);
      const monthsLeft = calculateMonthsRemaining(g.targetDate);
      const monthlyNeeded = monthsLeft && remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;
      return {
        ...g,
        effectiveSaved,
        pct,
        remaining,
        monthsLeft,
        monthlyNeeded,
      };
    });
  }, [goals, sourceBalances]);

  const totalTargetAll = enrichedGoals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSavedAll = enrichedGoals.reduce((s, g) => s + g.effectiveSaved, 0);

  function openNew() {
    setEditingGoalId(null);
    setTitle('');
    setCategory('Dana Darurat');
    setTargetInput('');
    setSavedInput('0');
    setTargetDate('');
    setLinkedSourceId('');
    setNotes('');
    setShowForm(true);
  }

  function openEdit(g: SavingsGoal) {
    setEditingGoalId(g.id);
    setTitle(g.title);
    setCategory(g.category);
    setTargetInput(String(g.targetAmount));
    setSavedInput(String(g.savedAmount));
    setTargetDate(g.targetDate);
    setLinkedSourceId(g.linkedSourceId);
    setNotes(g.notes);
    setShowForm(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const targetAmt = Math.max(1000, Number(targetInput.replace(/[^\d]/g, '') || '0'));
    const savedAmt = Math.max(0, Number(savedInput.replace(/[^\d]/g, '') || '0'));
    if (!title.trim()) return;

    const existing = editingGoalId ? goals.find((x) => x.id === editingGoalId) : null;
    onSaveGoal({
      id: editingGoalId || `goal-${Date.now()}`,
      title: title.trim().slice(0, 80),
      category,
      targetAmount: targetAmt,
      savedAmount: savedAmt,
      targetDate,
      linkedSourceId,
      notes: notes.trim().slice(0, 160),
      createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
    });
    setShowForm(false);
  }

  function handleQuickDeposit(goal: SavingsGoal) {
    const addAmt = Number(depositInput.replace(/[^\d]/g, '') || '0');
    if (addAmt <= 0) return;
    onRecordContribution(goal, addAmt);
    setDepositInput('');
    setContributingGoalId(null);
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Target Tabungan & Dana Impian Keluarga
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Rencanakan dana darurat, pendidikan anak, liburan, atau qurban dengan target waktu dan estimasi setoran bulanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {enrichedGoals.length > 0 && (
            <div className="text-left lg:text-right">
              <p className="text-xs text-ink-subtle">Total Terkumpul</p>
              <p className="text-sm font-mono font-semibold tabular-nums text-ink">
                {formatRupiah(totalSavedAll)}{' '}
                <span className="text-ink-subtle font-normal">/ {formatRupiah(totalTargetAll)}</span>
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Target</span>
          </button>
        </div>
      </section>

      {/* Add/Edit Goal Form */}
      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-line-subtle pb-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingGoalId ? 'Ubah Target Tabungan' : 'Buat Target Tabungan Baru'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-ink-subtle hover:text-ink"
            >
              Tutup
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">Nama Target</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Mis. Dana Darurat 6 Bulan"
                className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">Target Nominal (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={
                  targetInput
                    ? new Intl.NumberFormat('id-ID').format(Number(targetInput.replace(/[^\d]/g, '') || '0'))
                    : ''
                }
                onChange={(e) => setTargetInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Contoh: 25.000.000"
                className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Tautkan Saldo Sumber Dana (Opsional)
              </label>
              <select
                value={linkedSourceId}
                onChange={(e) => setLinkedSourceId(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
              >
                <option value="">Catat Manual</option>
                {fundingSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    Ikuti saldo: {src.name}
                  </option>
                ))}
              </select>
            </div>

            {!linkedSourceId && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-muted">
                  Dana Terkumpul Saat Ini (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={
                    savedInput
                      ? new Intl.NumberFormat('id-ID').format(Number(savedInput.replace(/[^\d]/g, '') || '0'))
                      : ''
                  }
                  onChange={(e) => setSavedInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="0"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Bulan Target Tercapai (Opsional)
              </label>
              <input
                type="month"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-ink-muted">Catatan (Opsional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mis. Disisihkan tiap gajian tanggal 1"
              className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              Simpan Target
            </button>
          </div>
        </motion.form>
      )}

      {/* Goals Grid */}
      {enrichedGoals.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <PiggyBank className="w-8 h-8 text-brand mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-sm font-semibold text-ink">Belum Ada Target Tabungan</h3>
            <p className="text-xs text-ink-subtle leading-relaxed">
              Buat target tabungan pertama untuk Dana Darurat, Pendidikan Anak, atau Liburan Keluarga dan pantau progresnya tiap bulan.
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
          >
            + Buat Target Pertama
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {enrichedGoals.map((g) => {
            const linkedSourceName = fundingSources.find((s) => s.id === g.linkedSourceId)?.name;
            const achieved = g.pct >= 100;
            return (
              <div
                key={g.id}
                className="bg-surface border border-line rounded-xl p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-subtle">
                        {g.category}
                        {g.targetDate ? ` · Target ${formatMonthLabel(g.targetDate)}` : ''}
                      </p>
                      <h3 className="text-base font-semibold text-ink truncate mt-0.5">
                        {g.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="p-2 text-ink-subtle hover:text-ink rounded-lg"
                        aria-label={`Ubah ${g.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(g.id)}
                        className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                        aria-label={`Hapus ${g.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                      <span className="font-mono text-sm font-bold text-ink">
                        {formatRupiah(g.effectiveSaved)}
                      </span>
                      <span className="font-mono text-ink-subtle">
                        dari {formatRupiah(g.targetAmount)} ({g.pct.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          achieved ? 'bg-emerald-600' : 'bg-brand'
                        }`}
                        style={{ width: `${g.pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-xs text-ink-muted space-y-1">
                    {achieved ? (
                      <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Alhamdulillah, target dana sudah tercapai penuh!
                      </p>
                    ) : (
                      <p className="tabular-nums">
                        Kurang <strong className="font-mono text-ink">{formatRupiah(g.remaining)}</strong>
                        {g.monthlyNeeded > 0 && (
                          <>
                            {' '}
                            · Saran sisihan{' '}
                            <strong className="font-mono text-brand-ink">
                              {formatRupiah(g.monthlyNeeded)}/bln
                            </strong>{' '}
                            ({g.monthsLeft} bln)
                          </>
                        )}
                      </p>
                    )}
                    {linkedSourceName && (
                      <p className="text-[11px] text-ink-subtle">
                        Mengikuti saldo otomatis dari: {linkedSourceName}
                      </p>
                    )}
                    {g.notes && <p className="text-[11px] text-ink-subtle">{g.notes}</p>}
                  </div>
                </div>

                {!g.linkedSourceId && !achieved && (
                  <div className="pt-3 border-t border-line-subtle">
                    {contributingGoalId === g.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={
                            depositInput
                              ? new Intl.NumberFormat('id-ID').format(
                                  Number(depositInput.replace(/[^\d]/g, '') || '0'),
                                )
                              : ''
                          }
                          onChange={(e) => setDepositInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="Nominal setoran (Rp)"
                          className="flex-1 min-w-0 px-3 py-2 min-h-[38px] text-xs font-mono bg-surface border border-line rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickDeposit(g)}
                          className="px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand rounded-lg whitespace-nowrap"
                        >
                          Tambah
                        </button>
                        <button
                          type="button"
                          onClick={() => setContributingGoalId(null)}
                          className="px-2.5 py-2 min-h-[38px] text-xs text-ink-subtle"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setContributingGoalId(g.id);
                          setDepositInput('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Progres Tabungan</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
