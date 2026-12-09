import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Receipt, Sparkles } from 'lucide-react';
import { formatRupiah } from '../lib/constants';
import { TransactionPrefill } from './TransactionModal';

interface ZakatThrViewProps {
  monthIncomeTotal: number;
  totalBalance: number;
  defaultSourceId: string;
  onRecordToLedger: (prefill: TransactionPrefill) => void;
}

interface ThrAllocationItem {
  id: string;
  label: string;
  category: string;
  percent: number;
}

const DEFAULT_THR_ALLOCATIONS: ThrAllocationItem[] = [
  { id: 'zakat', label: 'Zakat Fitrah / Mal & Sedekah', category: 'Kasih Orang Tua', percent: 10 },
  { id: 'parents', label: 'Orang Tua & Mertua', category: 'Kasih Orang Tua', percent: 20 },
  { id: 'mudik', label: 'Mudik & Transportasi', category: 'BBM', percent: 20 },
  { id: 'festive', label: 'Hidangan, Baju & Amplop Lebaran', category: 'Keperluan Rumah Tangga', percent: 25 },
  { id: 'savings', label: 'Simpanan / Dana Darurat Keluarga', category: 'Dana Liburan', percent: 25 },
];

export function ZakatThrView({
  monthIncomeTotal,
  totalBalance,
  defaultSourceId,
  onRecordToLedger,
}: ZakatThrViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'zakat' | 'thr'>('zakat');

  // Zakat states
  const [goldPriceInput, setGoldPriceInput] = useState('1500000');
  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState(() =>
    monthIncomeTotal > 0 ? String(Math.round(monthIncomeTotal)) : '',
  );
  const [monthlyBonusInput, setMonthlyBonusInput] = useState('0');
  const [malAssetsInput, setMalAssetsInput] = useState(() =>
    totalBalance > 0 ? String(Math.round(totalBalance)) : '',
  );
  const [malDebtInput, setMalDebtInput] = useState('0');

  // THR states
  const [thrTotalInput, setThrTotalInput] = useState('10000000');
  const [allocations, setAllocations] = useState<ThrAllocationItem[]>(DEFAULT_THR_ALLOCATIONS);

  const goldPrice = Math.max(100_000, Number(goldPriceInput.replace(/[^\d]/g, '') || '1500000'));
  const nisabYearly = goldPrice * 85;
  const nisabMonthly = Math.round(nisabYearly / 12);

  const monthlyIncome = Number(monthlyIncomeInput.replace(/[^\d]/g, '') || '0');
  const monthlyBonus = Number(monthlyBonusInput.replace(/[^\d]/g, '') || '0');
  const totalMonthlyGross = monthlyIncome + monthlyBonus;
  const isIncomeZakatObligatory = totalMonthlyGross >= nisabMonthly;
  const incomeZakatAmount = isIncomeZakatObligatory ? Math.round(totalMonthlyGross * 0.025) : 0;

  const malAssets = Number(malAssetsInput.replace(/[^\d]/g, '') || '0');
  const malDebt = Number(malDebtInput.replace(/[^\d]/g, '') || '0');
  const netMalAssets = Math.max(0, malAssets - malDebt);
  const isMalZakatObligatory = netMalAssets >= nisabYearly;
  const malZakatAmount = isMalZakatObligatory ? Math.round(netMalAssets * 0.025) : 0;

  const thrTotal = Number(thrTotalInput.replace(/[^\d]/g, '') || '0');
  const totalPercent = useMemo(
    () => allocations.reduce((sum, item) => sum + item.percent, 0),
    [allocations],
  );

  function updateAllocationPercent(id: string, val: number) {
    const safeVal = Math.max(0, Math.min(100, Math.round(val) || 0));
    setAllocations((prev) => prev.map((a) => (a.id === id ? { ...a, percent: safeVal } : a)));
  }

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Kalkulator Zakat & Alokasi THR Keluarga
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Hitung kewajiban Zakat Penghasilan & Zakat Mal berdasarkan nisab 85 gram emas serta rencanakan pembagian dana THR secara proporsional.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start sm:self-center shrink-0">
          <button
            type="button"
            onClick={() => setActiveSubTab('zakat')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeSubTab === 'zakat' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Kalkulator Zakat
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('thr')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeSubTab === 'thr' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            Alokasi THR
          </button>
        </div>
      </section>

      {activeSubTab === 'zakat' ? (
        <div className="space-y-6">
          {/* Nisab Reference */}
          <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Asumsi Harga Emas / Gram (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={new Intl.NumberFormat('id-ID').format(goldPrice)}
                onChange={(e) => setGoldPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs text-ink-subtle">Nisab Tahunan (85 gr Emas)</p>
              <p className="text-base font-bold font-mono tabular-nums text-ink">
                {formatRupiah(nisabYearly)}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-ink-subtle">Nisab Bulanan (Setara per Bulan)</p>
              <p className="text-base font-bold font-mono tabular-nums text-brand-ink">
                {formatRupiah(nisabMonthly)}
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Zakat Penghasilan */}
            <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
                <h3 className="text-base font-semibold text-ink">1. Zakat Penghasilan (2,5%)</h3>
                {monthIncomeTotal > 0 && (
                  <button
                    type="button"
                    onClick={() => setMonthlyIncomeInput(String(Math.round(monthIncomeTotal)))}
                    className="text-xs font-medium text-brand-ink hover:underline"
                  >
                    Ambil dari Kas ({formatRupiah(monthIncomeTotal)})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">
                    Penghasilan Bulanan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      monthlyIncomeInput
                        ? new Intl.NumberFormat('id-ID').format(monthlyIncome)
                        : ''
                    }
                    onChange={(e) => setMonthlyIncomeInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">
                    Bonus / Pendapatan Lain (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      monthlyBonusInput
                        ? new Intl.NumberFormat('id-ID').format(monthlyBonus)
                        : ''
                    }
                    onChange={(e) => setMonthlyBonusInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-hover border border-line space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-subtle">Total Penghasilan</span>
                  <span className="font-mono font-semibold text-ink">
                    {formatRupiah(totalMonthlyGross)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-subtle">Status Nisab Bulanan</span>
                  <span
                    className={`font-medium ${
                      isIncomeZakatObligatory
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-ink-muted'
                    }`}
                  >
                    {isIncomeZakatObligatory ? 'Mencapai Nisab (Wajib Zakat)' : 'Belum Mencapai Nisab (Infak Sunnah)'}
                  </span>
                </div>
                <div className="pt-2 border-t border-line-subtle flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Zakat 2,5% per Bulan</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-brand-ink">
                    {formatRupiah(incomeZakatAmount)}
                  </span>
                </div>
              </div>

              {incomeZakatAmount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onRecordToLedger({
                      type: 'expense',
                      category: 'Kasih Orang Tua',
                      amount: incomeZakatAmount,
                      fundingSourceId: defaultSourceId,
                      description: 'Pembayaran Zakat Penghasilan Bulanan (2,5%)',
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Catat Zakat ke Buku Kas</span>
                </button>
              )}
            </section>

            {/* Zakat Mal / Tabungan */}
            <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
                <h3 className="text-base font-semibold text-ink">2. Zakat Tabungan / Mal (2,5%)</h3>
                {totalBalance > 0 && (
                  <button
                    type="button"
                    onClick={() => setMalAssetsInput(String(Math.round(totalBalance)))}
                    className="text-xs font-medium text-brand-ink hover:underline"
                  >
                    Ambil Total Saldo ({formatRupiah(totalBalance)})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">
                    Total Tabungan / Emas / Aset (1 Haul)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={malAssetsInput ? new Intl.NumberFormat('id-ID').format(malAssets) : ''}
                    onChange={(e) => setMalAssetsInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">
                    Utang Jatuh Tempo Saat Ini (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={malDebtInput ? new Intl.NumberFormat('id-ID').format(malDebt) : ''}
                    onChange={(e) => setMalDebtInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-surface-hover border border-line space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-subtle">Harta Bersih Kena Zakat</span>
                  <span className="font-mono font-semibold text-ink">
                    {formatRupiah(netMalAssets)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-subtle">Status Nisab 85 gr Emas</span>
                  <span
                    className={`font-medium ${
                      isMalZakatObligatory
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-ink-muted'
                    }`}
                  >
                    {isMalZakatObligatory ? 'Mencapai Nisab (Wajib Zakat)' : 'Belum Mencapai Nisab Tahunan'}
                  </span>
                </div>
                <div className="pt-2 border-t border-line-subtle flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Zakat Mal 2,5% per Tahun</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-brand-ink">
                    {formatRupiah(malZakatAmount)}
                  </span>
                </div>
              </div>

              {malZakatAmount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onRecordToLedger({
                      type: 'expense',
                      category: 'Kasih Orang Tua',
                      amount: malZakatAmount,
                      fundingSourceId: defaultSourceId,
                      description: 'Pembayaran Zakat Mal / Tabungan Keluarga (2,5%)',
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <Receipt className="w-4 h-4" />
                  <span>Catat Zakat Mal ke Buku Kas</span>
                </button>
              )}
            </section>
          </div>
        </div>
      ) : (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end border-b border-line-subtle pb-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-ink-muted">
                Total Dana THR / Bonus Hari Raya (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={thrTotalInput ? new Intl.NumberFormat('id-ID').format(thrTotal) : ''}
                onChange={(e) => setThrTotalInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Contoh: 10.000.000"
                className="w-full px-3 py-2.5 min-h-[44px] text-base font-mono font-semibold text-ink bg-surface border border-line rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4">
              <div>
                <p className="text-xs text-ink-subtle">Total Persentase Terbagi</p>
                <p
                  className={`text-base font-bold font-mono tabular-nums flex items-center gap-1.5 ${
                    totalPercent === 100
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {totalPercent === 100 && <CheckCircle2 className="w-4 h-4" />}
                  <span>{totalPercent}%</span>
                  {totalPercent !== 100 && (
                    <span className="text-xs font-sans font-normal">
                      (Sisa {100 - totalPercent}%)
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllocations(DEFAULT_THR_ALLOCATIONS)}
                className="px-3 py-2 text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg"
              >
                Reset Standar
              </button>
            </div>
          </div>

          <div className="divide-y divide-line-subtle">
            {allocations.map((item) => {
              const allocatedAmt = Math.round((thrTotal * item.percent) / 100);
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="text-xs text-ink-subtle">Pos Buku Kas: {item.category}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.percent}
                        onChange={(e) => updateAllocationPercent(item.id, Number(e.target.value))}
                        className="w-16 px-2 py-1.5 text-xs font-mono text-right bg-surface border border-line rounded-lg"
                        aria-label={`Persentase ${item.label}`}
                      />
                      <span className="text-xs text-ink-subtle">%</span>
                    </div>

                    <span className="font-mono text-sm font-bold tabular-nums text-ink min-w-[120px] text-right">
                      {formatRupiah(allocatedAmt)}
                    </span>

                    {allocatedAmt > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onRecordToLedger({
                            type: 'expense',
                            category: item.category,
                            amount: allocatedAmt,
                            fundingSourceId: defaultSourceId,
                            description: `Alokasi THR: ${item.label}`,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Catat</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
