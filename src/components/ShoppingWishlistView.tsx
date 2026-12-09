import { FormEvent, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Receipt, ShoppingBag, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES, formatRupiah } from '../lib/constants';
import { SHOPPING_PRIORITIES } from '../lib/shoppingStorage';
import { ShoppingPriority, ShoppingWishlistItem } from '../types/finance';

interface ShoppingWishlistViewProps {
  items: ShoppingWishlistItem[];
  onSaveItem: (item: ShoppingWishlistItem) => void;
  onToggleChecked: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearChecked: () => void;
  onPurchaseToLedger: (item: ShoppingWishlistItem) => void;
}

export function ShoppingWishlistView({
  items,
  onSaveItem,
  onToggleChecked,
  onDeleteItem,
  onClearChecked,
  onPurchaseToLedger,
}: ShoppingWishlistViewProps) {
  const [filterPriority, setFilterPriority] = useState<'Semua' | ShoppingPriority>('Semua');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [priceInput, setPriceInput] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [priority, setPriority] = useState<ShoppingPriority>('Penting');
  const [notes, setNotes] = useState('');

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
      quantity: qty,
      priority,
      checked: false,
      notes: notes.trim().slice(0, 120),
      createdAt: new Date().toISOString().slice(0, 10),
    });

    setTitle('');
    setPriceInput('');
    setQuantity('1');
    setNotes('');
    setShowForm(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Daftar Belanja & Wishlist Keluarga
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">
            Catat rencana belanja rumah atau barang impian beserta estimasi harga. Saat sudah dibeli, catat langsung ke Buku Kas dalam satu klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pendingItems.length > 0 && (
            <div className="text-left lg:text-right mr-2">
              <p className="text-xs text-ink-subtle">Estimasi Belum Dibeli ({pendingItems.length})</p>
              <p className="text-sm font-mono font-bold tabular-nums text-ink">
                {formatRupiah(totalEstimatedPending)}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Daftar</span>
          </button>
        </div>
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
                placeholder="Mis. Beras 10kg, Mesin Cuci, Filter AC"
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
                placeholder="Contoh: 150.000"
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
                placeholder="Mis. Beli saat promo 12.12 di Shopee"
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

      {/* Checklist Items */}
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
              const totalEst = item.estimatedPrice * item.quantity;
              return (
                <div
                  key={item.id}
                  className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    item.checked ? 'bg-surface-hover/60 opacity-75' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleChecked(item.id)}
                      className="mt-0.5 text-brand shrink-0"
                      aria-label={item.checked ? `Tandai ${item.title} belum dibeli` : `Tandai ${item.title} sudah dibeli`}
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

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 pl-8 sm:pl-0 shrink-0">
                    {totalEst > 0 && (
                      <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                        {formatRupiah(totalEst)}
                      </span>
                    )}

                    {!item.checked && (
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
    </div>
  );
}
