import { useMemo, useState } from 'react';
import { ArrowRight, BookOpenCheck, Search, X } from 'lucide-react';
import { GUIDE_SECTIONS } from '../lib/guideData';
import { ActiveTab } from '../types/finance';

interface GuideViewProps {
  onNavigateTab: (tab: ActiveTab) => void;
}

export function GuideView({ onNavigateTab }: GuideViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('all');

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GUIDE_SECTIONS.filter((sec) => {
      if (selectedId !== 'all' && sec.id !== selectedId) return false;
      if (!q) return true;
      return (
        sec.title.toLowerCase().includes(q) ||
        sec.summary.toLowerCase().includes(q) ||
        sec.steps.some(
          (st) => st.title.toLowerCase().includes(q) || st.detail.toLowerCase().includes(q),
        ) ||
        sec.tips.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedId]);

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Panduan Lengkap Penggunaan Aplikasi
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
            Pelajari detail langkah demi langkah mulai dari masuk akun, pencatatan sumber dana dan transaksi, pengingat tagihan, hingga pemutar media dan log pembaruan.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari topik atau langkah..."
            className="w-full pl-9 pr-9 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-subtle hover:text-ink"
              aria-label="Hapus pencarian panduan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Table of Contents / Topic Selector */}
        <aside className="lg:col-span-4 bg-surface border border-line rounded-xl p-4 space-y-2 lg:sticky lg:top-20">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-line-subtle">
            <h3 className="text-xs font-semibold text-ink-muted">Daftar Topik Panduan</h3>
            <span className="text-xs font-mono tabular-nums text-ink-subtle">
              {GUIDE_SECTIONS.length} bagian
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedId('all')}
            className={`w-full text-left px-3 py-2.5 min-h-[42px] rounded-lg text-xs sm:text-sm font-medium transition-colors ${
              selectedId === 'all'
                ? 'bg-brand-soft text-brand-ink font-semibold'
                : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
            }`}
          >
            Tampilkan Semua Panduan ({GUIDE_SECTIONS.length})
          </button>

          <div className="divide-y divide-line-subtle">
            {GUIDE_SECTIONS.map((sec) => {
              const active = selectedId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSelectedId(sec.id)}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] flex items-start gap-2.5 transition-colors rounded-lg ${
                    active
                      ? 'bg-brand-soft text-brand-ink'
                      : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  <span className="font-mono text-xs tabular-nums text-ink-subtle pt-0.5 shrink-0">
                    {sec.order}.
                  </span>
                  <span className={`text-xs sm:text-sm leading-snug ${active ? 'font-semibold' : 'font-medium'}`}>
                    {sec.title}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Detailed Step-by-Step Content */}
        <div className="lg:col-span-8 space-y-5">
          {filteredSections.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-ink-muted">
                Tidak ada topik panduan yang cocok dengan kata kunci "{searchQuery}".
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedId('all');
                }}
                className="px-4 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg"
              >
                Tampilkan Semua Topik
              </button>
            </div>
          ) : (
            filteredSections.map((sec) => (
              <article
                key={sec.id}
                className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-line-subtle pb-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono text-brand-ink tabular-nums">
                      Bagian {sec.order} · {sec.steps.length} langkah
                    </p>
                    <h3 className="text-base sm:text-lg font-semibold text-ink">
                      {sec.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                      {sec.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(sec.targetTab)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap self-start shrink-0"
                  >
                    <span>{sec.targetLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <ol className="space-y-4">
                  {sec.steps.map((step, sIdx) => (
                    <li key={step.title} className="flex items-start gap-3.5">
                      <span className="w-7 h-7 rounded-lg bg-surface-muted border border-line text-xs font-mono font-semibold tabular-nums text-ink flex items-center justify-center shrink-0 mt-0.5">
                        {String(sIdx + 1).padStart(2, '0')}
                      </span>
                      <div className="space-y-1 min-w-0">
                        <h4 className="text-sm font-semibold text-ink">{step.title}</h4>
                        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                {sec.tips.length > 0 && (
                  <div className="pt-3 border-t border-line-subtle space-y-1.5">
                    <p className="text-xs font-semibold text-ink">Catatan Praktis</p>
                    {sec.tips.map((tip) => (
                      <p key={tip} className="text-xs text-ink-subtle leading-relaxed">
                        {tip}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
