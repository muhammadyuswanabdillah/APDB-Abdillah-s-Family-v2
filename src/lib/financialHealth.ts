import {
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FundingSource,
  SavingsGoal,
  SinkingFundEnvelope,
  TransactionItem,
  TransferRecord,
} from '../types/finance';
import { getCurrentMonthKey } from './constants';
import { evaluateReminderForToday } from './notifications';
import { computeFundingSourceStats } from './transfersStorage';

export interface HealthPillarScore {
  id: string;
  label: string;
  score: number; // 0..20
  maxScore: 20;
  statusText: string;
}

export interface FinancialHealthSummary {
  totalScore: number; // 0..100
  gradeLabel: 'Sangat Sehat' | 'Sehat' | 'Perlu Perhatian' | 'Kritis';
  pillars: HealthPillarScore[];
  tips: string[];
}

export function calculateFinancialHealth(params: {
  monthKey: string;
  transactions: TransactionItem[];
  monthTransactions: TransactionItem[];
  fundingSources: FundingSource[];
  transfers: TransferRecord[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  goals: SavingsGoal[];
  debts: DebtReceivableItem[];
  sinkingFunds: SinkingFundEnvelope[];
}): FinancialHealthSummary {
  const {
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
  } = params;

  const monthIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const monthExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  // Liquid cash across funding sources + unlinked
  const sourceBalanceSum = fundingSources.reduce(
    (sum, src) => sum + computeFundingSourceStats(src, transactions, transfers).currentBalance,
    0,
  );
  const unlinkedSum = transactions
    .filter((t) => !t.fundingSourceId)
    .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  const totalLiquid = Math.max(0, sourceBalanceSum + unlinkedSum);

  // Average monthly expense across recorded months
  const monthlyExpenseMap = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const mk = t.transactionDate.slice(0, 7);
    monthlyExpenseMap.set(mk, (monthlyExpenseMap.get(mk) || 0) + t.amount);
  }
  const avgExpense =
    monthlyExpenseMap.size > 0
      ? Array.from(monthlyExpenseMap.values()).reduce((a, b) => a + b, 0) / monthlyExpenseMap.size
      : monthExpense;

  const tips: string[] = [];

  // Pillar 1: Rasio Tabungan & Surplus (0..20)
  let savingsScore = 10;
  let savingsStatus = 'Belum ada pemasukan bulan ini';
  if (monthIncome > 0) {
    const rate = ((monthIncome - monthExpense) / monthIncome) * 100;
    if (rate >= 25) {
      savingsScore = 20;
      savingsStatus = `Surplus ${rate.toFixed(0)}% (Sangat ideal)`;
    } else if (rate >= 15) {
      savingsScore = 16;
      savingsStatus = `Surplus ${rate.toFixed(0)}%`;
    } else if (rate >= 5) {
      savingsScore = 12;
      savingsStatus = `Surplus tipis ${rate.toFixed(0)}%`;
      tips.push('Tingkatkan porsi tabungan atau sisihan minimal 15–20% dari pemasukan bulanan.');
    } else if (rate >= 0) {
      savingsScore = 8;
      savingsStatus = 'Hampir impas (<5%)';
      tips.push('Arus kas bulan ini sangat tipis; evaluasi pengeluaran non-pokok sebelum akhir bulan.');
    } else {
      savingsScore = 3;
      savingsStatus = `Defisit ${Math.abs(rate).toFixed(0)}%`;
      tips.push('Pengeluaran bulan ini melebihi pemasukan; tahan belanja sekunder sementara.');
    }
  } else if (monthExpense > 0) {
    savingsScore = 4;
    savingsStatus = 'Pengeluaran tanpa pemasukan';
    tips.push('Pastikan seluruh pemasukan keluarga bulan ini sudah dicatat di Buku Kas.');
  }

  // Pillar 2: Ketahanan Dana Darurat (0..20)
  let emergencyScore = 10;
  let emergencyStatus = 'Belum cukup data pengeluaran';
  if (avgExpense > 0) {
    const coverageMonths = totalLiquid / avgExpense;
    if (coverageMonths >= 6) {
      emergencyScore = 20;
      emergencyStatus = `${coverageMonths.toFixed(1)} bln pengeluaran`;
    } else if (coverageMonths >= 3) {
      emergencyScore = 15;
      emergencyStatus = `${coverageMonths.toFixed(1)} bln (Menuju 6 bln)`;
      tips.push('Terus bangun cadangan kas hingga mencapai minimal 6 bulan pengeluaran rutin.');
    } else if (coverageMonths >= 1) {
      emergencyScore = 10;
      emergencyStatus = `${coverageMonths.toFixed(1)} bln (Rentan)`;
      tips.push('Saldo likuid masih di bawah 3 bulan pengeluaran; prioritaskan Dana Darurat.');
    } else {
      emergencyScore = 4;
      emergencyStatus = `< 1 bulan (${coverageMonths.toFixed(1)} bln)`;
      tips.push('Cadangan dana darurat masih di bawah 1 bulan pengeluaran; mulai sisihkan dari gaji berikutnya.');
    }
  } else if (totalLiquid > 0) {
    emergencyScore = 14;
    emergencyStatus = 'Saldo tersedia';
  }

  // Pillar 3: Disiplin Anggaran Bulanan (0..20)
  const activeBudgets = budgets.filter((b) => b.monthlyLimit > 0);
  let budgetScore = 10;
  let budgetStatus = 'Belum atur batas anggaran';
  if (activeBudgets.length === 0) {
    budgetScore = 10;
    budgetStatus = 'Belum ada pos anggaran';
    tips.push('Atur batas anggaran bulanan atau gunakan Pembagi Gaji 1-Klik di menu Anggaran.');
  } else {
    let withinCount = 0;
    let totalLimit = 0;
    let totalBudgetedSpent = 0;
    for (const b of activeBudgets) {
      const spent = monthTransactions
        .filter((t) => t.type === 'expense' && t.category === b.category)
        .reduce((s, t) => s + t.amount, 0);
      totalLimit += b.monthlyLimit;
      totalBudgetedSpent += spent;
      if (spent <= b.monthlyLimit) withinCount += 1;
    }
    const adherenceRatio = withinCount / activeBudgets.length;
    const totalRatio = totalLimit > 0 ? totalBudgetedSpent / totalLimit : 1;
    budgetScore = Math.round(adherenceRatio * 14 + (totalRatio <= 1 ? 6 : Math.max(0, 6 - (totalRatio - 1) * 12)));
    budgetScore = Math.max(2, Math.min(20, budgetScore));
    budgetStatus = `${withinCount}/${activeBudgets.length} pos aman`;
    if (withinCount < activeBudgets.length) {
      tips.push(`Ada ${activeBudgets.length - withinCount} kategori pengeluaran yang melebihi batas anggaran bulan ini.`);
    }
  }

  // Pillar 4: Kepatuhan Tagihan & Beban Hutang (0..20)
  const activeReminders = reminders.filter((r) => r.isActive);
  const currentMonthKey = getCurrentMonthKey();
  const overdueReminders =
    monthKey === currentMonthKey
      ? activeReminders.filter((r) => evaluateReminderForToday(r).state === 'overdue').length
      : 0;
  const openDebtsTotal = debts
    .filter((d) => d.kind === 'debt' && d.totalAmount > d.paidAmount)
    .reduce((s, d) => s + (d.totalAmount - d.paidAmount), 0);

  let obligationScore = 20;
  if (overdueReminders > 0) {
    obligationScore -= Math.min(10, overdueReminders * 5);
    tips.push(`Segera lunasi ${overdueReminders} tagihan rutin yang melewati tanggal jatuh tempo.`);
  }
  if (monthIncome > 0 && openDebtsTotal > monthIncome * 6) {
    obligationScore -= 6;
    tips.push('Total sisa kewajiban hutang cukup tinggi; fokuskan percepatan pelunasan bertahap.');
  } else if (openDebtsTotal > totalLiquid && openDebtsTotal > 0) {
    obligationScore -= 3;
  }
  obligationScore = Math.max(4, Math.min(20, obligationScore));
  const obligationStatus =
    overdueReminders > 0
      ? `${overdueReminders} tagihan telat`
      : openDebtsTotal > 0
        ? 'Tagihan tertib · Ada cicilan'
        : 'Tertib & ringan';

  // Pillar 5: Pertumbuhan Target & Sinking Fund (0..20)
  let planningScore = 8;
  let planningStatus = 'Belum ada target/amplop';
  const totalPlans = goals.length + sinkingFunds.length;
  if (totalPlans > 0) {
    const goalProgressAvg =
      goals.length > 0
        ? goals.reduce((s, g) => s + (g.targetAmount > 0 ? Math.min(1, g.savedAmount / g.targetAmount) : 0), 0) /
          goals.length
        : 0;
    const sinkProgressAvg =
      sinkingFunds.length > 0
        ? sinkingFunds.reduce(
            (s, sf) => s + (sf.targetAmount > 0 ? Math.min(1, sf.savedAmount / sf.targetAmount) : 0),
            0,
          ) / sinkingFunds.length
        : 0;
    const combinedAvg =
      goals.length > 0 && sinkingFunds.length > 0
        ? (goalProgressAvg + sinkProgressAvg) / 2
        : Math.max(goalProgressAvg, sinkProgressAvg);
    planningScore = Math.min(20, Math.round(12 + combinedAvg * 8));
    planningStatus = `${goals.length} target · ${sinkingFunds.length} amplop`;
  } else {
    tips.push('Buat Target Tabungan atau Amplop Sinking Fund untuk biaya tahunan (PBB, STNK, Qurban).');
  }

  const pillars: HealthPillarScore[] = [
    { id: 'savings', label: 'Surplus & Tabungan', score: savingsScore, maxScore: 20, statusText: savingsStatus },
    { id: 'emergency', label: 'Dana Darurat', score: emergencyScore, maxScore: 20, statusText: emergencyStatus },
    { id: 'budget', label: 'Disiplin Anggaran', score: budgetScore, maxScore: 20, statusText: budgetStatus },
    { id: 'obligations', label: 'Tagihan & Hutang', score: obligationScore, maxScore: 20, statusText: obligationStatus },
    { id: 'planning', label: 'Target & Sinking Fund', score: planningScore, maxScore: 20, statusText: planningStatus },
  ];

  const totalScore = Math.max(
    0,
    Math.min(
      100,
      pillars.reduce((sum, p) => sum + p.score, 0),
    ),
  );

  let gradeLabel: FinancialHealthSummary['gradeLabel'] = 'Sangat Sehat';
  if (totalScore < 45) gradeLabel = 'Kritis';
  else if (totalScore < 65) gradeLabel = 'Perlu Perhatian';
  else if (totalScore < 80) gradeLabel = 'Sehat';

  if (tips.length === 0) {
    tips.push('Kondisi kas keluarga sangat terjaga! Pertahankan konsistensi sisihan target dan amplop tahunan.');
  }

  return {
    totalScore,
    gradeLabel,
    pillars,
    tips: tips.slice(0, 2),
  };
}
