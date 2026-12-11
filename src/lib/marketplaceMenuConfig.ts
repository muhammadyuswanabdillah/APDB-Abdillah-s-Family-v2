import {
  ArrowLeftRight,
  BarChart3,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Calculator,
  FileSpreadsheet,
  HandCoins,
  History,
  LayoutDashboard,
  LayoutGrid,
  LucideIcon,
  MessageCircle,
  Music,
  PieChart,
  PlusCircle,
  Scale,
  ShoppingBag,
  Store,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { ActiveTab } from '../types/finance';

export type MarketplaceCategoryGroup = 'transaksi' | 'perencanaan' | 'keluarga';

export interface MarketplaceTabMeta {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  group: MarketplaceCategoryGroup;
  icon: LucideIcon;
  iconBoxClass: string;
  keywords: string;
}

export interface MarketplaceQuickActionMeta {
  id:
    | 'add_expense'
    | 'add_income'
    | 'transfer'
    | 'import_marketplace'
    | 'all_menus';
  shortLabel: string;
  icon: LucideIcon;
  iconBoxClass: string;
  tabletOnly?: boolean;
}

export const MARKETPLACE_GROUP_TITLES: Record<MarketplaceCategoryGroup, string> = {
  transaksi: 'Keuangan & Transaksi',
  perencanaan: 'Rencana, Tagihan & Aset',
  keluarga: 'Keluarga, Media & Bantuan',
};

export const MARKETPLACE_TABS: MarketplaceTabMeta[] = [
  {
    id: 'overview',
    label: 'Ringkasan',
    shortLabel: 'Ringkas',
    group: 'transaksi',
    icon: LayoutDashboard,
    iconBoxClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/50',
    keywords: 'beranda home ringkasan dashboard saldo',
  },
  {
    id: 'ledger',
    label: 'Buku Kas',
    shortLabel: 'Buku Kas',
    group: 'transaksi',
    icon: BookOpen,
    iconBoxClass:
      'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200/70 dark:border-blue-800/50',
    keywords: 'transaksi pemasukan pengeluaran catatan kas mutasi',
  },
  {
    id: 'sources',
    label: 'Sumber Dana',
    shortLabel: 'Rekening',
    group: 'transaksi',
    icon: Wallet,
    iconBoxClass:
      'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 border-cyan-200/70 dark:border-cyan-800/50',
    keywords: 'bank bca mandiri bri bni gopay ovo dana dompet tunai',
  },
  {
    id: 'budgets',
    label: 'Anggaran',
    shortLabel: 'Anggaran',
    group: 'transaksi',
    icon: PieChart,
    iconBoxClass:
      'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 border-violet-200/70 dark:border-violet-800/50',
    keywords: 'budget batas belanja bulanan alokasi pos',
  },
  {
    id: 'shopping',
    label: 'Belanja & Wishlist',
    shortLabel: 'Belanja',
    group: 'transaksi',
    icon: ShoppingBag,
    iconBoxClass:
      'bg-pink-50 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400 border-pink-200/70 dark:border-pink-800/50',
    keywords: 'wishlist shopee tokopedia daftar belanja kebutuhan',
  },
  {
    id: 'debts',
    label: 'Hutang & Split Bill',
    shortLabel: 'Split & Hutang',
    group: 'transaksi',
    icon: HandCoins,
    iconBoxClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/50',
    keywords: 'hutang piutang cicilan arisan keluarga split bill patungan',
  },
  {
    id: 'goals',
    label: 'Target Tabungan',
    shortLabel: 'Target',
    group: 'perencanaan',
    icon: Target,
    iconBoxClass:
      'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-800/50',
    keywords: 'nabung impian dana darurat umroh rumah pendidikan kpr',
  },
  {
    id: 'reminders',
    label: 'Pengingat Tagihan',
    shortLabel: 'Tagihan',
    group: 'perencanaan',
    icon: BellRing,
    iconBoxClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200/70 dark:border-rose-800/50',
    keywords: 'listrik air wifi bpjs jatuh tempo pengingat notifikasi',
  },
  {
    id: 'assets',
    label: 'Aset & Kekayaan',
    shortLabel: 'Aset',
    group: 'perencanaan',
    icon: Scale,
    iconBoxClass:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200/70 dark:border-indigo-800/50',
    keywords: 'emas antam properti saham reksadana net worth kekayaan',
  },
  {
    id: 'reports',
    label: 'Tren & PDF',
    shortLabel: 'Laporan',
    group: 'perencanaan',
    icon: BarChart3,
    iconBoxClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/50',
    keywords: 'grafik analisis laporan pdf cetak tahunan',
  },
  {
    id: 'zakat',
    label: 'Zakat & THR',
    shortLabel: 'Zakat/THR',
    group: 'perencanaan',
    icon: Calculator,
    iconBoxClass:
      'bg-lime-50 dark:bg-lime-950/60 text-lime-700 dark:text-lime-400 border-lime-200/70 dark:border-lime-800/50',
    keywords: 'zakat maal penghasilan fitrah lebaran thr kalkulator',
  },
  {
    id: 'sheets',
    label: 'Google Sheets',
    shortLabel: 'Sheets',
    group: 'perencanaan',
    icon: FileSpreadsheet,
    iconBoxClass:
      'bg-green-50 dark:bg-green-950/60 text-green-600 dark:text-green-400 border-green-200/70 dark:border-green-800/50',
    keywords: 'spreadsheet google drive backup export sinkron',
  },
  {
    id: 'collab',
    label: 'Keluarga & Bot WA',
    shortLabel: 'Kas Bersama',
    group: 'keluarga',
    icon: Users,
    iconBoxClass:
      'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border-orange-200/70 dark:border-orange-800/50',
    keywords: 'whatsapp telegram bot share pasangan keluarga kas bersama',
  },
  {
    id: 'chat',
    label: 'Obrolan Akun',
    shortLabel: 'Live Chat',
    group: 'keluarga',
    icon: MessageCircle,
    iconBoxClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/50',
    keywords: 'pesan chat ngobrol diskusi keluarga',
  },
  {
    id: 'media',
    label: 'Musik, Radio & YT',
    shortLabel: 'Media',
    group: 'keluarga',
    icon: Music,
    iconBoxClass:
      'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border-purple-200/70 dark:border-purple-800/50',
    keywords: 'lagu radio murottal youtube hiburan audio',
  },
  {
    id: 'guide',
    label: 'Panduan Pakai',
    shortLabel: 'Panduan',
    group: 'keluarga',
    icon: BookOpenCheck,
    iconBoxClass:
      'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    keywords: 'cara pakai tutorial bantuan faq',
  },
  {
    id: 'changelog',
    label: 'Log Update',
    shortLabel: 'Update',
    group: 'keluarga',
    icon: History,
    iconBoxClass:
      'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700',
    keywords: 'riwayat versi fitur baru changelog',
  },
];

export const MARKETPLACE_QUICK_ACTIONS: MarketplaceQuickActionMeta[] = [
  {
    id: 'add_expense',
    shortLabel: 'Catat Kas',
    icon: PlusCircle,
    iconBoxClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/50',
  },
  {
    id: 'add_income',
    shortLabel: 'Pemasukan',
    icon: TrendingUp,
    iconBoxClass:
      'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border-teal-200/70 dark:border-teal-800/50',
  },
  {
    id: 'transfer',
    shortLabel: 'Transfer',
    icon: ArrowLeftRight,
    iconBoxClass:
      'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 border-cyan-200/70 dark:border-cyan-800/50',
  },
  {
    id: 'import_marketplace',
    shortLabel: 'Impor Shopee',
    icon: Store,
    iconBoxClass:
      'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 border-orange-200/70 dark:border-orange-800/50',
  },
];

export const ALL_MENUS_TILE_CLASS =
  'bg-brand-soft text-brand-ink border-brand/25';

export const ALL_MENUS_ICON = LayoutGrid;
