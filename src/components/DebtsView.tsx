import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  HandCoins,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupiah, formatShortDate, getTodayDateString, SCHEMA_LIMITS } from '../lib/constants';
import { DebtKind, DebtPaymentLog, DebtReceivableItem } from '../types/finance';

interface DebtsViewProps {
  items: DebtReceivableItem[];
  onSaveItem: (item: DebtReceivableItem) => void;
  onDeleteItem: (id: string) => void;
  onRecordPaymentToLedger: (item: DebtReceivableItem, paidAmount: number) => void;
}

function getDueStatus(item: DebtReceivableItem): {
  label: string;
  tone: 'done' | 'overdue' | 'soon' | 'normal';
} {
  const remaining = Math.max(0, item.totalAmount - item.paidAmount);
  if (remaining <= 0) {
    return { label: 'Lunas', tone: 'done' };
  }
  if (!item.dueDate) {
    return { label: 'Tanpa tenggat', tone: 'normal' };
  }
  const todayStr = getTodayDateString();
  if (item.dueDate < todayStr) {
    return { label: `Terlambat (${formatShortDate(item.dueDate)})`, tone: 'overdue' };
  }
  if (item.dueDate === todayStr) {
    return { label: 'Jatuh Tempo Hari Ini', tone: 'overdue' };
  }
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const dueMs = new Date(`${item.dueDate}T00:00:00`).getTime();
  const diffDays = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 7) {
    return { label: `${diffDays} hari lagi (${formatShortDate(item.dueDate)})`, tone: 'soon' };
  }
  return { label: `Tenggat ${formatShortDate(item.dueDate)}`, tone: 'normal' };
}

