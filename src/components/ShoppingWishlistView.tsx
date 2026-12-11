import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Minus,
  Plus,
  Receipt,
  ScanLine,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, formatRupiah, formatShortDate, getTodayDateString } from '../lib/constants';
import { SHOPPING_PRIORITIES } from '../lib/shoppingStorage';
import {
  FundingSource,
  ShoppingPriority,
  ShoppingWishlistItem,
  StaplePriceRecord,
} from '../types/finance';

interface ShoppingWishlistViewProps {
  items: ShoppingWishlistItem[];
  staplePrices?: StaplePriceRecord[];
  fundingSources?: FundingSource[];
  memberOptions?: string[];
  onSaveItem: (item: ShoppingWishlistItem) => void;
  onUpdateItem?: (item: ShoppingWishlistItem) => void;
  onToggleChecked: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearChecked: () => void;
  onPurchaseToLedger: (item: ShoppingWishlistItem) => void;
  onCheckoutCartBatch?: (params: {
    cartItems: ShoppingWishlistItem[];
    fundingSourceId: string;
    memberName: string;
    recordPrices: boolean;
  }) => Promise<void>;
  onSaveStaplePrice?: (record: StaplePriceRecord) => void;
  onDeleteStaplePrice?: (id: string) => void;
  onOpenMarketplaceImport?: () => void;
}

