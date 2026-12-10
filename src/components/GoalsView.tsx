import { FormEvent, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Calculator, GraduationCap, Home, Pencil, PiggyBank, Plus, ShieldCheck, Target, Trash2 } from 'lucide-react';
import { formatMonthLabel, formatRupiah, getTodayDateString } from '../lib/constants';
import { calculateMonthsRemaining, GOAL_CATEGORIES } from '../lib/goalsStorage';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  DebtReceivableItem,
  FundingSource,
  GoalCategory,
  SavingsGoal,
  TransactionItem,
  TransferRecord,
} from '../types/finance';

interface GoalsViewProps {
  goals: SavingsGoal[];
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers?: TransferRecord[];
  onSaveGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
  onRecordContribution: (goal: SavingsGoal, addAmount: number) => void;
  onCreateDebtFromSim?: (item: DebtReceivableItem) => void;
}

export function GoalsView({
  goals,
  fundingSources,
  transactions,
  transfers = [],
  onSaveGoal,
  onDeleteGoal,
  onRecordContribution,
  onCreateDebtFromSim,
}: GoalsViewProps) {
  const [viewMode, setViewMode] = useState<'goals' | 'simulators'>('goals');
  const [simKind, setSimKind] = useState<'education' | 'emergency' | 'loan'>('education');
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  // Education Simulator states
  const [eduTitle, setEduTitle] = useState('Dana Masuk Sekolah / Kuliah Anak');
  const [eduCurrentCost, setEduCurrentCost] = useState('25000000');
  const [eduYearsLeft, setEduYearsLeft] = useState('5');
  const [eduInflationPct, setEduInflationPct] = useState('8');

  // Emergency Fund Simulator states
  const [emgMultiplier, setEmgMultiplier] = useState<6 | 9 | 12>(9);
  const avgMonthlyExpenseFromLedger = useMemo(() => {
    const months = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense') continue;
      const mk = t.transactionDate.slice(0, 7);
      months.set(mk, (months.get(mk) || 0) + t.amount);
    }
    if (months.size === 0) return 5_000_000;
    const total = Array.from(months.values()).reduce((a, b) => a + b, 0);
    return Math.round(total / months.size);
  }, [transactions]);

  const avgMonthlyIncomeFromLedger = useMemo(() => {
    const months = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'income') continue;
      const mk = t.transactionDate.slice(0, 7);
      months.set(mk, (months.get(mk) || 0) + t.amount);
    }
    if (months.size === 0) return 0;
    const total = Array.from(months.values()).reduce((a, b) => a + b, 0);
    return Math.round(total / months.size);
  }, [transactions]);

  const [emgMonthlyExpenseInput, setEmgMonthlyExpenseInput] = useState(() =>
    String(avgMonthlyExpenseFromLedger),
  );

  // Loan / KPR Simulator states
  const [loanTitle, setLoanTitle] = useState('Cicilan Rumah / Kendaraan');
  const [loanPriceInput, setLoanPriceInput] = useState('350000000');
  const [loanDpInput, setLoanDpInput] = useState('70000000');
  const [loanTenorMonths, setLoanTenorMonths] = useState('60');
  const [loanRatePct, setLoanRatePct] = useState('7.5');
  const [loanMethod, setLoanMethod] = useState<'effective' | 'flat'>('effective');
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
      const bal = computeFundingSourceStats(src, transactions, transfers).currentBalance;
      map.set(src.id, Math.max(0, bal));
    });
    return map;
  }, [fundingSources, transactions, transfers]);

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

  const totalCashBalance = useMemo(
    () => Array.from(sourceBalances.values()).reduce((s, v) => s + v, 0),
    [sourceBalances],
  );

  const totalTargetAll = useMemo(
    () => enrichedGoals.reduce((sum, g) => sum + g.targetAmount, 0),
    [enrichedGoals],
  );

  const totalSavedAll = useMemo(
    () => enrichedGoals.reduce((sum, g) => sum + g.effectiveSaved, 0),
    [enrichedGoals],
  );

  function openNew() {
    setEditingGoalId(null);
    setTitle('');
    setCategory('Dana Darurat');
    setTargetInput('');
    setSavedInput('');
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
    const targetAmount = Math.max(0, Number(targetInput.replace(/[^\d]/g, '') || '0'));
    const savedAmount = Math.max(0, Number(savedInput.replace(/[^\d]/g, '') || '0'));
    if (!title.trim() || targetAmount <= 0) return;

    const existing = editingGoalId ? goals.find((g) => g.id === editingGoalId) : undefined;
    onSaveGoal({
      id: existing ? existing.id : `goal-${Date.now()}`,
      title: title.trim(),
      category,
      targetAmount,
      savedAmount: linkedSourceId ? 0 : savedAmount,
      targetDate,
      linkedSourceId,
      notes: notes.trim(),
      createdAt: existing ? existing.createdAt : getTodayDateString(),
    });
    setShowForm(false);
  }

  function handleQuickDeposit(g: SavingsGoal) {
    const addAmount = Math.max(0, Number(depositInput.replace(/[^\d]/g, '') || '0'));
    if (addAmount <= 0) return;
    onRecordContribution(g, addAmount);
    setContributingGoalId(null);
    setDepositInput('');
  }

  // Education calculations
  const eduPresent = Math.max(0, Number(eduCurrentCost.replace(/[^\d]/g, '') || '0'));
  const eduYears = Math.max(1, Math.min(25, Number(eduYearsLeft) || 1));
  const eduInfl = Math.max(0, Math.min(30, Number(eduInflationPct) || 0)) / 100;
  const eduFutureCost = Math.round(eduPresent * Math.pow(1 + eduInfl, eduYears));
  const eduMonthlyNeed = Math.ceil(eduFutureCost / (eduYears * 12));

  // Emergency calculations
  const emgMonthly = Math.max(0, Number(emgMonthlyExpenseInput.replace(/[^\d]/g, '') || '0'));
  const emgTarget = emgMonthly * emgMultiplier;
  const emgGap = Math.max(0, emgTarget - totalCashBalance);

  // Loan calculations
  const loanPrice = Math.max(0, Number(loanPriceInput.replace(/[^\d]/g, '') || '0'));
  const loanDp = Math.max(0, Math.min(loanPrice, Number(loanDpInput.replace(/[^\d]/g, '') || '0')));
  const loanPrincipal = Math.max(0, loanPrice - loanDp);
  const tenor = Math.max(1, Math.min(360, Number(loanTenorMonths) || 12));
  const annualRate = Math.max(0, Math.min(50, Number(loanRatePct) || 0)) / 100;
  const monthlyRate = annualRate / 12;

  const loanMonthlyInstallment = useMemo(() => {
    if (loanPrincipal <= 0) return 0;
    if (loanMethod === 'flat') {
      const totalInterest = loanPrincipal * annualRate * (tenor / 12);
      return Math.round((loanPrincipal + totalInterest) / tenor);
    }
    if (monthlyRate === 0) return Math.round(loanPrincipal / tenor);
    const factor = Math.pow(1 + monthlyRate, tenor);
    return Math.round((loanPrincipal * monthlyRate * factor) / (factor - 1));
  }, [loanPrincipal, loanMethod, annualRate, tenor, monthlyRate]);

  const loanTotalPayable = loanMonthlyInstallment * tenor;
  const loanTotalInterest = Math.max(0, loanTotalPayable - loanPrincipal);
  const loanIncomeRatioPct =
    avgMonthlyIncomeFromLedger > 0
      ? Math.round((loanMonthlyInstallment / avgMonthlyIncomeFromLedger) * 100)
      : null;

  function handleSaveSimGoal(titleVal: string, catVal: GoalCategory, targetAmt: number, yearsAhead: number) {
    const now = new Date();
    const targetYear = now.getFullYear() + yearsAhead;
    const targetMonth = `${targetYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    onSaveGoal({
      id: `goal-${Date.now()}`,
      title: titleVal.slice(0, 80),
      category: catVal,
      targetAmount: Math.max(1000, targetAmt),
      savedAmount: 0,
      targetDate: yearsAhead > 0 ? targetMonth : '',
      linkedSourceId: '',
      notes: 'Dibuat dari Simulasi Masa Depan',
      createdAt: getTodayDateString(),
    });
    setSimFeedback(`Target "${titleVal}" ditambahkan ke Daftar Target Tabungan.`);
    setViewMode('goals');
  }

  function handleSaveSimDebt() {
    if (!onCreateDebtFromSim || loanTotalPayable <= 0) return;
    onCreateDebtFromSim({
      id: `debt-${Date.now()}`,
      kind: 'debt',
      counterparty: 'Lembaga Pembiayaan / Bank',
      title: loanTitle.trim() || 'Cicilan Terjadwal',
      totalAmount: loanTotalPayable,
      paidAmount: 0,
      dueDate: '',
      notes: `Simulasi ${tenor}x ±${formatRupiah(loanMonthlyInstallment)}/bln (${loanMethod === 'flat' ? 'Flat' : 'Efektif'})`,
      payments: [],
      createdAt: getTodayDateString(),
    });
    setSimFeedback('Jadwal cicilan disimpan ke menu Hutang & Piutang.');
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Target Tabungan & Simulasi Masa Depan
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Rencanakan dana darurat, pendidikan anak, liburan, atau simulasikan cicilan KPR dengan target bulanan otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('goals')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'goals' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Daftar Target ({enrichedGoals.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSimFeedback(null);
                setViewMode('simulators');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'simulators'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Simulasi & Kalkulator</span>
            </button>
          </div>

          {viewMode === 'goals' && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Target</span>
            </button>
          )}
        </div>
      </section>

      {simFeedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-4 py-2.5">
          {simFeedback}
        </p>
      )}

      {viewMode === 'goals' && enrichedGoals.length > 0 && (
        <div className="bg-surface border border-line rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <span className="text-ink-muted">Akumulasi Progres Seluruh Target</span>
          <span className="font-mono font-semibold tabular-nums text-ink">
            {formatRupiah(totalSavedAll)}{' '}
            <span className="text-ink-subtle font-normal">/ {formatRupiah(totalTargetAll)}</span>
          </span>
        </div>
      )}

      {viewMode === 'simulators' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-subtle pb-4">
            <button
              type="button"
              onClick={() => setSimKind('education')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                simKind === 'education'
                  ? 'border-brand bg-brand-soft text-brand-ink'
                  : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Dana Pendidikan Anak</span>
            </button>
            <button
              type="button"
              onClick={() => setSimKind('emergency')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                simKind === 'emergency'
                  ? 'border-brand bg-brand-soft text-brand-ink'
                  : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Dana Darurat Ideal</span>
            </button>
            <button
              type="button"
              onClick={() => setSimKind('loan')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                simKind === 'loan'
                  ? 'border-brand bg-brand-soft text-brand-ink'
                  : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Simulasi Cicilan / KPR</span>
            </button>
          </div>

          {simKind === 'education' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Nama Rencana Pendidikan
                  </label>
                  <input
                    type="text"
                    value={eduTitle}
                    onChange={(e) => setEduTitle(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Biaya Masuk Saat Ini (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={eduCurrentCost}
                    onChange={(e) => setEduCurrentCost(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Waktu Persiapan (Tahun)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={eduYearsLeft}
                    onChange={(e) => setEduYearsLeft(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Asumsi Inflasi Pendidikan (% / tahun)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step="0.5"
                    value={eduInflationPct}
                    onChange={(e) => setEduInflationPct(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-hover border border-line rounded-xl p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs text-ink-subtle">
                    Perkiraan Biaya {eduYears} Tahun Lagi
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-ink">
                    {formatRupiah(eduFutureCost)}
                  </p>
                </div>
                <div className="pt-3 border-t border-line-subtle space-y-1">
                  <p className="text-xs text-ink-subtle">
                    Sisihan Tabungan yang Disarankan ({eduYears * 12} bulan)
                  </p>
                  <p className="text-lg font-bold font-mono tabular-nums text-brand-ink">
                    {formatRupiah(eduMonthlyNeed)} / bulan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSaveSimGoal(eduTitle.trim() || 'Dana Pendidikan', 'Pendidikan', eduFutureCost, eduYears)
                  }
                  className="w-full py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  Jadikan Target Tabungan
                </button>
              </div>
            </div>
          )}

          {simKind === 'emergency' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-ink-muted">
                      Pengeluaran Rutin Bulanan Keluarga (Rp)
                    </label>
                    <button
                      type="button"
                      onClick={() => setEmgMonthlyExpenseInput(String(avgMonthlyExpenseFromLedger))}
                      className="text-xs font-medium text-brand-ink hover:underline"
                    >
                      Ambil Rata-rata Buku Kas
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={emgMonthlyExpenseInput}
                    onChange={(e) => setEmgMonthlyExpenseInput(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-ink-muted">Skala Ketahanan Ideal</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        [6, '6 Bulan (Minimal)'],
                        [9, '9 Bulan (Menikah)'],
                        [12, '12 Bulan (+ Anak)'],
                      ] as const
                    ).map(([mult, label]) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setEmgMultiplier(mult)}
                        className={`py-2.5 px-3 text-xs font-medium rounded-lg border transition-colors ${
                          emgMultiplier === mult
                            ? 'border-brand bg-brand-soft text-brand-ink'
                            : 'border-line text-ink-muted hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-hover border border-line rounded-xl p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs text-ink-subtle">Target Dana Darurat Ideal ({emgMultiplier}x)</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-ink">
                    {formatRupiah(emgTarget)}
                  </p>
                </div>
                <div className="pt-3 border-t border-line-subtle space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-subtle">Saldo Sumber Dana Saat Ini</span>
                    <span className="font-mono tabular-nums font-medium text-ink">
                      {formatRupiah(totalCashBalance)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-subtle">Kekurangan Target</span>
                    <span className="font-mono tabular-nums font-semibold text-brand-ink">
                      {emgGap === 0 ? 'Sudah Terpenuhi' : formatRupiah(emgGap)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSaveSimGoal(`Dana Darurat ${emgMultiplier} Bulan`, 'Dana Darurat', emgTarget, 1)
                  }
                  className="w-full py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  Jadikan Target Tabungan
                </button>
              </div>
            </div>
          )}

          {simKind === 'loan' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Nama Rencana Cicilan / KPR
                  </label>
                  <input
                    type="text"
                    value={loanTitle}
                    onChange={(e) => setLoanTitle(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Harga Properti / Barang (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={loanPriceInput}
                    onChange={(e) => setLoanPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Uang Muka / DP (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={loanDpInput}
                    onChange={(e) => setLoanDpInput(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Tenor (Bulan)</label>
                  <input
                    type="number"
                    min={1}
                    max={360}
                    value={loanTenorMonths}
                    onChange={(e) => setLoanTenorMonths(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Margin / Bunga per Tahun (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.1"
                    value={loanRatePct}
                    onChange={(e) => setLoanRatePct(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <span className="text-xs text-ink-muted">Metode Hitung:</span>
                  <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
                    {(
                      [
                        ['effective', 'Efektif / Anuitas'],
                        ['flat', 'Flat'],
                      ] as const
                    ).map(([mVal, mLabel]) => (
                      <button
                        key={mVal}
                        type="button"
                        onClick={() => setLoanMethod(mVal)}
                        className={`px-3 py-1 text-xs font-medium rounded-md ${
                          loanMethod === mVal ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                        }`}
                      >
                        {mLabel}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-hover border border-line rounded-xl p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs text-ink-subtle">Estimasi Cicilan per Bulan</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-ink">
                    {formatRupiah(loanMonthlyInstallment)}
                  </p>
                  {loanIncomeRatioPct !== null && (
                    <p
                      className={`text-xs font-medium ${
                        loanIncomeRatioPct <= 30
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : loanIncomeRatioPct <= 40
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      Porsi {loanIncomeRatioPct}% dari rata-rata pemasukan (batas aman ≤ 30%)
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-line-subtle space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-subtle">Pokok Pinjaman</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatRupiah(loanPrincipal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-subtle">Total Margin / Bunga</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatRupiah(loanTotalInterest)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold">
                    <span className="text-ink">Total Pengembalian ({tenor}x)</span>
                    <span className="font-mono tabular-nums text-ink">
                      {formatRupiah(loanTotalPayable)}
                    </span>
                  </div>
                </div>

                {onCreateDebtFromSim && loanTotalPayable > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveSimDebt}
                    className="w-full py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                  >
                    Simpan ke Hutang & Piutang
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Add/Edit Goal Form */}
      {viewMode === 'goals' && showForm && (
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
      {viewMode === 'goals' && (enrichedGoals.length === 0 ? (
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
      ))}
    </div>
  );
}
