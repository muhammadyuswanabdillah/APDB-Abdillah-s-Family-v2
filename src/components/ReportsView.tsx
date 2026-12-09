import { useMemo, useState } from 'react';
import { BarChart3, Printer } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  shiftMonthKey,
} from '../lib/constants';
import { FundingSource, TransactionItem } from '../types/finance';

interface ReportsViewProps {
  appName: string;
  familyName: string;
  monthKey: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
}

export function ReportsView({
  appName,
  familyName,
  monthKey,
  transactions,
  fundingSources,
}: ReportsViewProps) {
  const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);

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
    const init = fundingSources.reduce((s, f) => s + f.initialBalance, 0);
    const inc = transactions
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const exp = transactions
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    return init + inc - exp;
  }, [fundingSources, transactions]);

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Grafik Tren {rangeMonths} Bulan & Ekspor PDF
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Bandingkan pemasukan dan pengeluaran antarbulan serta cetak atau simpan laporan keuangan keluarga dalam format PDF.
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
    </div>
  );
}