export function DebtsView({
  items,
  onSaveItem,
  onDeleteItem,
  onRecordPaymentToLedger,
}: DebtsViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'debt' | 'receivable' | 'settled'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Add/Edit form states
  const [kind, setKind] = useState<DebtKind>('debt');
  const [counterparty, setCounterparty] = useState('');
  const [title, setTitle] = useState('');
  const [totalAmountInput, setTotalAmountInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');

  // Quick payment drawer per item
  const [payingItemId, setPayingItemId] = useState<string | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payNote, setPayNote] = useState('');
  const [alsoRecordToLedger, setAlsoRecordToLedger] = useState(true);

  const summary = useMemo(() => {
    let totalDebtRemaining = 0;
    let totalReceivableRemaining = 0;
    let activeCount = 0;
    let settledCount = 0;

    for (const item of items) {
      const rem = Math.max(0, item.totalAmount - item.paidAmount);
      if (rem <= 0) {
        settledCount += 1;
      } else {
        activeCount += 1;
        if (item.kind === 'debt') totalDebtRemaining += rem;
        else totalReceivableRemaining += rem;
      }
    }

    return {
      totalDebtRemaining,
      totalReceivableRemaining,
      netPosition: totalReceivableRemaining - totalDebtRemaining,
      activeCount,
      settledCount,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        const rem = Math.max(0, item.totalAmount - item.paidAmount);
        if (filterMode === 'debt' && (item.kind !== 'debt' || rem <= 0)) return false;
        if (filterMode === 'receivable' && (item.kind !== 'receivable' || rem <= 0)) return false;
        if (filterMode === 'settled' && rem > 0) return false;
        if (q) {
          const hay = `${item.counterparty} ${item.title} ${item.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const remA = a.totalAmount - a.paidAmount > 0 ? 0 : 1;
        const remB = b.totalAmount - b.paidAmount > 0 ? 0 : 1;
        if (remA !== remB) return remA - remB;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [items, filterMode, searchTerm]);

  function openAddForm(defaultKind: DebtKind = 'debt') {
    setEditingId(null);
    setKind(defaultKind);
    setCounterparty('');
    setTitle('');
    setTotalAmountInput('');
    setPaidAmountInput('0');
    setDueDate('');
    setNotes('');
    setShowForm(true);
  }

  function openEditForm(item: DebtReceivableItem) {
    setEditingId(item.id);
    setKind(item.kind);
    setCounterparty(item.counterparty);
    setTitle(item.title);
    setTotalAmountInput(String(item.totalAmount));
    setPaidAmountInput(String(item.paidAmount));
    setDueDate(item.dueDate);
    setNotes(item.notes);
    setShowForm(true);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!counterparty.trim() || !title.trim()) return;
    const total = Math.max(
      1,
      Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Number(totalAmountInput.replace(/[^\d]/g, '') || '0')),
    );
    const paid = Math.max(
      0,
      Math.min(total, Number(paidAmountInput.replace(/[^\d]/g, '') || '0')),
    );

    const existing = editingId ? items.find((i) => i.id === editingId) : undefined;
    const record: DebtReceivableItem = {
      id: existing ? existing.id : `debt-${Date.now()}`,
      kind,
      counterparty: counterparty.trim().slice(0, 60),
      title: title.trim().slice(0, 90),
      totalAmount: total,
      paidAmount: paid,
      dueDate: dueDate || '',
      notes: notes.trim().slice(0, 140),
      payments: existing ? existing.payments : [],
      createdAt: existing ? existing.createdAt : getTodayDateString(),
    };
    onSaveItem(record);
    setShowForm(false);
    setEditingId(null);
  }

  function openPaymentBox(item: DebtReceivableItem) {
    const remaining = Math.max(0, item.totalAmount - item.paidAmount);
    setPayingItemId(item.id);
    setPayAmountInput(String(remaining));
    setPayNote('');
    setAlsoRecordToLedger(true);
  }

  function handleConfirmPayment(e: FormEvent, item: DebtReceivableItem) {
    e.preventDefault();
    const remaining = Math.max(0, item.totalAmount - item.paidAmount);
    const payAmt = Math.max(
      1,
      Math.min(remaining, Number(payAmountInput.replace(/[^\d]/g, '') || '0')),
    );
    if (payAmt <= 0) return;

    const newLog: DebtPaymentLog = {
      id: `dpay-${Date.now()}`,
      amount: payAmt,
      date: getTodayDateString(),
      note: payNote.trim().slice(0, 80) || (item.kind === 'debt' ? 'Pembayaran cicilan' : 'Penerimaan pelunasan'),
    };

    const updated: DebtReceivableItem = {
      ...item,
      paidAmount: Math.min(item.totalAmount, item.paidAmount + payAmt),
      payments: [newLog, ...item.payments],
    };
    onSaveItem(updated);
    setPayingItemId(null);

    if (alsoRecordToLedger) {
      onRecordPaymentToLedger(updated, payAmt);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Strip */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <HandCoins className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Catatan Hutang, Cicilan & Piutang Keluarga
            </h2>
          </div>
          <p className="text-sm text-ink-subtle max-w-2xl">
            Pantau sisa cicilan atau pinjaman yang harus dibayar serta uang yang dipinjam pihak lain agar tidak terlewat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openAddForm('debt'))}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showForm ? 'Tutup Form' : 'Catat Hutang / Piutang'}</span>
        </button>
      </section>

      {/* 4-Column Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-line rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Total Sisa Hutang</p>
          <p className="text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatRupiah(summary.totalDebtRemaining)}
          </p>
          <p className="text-xs text-ink-subtle">Kewajiban cicilan & pinjaman</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Total Sisa Piutang</p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatRupiah(summary.totalReceivableRemaining)}
          </p>
          <p className="text-xs text-ink-subtle">Dana keluarga yang dipinjam</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Posisi Bersih</p>
          <p
            className={`text-xl font-bold font-mono tabular-nums ${
              summary.netPosition >= 0 ? 'text-ink' : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatRupiah(summary.netPosition)}
          </p>
          <p className="text-xs text-ink-subtle">Selisih piutang dikurangi hutang</p>
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-ink-subtle">Status Catatan</p>
          <p className="text-xl font-bold font-mono tabular-nums text-ink">
            {summary.activeCount} Aktif
          </p>
          <p className="text-xs text-ink-subtle">{summary.settledCount} catatan sudah lunas</p>
        </div>
      </section>

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">
              {editingId ? 'Ubah Catatan Hutang / Piutang' : 'Tambah Catatan Baru'}
            </h3>
            <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg self-start">
              <button
                type="button"
                onClick={() => setKind('debt')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  kind === 'debt' ? 'bg-surface text-red-600 dark:text-red-400 shadow-xs' : 'text-ink-muted'
                }`}
              >
                Hutang / Cicilan Saya
              </button>
              <button
                type="button"
                onClick={() => setKind('receivable')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  kind === 'receivable'
                    ? 'bg-surface text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-ink-muted'
                }`}
              >
                Piutang (Dipinjam Orang)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">
                {kind === 'debt' ? 'Pemberi Pinjaman / Lembaga' : 'Nama Peminjam'}
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder={kind === 'debt' ? 'Mis. Bank Mandiri / Koperasi' : 'Mis. Mas Budi'}
                className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">Keperluan / Judul</label>
              <input
                type="text"
                required
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={kind === 'debt' ? 'Mis. Cicilan Motor 12x' : 'Mis. Pinjaman Biaya Sekolah'}
                className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">Total Pokok (Rp)</label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={totalAmountInput}
                onChange={(e) => setTotalAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="5000000"
                className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">
                {kind === 'debt' ? 'Sudah Dibayar (Rp)' : 'Sudah Diterima (Rp)'}
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="0"
                className="w-full px-3 py-2 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">
                Tanggal Jatuh Tempo (Opsional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-ink-muted">Catatan Tambahan</label>
              <input
                type="text"
                maxLength={140}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. Dicicil Rp 500.000 tiap tanggal 5"
                className="w-full px-3 py-2 min-h-[42px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>
          </div>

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
              {editingId ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-surface border border-line rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'Semua'],
              ['debt', 'Hutang Aktif'],
              ['receivable', 'Piutang Aktif'],
              ['settled', 'Sudah Lunas'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilterMode(val)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filterMode === val ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama pihak atau keperluan..."
            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          />
        </div>
      </div>

      {/* Item List */}
      {filteredItems.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-ink-subtle">
            {items.length === 0
              ? 'Belum ada catatan hutang, cicilan, atau piutang keluarga.'
              : 'Tidak ada catatan yang cocok dengan filter saat ini.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={() => openAddForm('debt')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Catatan Pertama</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const remaining = Math.max(0, item.totalAmount - item.paidAmount);
            const pct = item.totalAmount > 0 ? Math.min(100, Math.round((item.paidAmount / item.totalAmount) * 100)) : 0;
            const status = getDueStatus(item);
            const isSettled = remaining <= 0;
            const isPayingThis = payingItemId === item.id;

            return (
              <article
                key={item.id}
                className="bg-surface border border-line rounded-xl p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs text-ink-subtle">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            item.kind === 'debt'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {item.kind === 'debt' ? (
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {item.kind === 'debt' ? 'Hutang' : 'Piutang'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.counterparty}</span>
                      </div>
                      <h3 className="text-base font-semibold text-ink truncate">{item.title}</h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="p-2 text-ink-subtle hover:text-ink rounded-lg transition-colors"
                        aria-label={`Ubah ${item.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                        aria-label={`Hapus ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Numbers + Progress */}
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-ink-subtle">
                        Sisa {item.kind === 'debt' ? 'Tagihan' : 'Piutang'}
                      </span>
                      <span
                        className={`font-mono text-base font-bold tabular-nums ${
                          isSettled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.kind === 'debt'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-ink'
                        }`}
                      >
                        {formatRupiah(remaining)}
                      </span>
                    </div>

                    <div className="h-2 w-full bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isSettled
                            ? 'bg-emerald-600'
                            : item.kind === 'debt'
                              ? 'bg-amber-600'
                              : 'bg-brand'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle font-mono tabular-nums">
                      <span>
                        Terbayar {formatRupiah(item.paidAmount)} ({pct}%)
                      </span>
                      <span>Total {formatRupiah(item.totalAmount)}</span>
                    </div>
                  </div>

                  {/* Status + Notes */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        status.tone === 'done'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : status.tone === 'overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : status.tone === 'soon'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-ink-subtle'
                      }`}
                    >
                      {status.tone === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : status.tone === 'overdue' ? (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{status.label}</span>
                    </span>
                    {item.notes && (
                      <>
                        <span className="text-ink-subtle" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-ink-subtle truncate max-w-full">{item.notes}</span>
                      </>
                    )}
                  </div>

                  {/* Recent payment log */}
                  {item.payments.length > 0 && (
                    <div className="pt-2 border-t border-line-subtle space-y-1">
                      <p className="text-[11px] font-medium text-ink-subtle">
                        Riwayat Pembayaran Terakhir ({item.payments.length})
                      </p>
                      <div className="space-y-1 max-h-24 overflow-y-auto">
                        {item.payments.slice(0, 3).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 text-xs text-ink-muted"
                          >
                            <span className="truncate">
                              {formatShortDate(p.date)} · {p.note}
                            </span>
                            <span className="font-mono tabular-nums font-medium text-ink shrink-0">
                              {formatRupiah(p.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                {!isSettled && (
                  <div className="pt-3 border-t border-line-subtle">
                    {isPayingThis ? (
                      <form onSubmit={(e) => handleConfirmPayment(e, item)} className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            required
                            value={payAmountInput}
                            onChange={(e) => setPayAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                            placeholder="Nominal bayar"
                            className="w-full px-3 py-2 text-xs font-mono text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                          />
                          <input
                            type="text"
                            maxLength={80}
                            value={payNote}
                            onChange={(e) => setPayNote(e.target.value)}
                            placeholder="Catatan cicilan (opsional)"
                            className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
                          <input
                            type="checkbox"
                            checked={alsoRecordToLedger}
                            onChange={(e) => setAlsoRecordToLedger(e.target.checked)}
                            className="rounded border-line text-brand focus:ring-brand"
                          />
                          <span>
                            Sekalian catat ke Buku Kas ({item.kind === 'debt' ? 'Pengeluaran' : 'Pemasukan'})
                          </span>
                        </label>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setPayingItemId(null)}
                            className="px-3 py-1.5 text-xs font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            className="px-3 py-1.5 text-xs font-medium text-white bg-brand rounded-lg hover:bg-brand-hover"
                          >
                            Simpan Pembayaran
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPaymentBox(item)}
                        className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 transition-opacity"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>
                          {item.kind === 'debt' ? 'Bayar Cicilan / Pelunasan' : 'Terima Pembayaran'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
