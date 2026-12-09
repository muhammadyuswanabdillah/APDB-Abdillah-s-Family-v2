import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUILTIN_CHANGELOG_ENTRIES,
  getCustomChangelogEntries,
  saveCustomChangelogEntries,
} from '../lib/changelogData';
import { formatShortDate, getTodayDateString } from '../lib/constants';
import { ChangelogCategory, ChangelogEntry } from '../types/finance';

const CATEGORY_LABELS: Record<ChangelogCategory, string> = {
  fitur: 'Fitur Baru',
  peningkatan: 'Peningkatan',
  keamanan: 'Keamanan',
  perbaikan: 'Perbaikan',
};

const CATEGORY_TEXT_COLORS: Record<ChangelogCategory, string> = {
  fitur: 'text-emerald-700 dark:text-emerald-400',
  peningkatan: 'text-blue-700 dark:text-blue-400',
  keamanan: 'text-amber-700 dark:text-amber-400',
  perbaikan: 'text-rose-700 dark:text-rose-400',
};

export function ChangelogView() {
  const [customEntries, setCustomEntries] = useState<ChangelogEntry[]>(() =>
    getCustomChangelogEntries(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ChangelogCategory | 'all'>('all');
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Optional form for recording custom family update notes
  const [showAddForm, setShowAddForm] = useState(false);
  const [versionInput, setVersionInput] = useState('');
  const [dateInput, setDateInput] = useState(getTodayDateString());
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<ChangelogCategory>('fitur');
  const [summaryInput, setSummaryInput] = useState('');
  const [detailsInput, setDetailsInput] = useState('');

  const allEntries = useMemo(() => {
    const merged = [...customEntries, ...BUILTIN_CHANGELOG_ENTRIES];
    return merged.sort((a, b) => b.date.localeCompare(a.date));
  }, [customEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.version.toLowerCase().includes(q) ||
        entry.date.toLowerCase().includes(q) ||
        formatShortDate(entry.date).toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.items.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [allEntries, searchQuery, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedEntries = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredEntries.slice(startIdx, startIdx + pageSize);
  }, [filteredEntries, currentPage, pageSize]);

  const startItem = filteredEntries.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, filteredEntries.length);

  function handleAddCustomEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!titleInput.trim() || !summaryInput.trim()) return;
    const parsedItems = detailsInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const newEntry: ChangelogEntry = {
      id: `custom-${Date.now()}`,
      version: versionInput.trim() || 'Catatan',
      date: dateInput || getTodayDateString(),
      title: titleInput.trim(),
      category: categoryInput,
      summary: summaryInput.trim(),
      items: parsedItems.length > 0 ? parsedItems : [summaryInput.trim()],
      isCustom: true,
    };

    const next = [newEntry, ...customEntries];
    setCustomEntries(next);
    saveCustomChangelogEntries(next);

    setVersionInput('');
    setTitleInput('');
    setSummaryInput('');
    setDetailsInput('');
    setShowAddForm(false);
    setCurrentPage(1);
  }

  function handleDeleteCustomEntry(id: string) {
    const next = customEntries.filter((e) => e.id !== id);
    setCustomEntries(next);
    saveCustomChangelogEntries(next);
  }

  const pageNumbers = useMemo(() => {
    const pages: Array<number | 'ellipsis'> = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push('ellipsis');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, currentPage]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">
                Log Update Aplikasi
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Catatan lengkap seluruh pembaruan dan perbaikan sejak awal aplikasi dibuat ({allEntries.length} catatan versi).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'Tutup Form' : 'Catat Update Baru'}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddCustomEntry}
            className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
          >
            <p className="text-xs font-semibold text-ink">Tambah Catatan Update Keluarga</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={versionInput}
                onChange={(e) => setVersionInput(e.target.value)}
                placeholder="Versi (mis. v2.2.1)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg font-mono"
              />
              <input
                type="date"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg font-mono"
              />
              <select
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value as ChangelogCategory)}
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                aria-label="Kategori update"
              >
                <option value="fitur">Fitur Baru</option>
                <option value="peningkatan">Peningkatan</option>
                <option value="keamanan">Keamanan</option>
                <option value="perbaikan">Perbaikan</option>
              </select>
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Judul pembaruan..."
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              value={summaryInput}
              onChange={(e) => setSummaryInput(e.target.value)}
              placeholder="Ringkasan singkat perubahan..."
              className="w-full px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
            />
            <textarea
              rows={3}
              value={detailsInput}
              onChange={(e) => setDetailsInput(e.target.value)}
              placeholder="Daftar poin perubahan (pisahkan tiap poin dengan baris baru)..."
              className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg"
              >
                Simpan ke Log Update
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari versi, tanggal, atau isi pembaruan..."
              className="w-full pl-9 pr-9 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-subtle hover:text-ink"
                aria-label="Hapus kata kunci"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted rounded-lg">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'fitur', label: 'Fitur Baru' },
                  { id: 'peningkatan', label: 'Peningkatan' },
                  { id: 'keamanan', label: 'Keamanan' },
                  { id: 'perbaikan', label: 'Perbaikan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Jumlah log per halaman"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
            >
              <option value={5}>5 / halaman</option>
              <option value={10}>10 / halaman</option>
            </select>
          </div>
        </div>
      </section>

      {/* Changelog List */}
      {paginatedEntries.length === 0 ? (
        <section className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-ink-muted">
            Tidak ditemukan catatan pembaruan yang sesuai dengan filter atau pencarian Anda.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategoryFilter('all');
            }}
            className="px-4 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg"
          >
            Reset Pencarian
          </button>
        </section>
      ) : (
        <section className="bg-surface border border-line rounded-xl divide-y divide-line">
          {paginatedEntries.map((entry) => (
            <article key={entry.id} className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle font-mono tabular-nums">
                    <span className="font-semibold text-ink">{entry.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(entry.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-sans font-semibold ${CATEGORY_TEXT_COLORS[entry.category]}`}>
                      {CATEGORY_LABELS[entry.category]}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-ink">{entry.title}</h3>
                </div>

                {entry.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomEntry(entry.id)}
                    className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg self-start shrink-0"
                    aria-label={`Hapus catatan ${entry.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                {entry.summary}
              </p>

              <ul className="space-y-1.5 pt-1">
                {entry.items.map((item, idx) => (
                  <li
                    key={`${entry.id}-item-${idx}`}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-ink-muted"
                  >
                    <span className="font-mono text-xs tabular-nums text-ink-subtle pt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}

      {/* Pagination Bar */}
      {filteredEntries.length > 0 && (
        <section className="bg-surface border border-line rounded-xl px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-ink-subtle tabular-nums">
            Menampilkan <span className="font-semibold text-ink">{startItem}–{endItem}</span> dari{' '}
            <span className="font-semibold text-ink">{filteredEntries.length}</span> pembaruan
          </p>

          <nav aria-label="Navigasi halaman log update" className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Sebelumnya</span>
            </button>

            {pageNumbers.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`el-${idx}`} className="px-2 text-xs text-ink-subtle">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCurrentPage(item)}
                  aria-current={currentPage === item ? 'page' : undefined}
                  className={`min-w-[38px] min-h-[40px] px-2.5 text-xs font-mono font-semibold tabular-nums rounded-lg border transition-colors ${
                    currentPage === item
                      ? 'bg-brand text-white border-brand'
                      : 'bg-surface text-ink-muted border-line hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  {item}
                </button>
              ),
            )}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium text-ink-muted hover:text-ink bg-surface border border-line rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </nav>
        </section>
      )}
    </div>
  );
}
