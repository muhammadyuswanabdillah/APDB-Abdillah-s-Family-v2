import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ImagePlus,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  BANNER_GRADIENT_PRESETS,
  DEFAULT_BANNER_SETTINGS,
  DEFAULT_BRANDING,
  LAYOUT_OPTIONS,
  THEME_OPTIONS,
} from '../lib/preferences';
import {
  ActiveTab,
  AppBrandingConfig,
  BannerSettings,
  BannerSlide,
  LayoutMode,
  ThemeId,
} from '../types/finance';

export type AppearanceSectionTab = 'appearance' | 'branding' | 'banner';

interface AppearanceModalProps {
  open: boolean;
  initialSection?: AppearanceSectionTab;
  theme: ThemeId;
  layout: LayoutMode;
  branding: AppBrandingConfig;
  bannerSettings: BannerSettings;
  onSelectTheme: (theme: ThemeId) => void;
  onSelectLayout: (layout: LayoutMode) => void;
  onSaveBranding: (branding: AppBrandingConfig) => void;
  onSaveBannerSettings: (settings: BannerSettings) => void;
  onClose: () => void;
}

const CTA_TAB_OPTIONS: Array<{ value: ActiveTab; label: string }> = [
  { value: 'ledger', label: 'Buku Kas' },
  { value: 'sources', label: 'Sumber Dana' },
  { value: 'budgets', label: 'Anggaran' },
  { value: 'reminders', label: 'Pengingat Tagihan' },
  { value: 'sheets', label: 'Google Sheets' },
  { value: 'media', label: 'Musik, Radio & YouTube' },
  { value: 'guide', label: 'Panduan' },
  { value: 'changelog', label: 'Log Update' },
];

