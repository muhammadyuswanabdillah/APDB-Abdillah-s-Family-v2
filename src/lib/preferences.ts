import {
  AppBrandingConfig,
  BannerSettings,
  BannerSlide,
  LayoutMode,
  ThemeId,
} from '../types/finance';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  previewBg: string;
  previewSurface: string;
  previewAccent: string;
  previewBorder: string;
}

export interface LayoutOption {
  id: LayoutMode;
  name: string;
  description: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'emerald',
    name: 'Zamrud Terang',
    description: 'Bersih dan seimbang dengan aksen hijau zamrud.',
    isDark: false,
    previewBg: '#f8fafc',
    previewSurface: '#ffffff',
    previewAccent: '#0f766e',
    previewBorder: '#e2e8f0',
  },
  {
    id: 'ocean',
    name: 'Samudra Biru',
    description: 'Nuansa biru modern yang tenang dan profesional.',
    isDark: false,
    previewBg: '#f8fafc',
    previewSurface: '#ffffff',
    previewAccent: '#1d4ed8',
    previewBorder: '#dbeafe',
  },
  {
    id: 'sand',
    name: 'Krem Hangat',
    description: 'Kertas hangat yang nyaman untuk pencatatan harian.',
    isDark: false,
    previewBg: '#faf7f2',
    previewSurface: '#ffffff',
    previewAccent: '#b45309',
    previewBorder: '#e7e0d3',
  },
  {
    id: 'midnight',
    name: 'Malam Gelap',
    description: 'Mode gelap kontras tinggi yang nyaman di malam hari.',
    isDark: true,
    previewBg: '#090d16',
    previewSurface: '#111827',
    previewAccent: '#14b8a6',
    previewBorder: '#1e293b',
  },
];

export const LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: 'sidebar',
    name: 'Sidebar Klasik',
    description: 'Menu di sisi kiri desktop dengan ringkasan kategori di sisi utama.',
  },
  {
    id: 'topnav',
    name: 'Atas Terpadu',
    description: 'Navigasi penuh di atas agar tabel dan grafik lebih lapang.',
  },
  {
    id: 'compact',
    name: 'Ringkas & Padat',
    description: 'Prioritaskan saldo, transaksi terbaru, dan baris data lebih rapat.',
  },
];

export const DEFAULT_BRANDING: AppBrandingConfig = {
  appName: 'Kas Keluarga',
  appSubtitle: 'Catatan Keuangan Rumah Tangga',
};

export const BANNER_GRADIENT_PRESETS: Array<{ id: string; label: string; value: string }> = [
  { id: 'emerald', label: 'Zamrud Teduh', value: 'from-emerald-950 via-teal-900 to-slate-900' },
  { id: 'ocean', label: 'Samudra Dalam', value: 'from-slate-950 via-blue-950 to-cyan-900' },
  { id: 'amber', label: 'Senja Hangat', value: 'from-stone-950 via-amber-950 to-orange-950' },
  { id: 'slate', label: 'Arang Elegan', value: 'from-slate-950 via-slate-900 to-zinc-800' },
];

