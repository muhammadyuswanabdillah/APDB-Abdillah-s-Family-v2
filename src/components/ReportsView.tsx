import { FormEvent, useMemo, useState } from 'react';
import { BarChart3, Download, Loader2, Printer, Send, Sparkles } from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  shiftMonthKey,
} from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  CategoryBudget,
  FundingSource,
  SavingsGoal,
  TransactionItem,
  TransferRecord,
} from '../types/finance';

interface ReportsViewProps {
  appName: string;
  familyName: string;
  monthKey: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets?: CategoryBudget[];
  goals?: SavingsGoal[];
  transfers?: TransferRecord[];
}

interface AiInsightResult {
  headline: string;
  answer: string;
  highlights: string[];
  recommendations: string[];
}

export function ReportsView({
  appName,
  familyName,
  monthKey,
  transactions,
  fundingSources,
  budgets = [],
  goals = [],
  transfers = [],
}: ReportsViewProps) {
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);
  const [selectedYear, setSelectedYear] = useState<string>(() => monthKey.slice(0, 4));
  const [questionInput, setQuestionInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiInsightResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const yearSet = new Set<string>([monthKey.slice(0, 4)]);
    for (const t of transactions) {
      const y = t.transactionDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) yearSet.add(y);
    }
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [monthKey, transactions]);

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : availableYears[0] || monthKey.slice(0, 4);

  const monthSeries = useMemo(() => {
    const keys: string[] = [];
    for (let i = rangeMonths - 1; i >= 0; i -= 1) {
      keys.push(shiftMonthKey(monthKey, -i));
    }

    return keys.map((mk) => {
      const txs = transactions.filter((t) => t.transactionDate.startsWith(mk));
      const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const net = income - expense;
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
        net,
        count: txs.length,
      };
    });
  }, [monthKey, rangeMonths, transactions]);

  const maxBarValue = useMemo(() => {
    const maxVal = monthSeries.reduce(
      (acc, m) => Math.max(acc, m.income, m.expense),
      0,
    );
    return maxVal > 0 ? maxVal : 1;
  }, [monthSeries]);

  const totalIncomeRange = monthSeries.reduce((s, m) => s + m.income, 0);
  const totalExpenseRange = monthSeries.reduce((s, m) => s + m.expense, 0);
  const netRange = totalIncomeRange - totalExpenseRange;
  const savingsRate = totalIncomeRange > 0 ? (netRange / totalIncomeRange) * 100 : 0;

  const activeMonths = monthSeries.filter((m) => m.income > 0 || m.expense > 0);
  const avgMonthlyExpense =
    activeMonths.length > 0 ? totalExpenseRange / activeMonths.length : 0;

  const topCategories = useMemo(() => {
    const monthSet = new Set(monthSeries.map((m) => m.monthKey));
    const rangeTx = transactions.filter(
      (t) => t.type === 'expense' && monthSet.has(t.transactionDate.slice(0, 7)),
    );
    return EXPENSE_CATEGORIES.map((cat) => {
      const total = rangeTx
        .filter((t) => t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      return {
        category: cat,
        total,
        share: totalExpenseRange > 0 ? (total / totalExpenseRange) * 100 : 0,
      };
    })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [monthSeries, transactions, totalExpenseRange]);

  const totalBalanceNow = useMemo(() => {
    return fundingSources.reduce(
      (sum, src) => sum + computeFundingSourceStats(src, transactions, transfers).currentBalance,
      0,
    );
  }, [fundingSources, transactions, transfers]);

  const yearlySummary = useMemo(() => {
    const yearTxs = transactions.filter((t) => t.transactionDate.startsWith(`${activeYear}-`));
    const months = Array.from({ length: 12 }, (_, idx) => {
      const mk = `${activeYear}-${String(idx + 1).padStart(2, '0')}`;
      const mTxs = yearTxs.filter((t) => t.transactionDate.startsWith(mk));
      const income = mTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = mTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        monthKey: mk,
        label: new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(
          new Date(Number(activeYear), idx, 1),
        ),
        income,
        expense,
        net: income - expense,
        count: mTxs.length,
      };
    });

    const totalIncome = months.reduce((s, m) => s + m.income, 0);
    const totalExpense = months.reduce((s, m) => s + m.expense, 0);
    const totalNet = totalIncome - totalExpense;
    const savingsRatePct = totalIncome > 0 ? (totalNet / totalIncome) * 100 : 0;
    const activeMonthCount = months.filter((m) => m.income > 0 || m.expense > 0).length;

    const topCats = EXPENSE_CATEGORIES.map((cat) => {
      const total = yearTxs
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      return {
        category: cat,
        total,
        share: totalExpense > 0 ? (total / totalExpense) * 100 : 0,
      };
    })
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    return {
      yearTxs,
      months,
      totalIncome,
      totalExpense,
      totalNet,
      savingsRatePct,
      activeMonthCount,
      topCats,
    };
  }, [activeYear, transactions]);

  function escapeCsvCell(value: string | number): string {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function handleDownloadYearlyCsv() {
    const lines: string[] = [];
    lines.push(
      [
        `REKAP TAHUNAN ${activeYear}`,
        familyName,
        `Total Pemasukan: ${yearlySummary.totalIncome}`,
        `Total Pengeluaran: ${yearlySummary.totalExpense}`,
        `Selisih Bersih: ${yearlySummary.totalNet}`,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    lines.push('');
    lines.push(['Bulan', 'Pemasukan (Rp)', 'Pengeluaran (Rp)', 'Selisih Bersih (Rp)', 'Jumlah Transaksi'].join(','));
    for (const m of yearlySummary.months) {
      lines.push(
        [m.label, m.income, m.expense, m.net, m.count].map(escapeCsvCell).join(','),
      );
    }
    lines.push(
      [
        `TOTAL ${activeYear}`,
        yearlySummary.totalIncome,
        yearlySummary.totalExpense,
        yearlySummary.totalNet,
        yearlySummary.yearTxs.length,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    if (yearlySummary.yearTxs.length > 0) {
      lines.push('');
      lines.push(
        ['Tanggal', 'Jenis', 'Kategori', 'Nominal (Rp)', 'Sumber Dana', 'Anggota', 'Keterangan'].join(','),
      );
      const sorted = [...yearlySummary.yearTxs].sort((a, b) =>
        a.transactionDate.localeCompare(b.transactionDate),
      );
      for (const tx of sorted) {
        lines.push(
          [
            tx.transactionDate,
            tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
            tx.category,
            tx.amount,
            tx.fundingSourceName || '-',
            tx.memberName || '-',
            tx.description || '',
          ]
            .map(escapeCsvCell)
            .join(','),
        );
      }
    }

    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `kas-keluarga-tahunan-${activeYear}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  function handlePrintPdf() {
    window.print();
  }

  async function requestAiInsight(customQuestion?: string) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setAiError('Sesi login tidak valid. Silakan masuk ulang.');
      return;
    }

    const currentMonthTxs = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
    const prevMonthKey = shiftMonthKey(monthKey, -1);
    const prevMonthTxs = transactions.filter((t) => t.transactionDate.startsWith(prevMonthKey));

    const monthIncome = currentMonthTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const monthExpense = currentMonthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const prevMonthExpense = prevMonthTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const monthCategoryBreakdown = EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      spent: currentMonthTxs
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0),
    })).filter((c) => c.spent > 0);

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: customQuestion || '',
          summaryContext: {
            monthLabel: formatMonthLabel(monthKey),
            totalBalanceNow,
            monthIncome,
            monthExpense,
            prevMonthExpense,
            monthCategoryBreakdown,
            rangeMonths,
            totalIncomeRange,
            totalExpenseRange,
            savingsRatePct: Number(savingsRate.toFixed(1)),
            budgetsCount: budgets.filter((b) => b.monthlyLimit > 0).length,
            goalsCount: goals.length,
          },
        }),
      });
      const data = (await res.json()) as AiInsightResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mendapatkan analisis AI.');
      }
      setAiResult(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi layanan analisis AI.');
    } finally {
      setAiLoading(false);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!questionInput.trim()) return;
    void requestAiInsight(questionInput.trim());
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Grafik Tren {rangeMonths} Bulan, AI Insight & Ekspor PDF
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Bandingkan arus kas antarbulan, tanyakan kondisi kas ke AI, serta cetak laporan keuangan keluarga dalam format PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
            {([6, 12] as const).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => setRangeMonths(len)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  rangeMonths === len
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {len} Bulan
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </section>

      {/* AI Financial Insights & Q&A */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-5 h-5 text-brand shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-semibold text-ink">
                Asisten Analisis Keuangan Keluarga (AI)
              </h3>
              <p className="text-xs text-ink-subtle">
                Dapatkan evaluasi kesehatan arus kas bulan {formatMonthLabel(monthKey)} atau ajukan pertanyaan langsung.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void requestAiInsight()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap disabled:opacity-60"
          >
            {aiLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisis Bulan Ini (AI)</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleAskSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            maxLength={300}
            placeholder="Tanya AI, mis: Pos mana yang paling boros bulan ini? Berapa idealnya untuk tabungan?"
            className="flex-1 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm text-ink bg-surface border border-line rounded-lg"
          />
          <button
            type="submit"
            disabled={aiLoading || !questionInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Tanya AI</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            'Evaluasi rasio tabungan keluarga saat ini',
            'Pos pengeluaran mana yang perlu ditekan bulan ini?',
            'Saran alokasi sisa saldo untuk Target Tabungan',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={aiLoading}
              onClick={() => {
                setQuestionInput(preset);
                void requestAiInsight(preset);
              }}
              className="px-3 py-1.5 text-[11px] font-medium text-ink-muted bg-surface-hover border border-line rounded-lg hover:text-ink transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        {aiError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {aiError}
          </p>
        )}

        {aiResult && (
          <div className="p-4 sm:p-5 rounded-xl bg-surface-hover border border-line space-y-3">
            <h4 className="text-sm font-semibold text-ink">{aiResult.headline}</h4>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed whitespace-pre-line">
              {aiResult.answer}
            </p>
            {aiResult.highlights.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink">Sorotan Utama</p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-muted">
                  {aiResult.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
            {aiResult.recommendations.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="text-xs font-semibold text-brand-ink">Saran Praktis</p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-ink-muted">
                  {aiResult.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Print-only Header */}
      <div className="hidden print:block border-b border-slate-300 pb-4 mb-4">
        <h1 className="text-xl font-bold text-slate-900">
          {appName} — Laporan Keuangan {rangeMonths} Bulan
        </h1>
        <p className="text-xs text-slate-600">
          {familyName} · Periode berakhir {formatMonthLabel(monthKey)} · Dicetak{' '}
          {new Date().toLocaleDateString('id-ID')}
        </p>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Total Pemasukan ({rangeMonths} bln)</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
            {formatRupiah(totalIncomeRange)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Total Pengeluaran ({rangeMonths} bln)</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
            {formatRupiah(totalExpenseRange)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Rata-rata Keluar / Bln</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-ink truncate">
            {formatRupiah(avgMonthlyExpense)}
          </p>
        </div>
        <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-1">
          <p className="text-xs text-ink-subtle">Rasio Tabungan</p>
          <p
            className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${
              savingsRate >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {savingsRate.toFixed(1)}%
          </p>
        </div>
      </section>

      {/* Bar Trend Visualization */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Perbandingan Arus Kas Bulanan
            </h3>
            <p className="text-xs text-ink-subtle mt-0.5">
              Hijau = Pemasukan · Merah = Pengeluaran (Saldo Total saat ini: {formatRupiah(totalBalanceNow)})
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[540px] flex items-end justify-between gap-2 sm:gap-3 h-56 pt-4 px-1 border-b border-line">
            {monthSeries.map((m) => {
              const incHeight = m.income > 0 ? Math.max((m.income / maxBarValue) * 100, 4) : 2;
              const expHeight = m.expense > 0 ? Math.max((m.expense / maxBarValue) * 100, 4) : 2;
              return (
                <div
                  key={m.monthKey}
                  className="flex-1 flex flex-col items-center justify-end gap-2 h-full group"
                  title={`${m.label} — Masuk: ${formatRupiah(m.income)} | Keluar: ${formatRupiah(m.expense)}`}
                >
                  <div className="w-full flex items-end justify-center gap-1 h-44">
                    <div
                      className="w-3 sm:w-4 bg-emerald-600 dark:bg-emerald-500 rounded-t transition-all"
                      style={{ height: `${incHeight}%` }}
                    />
                    <div
                      className="w-3 sm:w-4 bg-red-500 dark:bg-red-400 rounded-t transition-all"
                      style={{ height: `${expHeight}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-ink-subtle pb-2 whitespace-nowrap">
                    {m.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Breakdown Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-subtle">
                <th className="py-2.5 px-3">Bulan</th>
                <th className="py-2.5 px-3 text-right">Pemasukan</th>
                <th className="py-2.5 px-3 text-right">Pengeluaran</th>
                <th className="py-2.5 px-3 text-right">Selisih Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {monthSeries.map((m) => (
                <tr key={m.monthKey}>
                  <td className="py-2.5 px-3 font-medium text-ink whitespace-nowrap">
                    {m.label}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {formatRupiah(m.income)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400 whitespace-nowrap">
                    {formatRupiah(m.expense)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      m.net >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatRupiah(m.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Expense Categories in Range */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-ink">
          Pos Pengeluaran Terbesar ({rangeMonths} Bulan Terakhir)
        </h3>
        {topCategories.length === 0 ? (
          <p className="text-xs text-ink-subtle">
            Belum ada catatan pengeluaran pada rentang {rangeMonths} bulan ini.
          </p>
        ) : (
          <div className="divide-y divide-line-subtle">
            {topCategories.map((c, idx) => (
              <div
                key={c.category}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-ink-subtle">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="font-medium text-ink truncate">{c.category}</span>
                </div>
                <div className="flex items-baseline gap-3 shrink-0 font-mono tabular-nums">
                  <span className="font-semibold text-ink">{formatRupiah(c.total)}</span>
                  <span className="text-xs text-ink-subtle w-12 text-right">
                    {c.share.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Yearly Recap & Annual CSV Export */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div>
            <h3 className="text-base font-semibold text-ink">
              Rekap Tahunan {activeYear} & Ekspor CSV
            </h3>
            <p className="text-xs text-ink-subtle mt-0.5">
              Ringkasan akumulasi Januari–Desember {activeYear} ({yearlySummary.activeMonthCount} bulan aktif ·{' '}
              {yearlySummary.yearTxs.length} transaksi).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <select
              aria-label="Pilih tahun laporan"
              value={activeYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 min-h-[40px] text-xs font-mono font-semibold text-ink bg-surface border border-line rounded-lg"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleDownloadYearlyCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV Tahunan</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Pemasukan {activeYear}</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 truncate">
              {formatRupiah(yearlySummary.totalIncome)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Pengeluaran {activeYear}</p>
            <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-red-600 dark:text-red-400 truncate">
              {formatRupiah(yearlySummary.totalExpense)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Surplus / Defisit {activeYear}</p>
            <p
              className={`text-sm sm:text-base font-bold font-mono tabular-nums truncate ${
                yearlySummary.totalNet >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatRupiah(yearlySummary.totalNet)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-hover border border-line-subtle space-y-1">
            <p className="text-[11px] text-ink-subtle">Rasio Tabungan Tahunan</p>
            <p
              className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                yearlySummary.savingsRatePct >= 0 ? 'text-brand-ink' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {yearlySummary.savingsRatePct.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-hover text-[11px] font-medium text-ink-subtle">
                  <th className="py-2 px-3">Bulan</th>
                  <th className="py-2 px-3 text-right">Pemasukan</th>
                  <th className="py-2 px-3 text-right">Pengeluaran</th>
                  <th className="py-2 px-3 text-right">Selisih</th>
                  <th className="py-2 px-3 text-right">Trx</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {yearlySummary.months.map((m) => (
                  <tr key={m.monthKey} className={m.count === 0 ? 'opacity-55' : ''}>
                    <td className="py-2 px-3 font-medium text-ink whitespace-nowrap">{m.label}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {formatRupiah(m.income)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400 whitespace-nowrap">
                      {formatRupiah(m.expense)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        m.net >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatRupiah(m.net)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-ink-subtle">
                      {m.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-4 bg-surface-hover border border-line-subtle rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-semibold text-ink">
              5 Pos Pengeluaran Teratas {activeYear}
            </h4>
            {yearlySummary.topCats.length === 0 ? (
              <p className="text-xs text-ink-subtle">
                Belum ada pengeluaran tercatat pada tahun {activeYear}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {yearlySummary.topCats.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink truncate">{cat.category}</span>
                      <span className="font-mono tabular-nums text-ink-subtle shrink-0">
                        {formatRupiah(cat.total)} ({cat.share.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, cat.share))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
