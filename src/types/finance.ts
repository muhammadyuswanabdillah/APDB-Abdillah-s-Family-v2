import { Timestamp } from 'firebase/firestore';

export type TransactionType = 'income' | 'expense';
export type AccountType = 'bank' | 'cash' | 'ewallet' | 'savings';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  familyName: string;
  linkedSpreadsheetId?: string;
  linkedSpreadsheetTitle?: string;
  sharedFamilyId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FundingSource {
  id: string;
  ownerId: string;
  name: string;
  accountType: AccountType;
  initialBalance: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionItem {
  id: string;
  ownerId: string;
  type: TransactionType;
  category: string;
  amount: number;
  fundingSourceId: string;
  fundingSourceName: string;
  description: string;
  transactionDate: string; // YYYY-MM-DD
  memberName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  category: string;
  monthlyLimit: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActiveTab =
  | 'overview'
  | 'ledger'
  | 'sources'
  | 'reminders'
  | 'budgets'
  | 'goals'
  | 'shopping'
  | 'debts'
  | 'assets'
  | 'reports'
  | 'zakat'
  | 'sheets'
  | 'collab'
  | 'media'
  | 'guide'
  | 'changelog';

export type ThemeId = 'emerald' | 'ocean' | 'sand' | 'midnight';
export type LayoutMode = 'sidebar' | 'topnav' | 'compact';

export interface AppBrandingConfig {
  appName: string;
  appSubtitle: string;
}

export interface BannerSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTab: ActiveTab;
  imageUrl: string;
  gradientClass: string;
}

export interface BannerSettings {
  enabled: boolean;
  autoPlay: boolean;
  intervalSeconds: number;
  slides: BannerSlide[];
}

export type MediaTabKind = 'music' | 'radio' | 'youtube' | 'tv_film';

export type StreamingCategory =
  | 'tv_indonesia'
  | 'tv_berita_dunia'
  | 'film_gratis'
  | 'edukasi_anak'
  | 'kustom';

export type StreamingPlaybackKind = 'hls' | 'video' | 'youtube' | 'embed' | 'external';

export interface StreamingLinkItem {
  id: string;
  title: string;
  provider: string;
  category: StreamingCategory;
  region: string;
  url: string;
  description: string;
  youtubeVideoId?: string;
  embedUrl?: string;
  streamUrl?: string;
  isCustom?: boolean;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  durationLabel: string;
  mode: 'ambient' | 'audio';
  presetId?: 'acoustic' | 'rain' | 'piano' | 'night';
  audioUrl?: string;
  isCustom?: boolean;
}

export interface RadioStation {
  id: string;
  name: string;
  genre: string;
  country: string;
  streamUrl: string;
  description: string;
  isCustom?: boolean;
}

export interface YouTubeItem {
  id: string;
  title: string;
  channel: string;
  urlOrId: string;
  videoId: string;
  category: string;
  isCustom?: boolean;
}

export type ChangelogCategory = 'fitur' | 'peningkatan' | 'keamanan' | 'perbaikan';

export interface ChangelogEntry {
  id: string;
  version: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: ChangelogCategory;
  summary: string;
  items: string[];
  isCustom?: boolean;
}

export type GoalCategory =
  | 'Dana Darurat'
  | 'Pendidikan'
  | 'Liburan'
  | 'Rumah & Renovasi'
  | 'Kendaraan'
  | 'Ibadah & Qurban'
  | 'Lainnya';

export interface SavingsGoal {
  id: string;
  title: string;
  category: GoalCategory;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM or ''
  linkedSourceId: string;
  notes: string;
  createdAt: string;
}

export interface FamilyCollabMember {
  id: string;
  name: string;
  role: string;
  email: string;
  addedAt: string;
}

export interface FamilyCollabSettings {
  familyCode: string;
  sharedOwnerUid: string; // optional UID of partner's family book when Firestore shared rules are active
  members: FamilyCollabMember[];
}

export interface BillReminder {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  dueDay: number; // 1-31
  remindDaysBefore: number; // 0-14
  fundingSourceId: string;
  fundingSourceName: string;
  isActive: boolean;
  lastPaidMonth: string; // '' or YYYY-MM
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NotificationSeverity = 'urgent' | 'warning' | 'info';
export type NotificationKind =
  | 'reminder_overdue'
  | 'reminder_due'
  | 'budget_over'
  | 'budget_warn'
  | 'negative_balance';

export interface AppNotification {
  id: string;
  severity: NotificationSeverity;
  kind: NotificationKind;
  title: string;
  message: string;
  amount?: number;
  category?: string;
  reminderId?: string;
}

export interface TransferRecord {
  id: string;
  fromSourceId: string;
  fromSourceName: string;
  toSourceId: string;
  toSourceName: string;
  amount: number;
  transferDate: string; // YYYY-MM-DD
  memberName: string;
  notes: string;
  createdAt: string;
}

export type ShoppingPriority = 'Penting' | 'Bulanan' | 'Wishlist';

export interface ShoppingWishlistItem {
  id: string;
  title: string;
  category: string;
  estimatedPrice: number;
  quantity: number;
  priority: ShoppingPriority;
  checked: boolean;
  notes: string;
  createdAt: string;
}

export type DebtKind = 'debt' | 'receivable';

export interface DebtPaymentLog {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface DebtReceivableItem {
  id: string;
  kind: DebtKind;
  counterparty: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD or ''
  notes: string;
  payments: DebtPaymentLog[];
  createdAt: string;
}

export type AssetCategory =
  | 'Emas & Logam Mulia'
  | 'Properti & Tanah'
  | 'Kendaraan'
  | 'Investasi & Reksadana'
  | 'Deposito & Lainnya';

export interface FamilyAssetItem {
  id: string;
  name: string;
  category: AssetCategory;
  estimatedValue: number;
  goldGrams?: number; // when category === 'Emas & Logam Mulia'
  notes: string;
  updatedAt: string; // YYYY-MM-DD
}