export const DEFAULT_BANNER_SLIDES: BannerSlide[] = [
  {
    id: 'slide-1',
    kicker: 'Arus Kas Harian Keluarga',
    title: 'Catat pemasukan dan pengeluaran rutin rumah tangga dengan tenang dan terukur.',
    subtitle:
      'Pantau saldo rekening, dompet tunai, hingga sembilan pos belanja keluarga dalam satu tampilan yang rapi.',
    ctaLabel: 'Lihat Buku Kas',
    ctaTab: 'ledger',
    imageUrl: '/src/assets/images/banner_family_finance_1796802371533.jpg',
    gradientClass: 'from-emerald-950 via-teal-900 to-slate-900',
  },
  {
    id: 'slide-2',
    kicker: 'Perencanaan Masa Depan',
    title: 'Jaga anggaran bulanan tetap sehat untuk tujuan besar dan liburan keluarga.',
    subtitle:
      'Tetapkan batas belanja tiap kategori dan nyalakan pengingat tagihan agar tidak ada jatuh tempo yang terlewat.',
    ctaLabel: 'Atur Anggaran',
    ctaTab: 'budgets',
    imageUrl: '/src/assets/images/banner_savings_goals_1796802372256.jpg',
    gradientClass: 'from-stone-950 via-amber-950 to-orange-950',
  },
  {
    id: 'slide-3',
    kicker: 'Laporan & Kenyamanan Bersama',
    title: 'Sinkronkan laporan ke Google Sheets sambil menikmati musik atau radio favorit.',
    subtitle:
      'Ekspor laporan rapi empat tab kapan saja dan baca panduan langkah demi langkah di menu Panduan.',
    ctaLabel: 'Buka Panduan',
    ctaTab: 'guide',
    imageUrl: '/src/assets/images/banner_smart_home_budget_1796802372708.jpg',
    gradientClass: 'from-slate-950 via-blue-950 to-cyan-900',
  },
];

export const DEFAULT_BANNER_SETTINGS: BannerSettings = {
  enabled: true,
  autoPlay: true,
  intervalSeconds: 7,
  slides: DEFAULT_BANNER_SLIDES,
};

const THEME_STORAGE_KEY = 'kas_keluarga_theme_v1';
const LAYOUT_STORAGE_KEY = 'kas_keluarga_layout_v1';
const BRANDING_STORAGE_KEY = 'kas_keluarga_branding_v1';
const BANNER_STORAGE_KEY = 'kas_keluarga_banner_v1';

const VALID_THEMES: ThemeId[] = ['emerald', 'ocean', 'sand', 'midnight'];
const VALID_LAYOUTS: LayoutMode[] = ['sidebar', 'topnav', 'compact'];

export function getSavedTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    if (raw && VALID_THEMES.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'emerald';
}

export function getSavedLayout(): LayoutMode {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY) as LayoutMode | null;
    if (raw && VALID_LAYOUTS.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'sidebar';
}

export function saveThemePreference(theme: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function saveLayoutPreference(layout: LayoutMode): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDocument(theme: ThemeId): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  const isDark = theme === 'midnight';
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

export function getSavedBranding(): AppBrandingConfig {
  try {
    const raw = window.localStorage.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw) as Partial<AppBrandingConfig>;
    return {
      appName:
        typeof parsed.appName === 'string' && parsed.appName.trim().length > 0
          ? parsed.appName.trim().slice(0, 48)
          : DEFAULT_BRANDING.appName,
      appSubtitle:
        typeof parsed.appSubtitle === 'string' && parsed.appSubtitle.trim().length > 0
          ? parsed.appSubtitle.trim().slice(0, 80)
          : DEFAULT_BRANDING.appSubtitle,
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function saveBrandingPreference(config: AppBrandingConfig): void {
  try {
    window.localStorage.setItem(BRANDING_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function getSavedBannerSettings(): BannerSettings {
  try {
    const raw = window.localStorage.getItem(BANNER_STORAGE_KEY);
    if (!raw) return DEFAULT_BANNER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BannerSettings>;
    const slides =
      Array.isArray(parsed.slides) && parsed.slides.length > 0
        ? parsed.slides.filter(
            (s): s is BannerSlide =>
              Boolean(s && typeof s.id === 'string' && typeof s.title === 'string'),
          )
        : DEFAULT_BANNER_SLIDES;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      autoPlay: typeof parsed.autoPlay === 'boolean' ? parsed.autoPlay : true,
      intervalSeconds:
        typeof parsed.intervalSeconds === 'number' &&
        parsed.intervalSeconds >= 3 &&
        parsed.intervalSeconds <= 20
          ? parsed.intervalSeconds
          : 7,
      slides: slides.length > 0 ? slides : DEFAULT_BANNER_SLIDES,
    };
  } catch {
    return DEFAULT_BANNER_SETTINGS;
  }
}

export function saveBannerSettings(settings: BannerSettings): void {
  try {
    window.localStorage.setItem(BANNER_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