function LayoutThumbnail({ mode, active }: { mode: LayoutMode; active: boolean }) {
  const accentClass = active ? 'bg-brand' : 'bg-ink-subtle/40';
  const blockClass = active ? 'bg-brand/20' : 'bg-surface-muted';

  if (mode === 'sidebar') {
    return (
      <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex gap-1.5">
        <div className="w-5 h-full rounded-sm bg-surface border border-line flex flex-col gap-1 p-1">
          <div className={`h-1.5 w-full rounded-xs ${accentClass}`} />
          <div className="h-1 w-full rounded-xs bg-line" />
          <div className="h-1 w-full rounded-xs bg-line" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="h-2.5 w-full rounded-xs bg-surface border border-line" />
          <div className="flex-1 grid grid-cols-3 gap-1">
            <div className={`col-span-2 rounded-xs border border-line ${blockClass}`} />
            <div className="rounded-xs bg-surface border border-line" />
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'topnav') {
    return (
      <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex flex-col gap-1.5">
        <div className="h-3 w-full rounded-xs bg-surface border border-line flex items-center justify-between px-1.5">
          <div className={`h-1 w-4 rounded-xs ${accentClass}`} />
          <div className="flex gap-1">
            <div className="h-1 w-2.5 rounded-xs bg-line" />
            <div className="h-1 w-2.5 rounded-xs bg-line" />
            <div className="h-1 w-2.5 rounded-xs bg-line" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-1.5">
          <div className={`rounded-xs border border-line ${blockClass}`} />
          <div className="rounded-xs bg-surface border border-line" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-14 rounded-lg border border-line bg-canvas p-1.5 flex flex-col gap-1">
      <div className="h-2 w-full rounded-xs bg-surface border border-line flex items-center px-1">
        <div className={`h-1 w-5 rounded-xs ${accentClass}`} />
      </div>
      <div className="grid grid-cols-4 gap-1 h-3">
        <div className={`rounded-xs border border-line ${blockClass}`} />
        <div className="rounded-xs bg-surface border border-line" />
        <div className="rounded-xs bg-surface border border-line" />
        <div className="rounded-xs bg-surface border border-line" />
      </div>
      <div className="flex-1 rounded-xs bg-surface border border-line flex flex-col justify-center gap-0.5 px-1.5">
        <div className="h-1 w-full rounded-xs bg-line" />
        <div className="h-1 w-4/5 rounded-xs bg-line" />
      </div>
    </div>
  );
}

export function AppearanceModal({
  open,
  initialSection = 'appearance',
  theme,
  layout,
  branding,
  bannerSettings,
  onSelectTheme,
  onSelectLayout,
  onSaveBranding,
  onSaveBannerSettings,
  onClose,
}: AppearanceModalProps) {
  const [section, setSection] = useState<AppearanceSectionTab>(initialSection);
  const [appNameInput, setAppNameInput] = useState(branding.appName);
  const [appSubtitleInput, setAppSubtitleInput] = useState(branding.appSubtitle);
  const [brandingSavedMsg, setBrandingSavedMsg] = useState(false);

  // New slide draft form
  const [showAddSlide, setShowAddSlide] = useState(false);
  const [newKicker, setNewKicker] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newGradient, setNewGradient] = useState(BANNER_GRADIENT_PRESETS[0].value);
  const [newCtaLabel, setNewCtaLabel] = useState('Lihat Buku Kas');
  const [newCtaTab, setNewCtaTab] = useState<ActiveTab>('ledger');

  useEffect(() => {
    if (open) {
      setSection(initialSection);
      setAppNameInput(branding.appName);
      setAppSubtitleInput(branding.appSubtitle);
      setBrandingSavedMsg(false);
    }
  }, [open, initialSection, branding]);

  function handleSaveHeaderBranding(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = appNameInput.trim().slice(0, 48) || DEFAULT_BRANDING.appName;
    const cleanSub = appSubtitleInput.trim().slice(0, 80) || DEFAULT_BRANDING.appSubtitle;
    onSaveBranding({ appName: cleanName, appSubtitle: cleanSub });
    setBrandingSavedMsg(true);
    window.setTimeout(() => setBrandingSavedMsg(false), 2500);
  }

  function handleResetBranding() {
    setAppNameInput(DEFAULT_BRANDING.appName);
    setAppSubtitleInput(DEFAULT_BRANDING.appSubtitle);
    onSaveBranding(DEFAULT_BRANDING);
    setBrandingSavedMsg(true);
    window.setTimeout(() => setBrandingSavedMsg(false), 2500);
  }

  function handleAddSlide(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const slide: BannerSlide = {
      id: `custom-${Date.now()}`,
      kicker: newKicker.trim() || 'Info Keluarga',
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || 'Kelola keuangan keluarga bersama dengan lebih terencana.',
      ctaLabel: newCtaLabel.trim(),
      ctaTab: newCtaTab,
      imageUrl: newImageUrl.trim(),
      gradientClass: newGradient,
    };
    onSaveBannerSettings({
      ...bannerSettings,
      enabled: true,
      slides: [slide, ...bannerSettings.slides],
    });
    setNewKicker('');
    setNewTitle('');
    setNewSubtitle('');
    setNewImageUrl('');
    setShowAddSlide(false);
  }

  function handleDeleteSlide(id: string) {
    const remaining = bannerSettings.slides.filter((s) => s.id !== id);
    if (remaining.length === 0) return;
    onSaveBannerSettings({ ...bannerSettings, slides: remaining });
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />

            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <div>
                <h3 className="text-base font-semibold text-ink">
                  Pengaturan Tampilan, Header & Banner
                </h3>
                <p className="text-xs text-ink-subtle mt-0.5">
                  Atur layout, tema warna, nama header aplikasi, serta slideshow banner beranda.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup pengaturan tampilan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Section Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-surface-muted rounded-lg">
              <button
                type="button"
                onClick={() => setSection('appearance')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  section === 'appearance'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Layout & Tema</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('branding')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  section === 'branding'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Nama Header</span>
              </button>
              <button
                type="button"
                onClick={() => setSection('banner')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  section === 'banner'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Slideshow Banner</span>
              </button>
            </div>

            {section === 'appearance' && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-ink">Tata Letak (Layout)</h4>
                    <span className="text-xs text-ink-subtle">3 pilihan</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {LAYOUT_OPTIONS.map((opt) => {
                      const active = layout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSelectLayout(opt.id)}
                          className={`text-left p-3.5 rounded-xl border transition-colors space-y-3 min-h-[44px] ${
                            active
                              ? 'border-brand bg-brand-soft/60'
                              : 'border-line bg-surface hover:bg-surface-hover'
                          }`}
                        >
                          <LayoutThumbnail mode={opt.id} active={active} />
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  active ? 'text-brand-ink' : 'text-ink'
                                }`}
                              >
                                {opt.name}
                              </span>
                              {active && <Check className="w-4 h-4 text-brand shrink-0" />}
                            </div>
                            <p className="text-xs text-ink-muted leading-relaxed">{opt.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="space-y-3 pt-4 border-t border-line-subtle">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-ink">Tema Warna</h4>
                    <span className="text-xs text-ink-subtle">4 tema</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {THEME_OPTIONS.map((opt) => {
                      const active = theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSelectTheme(opt.id)}
                          className={`text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3.5 min-h-[44px] ${
                            active
                              ? 'border-brand bg-brand-soft/60'
                              : 'border-line bg-surface hover:bg-surface-hover'
                          }`}
                        >
                          <div
                            className="w-12 h-12 rounded-lg shrink-0 p-1.5 flex flex-col justify-between border"
                            style={{
                              backgroundColor: opt.previewBg,
                              borderColor: opt.previewBorder,
                            }}
                            aria-hidden="true"
                          >
                            <div
                              className="h-3 w-full rounded-xs"
                              style={{ backgroundColor: opt.previewAccent }}
                            />
                            <div
                              className="h-4 w-full rounded-xs border"
                              style={{
                                backgroundColor: opt.previewSurface,
                                borderColor: opt.previewBorder,
                              }}
                            />
                          </div>

                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold truncate ${
                                  active ? 'text-brand-ink' : 'text-ink'
                                }`}
                              >
                                {opt.name}
                              </span>
                              {active && <Check className="w-4 h-4 text-brand shrink-0" />}
                            </div>
                            <p className="text-xs text-ink-muted leading-relaxed">{opt.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {section === 'branding' && (
              <form onSubmit={handleSaveHeaderBranding} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="header-app-name" className="block text-xs font-medium text-ink-muted">
                    Nama Header / Aplikasi
                  </label>
                  <input
                    id="header-app-name"
                    type="text"
                    value={appNameInput}
                    onChange={(e) => setAppNameInput(e.target.value)}
                    maxLength={48}
                    placeholder="Contoh: Kas Keluarga Abdillah"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                  <p className="text-xs text-ink-subtle">
                    Nama ini tampil di pojok kiri header, sidebar desktop, serta judul tab browser.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="header-app-subtitle" className="block text-xs font-medium text-ink-muted">
                    Tagline / Keterangan Singkat
                  </label>
                  <input
                    id="header-app-subtitle"
                    type="text"
                    value={appSubtitleInput}
                    onChange={(e) => setAppSubtitleInput(e.target.value)}
                    maxLength={80}
                    placeholder="Catatan Keuangan Rumah Tangga"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>

                {brandingSavedMsg && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
                    Nama header berhasil disimpan dan langsung diterapkan.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleResetBranding}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg hover:bg-surface-hover transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Kembalikan Bawaan</span>
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                  >
                    Simpan Nama Header
                  </button>
                </div>
              </form>
            )}

            {section === 'banner' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 p-3.5 border border-line rounded-xl cursor-pointer hover:bg-surface-hover transition-colors">
                    <div>
                      <p className="text-sm font-medium text-ink">Tampilkan Banner Beranda</p>
                      <p className="text-xs text-ink-subtle">Muncul di bagian atas Ringkasan</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={bannerSettings.enabled}
                      onChange={(e) =>
                        onSaveBannerSettings({ ...bannerSettings, enabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-brand"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3.5 border border-line rounded-xl cursor-pointer hover:bg-surface-hover transition-colors">
                    <div>
                      <p className="text-sm font-medium text-ink">Putar Otomatis</p>
                      <p className="text-xs text-ink-subtle">Ganti slide tiap {bannerSettings.intervalSeconds} detik</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={bannerSettings.autoPlay}
                      onChange={(e) =>
                        onSaveBannerSettings({ ...bannerSettings, autoPlay: e.target.checked })
                      }
                      className="w-4 h-4 accent-brand"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-ink-muted">Kecepatan Slide:</span>
                    {[4, 7, 10].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          onSaveBannerSettings({ ...bannerSettings, intervalSeconds: sec })
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                          bannerSettings.intervalSeconds === sec
                            ? 'border-brand bg-brand-soft text-brand-ink'
                            : 'border-line text-ink-muted hover:text-ink'
                        }`}
                      >
                        {sec} dtk
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSaveBannerSettings(DEFAULT_BANNER_SETTINGS)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink border border-line rounded-lg transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Slide</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddSlide((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{showAddSlide ? 'Batal' : 'Tambah Slide'}</span>
                    </button>
                  </div>
                </div>

                {showAddSlide && (
                  <form
                    onSubmit={handleAddSlide}
                    className="p-4 border border-line rounded-xl bg-surface-hover space-y-3"
                  >
                    <p className="text-xs font-semibold text-ink">Tambah Slide Banner Baru</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={newKicker}
                        onChange={(e) => setNewKicker(e.target.value)}
                        placeholder="Label singkat (mis. Target Keluarga)"
                        maxLength={40}
                        className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                      />
                      <input
                        type="text"
                        value={newImageUrl}
                        onChange={(e) => setNewImageUrl(e.target.value)}
                        placeholder="URL Gambar (opsional, kosong = gradasi)"
                        className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Judul utama banner..."
                      maxLength={100}
                      className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                    />
                    <input
                      type="text"
                      value={newSubtitle}
                      onChange={(e) => setNewSubtitle(e.target.value)}
                      placeholder="Deskripsi singkat banner..."
                      maxLength={160}
                      className="w-full px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={newGradient}
                        onChange={(e) => setNewGradient(e.target.value)}
                        className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                        aria-label="Pilih warna latar"
                      >
                        {BANNER_GRADIENT_PRESETS.map((g) => (
                          <option key={g.id} value={g.value}>
                            Latar: {g.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newCtaLabel}
                        onChange={(e) => setNewCtaLabel(e.target.value)}
                        placeholder="Teks tombol"
                        maxLength={30}
                        className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                      />
                      <select
                        value={newCtaTab}
                        onChange={(e) => setNewCtaTab(e.target.value as ActiveTab)}
                        className="px-3 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                        aria-label="Tujuan tombol"
                      >
                        {CTA_TAB_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            Ke: {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
                      >
                        Tambahkan ke Slideshow
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-line-subtle border border-line rounded-xl overflow-hidden">
                  {bannerSettings.slides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="p-3.5 flex items-center justify-between gap-3 bg-surface"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-ink-subtle font-mono">
                          Slide {String(idx + 1).padStart(2, '0')} · {slide.kicker}
                        </p>
                        <p className="text-sm font-medium text-ink truncate">{slide.title}</p>
                      </div>
                      {bannerSettings.slides.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSlide(slide.id)}
                          className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors shrink-0"
                          aria-label={`Hapus slide ${slide.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end border-t border-line-subtle">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
              >
                Selesai
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
