import { FormEvent, useMemo, useState } from 'react';
import { Coins, Landmark, Pencil, Plus, Scale, Trash2, X } from 'lucide-react';
import { ASSET_CATEGORIES } from '../lib/assetsStorage';
import { formatRupiah, formatShortDate, getTodayDateString, SCHEMA_LIMITS } from '../lib/constants';
import { computeFundingSourceStats } from '../lib/transfersStorage';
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

interface AssetsNetWorthViewProps {
  assets: FamilyAssetItem[];
  goldPricePerGram: number;
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  transfers: TransferRecord[];
  debts: DebtReceivableItem[];
  onSaveAsset: (asset: FamilyAssetItem) => void;
  onDeleteAsset: (id: string) => void;
  onUpdateGoldPrice: (price: number) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export function AssetsNetWorthView({
  assets,
  goldPricePerGram,
  fundingSources,
  transactions,
  transfers,
  debts,
  onSaveAsset,
  onDeleteAsset,
  onUpdateGoldPrice,
  onNavigateTab,
}: AssetsNetWorthViewProps) {
  const [filterCategory, setFilterCategory] = useState<'Semua' | AssetCategory>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>('Emas & Logam Mulia');
  const [goldGramsInput, setGoldGramsInput] = useState('');
  const [valueInput, setValueInput] = useState('');
  const [notes, setNotes] = useState('');

  const [goldInput, setGoldInput] = useState(String(goldPricePerGram));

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
          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openAddForm())}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Tutup Form' : 'Tambah Aset'}</span>
          </button>
        </div>
      </section>

      {/* Gold Reference Valuation Bar */}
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

      {/* Add / Edit Asset Form */}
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

      {/* Wealth Composition + Asset List Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Composition Breakdown */}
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

        {/* Assets Cards */}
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
                    {asset.notes && <p className="text-xs text-ink-subtle truncate">{asset.notes}</p>}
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
    </div>
  );
}