export function ShoppingWishlistView({
  items,
  staplePrices = [],
  fundingSources = [],
  memberOptions = ['Ayah', 'Ibu', 'Bersama'],
  onSaveItem,
  onUpdateItem,
  onToggleChecked,
  onDeleteItem,
  onClearChecked,
  onPurchaseToLedger,
  onCheckoutCartBatch,
  onSaveStaplePrice,
  onDeleteStaplePrice,
  onOpenMarketplaceImport,
}: ShoppingWishlistViewProps) {
  const [subTab, setSubTab] = useState<'list' | 'prices'>('list');
  const [cartMode, setCartMode] = useState(false);
  const [cartBudgetInput, setCartBudgetInput] = useState('500000');
  const [checkoutConfirmOpen, setCheckoutConfirmOpen] = useState(false);
  const [checkoutSourceId, setCheckoutSourceId] = useState(fundingSources[0]?.id || '');
  const [checkoutMember, setCheckoutMember] = useState(memberOptions[0] || 'Bersama');
  const [recordCartPrices, setRecordCartPrices] = useState(true);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);

  const [filterPriority, setFilterPriority] = useState<'Semua' | ShoppingPriority>('Semua');
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [priceInput, setPriceInput] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [priority, setPriority] = useState<ShoppingPriority>('Penting');
  const [notes, setNotes] = useState('');

  // Staple Price Form
  const [showPriceForm, setShowPriceForm] = useState(false);
  const [spName, setSpName] = useState('');
  const [spUnit, setSpUnit] = useState('per 5 kg');
  const [spPriceInput, setSpPriceInput] = useState('');
  const [spStore, setSpStore] = useState('');
  const [spDate, setSpDate] = useState(getTodayDateString());
  const [spNotes, setSpNotes] = useState('');

  const filtered = useMemo(() => {
    return items.filter((item) =>
      filterPriority === 'Semua' ? true : item.priority === filterPriority,
    );
  }, [items, filterPriority]);

  const pendingItems = items.filter((i) => !i.checked);
  const completedItems = items.filter((i) => i.checked);
  const totalEstimatedPending = pendingItems.reduce(
    (sum, i) => sum + i.estimatedPrice * i.quantity,
    0,
  );

  // Cart totals
  const cartItems = useMemo(() => items.filter((i) => Boolean(i.inCart) && !i.checked), [items]);
  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, i) => sum + (i.actualPrice ?? i.estimatedPrice) * i.quantity,
        0,
      ),
    [cartItems],
  );
  const cartBudget = Math.max(0, Number(cartBudgetInput.replace(/[^\d]/g, '') || '0'));
  const cartPct = cartBudget > 0 ? Math.min(100, (cartTotal / cartBudget) * 100) : 0;
  const cartOverBudget = cartBudget > 0 && cartTotal > cartBudget;

  // Grouped staple price comparison
  const groupedStaples = useMemo(() => {
    const groups = new Map<string, StaplePriceRecord[]>();
    for (const r of staplePrices) {
      const key = r.itemName.trim().toLowerCase();
      if (!key) continue;
      const list = groups.get(key) || [];
      list.push(r);
      groups.set(key, list);
    }
    return Array.from(groups.values())
      .map((records) => {
        const sorted = [...records].sort((a, b) => b.recordedDate.localeCompare(a.recordedDate));
        const latest = sorted[0];
        const prev = sorted[1];
        const prices = sorted.map((r) => r.price);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const diffPct =
          prev && prev.price > 0
            ? Math.round(((latest.price - prev.price) / prev.price) * 100)
            : null;
        return { latest, prev, minPrice, maxPrice, diffPct, history: sorted };
      })
      .sort((a, b) => b.latest.recordedDate.localeCompare(a.latest.recordedDate));
  }, [staplePrices]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const estPrice = Math.max(0, Number(priceInput.replace(/[^\d]/g, '') || '0'));
    const qty = Math.max(1, Math.min(999, Math.round(Number(quantity) || 1)));

    onSaveItem({
      id: `shop-${Date.now()}`,
      title: title.trim().slice(0, 90),
      category,
      estimatedPrice: estPrice,
      actualPrice: estPrice,
      quantity: qty,
      priority,
      checked: false,
      inCart: cartMode,
      notes: notes.trim().slice(0, 120),
      createdAt: getTodayDateString(),
    });

    setTitle('');
    setPriceInput('');
    setQuantity('1');
    setNotes('');
    setShowForm(false);
  }

  function handleToggleInCart(item: ShoppingWishlistItem) {
    if (!onUpdateItem) return;
    onUpdateItem({
      ...item,
      inCart: !item.inCart,
      actualPrice: item.actualPrice ?? item.estimatedPrice,
    });
  }

  function handleUpdateCartPrice(item: ShoppingWishlistItem, rawVal: string) {
    if (!onUpdateItem) return;
    const price = Math.max(0, Number(rawVal.replace(/[^\d]/g, '') || '0'));
    onUpdateItem({ ...item, actualPrice: price });
  }

  function handleUpdateCartQty(item: ShoppingWishlistItem, delta: number) {
    if (!onUpdateItem) return;
    const nextQty = Math.max(1, Math.min(999, item.quantity + delta));
    onUpdateItem({ ...item, quantity: nextQty });
  }

  async function handleConfirmCartCheckout() {
    if (!onCheckoutCartBatch || cartItems.length === 0) return;
    setCheckoutBusy(true);
    setCartFeedback(null);
    try {
      await onCheckoutCartBatch({
        cartItems,
        fundingSourceId: checkoutSourceId || fundingSources[0]?.id || '',
        memberName: checkoutMember || 'Bersama',
        recordPrices: recordCartPrices,
      });
      setCheckoutConfirmOpen(false);
      setCartFeedback(
        `${cartItems.length} barang keranjang (${formatRupiah(cartTotal)}) berhasil dicatat ke Buku Kas!`,
      );
    } finally {
      setCheckoutBusy(false);
    }
  }

  function handleSaveStapleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onSaveStaplePrice || !spName.trim()) return;
    const price = Math.max(1, Number(spPriceInput.replace(/[^\d]/g, '') || '0'));
    onSaveStaplePrice({
      id: `sp-${Date.now()}`,
      itemName: spName.trim().slice(0, 80),
      unitLabel: spUnit.trim().slice(0, 40) || 'per pcs',
      price,
      storeName: spStore.trim().slice(0, 60),
      recordedDate: spDate || getTodayDateString(),
      notes: spNotes.trim().slice(0, 160),
    });
    setSpName('');
    setSpPriceInput('');
    setSpStore('');
    setSpNotes('');
    setShowPriceForm(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Belanja, Mode Keranjang & Catatan Harga Pokok
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Siapkan daftar belanja, aktifkan Mode Keranjang saat di supermarket, atau pantau kenaikan harga bahan pokok rumah tangga.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'list' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Daftar & Keranjang</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('prices')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'prices' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Harga Pokok ({groupedStaples.length})</span>
            </button>
          </div>

          {onOpenMarketplaceImport && (
            <button
              type="button"
              onClick={onOpenMarketplaceImport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-brand-ink bg-brand-soft border border-brand/25 hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
            >
              <ScanLine className="w-4 h-4 text-brand shrink-0" />
              <span>Impor Pesanan Marketplace</span>
            </button>
          )}
          {subTab === 'list' ? (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Daftar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowPriceForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Harga Baru</span>
            </button>
          )}
        </div>
      </section>

      {cartFeedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-4 py-2.5">
          {cartFeedback}
        </p>
      )}

      {/* SUB-TAB 1: DAFTAR BELANJA & MODE KERANJANG SUPERMARKET */}
      {subTab === 'list' && (
        <>
          {/* Supermarket Cart Mode Bar */}
          <section className="bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCartMode((v) => !v);
                    setCartFeedback(null);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors ${
                    cartMode
                      ? 'bg-brand text-white border-brand'
                      : 'bg-brand-soft text-brand-ink border-brand/25 hover:opacity-90'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{cartMode ? 'Mode Keranjang Supermarket: AKTIF' : 'Aktifkan Mode Keranjang Supermarket'}</span>
                </button>
                <span className="text-xs text-ink-subtle hidden md:inline">
                  Centang barang ke troli & ubah harga aktual rak saat berbelanja
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-ink-subtle whitespace-nowrap">Plafon Belanja:</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      cartBudgetInput
                        ? new Intl.NumberFormat('id-ID').format(Number(cartBudgetInput.replace(/[^\d]/g, '') || '0'))
                        : ''
                    }
                    onChange={(e) => setCartBudgetInput(e.target.value.replace(/[^\d]/g, ''))}
                    className="w-28 px-2.5 py-1.5 font-mono text-xs tabular-nums text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                {pendingItems.length > 0 && (
                  <span className="text-xs font-mono tabular-nums text-ink-subtle hidden sm:inline">
                    Estimasi Daftar: {formatRupiah(totalEstimatedPending)}
                  </span>
                )}
              </div>
            </div>

            {(cartMode || cartItems.length > 0) && (
              <div className="bg-surface-hover/70 border border-line-subtle rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-subtle">
                      Total Keranjang Saat Ini ({cartItems.length} barang dipilih)
                    </p>
                    <p
                      className={`text-xl font-bold font-mono tabular-nums ${
                        cartOverBudget ? 'text-red-600 dark:text-red-400' : 'text-ink'
                      }`}
                    >
                      {formatRupiah(cartTotal)}
                      {cartBudget > 0 && (
                        <span className="text-xs font-normal text-ink-subtle ml-2">
                          / {formatRupiah(cartBudget)}
                        </span>
                      )}
                    </p>
                  </div>

                  {cartItems.length > 0 && onCheckoutCartBatch && (
                    <button
                      type="button"
                      onClick={() => setCheckoutConfirmOpen((v) => !v)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Checkout {cartItems.length} Barang ke Buku Kas</span>
                    </button>
                  )}
                </div>

                {cartBudget > 0 && (
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          cartOverBudget ? 'bg-red-600' : cartPct >= 85 ? 'bg-amber-500' : 'bg-brand'
                        }`}
                        style={{ width: `${cartPct}%` }}
                      />
                    </div>
                    <p
                      className={`text-[11px] tabular-nums ${
                        cartOverBudget ? 'text-red-600 dark:text-red-400 font-medium' : 'text-ink-subtle'
                      }`}
                    >
                      {cartOverBudget
                        ? `Melebihi plafon belanja sebesar ${formatRupiah(cartTotal - cartBudget)}`
                        : `Sisa ruang plafon belanja: ${formatRupiah(cartBudget - cartTotal)}`}
                    </p>
                  </div>
                )}

                {checkoutConfirmOpen && cartItems.length > 0 && (
                  <div className="pt-3 border-t border-line-subtle grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-ink-muted">Sumber Dana</label>
                      <select
                        value={checkoutSourceId || fundingSources[0]?.id || ''}
                        onChange={(e) => setCheckoutSourceId(e.target.value)}
                        className="w-full px-2.5 py-2 min-h-[38px] text-xs bg-surface border border-line rounded-lg"
                      >
                        {fundingSources.length === 0 && <option value="">Kas Umum</option>}
                        {fundingSources.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-ink-muted">Pembeli / Anggota</label>
                      <select
                        value={checkoutMember}
                        onChange={(e) => setCheckoutMember(e.target.value)}
                        className="w-full px-2.5 py-2 min-h-[38px] text-xs bg-surface border border-line rounded-lg"
                      >
                        {memberOptions.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-ink-muted py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={recordCartPrices}
                        onChange={(e) => setRecordCartPrices(e.target.checked)}
                        className="rounded border-line"
                      />
                      <span>Simpan ke Harga Pokok</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={checkoutBusy}
                        onClick={() => void handleConfirmCartCheckout()}
                        className="flex-1 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-50 rounded-lg"
                      >
                        {checkoutBusy ? 'Menyimpan...' : 'Konfirmasi'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckoutConfirmOpen(false)}
                        className="px-2.5 py-2 min-h-[38px] text-xs text-ink-muted"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Add Item Form */}
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-ink border-b border-line-subtle pb-3">
                Tambah Rencana Belanja / Wishlist
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Nama Barang / Kebutuhan</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Mis. Beras 5kg, Minyak Goreng 2L, Telur 1kg"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Kategori Buku Kas</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Prioritas</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ShoppingPriority)}
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  >
                    {SHOPPING_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Estimasi Harga Satuan (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={
                      priceInput
                        ? new Intl.NumberFormat('id-ID').format(Number(priceInput.replace(/[^\d]/g, '') || '0'))
                        : ''
                    }
                    onChange={(e) => setPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 75.000"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Jumlah</label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm font-mono text-ink bg-surface border border-line rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Catatan / Toko (Opsional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Mis. Superindo atau Pasar"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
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
                  Simpan ke Daftar
                </button>
              </div>
            </form>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
              {(['Semua', ...SHOPPING_PRIORITIES] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFilterPriority(p)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterPriority === p ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {completedItems.length > 0 && (
              <button
                type="button"
                onClick={onClearChecked}
                className="text-xs font-medium text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
              >
                Bersihkan {completedItems.length} item selesai
              </button>
            )}
          </div>

          {/* Checklist / Supermarket Cart Items */}
          <section className="bg-surface border border-line rounded-xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ShoppingBag className="w-8 h-8 text-ink-subtle mx-auto" />
                <p className="text-sm font-medium text-ink">Daftar Belanja Masih Kosong</p>
                <p className="text-xs text-ink-subtle max-w-md mx-auto">
                  Catat kebutuhan belanja bulanan atau barang wishlist keluarga agar lebih terencana sebelum checkout.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line-subtle">
                {filtered.map((item) => {
                  const unitPrice = item.actualPrice ?? item.estimatedPrice;
                  const totalActual = unitPrice * item.quantity;
                  return (
                    <div
                      key={item.id}
                      className={`p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                        item.checked
                          ? 'bg-surface-hover/60 opacity-75'
                          : item.inCart
                            ? 'bg-brand-soft/30'
                            : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleChecked(item.id)}
                          className="mt-0.5 text-brand shrink-0"
                          aria-label={
                            item.checked
                              ? `Tandai ${item.title} belum dibeli`
                              : `Tandai ${item.title} sudah dibeli`
                          }
                        >
                          {item.checked ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5 text-ink-subtle hover:text-brand" />
                          )}
                        </button>

                        <div className="min-w-0 space-y-0.5">
                          <p
                            className={`text-sm font-semibold ${
                              item.checked ? 'line-through text-ink-subtle' : 'text-ink'
                            }`}
                          >
                            {item.title}
                            {item.quantity > 1 && (
                              <span className="ml-1.5 font-mono text-xs text-ink-subtle">
                                ({item.quantity}x)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-ink-subtle">
                            {item.priority} · {item.category}
                            {item.notes ? ` · ${item.notes}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 pl-8 lg:pl-0 shrink-0">
                        {(cartMode || item.inCart) && !item.checked && onUpdateItem && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleInCart(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors ${
                                item.inCart
                                  ? 'bg-brand text-white border-brand'
                                  : 'bg-surface text-ink-muted border-line hover:text-ink'
                              }`}
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>{item.inCart ? 'Di Troli' : 'Masuk Troli'}</span>
                            </button>

                            <div className="flex items-center border border-line rounded-lg bg-surface">
                              <button
                                type="button"
                                onClick={() => handleUpdateCartQty(item, -1)}
                                className="p-1.5 text-ink-subtle hover:text-ink"
                                aria-label="Kurangi jumlah"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2 font-mono text-xs tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => handleUpdateCartQty(item, 1)}
                                className="p-1.5 text-ink-subtle hover:text-ink"
                                aria-label="Tambah jumlah"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Harga aktual ${item.title}`}
                              value={unitPrice > 0 ? String(unitPrice) : ''}
                              onChange={(e) => handleUpdateCartPrice(item, e.target.value)}
                              placeholder="Harga Rp"
                              className="w-24 px-2 py-1.5 font-mono text-xs tabular-nums bg-surface border border-line rounded-lg"
                            />
                          </div>
                        )}

                        {totalActual > 0 && (
                          <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                            {formatRupiah(totalActual)}
                          </span>
                        )}

                        {!item.checked && !cartMode && (
                          <button
                            type="button"
                            onClick={() => onPurchaseToLedger(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Beli & Catat</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg"
                          aria-label={`Hapus ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* SUB-TAB 2: CATATAN HARGA POKOK */}
      {subTab === 'prices' && (
        <div className="space-y-5">
          {showPriceForm && onSaveStaplePrice && (
            <form
              onSubmit={handleSaveStapleSubmit}
              className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-ink border-b border-line-subtle pb-3">
                Catat Harga Bahan Pokok / Kebutuhan Rutin
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Nama Barang Pokok</label>
                  <input
                    type="text"
                    required
                    value={spName}
                    onChange={(e) => setSpName(e.target.value)}
                    placeholder="Mis. Beras Premium, Minyak Goreng"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Satuan / Kemasan</label>
                  <input
                    type="text"
                    required
                    value={spUnit}
                    onChange={(e) => setSpUnit(e.target.value)}
                    placeholder="per 5 kg / per 2 L / per kg"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Harga Beli (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={
                      spPriceInput
                        ? new Intl.NumberFormat('id-ID').format(Number(spPriceInput.replace(/[^\d]/g, '') || '0'))
                        : ''
                    }
                    onChange={(e) => setSpPriceInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="75.000"
                    className="w-full px-3 py-2.5 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Toko / Pasar (Opsional)</label>
                  <input
                    type="text"
                    value={spStore}
                    onChange={(e) => setSpStore(e.target.value)}
                    placeholder="Mis. Superindo / Pasar Minggu"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Tanggal Beli</label>
                  <input
                    type="date"
                    required
                    value={spDate}
                    onChange={(e) => setSpDate(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-muted">Catatan (Opsional)</label>
                  <input
                    type="text"
                    value={spNotes}
                    onChange={(e) => setSpNotes(e.target.value)}
                    placeholder="Harga promo / normal"
                    className="w-full px-3 py-2.5 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowPriceForm(false)}
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  Simpan Catatan Harga
                </button>
              </div>
            </form>
          )}

          {groupedStaples.length === 0 ? (
            <section className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
              <Tag className="w-8 h-8 text-brand mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-sm font-semibold text-ink">Belum Ada Catatan Harga Pokok</h3>
                <p className="text-xs text-ink-subtle leading-relaxed">
                  Catat harga beras, minyak goreng, telur, atau susu tiap belanja (atau centang opsi simpan saat Checkout Keranjang Supermarket) untuk memantau kenaikan atau penurunan harga.
                </p>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {groupedStaples.map((group) => (
                <section
                  key={group.latest.id}
                  className="bg-surface border border-line rounded-xl p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-line-subtle pb-3">
                    <div>
                      <h3 className="text-base font-semibold text-ink">{group.latest.itemName}</h3>
                      <p className="text-xs text-ink-subtle">
                        {group.latest.unitLabel}
                        {group.latest.storeName ? ` · ${group.latest.storeName}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-base font-bold tabular-nums text-ink">
                        {formatRupiah(group.latest.price)}
                      </p>
                      {group.diffPct !== null && (
                        <p
                          className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                            group.diffPct > 0
                              ? 'text-red-600 dark:text-red-400'
                              : group.diffPct < 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-ink-subtle'
                          }`}
                        >
                          {group.diffPct > 0 ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : group.diffPct < 0 ? (
                            <TrendingDown className="w-3 h-3" />
                          ) : null}
                          <span>
                            {group.diffPct > 0
                              ? `Naik +${group.diffPct}%`
                              : group.diffPct < 0
                                ? `Turun ${group.diffPct}%`
                                : 'Harga tetap'}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs bg-surface-hover/50 rounded-lg p-3">
                    <div>
                      <span className="text-ink-subtle">Termurah Tercatat:</span>
                      <p className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatRupiah(group.minPrice)}
                      </p>
                    </div>
                    <div>
                      <span className="text-ink-subtle">Tertinggi Tercatat:</span>
                      <p className="font-mono font-semibold tabular-nums text-ink">
                        {formatRupiah(group.maxPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-line-subtle max-h-40 overflow-y-auto">
                    {group.history.slice(0, 6).map((rec) => (
                      <div
                        key={rec.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono tabular-nums text-ink-subtle">
                            {formatShortDate(rec.recordedDate)}
                          </span>
                          {rec.storeName && (
                            <span className="text-ink-muted ml-2">· {rec.storeName}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-semibold tabular-nums text-ink">
                            {formatRupiah(rec.price)}
                          </span>
                          {onDeleteStaplePrice && (
                            <button
                              type="button"
                              onClick={() => onDeleteStaplePrice(rec.id)}
                              className="p-1 text-ink-subtle hover:text-red-600 dark:hover:text-red-400"
                              aria-label="Hapus catatan harga"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
