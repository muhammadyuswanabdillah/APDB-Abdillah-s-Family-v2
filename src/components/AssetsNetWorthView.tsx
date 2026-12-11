import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarClock,
  Coins,
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ASSET_CATEGORIES } from '../lib/assetsStorage';
import { formatRupiah, formatShortDate, getTodayDateString, SCHEMA_LIMITS } from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import {
  buildSampleWarrantyItems,
  CurrencyCode,
  CurrencyRatesToIdr,
  getDefaultCurrencyRates,
  getSavedCurrencyRates,
  getSavedWarrantyItems,
  saveCurrencyRates,
  saveWarrantyItems,
  SUPPORTED_FOREIGN_CURRENCIES,
  WARRANTY_CATEGORIES,
  WarrantyCategory,
  WarrantyTaxItem,
} from '../lib/warrantyStorage';
import {
  ActiveTab,
  AssetCategory,
  DebtReceivableItem,
  FamilyAssetItem,
  FundingSource,
  TransactionItem,
  TransferRecord,
} from '../types/finance';
import { AnimatedRupiah } from './AnimatedRupiah';

type AssetSectionTab = 'wealth' | 'warranty' | 'currency';

interface AssetsNetWorthViewProps {
  uid?: string;
  assets: FamilyAssetItem[];
  goldPricePerGram: number;
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers: TransferRecord[];
  debts: DebtReceivableItem[];
  syncedWarranties?: WarrantyTaxItem[];
  syncedFxRates?: CurrencyRatesToIdr;
  onSaveAsset: (asset: FamilyAssetItem) => void;
  onDeleteAsset: (id: string) => void;
  onUpdateGoldPrice: (price: number) => void;
  onSaveWarrantyItem?: (item: WarrantyTaxItem) => void;
  onDeleteWarrantyItem?: (id: string) => void;
  onUpdateFxRates?: (rates: CurrencyRatesToIdr) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

function computeDaysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return 9999;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

function addOneYearToDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return getTodayDateString();
  const next = new Date(y + 1, m - 1, d);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate(),
  ).padStart(2, '0')}`;
}

export function AssetsNetWorthView({
  uid = 'default',
  assets,
  goldPricePerGram,
  fundingSources,
  transactions,
  transfers,
  debts,
  syncedWarranties,
  syncedFxRates,
  onSaveAsset,
  onDeleteAsset,
  onUpdateGoldPrice,
  onSaveWarrantyItem,
  onDeleteWarrantyItem,
  onUpdateFxRates,
  onNavigateTab,
}: AssetsNetWorthViewProps) {
  const [sectionTab, setSectionTab] = useState<AssetSectionTab>('wealth');

  // Wealth / Assets state
  const [filterCategory, setFilterCategory] = useState<'Semua' | AssetCategory>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('Emas & Logam Mulia');
  const [goldGramsInput, setGoldGramsInput] = useState('');
  const [valueInput, setValueInput] = useState('');
  const [notes, setNotes] = useState('');
  const [goldInput, setGoldInput] = useState(String(goldPricePerGram));

  // Warranty & STNK Tracker state (uses cloud-synced prop when provided)
  const [localWarrantyItems, setLocalWarrantyItems] = useState<WarrantyTaxItem[]>(() =>
    getSavedWarrantyItems(uid),
  );
  const warrantyItems = syncedWarranties ?? localWarrantyItems;
  const [showWarrantyForm, setShowWarrantyForm] = useState(false);
  const [editingWarrantyId, setEditingWarrantyId] = useState<string | null>(null);
  const [warName, setWarName] = useState('');
  const [warCategory, setWarCategory] = useState<WarrantyCategory>('Pajak & STNK');
  const [warRef, setWarRef] = useState('');
  const [warExpiry, setWarExpiry] = useState(getTodayDateString());
  const [warCostInput, setWarCostInput] = useState('');
  const [warNotes, setWarNotes] = useState('');
  const [warFilter, setWarFilter] = useState<'Semua' | WarrantyCategory>('Semua');

  // Currency Converter state (uses cloud-synced prop when provided)
  const [localRates, setLocalRates] = useState<CurrencyRatesToIdr>(() => getSavedCurrencyRates(uid));
  const rates = syncedFxRates ?? localRates;
  const [fxAmountInput, setFxAmountInput] = useState('100');
  const [fxFrom, setFxFrom] = useState<CurrencyCode>('USD');
  const [fxTo, setFxTo] = useState<CurrencyCode>('IDR');
  const [fetchingRates, setFetchingRates] = useState(false);
  const [fxNotice, setFxNotice] = useState<string | null>(null);

  useEffect(() => {
    setGoldInput(String(goldPricePerGram));
  }, [goldPricePerGram]);

  useEffect(() => {
    if (syncedWarranties === undefined) {
      setLocalWarrantyItems(getSavedWarrantyItems(uid));
    }
    if (syncedFxRates === undefined) {
      setLocalRates(getSavedCurrencyRates(uid));
    }
  }, [uid, syncedWarranties, syncedFxRates]);

  function updateWarrantyList(updater: (prev: WarrantyTaxItem[]) => WarrantyTaxItem[]) {
    setLocalWarrantyItems((prev) => {
      const next = updater(prev);
      saveWarrantyItems(uid, next);
      return next;
    });
  }

  const cashTotal = useMemo(() => {
    const srcSum = fundingSources.reduce(
      (sum, s) => sum + computeFundingSourceStats(s, transactions, transfers).currentBalance,
      0,
    );
    const unlinkedSum = transactions
      .filter((t) => !t.fundingSourceId)
      .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
    return srcSum + unlinkedSum;
  }, [fundingSources, transactions, transfers]);

  const effectiveAssets = useMemo(() => {
    return assets.map((asset) => {
      const liveValue =
        asset.category === 'Emas & Logam Mulia' && asset.goldGrams && asset.goldGrams > 0
          ? Math.round(asset.goldGrams * goldPricePerGram)
          : asset.estimatedValue;
      return { ...asset, liveValue };
    });
  }, [assets, goldPricePerGram]);

  const totalAssetValue = useMemo(
    () => effectiveAssets.reduce((sum, a) => sum + a.liveValue, 0),
    [effectiveAssets],
  );

  const totalGoldGrams = useMemo(
    () =>
      assets
        .filter((a) => a.category === 'Emas & Logam Mulia' && a.goldGrams)
        .reduce((sum, a) => sum + (a.goldGrams || 0), 0),
    [assets],
  );

  const { totalReceivables, totalDebts } = useMemo(() => {
    let rec = 0;
    let debt = 0;
    for (const d of debts) {
      const rem = Math.max(0, d.totalAmount - d.paidAmount);
      if (d.kind === 'receivable') rec += rem;
      else debt += rem;
    }
    return { totalReceivables: rec, totalDebts: debt };
  }, [debts]);

  const netWorth = cashTotal + totalAssetValue + totalReceivables - totalDebts;
  const grossWealth = Math.max(1, cashTotal + totalAssetValue + totalReceivables);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    map.set('Kas & Rekening Bank', Math.max(0, cashTotal));
    for (const cat of ASSET_CATEGORIES) {
      map.set(cat, 0);
    }
    for (const a of effectiveAssets) {
      map.set(a.category, (map.get(a.category) || 0) + a.liveValue);
    }
    if (totalReceivables > 0) {
      map.set('Piutang Keluarga', totalReceivables);
    }
    return Array.from(map.entries())
      .filter(([, val]) => val > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [cashTotal, effectiveAssets, totalReceivables]);

  const filteredAssets = useMemo(() => {
    return effectiveAssets.filter((a) =>
      filterCategory === 'Semua' ? true : a.category === filterCategory,
    );
  }, [effectiveAssets, filterCategory]);

  // Warranty computed metrics
  const warrantyComputed = useMemo(() => {
    const enriched = warrantyItems
      .map((item) => ({
        ...item,
        daysRemaining: computeDaysUntil(item.expiryDate),
      }))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    const expiredCount = enriched.filter((i) => i.daysRemaining < 0).length;
    const soonCount = enriched.filter(
      (i) => i.daysRemaining >= 0 && i.daysRemaining <= 30,
    ).length;
    const totalEstimatedCost = enriched.reduce((s, i) => s + i.estimatedCost, 0);
    const filtered = enriched.filter((i) =>
      warFilter === 'Semua' ? true : i.category === warFilter,
    );

    return {
      enriched,
      filtered,
      expiredCount,
      soonCount,
      totalEstimatedCost,
    };
  }, [warrantyItems, warFilter]);

  // Currency Conversion Calculation
  const fxConverted = useMemo(() => {
    const raw = Number(fxAmountInput.replace(/,/g, '.') || '0');
    const amount = Number.isFinite(raw) && raw >= 0 ? raw : 0;
    const rateOf = (code: CurrencyCode) => (code === 'IDR' ? 1 : rates[code] || 1);
    const inIdr = amount * rateOf(fxFrom);
    const converted = fxTo === 'IDR' ? inIdr : inIdr / rateOf(fxTo);
    return {
      amount,
      inIdr,
      converted,
    };
  }, [fxAmountInput, fxFrom, fxTo, rates]);

  function openAddForm() {
    setEditingId(null);
    setName('');
    setCategory('Emas & Logam Mulia');
    setGoldGramsInput('');
    setValueInput('');
    setNotes('');
    setShowForm(true);
  }

  function openEditForm(item: FamilyAssetItem) {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setGoldGramsInput(item.goldGrams ? String(item.goldGrams) : '');
    setValueInput(String(item.estimatedValue));
    setNotes(item.notes);
    setShowForm(true);
  }

  function handleGoldGramsChange(raw: string) {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    setGoldGramsInput(cleaned);
    const grams = Number(cleaned);
    if (Number.isFinite(grams) && grams > 0) {
      setValueInput(String(Math.round(grams * goldPricePerGram)));
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const grams =
      category === 'Emas & Logam Mulia' && Number(goldGramsInput) > 0
        ? Math.round(Number(goldGramsInput) * 100) / 100
        : undefined;
    const val = grams
      ? Math.round(grams * goldPricePerGram)
      : Math.max(
          0,
          Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Number(valueInput.replace(/[^\d]/g, '') || '0')),
        );

    const record: FamilyAssetItem = {
      id: editingId || `asset-${Date.now()}`,
      name: name.trim().slice(0, 80),
      category,
      estimatedValue: val,
      goldGrams: grams,
      notes: notes.trim().slice(0, 140),
      updatedAt: getTodayDateString(),
    };
    onSaveAsset(record);
    setShowForm(false);
    setEditingId(null);
  }

  function handleSaveGoldPrice(e: FormEvent) {
    e.preventDefault();
    const nextPrice = Math.max(100_000, Number(goldInput.replace(/[^\d]/g, '') || '1550000'));
    setGoldInput(String(nextPrice));
    onUpdateGoldPrice(nextPrice);
  }

  function openAddWarranty() {
    setEditingWarrantyId(null);
    setWarName('');
    setWarCategory('Pajak & STNK');
    setWarRef('');
    setWarExpiry(getTodayDateString());
    setWarCostInput('');
    setWarNotes('');
    setShowWarrantyForm(true);
  }

  function openEditWarranty(item: WarrantyTaxItem) {
    setEditingWarrantyId(item.id);
    setWarName(item.name);
    setWarCategory(item.category);
    setWarRef(item.referenceNumber);
    setWarExpiry(item.expiryDate);
    setWarCostInput(item.estimatedCost > 0 ? String(item.estimatedCost) : '');
    setWarNotes(item.notes);
    setShowWarrantyForm(true);
  }

  function handleSaveWarranty(e: FormEvent) {
    e.preventDefault();
    if (!warName.trim() || !SCHEMA_LIMITS.DATE_PATTERN.test(warExpiry)) return;
    const cost = Math.max(
      0,
      Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Number(warCostInput.replace(/[^\d]/g, '') || '0')),
    );
    const nextItem: WarrantyTaxItem = {
      id: editingWarrantyId || `war-${Date.now()}`,
      name: warName.trim().slice(0, 80),
      category: warCategory,
      referenceNumber: warRef.trim().slice(0, 50),
      expiryDate: warExpiry,
      estimatedCost: cost,
      notes: warNotes.trim().slice(0, 140),
      updatedAt: getTodayDateString(),
    };
    if (onSaveWarrantyItem) {
      onSaveWarrantyItem(nextItem);
    } else {
      updateWarrantyList((prev) =>
        editingWarrantyId
          ? prev.map((it) => (it.id === editingWarrantyId ? nextItem : it))
          : [nextItem, ...prev],
      );
    }
    setShowWarrantyForm(false);
    setEditingWarrantyId(null);
  }

  function handleRenewWarrantyOneYear(id: string) {
    const target = warrantyItems.find((it) => it.id === id);
    if (!target) return;
    const renewed: WarrantyTaxItem = {
      ...target,
      expiryDate: addOneYearToDate(target.expiryDate),
      updatedAt: getTodayDateString(),
    };
    if (onSaveWarrantyItem) {
      onSaveWarrantyItem(renewed);
    } else {
      updateWarrantyList((prev) => prev.map((it) => (it.id === id ? renewed : it)));
    }
  }

  function handleDeleteWarranty(id: string) {
    if (onDeleteWarrantyItem) {
      onDeleteWarrantyItem(id);
    } else {
      updateWarrantyList((prev) => prev.filter((it) => it.id !== id));
    }
  }

  function handleLoadSampleWarranties() {
    const samples = buildSampleWarrantyItems();
    if (onSaveWarrantyItem) {
      for (const item of samples) {
        onSaveWarrantyItem(item);
      }
    } else {
      updateWarrantyList((prev) => [...samples, ...prev]);
    }
  }

  function handleRateChange(code: Exclude<CurrencyCode, 'IDR'>, raw: string) {
    const val = Number(raw.replace(/[^\d]/g, '') || '0');
    const next = {
      ...rates,
      [code]: val > 0 ? val : 1,
    };
    if (onUpdateFxRates) {
      onUpdateFxRates(next);
    } else {
      setLocalRates(next);
      saveCurrencyRates(uid, next);
    }
  }

  function handleResetDefaultRates() {
    const defaults = getDefaultCurrencyRates();
    if (onUpdateFxRates) {
      onUpdateFxRates(defaults);
    } else {
      setLocalRates(defaults);
      saveCurrencyRates(uid, defaults);
    }
    setFxNotice('Kurs dikembalikan ke acuan standar.');
  }

  async function handleFetchLiveRates() {
    setFetchingRates(true);
    setFxNotice(null);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/IDR');
      if (!res.ok) throw new Error('Gagal mengambil data kurs.');
      const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
      if (!data.rates) throw new Error('Data kurs tidak tersedia.');
      const next = { ...rates };
      for (const cur of SUPPORTED_FOREIGN_CURRENCIES) {
        const perIdr = data.rates[cur.code];
        if (typeof perIdr === 'number' && perIdr > 0) {
          next[cur.code] = Math.max(1, Math.round(1 / perIdr));
        }
      }
      if (onUpdateFxRates) {
        onUpdateFxRates(next);
      } else {
        setLocalRates(next);
        saveCurrencyRates(uid, next);
      }
      setFxNotice('Kurs pasar terkini berhasil diperbarui.');
    } catch {
      setFxNotice('Tidak dapat memuat kurs online saat ini. Menggunakan kurs tersimpan/manual.');
    } finally {
      setFetchingRates(false);
    }
  }

  function handleSwapCurrencies() {
    setFxFrom(fxTo);
    setFxTo(fxFrom);
  }

  return (
    <div className="space-y-6">
      {/* Hero Net Worth Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-hero-from via-hero-via to-hero-to text-white rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-sm">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-white/80">
            <Scale className="w-4 h-4 shrink-0" />
            <span>Total Kekayaan Bersih Keluarga (Kas + Aset + Piutang - Hutang)</span>
          </div>
          <p className="text-3xl font-bold font-mono tabular-nums">
            <AnimatedRupiah value={netWorth} />
          </p>
          <p className="text-xs text-white/80 font-mono tabular-nums">
            Kas {formatRupiah(cashTotal)} · Aset {formatRupiah(totalAssetValue)} · Piutang{' '}
            {formatRupiah(totalReceivables)} · Hutang -{formatRupiah(totalDebts)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('zakat')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-medium text-white bg-white/15 border border-white/25 rounded-lg hover:bg-white/25 transition-colors whitespace-nowrap"
          >
            <Coins className="w-4 h-4" />
            <span>Hitung Zakat Mal</span>
          </button>
          {sectionTab === 'wealth' && (
            <button
              type="button"
              onClick={() => (showForm ? setShowForm(false) : openAddForm())}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showForm ? 'Tutup Form' : 'Tambah Aset'}</span>
            </button>
          )}
          {sectionTab === 'warranty' && (
            <button
              type="button"
              onClick={() => (showWarrantyForm ? setShowWarrantyForm(false) : openAddWarranty())}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {showWarrantyForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showWarrantyForm ? 'Tutup Form' : 'Tambah Garansi / STNK'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Section Switcher */}
      <div
        role="tablist"
        aria-label="Bagian aset, garansi, dan kurs"
        className="grid grid-cols-1 sm:grid-cols-3 sm:inline-flex p-1 bg-surface border border-line rounded-xl gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'wealth'}
          onClick={() => setSectionTab('wealth')}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            sectionTab === 'wealth'
              ? 'bg-brand text-white shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Landmark className="w-3.5 h-3.5 shrink-0" />
          <span>Aset & Kekayaan</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'warranty'}
          onClick={() => setSectionTab('warranty')}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            sectionTab === 'warranty'
              ? 'bg-brand text-white shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Garansi & Pajak STNK</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'currency'}
          onClick={() => setSectionTab('currency')}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            sectionTab === 'currency'
              ? 'bg-brand text-white shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
          <span>Konverter Kurs</span>
        </button>
      </div>

      {/* SECTION 1: WEALTH & ASSETS */}
      {sectionTab === 'wealth' && (
        <>
          <form
            onSubmit={handleSaveGoldPrice}
            className="bg-surface border border-line rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-ink">
                Acuan Harga Emas Terkini ({totalGoldGrams} gram tercatat)
              </p>
              <p className="text-xs text-ink-subtle">
                Seluruh aset Emas & Logam Mulia dengan berat gram otomatis menyesuaikan nilai pasar saat harga diperbarui.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-ink-subtle">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Harga emas per gram"
                  value={goldInput}
                  onChange={(e) => setGoldInput(e.target.value.replace(/[^\d]/g, ''))}
                  className="w-40 pl-9 pr-3 py-2 min-h-[40px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover whitespace-nowrap"
              >
                Perbarui / gram
              </button>
            </div>
          </form>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-ink">
                {editingId ? 'Ubah Data Aset Keluarga' : 'Tambah Aset atau Investasi Baru'}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Nama Aset</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mis. Emas Antam 10g / Rumah"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AssetCategory)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {ASSET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {category === 'Emas & Logam Mulia' ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-muted">
                      Berat Emas (gram)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={goldGramsInput}
                      onChange={(e) => handleGoldGramsChange(e.target.value)}
                      placeholder="Mis. 10.5"
                      className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-ink-muted">
                      Perkiraan Nilai Saat Ini (Rp)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={valueInput}
                      onChange={(e) => setValueInput(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="25000000"
                      className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Catatan</label>
                  <input
                    type="text"
                    maxLength={140}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Lokasi simpan / sertifikat"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
              </div>

              {category === 'Emas & Logam Mulia' && Number(goldGramsInput) > 0 && (
                <p className="text-xs text-ink-muted font-mono tabular-nums">
                  Estimasi otomatis ({goldGramsInput} g × {formatRupiah(goldPricePerGram)}):{' '}
                  <strong className="text-ink">
                    {formatRupiah(Math.round(Number(goldGramsInput) * goldPricePerGram))}
                  </strong>
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Aset'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-brand shrink-0" />
                <h3 className="text-sm font-semibold text-ink">Komposisi Kekayaan Bruto</h3>
              </div>

              {categoryBreakdown.length === 0 ? (
                <p className="text-xs text-ink-subtle">Belum ada saldo kas maupun aset tercatat.</p>
              ) : (
                <div className="space-y-3">
                  {categoryBreakdown.map(([label, amount]) => {
                    const pct = Math.min(100, Math.round((amount / grossWealth) * 100));
                    return (
                      <div key={label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-ink truncate">{label}</span>
                          <span className="font-mono tabular-nums text-ink-muted shrink-0">
                            {pct}% · {formatRupiah(amount)}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand rounded-full"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {totalDebts > 0 && (
                <div className="pt-3 border-t border-line-subtle flex items-center justify-between text-xs">
                  <span className="text-red-600 dark:text-red-400 font-medium">
                    Pengurang (Sisa Hutang)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                    -{formatRupiah(totalDebts)}
                  </span>
                </div>
              )}
            </section>

            <section className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-1 p-1 bg-surface border border-line rounded-lg overflow-x-auto">
                {(['Semua', ...ASSET_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filterCategory === cat
                        ? 'bg-brand-soft text-brand-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredAssets.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-ink-subtle">
                    {assets.length === 0
                      ? 'Belum ada aset non-kas tercatat (seperti emas, properti, kendaraan, atau deposito).'
                      : 'Belum ada aset pada kategori ini.'}
                  </p>
                  {assets.length === 0 && (
                    <button
                      type="button"
                      onClick={openAddForm}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Catat Aset Pertama</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-surface border border-line rounded-xl divide-y divide-line-subtle">
                  {filteredAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-hover transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-ink-subtle">
                          <span>{asset.category}</span>
                          {asset.goldGrams && asset.goldGrams > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums font-medium text-brand-ink">
                                {asset.goldGrams} gram
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>Update {formatShortDate(asset.updatedAt)}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-ink truncate">{asset.name}</h4>
                        {asset.notes && (
                          <p className="text-xs text-ink-subtle truncate">{asset.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="font-mono text-base font-bold tabular-nums text-ink">
                          {formatRupiah(asset.liveValue)}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(asset)}
                            className="p-2 text-ink-subtle hover:text-ink rounded-lg transition-colors"
                            aria-label={`Ubah ${asset.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteAsset(asset.id)}
                            className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                            aria-label={`Hapus ${asset.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* SECTION 2: GARANSI ELEKTRONIK, PAJAK STNK & DOKUMEN */}
      {sectionTab === 'warranty' && (
        <div className="space-y-5">
          <section className="bg-surface border border-line rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <p className="text-xs font-medium text-ink-subtle">Total Garansi & Dokumen</p>
              <p className="text-xl font-bold font-mono tabular-nums text-ink mt-1">
                {warrantyItems.length} item
              </p>
              <p className="text-xs text-ink-subtle mt-0.5">
                {warrantyComputed.expiredCount > 0
                  ? `${warrantyComputed.expiredCount} sudah lewat tenggat`
                  : 'Semua masih aktif atau aman'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Jatuh Tempo ≤ 30 Hari</p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                {warrantyComputed.soonCount} item
              </p>
              <p className="text-xs text-ink-subtle mt-0.5">Perlu segera disiapkan perpanjangan</p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-subtle">Estimasi Biaya Perpanjangan</p>
              <p className="text-xl font-bold font-mono tabular-nums text-brand-ink mt-1">
                {formatRupiah(warrantyComputed.totalEstimatedCost)}
              </p>
              <p className="text-xs text-ink-subtle mt-0.5">Total pajak / perpanjangan tercatat</p>
            </div>
          </section>

          {showWarrantyForm && (
            <form
              onSubmit={handleSaveWarranty}
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-ink">
                {editingWarrantyId
                  ? 'Ubah Pengingat Garansi / Pajak'
                  : 'Tambah Garansi Elektronik, Pajak STNK, atau Dokumen'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Nama Barang / Pajak / Dokumen
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={warName}
                    onChange={(e) => setWarName(e.target.value)}
                    placeholder="Mis. Pajak STNK Mobil / Garansi TV"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Kategori</label>
                  <select
                    value={warCategory}
                    onChange={(e) => setWarCategory(e.target.value as WarrantyCategory)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  >
                    {WARRANTY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Berlaku Sampai / Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    required
                    value={warExpiry}
                    onChange={(e) => setWarExpiry(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    No. Plat / Seri / Polis (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={warRef}
                    onChange={(e) => setWarRef(e.target.value)}
                    placeholder="Mis. B 1234 XYZ / SN-0091"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">
                    Estimasi Biaya Perpanjangan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={warCostInput}
                    onChange={(e) => setWarCostInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0 jika garansi gratis"
                    className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Catatan</label>
                  <input
                    type="text"
                    maxLength={140}
                    value={warNotes}
                    onChange={(e) => setWarNotes(e.target.value)}
                    placeholder="Lokasi nota / syarat klaim"
                    className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWarrantyForm(false)}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  {editingWarrantyId ? 'Simpan Perubahan' : 'Simpan Pengingat'}
                </button>
              </div>
            </form>
          )}

          <div className="flex items-center gap-1 p-1 bg-surface border border-line rounded-lg overflow-x-auto">
            {(['Semua', ...WARRANTY_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setWarFilter(c)}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  warFilter === c
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {warrantyComputed.filtered.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-4">
              <CalendarClock className="w-8 h-8 text-ink-subtle mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-semibold text-ink">
                  Belum Ada Pengingat Garansi atau Pajak STNK
                </h3>
                <p className="text-xs sm:text-sm text-ink-subtle leading-relaxed">
                  Catat tanggal jatuh tempo pajak kendaraan (STNK), masa garansi barang elektronik rumah, atau masa berlaku SIM dan paspor keluarga.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadSampleWarranties}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg"
                >
                  <Sparkles className="w-4 h-4 text-brand" />
                  <span>Muat Contoh STNK & Garansi</span>
                </button>
                <button
                  type="button"
                  onClick={openAddWarranty}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Data Baru</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-xl divide-y divide-line-subtle">
              {warrantyComputed.filtered.map((item) => {
                const days = item.daysRemaining;
                const isExpired = days < 0;
                const isSoon = days >= 0 && days <= 30;
                const statusColor = isExpired
                  ? 'text-red-600 dark:text-red-400'
                  : isSoon
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400';
                const statusText = isExpired
                  ? `Lewat ${Math.abs(days)} hari`
                  : days === 0
                    ? 'Jatuh tempo hari ini'
                    : `${days} hari lagi`;

                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-surface-hover transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-ink-subtle">{item.category}</span>
                        {item.referenceNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-ink-muted">{item.referenceNumber}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${statusColor}`}>{statusText}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-ink">{item.name}</h4>
                      <p className="text-xs text-ink-subtle">
                        Berlaku hingga {formatShortDate(item.expiryDate)}
                        {item.notes ? ` · ${item.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
                      {item.estimatedCost > 0 && (
                        <span className="font-mono text-sm font-bold tabular-nums text-ink mr-1">
                          {formatRupiah(item.estimatedCost)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRenewWarrantyOneYear(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg whitespace-nowrap"
                        title="Majukan tanggal jatuh tempo 1 tahun"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Perpanjang +1 Thn</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditWarranty(item)}
                        className="p-2 text-ink-subtle hover:text-ink rounded-lg"
                        aria-label={`Ubah ${item.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWarranty(item.id)}
                        className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                        aria-label={`Hapus ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: KONVERTER KURS MULTI-MATA UANG */}
      {sectionTab === 'currency' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section className="lg:col-span-2 bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Konverter Kurs Valas & Tabungan Umrah / Liburan
                </h2>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Hitung cepat konversi Rupiah ke mata uang asing atau sebaliknya. Kurs bisa disesuaikan dengan bank/money changer Anda.
                </p>
              </div>
              <button
                type="button"
                disabled={fetchingRates}
                onClick={() => void handleFetchLiveRates()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fetchingRates ? 'animate-spin' : ''}`} />
                <span>{fetchingRates ? 'Memuat...' : 'Perbarui Kurs Live'}</span>
              </button>
            </div>

            {fxNotice && (
              <p className="text-xs font-medium text-brand-ink" role="status">
                {fxNotice}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-11 gap-3 items-end">
              <div className="sm:col-span-4 space-y-1">
                <label className="block text-xs font-medium text-ink-muted">Nominal</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fxAmountInput}
                  onChange={(e) => setFxAmountInput(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="100"
                  className="w-full px-3 py-2.5 min-h-[44px] font-mono text-base font-semibold text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label className="block text-xs font-medium text-ink-muted">Dari</label>
                <select
                  value={fxFrom}
                  onChange={(e) => setFxFrom(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                >
                  <option value="IDR">IDR (Rupiah)</option>
                  {SUPPORTED_FOREIGN_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={handleSwapCurrencies}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-line rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover"
                  aria-label="Tukar mata uang"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label className="block text-xs font-medium text-ink-muted">Ke</label>
                <select
                  value={fxTo}
                  onChange={(e) => setFxTo(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                >
                  <option value="IDR">IDR (Rupiah)</option>
                  {SUPPORTED_FOREIGN_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.name})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Result Banner */}
            <div className="p-4 sm:p-5 rounded-xl bg-brand-soft border border-brand/25 space-y-1">
              <p className="text-xs font-medium text-brand-ink">Hasil Konversi</p>
              <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-ink">
                {fxTo === 'IDR'
                  ? formatRupiah(fxConverted.converted)
                  : `${fxConverted.converted.toLocaleString('id-ID', {
                      maximumFractionDigits: 2,
                    })} ${fxTo}`}
              </p>
              {fxFrom !== 'IDR' && fxTo !== 'IDR' && (
                <p className="text-xs font-mono tabular-nums text-ink-muted">
                  Setara {formatRupiah(fxConverted.inIdr)}
                </p>
              )}
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-ink-subtle">Pintasan Cepat</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: '$100 USD → IDR', amount: '100', from: 'USD' as CurrencyCode, to: 'IDR' as CurrencyCode },
                  { label: '1.000 SAR → IDR', amount: '1000', from: 'SAR' as CurrencyCode, to: 'IDR' as CurrencyCode },
                  { label: '500 SGD → IDR', amount: '500', from: 'SGD' as CurrencyCode, to: 'IDR' as CurrencyCode },
                  { label: '1.000 MYR → IDR', amount: '1000', from: 'MYR' as CurrencyCode, to: 'IDR' as CurrencyCode },
                  { label: 'Rp 10 Juta → USD', amount: '10000000', from: 'IDR' as CurrencyCode, to: 'USD' as CurrencyCode },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFxAmountInput(preset.amount);
                      setFxFrom(preset.from);
                      setFxTo(preset.to);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-ink bg-surface-hover border border-line rounded-lg hover:border-brand/40"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Editable Exchange Rates Table */}
          <section className="bg-surface border border-line rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-ink">Daftar Kurs (1 Unit → Rp)</h3>
                <p className="text-[11px] text-ink-subtle">Bisa diubah manual sesuai kurs beli/jual.</p>
              </div>
              <button
                type="button"
                onClick={handleResetDefaultRates}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-subtle hover:text-ink"
                title="Reset kurs ke standar"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {SUPPORTED_FOREIGN_CURRENCIES.map((cur) => (
                <div
                  key={cur.code}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-ink">{cur.code}</span>
                    <span className="text-ink-subtle ml-1.5 truncate">{cur.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-ink-subtle">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`Kurs ${cur.code} ke IDR`}
                      value={String(rates[cur.code])}
                      onChange={(e) => handleRateChange(cur.code, e.target.value)}
                      className="w-24 px-2.5 py-1.5 font-mono text-xs text-right tabular-nums text-ink bg-surface border border-line rounded-md focus:outline-none focus:border-brand"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
