import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  HandCoins,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Music,
  Palette,
  Pause,
  Pencil,
  PieChart,
  Play,
  Plus,
  Radio,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Square,
  Target,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOutFamilyAccount,
} from './lib/firebase';
import {
  BillReminderInput,
  createBillReminder,
  createFundingSource,
  createTransaction,
  createTransactionsBatch,
  ensureUserProfile,
  FundingSourceInput,
  removeBillReminder,
  removeFundingSource,
  removeTransaction,
  seedSampleFamilyData,
  seedSampleReminders,
  setBillReminderPaidMonth,
  toggleBillReminderActive,
  TransactionInput,
  updateBillReminder,
  updateFamilyName,
  updateFundingSource,
  updateTransaction,
  upsertCategoryBudget,
} from './lib/firestoreService';
import {
  formatMonthLabel,
  getCurrentMonthKey,
  setPrivacyMaskEnabled,
  shiftMonthKey,
} from './lib/constants';
import {
  AutoLockMinutes,
  clearPinCode,
  clearSessionUnlocked,
  getAutoLockMinutes,
  getMaskOnBlur,
  getSavedPrivacyMasked,
  hasSavedPin,
  isSessionUnlocked,
  markSessionUnlocked,
  saveAutoLockMinutes,
  saveMaskOnBlur,
  savePinCode,
  savePrivacyMasked,
  verifyPinCode,
} from './lib/privacyPin';
import {
  appendSecurityEvent,
  clearSecurityLog,
  getSecurityLog,
  SecurityEventLog,
} from './lib/securityLog';
import {
  applyThemeToDocument,
  getSavedBannerSettings,
  getSavedBranding,
  getSavedLayout,
  getSavedTheme,
  saveBannerSettings,
  saveBrandingPreference,
  saveLayoutPreference,
  saveThemePreference,
} from './lib/preferences';
import {
  BUILTIN_MUSIC_TRACKS,
  BUILTIN_RADIO_STATIONS,
  BUILTIN_YOUTUBE_ITEMS,
  getCustomMusicTracks,
  getCustomRadioStations,
  getCustomYouTubeItems,
  saveCustomMusicTracks,
  saveCustomRadioStations,
  saveCustomYouTubeItems,
} from './lib/mediaData';
import { AmbientSoundEngine } from './lib/mediaEngine';
import {
  buildLiveNotifications,
  getDismissedNotificationIds,
  isBrowserNotificationEnabled,
  saveDismissedNotificationIds,
  sendBrowserNotification,
  setBrowserNotificationEnabled,
} from './lib/notifications';
import { getSavedGoals, saveGoals } from './lib/goalsStorage';
import {
  computeFundingSourceStats,
  getSavedTransfers,
  saveTransfers,
} from './lib/transfersStorage';
import { getSavedShoppingItems, saveShoppingItems } from './lib/shoppingStorage';
import { getSavedDebts, saveDebts } from './lib/debtsStorage';
import {
  getSavedAssets,
  getSavedGoldPricePerGram,
  saveAssets,
  saveGoldPricePerGram,
} from './lib/assetsStorage';
import {
  FamilyExportPackage,
  getSavedCollabSettings,
  saveCollabSettings,
} from './lib/familyCollab';
import {
  ActiveTab,
  AppBrandingConfig,
  BannerSettings,
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyCollabSettings,
  FundingSource,
  LayoutMode,
  MusicTrack,
  RadioStation,
  SavingsGoal,
  ShoppingWishlistItem,
  ThemeId,
  TransactionItem,
  TransactionType,
  TransferRecord,
  UserProfile,
  YouTubeItem,
} from './types/finance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { FundingSourcesView } from './components/FundingSourcesView';
import { GoalsView } from './components/GoalsView';
import { RemindersView } from './components/RemindersView';
import { BudgetsView } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { FamilyCollabView } from './components/FamilyCollabView';
import { ShoppingWishlistView } from './components/ShoppingWishlistView';
import { DebtsView } from './components/DebtsView';
import { AssetsNetWorthView } from './components/AssetsNetWorthView';
import { ZakatThrView } from './components/ZakatThrView';
import { ActiveAudioState, MediaView } from './components/MediaView';
import { GuideView } from './components/GuideView';
import { ChangelogView } from './components/ChangelogView';
import { TransactionModal, TransactionPrefill } from './components/TransactionModal';
import { TransferModal } from './components/TransferModal';
import { ImportModal } from './components/ImportModal';
import { FundingSourceModal } from './components/FundingSourceModal';
import { ReminderModal } from './components/ReminderModal';
import { NotificationsModal } from './components/NotificationsModal';
import { ConfirmModal } from './components/ConfirmModal';
import { AppearanceModal, AppearanceSectionTab } from './components/AppearanceModal';
import { PinLockScreen, PinSettingsModal } from './components/PinLockModal';

interface NavItemConfig {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  group: 'finance' | 'utility';
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'overview', label: 'Ringkasan', mobileLabel: 'Ringkas', group: 'finance', icon: LayoutDashboard },
  { id: 'ledger', label: 'Buku Kas', mobileLabel: 'Kas', group: 'finance', icon: BookOpen },
  { id: 'sources', label: 'Sumber Dana', mobileLabel: 'Sumber', group: 'finance', icon: Wallet },
  { id: 'goals', label: 'Target Tabungan', mobileLabel: 'Target', group: 'finance', icon: Target },
  { id: 'reminders', label: 'Pengingat', mobileLabel: 'Tagihan', group: 'finance', icon: BellRing },
  { id: 'budgets', label: 'Anggaran', mobileLabel: 'Budget', group: 'finance', icon: PieChart },
  { id: 'shopping', label: 'Belanja & Wishlist', mobileLabel: 'Belanja', group: 'finance', icon: ShoppingBag },
  { id: 'debts', label: 'Hutang & Piutang', mobileLabel: 'Hutang', group: 'finance', icon: HandCoins },
  { id: 'assets', label: 'Aset & Kekayaan', mobileLabel: 'Aset', group: 'finance', icon: Scale },
  { id: 'reports', label: 'Tren & PDF', mobileLabel: 'Laporan', group: 'finance', icon: BarChart3 },
  { id: 'zakat', label: 'Zakat & THR', mobileLabel: 'Zakat', group: 'finance', icon: Calculator },
  { id: 'sheets', label: 'Google Sheets', mobileLabel: 'Sheets', group: 'finance', icon: FileSpreadsheet },
  { id: 'collab', label: 'Keluarga & Akun', mobileLabel: 'Keluarga', group: 'utility', icon: Users },
  { id: 'media', label: 'Musik, Radio & YT', mobileLabel: 'Media', group: 'utility', icon: Music },
  { id: 'guide', label: 'Panduan', mobileLabel: 'Panduan', group: 'utility', icon: BookOpenCheck },
  { id: 'changelog', label: 'Log Update', mobileLabel: 'Update', group: 'utility', icon: History },
];

const MOBILE_PRIMARY_TABS: ActiveTab[] = ['overview', 'ledger', 'goals', 'reminders', 'media'];
const TOPNAV_PRIMARY_TABS: ActiveTab[] = [
  'overview',
  'ledger',
  'sources',
  'goals',
  'reminders',
  'budgets',
  'reports',
];
const TOPNAV_MORE_TABS: ActiveTab[] = [
  'shopping',
  'debts',
  'assets',
  'zakat',
  'sheets',
  'collab',
  'media',
  'guide',
  'changelog',
];
const TABS_WITHOUT_MONTH_FILTER: ActiveTab[] = [
  'sources',
  'goals',
  'reminders',
  'shopping',
  'debts',
  'assets',
  'zakat',
  'collab',
  'media',
  'guide',
  'changelog',
];

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());
  const [layout, setLayout] = useState<LayoutMode>(() => getSavedLayout());
  const [branding, setBranding] = useState<AppBrandingConfig>(() => getSavedBranding());
  const [bannerSettings, setBannerSettings] = useState<BannerSettings>(() =>
    getSavedBannerSettings(),
  );
  const [appearanceModalOpen, setAppearanceModalOpen] = useState(false);
  const [appearanceInitialSection, setAppearanceInitialSection] =
    useState<AppearanceSectionTab>('appearance');

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const desktopMoreRef = useRef<HTMLDivElement | null>(null);
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey());
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('all');

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [reminders, setReminders] = useState<BillReminder[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedingReminders, setSeedingReminders] = useState(false);

  // Notifications & Reminders UI state
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => getDismissedNotificationIds());
  const [browserNotifEnabled, setBrowserNotifEnabledState] = useState<boolean>(() =>
    isBrowserNotificationEnabled(),
  );
  const notifiedBrowserIdsRef = useRef<Set<string>>(new Set());

  // Persistent Media Player state (Music, Radio & YouTube)
  const [customTracks, setCustomTracks] = useState<MusicTrack[]>(() => getCustomMusicTracks());
  const [customStations, setCustomStations] = useState<RadioStation[]>(() =>
    getCustomRadioStations(),
  );
  const [customYoutubeItems, setCustomYoutubeItems] = useState<YouTubeItem[]>(() =>
    getCustomYouTubeItems(),
  );

  const allMusicTracks = useMemo(
    () => [...customTracks, ...BUILTIN_MUSIC_TRACKS],
    [customTracks],
  );
  const allRadioStations = useMemo(
    () => [...BUILTIN_RADIO_STATIONS, ...customStations],
    [customStations],
  );
  const allYoutubeItems = useMemo(
    () => [...customYoutubeItems, ...BUILTIN_YOUTUBE_ITEMS],
    [customYoutubeItems],
  );
  const [activeYoutubeId, setActiveYoutubeId] = useState<string>(
    () => allYoutubeItems[0]?.videoId || 'jfKfPfyJRdk',
  );

  const [audioState, setAudioState] = useState<ActiveAudioState>({
    sourceKind: null,
    track: null,
    station: null,
    isPlaying: false,
    buffering: false,
    error: null,
    volume: 0.65,
    muted: false,
    elapsedSec: 0,
  });

  const ambientEngineRef = useRef<AmbientSoundEngine | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [txPrefill, setTxPrefill] = useState<TransactionPrefill | null>(null);
  const [payingReminderId, setPayingReminderId] = useState<string | null>(null);

  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<FundingSource | null>(null);

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<BillReminder | null>(null);

  const [deletingTx, setDeletingTx] = useState<TransactionItem | null>(null);
  const [deletingSource, setDeletingSource] = useState<FundingSource | null>(null);
  const [deletingReminder, setDeletingReminder] = useState<BillReminder | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingWishlistItem[]>([]);
  const [debts, setDebts] = useState<DebtReceivableItem[]>([]);
  const [assets, setAssets] = useState<FamilyAssetItem[]>([]);
  const [goldPricePerGram, setGoldPricePerGram] = useState<number>(1_550_000);
  const [purchasingShoppingId, setPurchasingShoppingId] = useState<string | null>(null);
  const [collabSettings, setCollabSettings] = useState<FamilyCollabSettings>(() =>
    getSavedCollabSettings('default'),
  );
  const [privacyMasked, setPrivacyMasked] = useState(false);
  const [hasPinConfigured, setHasPinConfigured] = useState(false);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [pinSettingsOpen, setPinSettingsOpen] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState<AutoLockMinutes>(5);
  const [maskOnBlur, setMaskOnBlur] = useState(true);
  const [securityLogs, setSecurityLogs] = useState<SecurityEventLog[]>([]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveLayoutPreference(layout);
  }, [layout]);

  useEffect(() => {
    saveBrandingPreference(branding);
    document.title = `${branding.appName} — ${branding.appSubtitle}`;
  }, [branding]);

  useEffect(() => {
    saveBannerSettings(bannerSettings);
  }, [bannerSettings]);

  useEffect(() => {
    if (!desktopMoreOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (desktopMoreRef.current && !desktopMoreRef.current.contains(e.target as Node)) {
        setDesktopMoreOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setDesktopMoreOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [desktopMoreOpen]);

  // Clean up audio engines on unmount
  useEffect(() => {
    return () => {
      ambientEngineRef.current?.stop();
      if (htmlAudioRef.current) {
        htmlAudioRef.current.pause();
        htmlAudioRef.current.src = '';
      }
    };
  }, []);

  // Track elapsed playing seconds
  useEffect(() => {
    if (!audioState.isPlaying) return;
    const timer = window.setInterval(() => {
      setAudioState((prev) => (prev.isPlaying ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : prev));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [audioState.isPlaying]);

  // Sync volume & mute to both ambient synthesizer and HTMLAudioElement
  useEffect(() => {
    ambientEngineRef.current?.setVolume(audioState.volume, audioState.muted);
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = audioState.muted ? 0 : audioState.volume;
    }
  }, [audioState.volume, audioState.muted]);

  if (runtimeError) {
    throw runtimeError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const loadedProfile = await ensureUserProfile(nextUser);
          setProfile(loadedProfile);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setProfile(null);
        setTransactions([]);
        setFundingSources([]);
        setBudgets([]);
        setReminders([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!uid) {
      setGoals([]);
      setTransfers([]);
      setShoppingItems([]);
      setDebts([]);
      setAssets([]);
      setGoldPricePerGram(1_550_000);
      setCollabSettings(getSavedCollabSettings('default'));
      setPrivacyMasked(false);
      setPrivacyMaskEnabled(false);
      setHasPinConfigured(false);
      setIsAppLocked(false);
      setAutoLockMinutes(5);
      setMaskOnBlur(true);
      setSecurityLogs([]);
      return;
    }
    setGoals(getSavedGoals(uid));
    setTransfers(getSavedTransfers(uid));
    setShoppingItems(getSavedShoppingItems(uid));
    setDebts(getSavedDebts(uid));
    setAssets(getSavedAssets(uid));
    setGoldPricePerGram(getSavedGoldPricePerGram(uid));
    setCollabSettings(getSavedCollabSettings(uid));

    const masked = getSavedPrivacyMasked(uid);
    setPrivacyMasked(masked);
    setPrivacyMaskEnabled(masked);
    const pinExists = hasSavedPin(uid);
    setHasPinConfigured(pinExists);
    setIsAppLocked(pinExists && !isSessionUnlocked(uid));
    setAutoLockMinutes(getAutoLockMinutes(uid));
    setMaskOnBlur(getMaskOnBlur(uid));
    setSecurityLogs(getSecurityLog(uid));
  }, [uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    const loadedFlags = { tx: false, src: false, bdg: false, rem: false };
    const markLoaded = (key: 'tx' | 'src' | 'bdg' | 'rem') => {
      loadedFlags[key] = true;
      if (loadedFlags.tx && loadedFlags.src && loadedFlags.bdg && loadedFlags.rem) {
        setDataLoading(false);
      }
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const txQuery = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const items: TransactionItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionItem, 'id'>),
        }));
        setTransactions(items);
        markLoaded('tx');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'transactions');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const srcQuery = query(
      collection(db, 'fundingSources'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubSrc = onSnapshot(
      srcQuery,
      (snap) => {
        const items: FundingSource[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FundingSource, 'id'>),
        }));
        setFundingSources(items);
        markLoaded('src');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'fundingSources');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const bdgQuery = query(
      collection(db, 'categoryBudgets'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubBdg = onSnapshot(
      bdgQuery,
      (snap) => {
        const items: CategoryBudget[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CategoryBudget, 'id'>),
        }));
        setBudgets(items);
        markLoaded('bdg');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'categoryBudgets');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    const remQuery = query(
      collection(db, 'billReminders'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubRem = onSnapshot(
      remQuery,
      (snap) => {
        const items: BillReminder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BillReminder, 'id'>),
        }));
        setReminders(items);
        markLoaded('rem');
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'billReminders');
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      },
    );

    return () => {
      unsubProfile();
      unsubTx();
      unsubSrc();
      unsubBdg();
      unsubRem();
    };
  }, [authReady, uid]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.transactionDate.startsWith(monthKey)),
    [transactions, monthKey],
  );

  const liveNotifications = useMemo(
    () =>
      buildLiveNotifications({
        reminders,
        budgets,
        transactions,
        fundingSources,
      }),
    [reminders, budgets, transactions, fundingSources],
  );

  const activeNotifications = useMemo(
    () => liveNotifications.filter((n) => !dismissedIds.includes(n.id)),
    [liveNotifications, dismissedIds],
  );

  const memberOptions = useMemo(() => {
    const names = collabSettings.members.map((m) => m.name).filter(Boolean);
    return names.length > 0 ? names : ['Ayah', 'Ibu', 'Bersama'];
  }, [collabSettings.members]);

  const monthIncomeTotal = useMemo(
    () => monthTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [monthTransactions],
  );

  const totalCurrentBalance = useMemo(() => {
    const srcSum = fundingSources.reduce(
      (sum, s) => sum + computeFundingSourceStats(s, transactions, transfers).currentBalance,
      0,
    );
    const unlinkedSum = transactions
      .filter((t) => !t.fundingSourceId)
      .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
    return srcSum + unlinkedSum;
  }, [fundingSources, transactions, transfers]);

  useEffect(() => {
    if (!uid || !browserNotifEnabled || dataLoading) return;
    const firstUnnotified = activeNotifications.find(
      (n) => n.severity === 'urgent' && !notifiedBrowserIdsRef.current.has(n.id),
    );
    if (firstUnnotified) {
      notifiedBrowserIdsRef.current.add(firstUnnotified.id);
      sendBrowserNotification(firstUnnotified.title, firstUnnotified.message);
    }
  }, [uid, browserNotifEnabled, dataLoading, activeNotifications]);

  // Idle Auto-Lock Timer when PIN is active
  useEffect(() => {
    if (!uid || !hasPinConfigured || isAppLocked || autoLockMinutes <= 0) return;
    const timeoutMs = autoLockMinutes * 60_000;
    let timerId = window.setTimeout(() => {
      clearSessionUnlocked(uid);
      setIsAppLocked(true);
      setSecurityLogs(
        appendSecurityEvent(uid, {
          kind: 'auto_locked',
          title: 'Aplikasi Terkunci Otomatis',
          detail: `Tidak ada aktivitas selama ${autoLockMinutes} menit.`,
          severity: 'info',
        }),
      );
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        clearSessionUnlocked(uid);
        setIsAppLocked(true);
        setSecurityLogs(
          appendSecurityEvent(uid, {
            kind: 'auto_locked',
            title: 'Aplikasi Terkunci Otomatis',
            detail: `Tidak ada aktivitas selama ${autoLockMinutes} menit.`,
            severity: 'info',
          }),
        );
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, resetTimer, { passive: true });
    }
    return () => {
      window.clearTimeout(timerId);
      for (const ev of events) {
        window.removeEventListener(ev, resetTimer);
      }
    };
  }, [uid, hasPinConfigured, isAppLocked, autoLockMinutes]);

  // Auto-mask sensitive numbers when browser tab is hidden/minimized
  useEffect(() => {
    if (!uid || !maskOnBlur) return;
    const handleVisibility = () => {
      if (document.hidden && !privacyMasked) {
        setPrivacyMasked(true);
        setPrivacyMaskEnabled(true);
        savePrivacyMasked(uid, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [uid, maskOnBlur, privacyMasked]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <p className="text-sm font-medium text-ink-subtle">Memuat {branding.appName}...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  // Keep global formatter synchronized with current user privacy state
  setPrivacyMaskEnabled(privacyMasked);

  if (uid && hasPinConfigured && isAppLocked) {
    return (
      <PinLockScreen
        appName={branding.appName}
        userEmail={user.email || ''}
        uid={uid}
        onVerify={async (pin) => {
          const result = await verifyPinCode(uid, pin);
          if (result.ok) {
            markSessionUnlocked(uid);
            setIsAppLocked(false);
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_unlock_ok',
                title: 'Kunci PIN Dibuka',
                detail: 'Verifikasi PIN berhasil pada perangkat ini.',
                severity: 'info',
              }),
            );
          } else if (result.lockedSeconds > 0) {
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_lockout',
                title: 'Jeda Anti-Tebak PIN Aktif',
                detail: `Percobaan salah ${result.failedCount}x. Akses dijeda ${result.lockedSeconds} detik.`,
                severity: 'warning',
              }),
            );
          } else {
            setSecurityLogs(
              appendSecurityEvent(uid, {
                kind: 'pin_unlock_failed',
                title: 'Percobaan PIN Gagal',
                detail: `PIN tidak cocok (sisa ${result.attemptsLeft} percobaan sebelum jeda).`,
                severity: 'warning',
              }),
            );
          }
          return result;
        }}
        onResetAndSignOut={async () => {
          clearPinCode(uid);
          setHasPinConfigured(false);
          setIsAppLocked(false);
          await signOutFamilyAccount();
        }}
      />
    );
  }

  function ensureAmbientEngine(): AmbientSoundEngine {
    if (!ambientEngineRef.current) {
      ambientEngineRef.current = new AmbientSoundEngine();
    }
    ambientEngineRef.current.setVolume(audioState.volume, audioState.muted);
    return ambientEngineRef.current;
  }

  function ensureHtmlAudio(): HTMLAudioElement {
    if (!htmlAudioRef.current) {
      const el = new Audio();
      el.preload = 'none';
      el.addEventListener('playing', () => {
        setAudioState((prev) => ({ ...prev, isPlaying: true, buffering: false, error: null }));
      });
      el.addEventListener('waiting', () => {
        setAudioState((prev) => ({ ...prev, buffering: true }));
      });
      el.addEventListener('pause', () => {
        setAudioState((prev) => ({ ...prev, isPlaying: false, buffering: false }));
      });
      el.addEventListener('error', () => {
        setAudioState((prev) => ({
          ...prev,
          isPlaying: false,
          buffering: false,
          error:
            'Aliran audio tidak dapat diputar oleh browser. Periksa URL HTTPS atau coba stasiun/lagu lain.',
        }));
      });
      htmlAudioRef.current = el;
    }
    htmlAudioRef.current.volume = audioState.muted ? 0 : audioState.volume;
    return htmlAudioRef.current;
  }

  function stopAllAudioEngines() {
    ambientEngineRef.current?.stop();
    if (htmlAudioRef.current) {
      htmlAudioRef.current.pause();
      htmlAudioRef.current.removeAttribute('src');
      htmlAudioRef.current.load();
    }
  }

  function handlePlayTrack(track: MusicTrack) {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: 'music',
      track,
      station: null,
      isPlaying: track.mode === 'ambient',
      buffering: track.mode === 'audio',
      error: null,
      elapsedSec: 0,
    }));

    if (track.mode === 'ambient') {
      const engine = ensureAmbientEngine();
      engine.start(track.presetId || 'acoustic');
    } else if (track.audioUrl) {
      const el = ensureHtmlAudio();
      el.loop = false;
      el.src = track.audioUrl;
      void el.play().catch(() => {
        setAudioState((prev) => ({
          ...prev,
          isPlaying: false,
          buffering: false,
          error: 'Gagal memutar file atau tautan audio ini.',
        }));
      });
    }
  }

  function handlePlayStation(station: RadioStation) {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: 'radio',
      track: null,
      station,
      isPlaying: false,
      buffering: true,
      error: null,
      elapsedSec: 0,
    }));

    const el = ensureHtmlAudio();
    el.loop = false;
    el.src = station.streamUrl;
    void el.play().catch(() => {
      setAudioState((prev) => ({
        ...prev,
        isPlaying: false,
        buffering: false,
        error:
          'Siaran radio gagal dimuat (mungkin dibatasi CORS/HTTPS). Coba stasiun lain atau URL HTTPS lain.',
      }));
    });
  }

  function handleTogglePlayPause() {
    if (audioState.sourceKind === 'music' && audioState.track?.mode === 'ambient') {
      if (audioState.isPlaying) {
        ambientEngineRef.current?.stop();
        setAudioState((prev) => ({ ...prev, isPlaying: false }));
      } else {
        const engine = ensureAmbientEngine();
        engine.start(audioState.track.presetId || 'acoustic');
        setAudioState((prev) => ({ ...prev, isPlaying: true, error: null }));
      }
      return;
    }

    if (htmlAudioRef.current && (audioState.track?.audioUrl || audioState.station?.streamUrl)) {
      if (audioState.isPlaying) {
        htmlAudioRef.current.pause();
      } else {
        setAudioState((prev) => ({ ...prev, buffering: true, error: null }));
        void htmlAudioRef.current.play().catch(() => {
          setAudioState((prev) => ({
            ...prev,
            isPlaying: false,
            buffering: false,
            error: 'Gagal melanjutkan pemutaran audio.',
          }));
        });
      }
    }
  }

  function handleStopAudio() {
    stopAllAudioEngines();
    setAudioState((prev) => ({
      ...prev,
      sourceKind: null,
      track: null,
      station: null,
      isPlaying: false,
      buffering: false,
      error: null,
      elapsedSec: 0,
    }));
  }

  function handleNextTrack() {
    if (allMusicTracks.length === 0) return;
    const currentIdx = allMusicTracks.findIndex((t) => t.id === audioState.track?.id);
    const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % allMusicTracks.length : 0;
    handlePlayTrack(allMusicTracks[nextIdx]);
  }

  function handlePrevTrack() {
    if (allMusicTracks.length === 0) return;
    const currentIdx = allMusicTracks.findIndex((t) => t.id === audioState.track?.id);
    const prevIdx =
      currentIdx >= 0
        ? (currentIdx - 1 + allMusicTracks.length) % allMusicTracks.length
        : 0;
    handlePlayTrack(allMusicTracks[prevIdx]);
  }

  function handleAddMusicTrack(track: MusicTrack) {
    const next = [track, ...customTracks];
    setCustomTracks(next);
    saveCustomMusicTracks(next);
  }

  function handleDeleteMusicTrack(id: string) {
    if (audioState.track?.id === id) handleStopAudio();
    const next = customTracks.filter((t) => t.id !== id);
    setCustomTracks(next);
    saveCustomMusicTracks(next);
  }

  function handleAddRadioStation(station: RadioStation) {
    const next = [station, ...customStations];
    setCustomStations(next);
    saveCustomRadioStations(next);
  }

  function handleDeleteRadioStation(id: string) {
    if (audioState.station?.id === id) handleStopAudio();
    const next = customStations.filter((s) => s.id !== id);
    setCustomStations(next);
    saveCustomRadioStations(next);
  }

  function handleAddYoutubeItem(item: YouTubeItem) {
    const next = [item, ...customYoutubeItems];
    setCustomYoutubeItems(next);
    saveCustomYouTubeItems(next);
  }

  function handleDeleteYoutubeItem(id: string) {
    const next = customYoutubeItems.filter((y) => y.id !== id);
    setCustomYoutubeItems(next);
    saveCustomYouTubeItems(next);
  }

  function openAppearance(section: AppearanceSectionTab = 'appearance') {
    setAppearanceInitialSection(section);
    setAppearanceModalOpen(true);
  }

  function navigateToTab(tab: ActiveTab) {
    if (tab !== 'ledger') setLedgerCategoryFilter('all');
    setActiveTab(tab);
    setMobileMoreOpen(false);
    setDesktopMoreOpen(false);
  }

  function openNewTransaction(type: TransactionType = 'expense', presetDate?: string) {
    setEditingTx(null);
    setTxPrefill(
      presetDate
        ? {
            type,
            category: type === 'income' ? 'Gaji Bulanan' : 'Keperluan Rumah Tangga',
            amount: 0,
            fundingSourceId: fundingSources[0]?.id || '',
            description: '',
            transactionDate: presetDate,
          }
        : null,
    );
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  }

  function handleTogglePrivacyMask() {
    if (!uid) return;
    setPrivacyMasked((prev) => {
      const next = !prev;
      setPrivacyMaskEnabled(next);
      savePrivacyMasked(uid, next);
      setSecurityLogs(
        appendSecurityEvent(uid, {
          kind: next ? 'privacy_masked' : 'privacy_unmasked',
          title: next ? 'Mode Privasi Diaktifkan' : 'Nominal Ditampilkan Kembali',
          detail: next
            ? 'Seluruh saldo dan nominal disamarkan di layar.'
            : 'Nominal Rupiah ditampilkan secara normal.',
          severity: 'info',
        }),
      );
      return next;
    });
  }

  async function handleSavePin(newPin: string, currentPin?: string): Promise<string | null> {
    if (!uid) return 'Sesi pengguna tidak ditemukan.';
    const wasConfigured = hasPinConfigured;
    if (wasConfigured) {
      const check = currentPin ? await verifyPinCode(uid, currentPin) : null;
      if (!check || !check.ok) {
        return check && check.lockedSeconds > 0
          ? `Terlalu banyak percobaan salah. Tunggu ${check.lockedSeconds} detik.`
          : 'PIN saat ini tidak sesuai.';
      }
    }
    await savePinCode(uid, newPin);
    setHasPinConfigured(true);
    setIsAppLocked(false);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: wasConfigured ? 'pin_changed' : 'pin_enabled',
        title: wasConfigured ? 'PIN Keamanan Diperbarui' : 'Kunci PIN Diaktifkan',
        detail: 'Dilindungi hash PBKDF2 acak dan jeda anti-tebak.',
        severity: 'info',
      }),
    );
    return null;
  }

  async function handleDisablePin(currentPin: string): Promise<string | null> {
    if (!uid) return 'Sesi pengguna tidak ditemukan.';
    const check = await verifyPinCode(uid, currentPin);
    if (!check.ok) {
      return check.lockedSeconds > 0
        ? `Terlalu banyak percobaan salah. Tunggu ${check.lockedSeconds} detik.`
        : 'PIN saat ini tidak sesuai.';
    }
    clearPinCode(uid);
    setHasPinConfigured(false);
    setIsAppLocked(false);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'pin_disabled',
        title: 'Kunci PIN Dinonaktifkan',
        detail: 'Proteksi PIN dihapus dari perangkat ini.',
        severity: 'warning',
      }),
    );
    return null;
  }

  function handleLockAppNow() {
    if (!uid || !hasPinConfigured) return;
    clearSessionUnlocked(uid);
    setIsAppLocked(true);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'manual_locked',
        title: 'Aplikasi Dikunci Manual',
        detail: 'Sesi dibuka kembali dengan verifikasi PIN.',
        severity: 'info',
      }),
    );
  }

  function handleChangeAutoLock(minutes: AutoLockMinutes) {
    if (!uid) return;
    setAutoLockMinutes(minutes);
    saveAutoLockMinutes(uid, minutes);
    setSecurityLogs(
      appendSecurityEvent(uid, {
        kind: 'autolock_updated',
        title: 'Pengaturan Idle Auto-Lock Diubah',
        detail:
          minutes === 0
            ? 'Kunci otomatis saat idle dimatikan.'
            : `Kunci otomatis diatur ke ${minutes} menit.`,
        severity: 'info',
      }),
    );
  }

  function handleToggleMaskOnBlur(enabled: boolean) {
    if (!uid) return;
    setMaskOnBlur(enabled);
    saveMaskOnBlur(uid, enabled);
  }

  function handleClearSecurityLogs() {
    if (!uid) return;
    clearSecurityLog(uid);
    setSecurityLogs([]);
  }

  function openEditTransaction(tx: TransactionItem) {
    setEditingTx(tx);
    setTxPrefill(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  }

  function openPayReminder(rem: BillReminder) {
    setEditingTx(null);
    setPayingReminderId(rem.id);
    setPurchasingShoppingId(null);
    setTxDefaultType('expense');
    setTxPrefill({
      type: 'expense',
      category: rem.category,
      amount: rem.amount,
      fundingSourceId: rem.fundingSourceId,
      description: rem.title,
    });
    setTxModalOpen(true);
  }

  function openNewSource() {
    setEditingSource(null);
    setSourceModalOpen(true);
  }

  function openEditSource(src: FundingSource) {
    setEditingSource(src);
    setSourceModalOpen(true);
  }

  function openNewReminder() {
    setEditingReminder(null);
    setReminderModalOpen(true);
  }

  function openEditReminder(rem: BillReminder) {
    setEditingReminder(rem);
    setReminderModalOpen(true);
  }

  async function handleSaveTransaction(input: TransactionInput) {
    if (!uid) return;
    if (editingTx) {
      await updateTransaction(editingTx.id, input);
    } else {
      await createTransaction(uid, input);
      if (payingReminderId) {
        const paidMonth = input.transactionDate.slice(0, 7);
        await setBillReminderPaidMonth(payingReminderId, paidMonth);
        setPayingReminderId(null);
      }
      if (purchasingShoppingId) {
        const targetId = purchasingShoppingId;
        setShoppingItems((prev) => {
          const next = prev.map((item) =>
            item.id === targetId ? { ...item, checked: true } : item,
          );
          saveShoppingItems(uid, next);
          return next;
        });
        setPurchasingShoppingId(null);
      }
    }
    setTxPrefill(null);
  }

  async function handleSaveSource(input: FundingSourceInput) {
    if (!uid) return;
    if (editingSource) {
      await updateFundingSource(editingSource.id, input);
    } else {
      await createFundingSource(uid, input);
    }
  }

  async function handleSaveReminder(input: BillReminderInput) {
    if (!uid) return;
    if (editingReminder) {
      await updateBillReminder(editingReminder.id, input);
    } else {
      await createBillReminder(uid, input);
    }
  }

  async function handleTogglePaidThisMonth(rem: BillReminder, paid: boolean) {
    const targetMonth = paid ? getCurrentMonthKey() : '';
    await setBillReminderPaidMonth(rem.id, targetMonth);
  }

  async function handleToggleReminderActive(rem: BillReminder) {
    await toggleBillReminderActive(rem.id, !rem.isActive);
  }

  async function handleSaveBudget(category: string, monthlyLimit: number, existingId?: string) {
    if (!uid) return;
    await upsertCategoryBudget(uid, category, monthlyLimit, existingId);
  }

  async function handleConfirmDeleteTx() {
    if (!deletingTx) return;
    setDeleteBusy(true);
    try {
      await removeTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleConfirmDeleteSource() {
    if (!deletingSource) return;
    setDeleteBusy(true);
    try {
      await removeFundingSource(deletingSource.id);
      setDeletingSource(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleConfirmDeleteReminder() {
    if (!deletingReminder) return;
    setDeleteBusy(true);
    try {
      await removeBillReminder(deletingReminder.id);
      setDeletingReminder(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function handleSeedSample() {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedSampleFamilyData(uid, monthKey);
    } finally {
      setSeeding(false);
    }
  }

  async function handleSeedSampleReminders() {
    if (!uid || seedingReminders) return;
    setSeedingReminders(true);
    try {
      const defaultSrc = fundingSources[0];
      await seedSampleReminders(
        uid,
        defaultSrc ? defaultSrc.id : '',
        defaultSrc ? defaultSrc.name : 'Kas Umum',
      );
    } finally {
      setSeedingReminders(false);
    }
  }

  function handleDismissNotification(id: string) {
    setDismissedIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      saveDismissedNotificationIds(next);
      return next;
    });
  }

  function handleRestoreNotifications() {
    setDismissedIds([]);
    saveDismissedNotificationIds([]);
  }

  function handleToggleBrowserNotif(enabled: boolean) {
    setBrowserNotifEnabledState(enabled);
    setBrowserNotificationEnabled(enabled);
  }

  async function handleConfirmSignOut() {
    setConfirmSignOutOpen(false);
    await signOutFamilyAccount();
  }

  function handleSaveGoal(goal: SavingsGoal) {
    if (!uid) return;
    setGoals((prev) => {
      const exists = prev.some((g) => g.id === goal.id);
      const next = exists ? prev.map((g) => (g.id === goal.id ? goal : g)) : [goal, ...prev];
      saveGoals(uid, next);
      return next;
    });
  }

  function handleDeleteGoal(id: string) {
    if (!uid) return;
    setGoals((prev) => {
      const next = prev.filter((g) => g.id !== id);
      saveGoals(uid, next);
      return next;
    });
  }

  function handleRecordGoalContribution(goal: SavingsGoal, addAmount: number) {
    if (!uid) return;
    setGoals((prev) => {
      const next = prev.map((g) =>
        g.id === goal.id ? { ...g, savedAmount: g.savedAmount + addAmount } : g,
      );
      saveGoals(uid, next);
      return next;
    });
  }

  function handleSaveTransfer(record: Omit<TransferRecord, 'id' | 'createdAt'>) {
    if (!uid) return;
    const nextItem: TransferRecord = {
      ...record,
      id: `trf-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setTransfers((prev) => {
      const next = [nextItem, ...prev];
      saveTransfers(uid, next);
      return next;
    });
  }

  function handleDeleteTransfer(id: string) {
    if (!uid) return;
    setTransfers((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveTransfers(uid, next);
      return next;
    });
  }

  function handleSaveShoppingItem(item: ShoppingWishlistItem) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = [item, ...prev];
      saveShoppingItems(uid, next);
      return next;
    });
  }

  function handleToggleShoppingChecked(id: string) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      );
      saveShoppingItems(uid, next);
      return next;
    });
  }

  function handleDeleteShoppingItem(id: string) {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveShoppingItems(uid, next);
      return next;
    });
  }

  function handleClearCheckedShopping() {
    if (!uid) return;
    setShoppingItems((prev) => {
      const next = prev.filter((item) => !item.checked);
      saveShoppingItems(uid, next);
      return next;
    });
  }

  function handlePurchaseShoppingToLedger(item: ShoppingWishlistItem) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(item.id);
    setTxDefaultType('expense');
    setTxPrefill({
      type: 'expense',
      category: item.category,
      amount: Math.max(0, item.estimatedPrice * item.quantity),
      fundingSourceId: fundingSources[0]?.id || '',
      description: item.quantity > 1 ? `${item.title} (${item.quantity}x)` : item.title,
    });
    setTxModalOpen(true);
  }

  function handleRecordZakatOrThrToLedger(prefill: TransactionPrefill) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(prefill.type || 'expense');
    setTxPrefill(prefill);
    setTxModalOpen(true);
  }

  function handleDuplicateTransaction(tx: TransactionItem) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    setTxDefaultType(tx.type);
    setTxPrefill({
      type: tx.type,
      category: tx.category,
      amount: tx.amount,
      fundingSourceId: tx.fundingSourceId,
      description: tx.description,
      memberName: tx.memberName || 'Bersama',
    });
    setTxModalOpen(true);
  }

  function handleSaveDebt(item: DebtReceivableItem) {
    if (!uid) return;
    setDebts((prev) => {
      const exists = prev.some((d) => d.id === item.id);
      const next = exists ? prev.map((d) => (d.id === item.id ? item : d)) : [item, ...prev];
      saveDebts(uid, next);
      return next;
    });
  }

  function handleDeleteDebt(id: string) {
    if (!uid) return;
    setDebts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      saveDebts(uid, next);
      return next;
    });
  }

  function handleRecordDebtPaymentToLedger(item: DebtReceivableItem, paidAmount: number) {
    setEditingTx(null);
    setPayingReminderId(null);
    setPurchasingShoppingId(null);
    const txType: TransactionType = item.kind === 'debt' ? 'expense' : 'income';
    setTxDefaultType(txType);
    setTxPrefill({
      type: txType,
      category: item.kind === 'debt' ? 'Keperluan Rumah Tangga' : 'Sumber Dana Lainnya',
      amount: Math.max(1, Math.round(paidAmount)),
      fundingSourceId: fundingSources[0]?.id || '',
      description:
        item.kind === 'debt'
          ? `Bayar ${item.title} (${item.counterparty})`
          : `Terima pelunasan ${item.title} (${item.counterparty})`,
      memberName: 'Bersama',
    });
    setTxModalOpen(true);
  }

  function handleSaveAsset(asset: FamilyAssetItem) {
    if (!uid) return;
    setAssets((prev) => {
      const exists = prev.some((a) => a.id === asset.id);
      const next = exists ? prev.map((a) => (a.id === asset.id ? asset : a)) : [asset, ...prev];
      saveAssets(uid, next);
      return next;
    });
  }

  function handleDeleteAsset(id: string) {
    if (!uid) return;
    setAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      saveAssets(uid, next);
      return next;
    });
  }

  function handleUpdateGoldPrice(price: number) {
    setGoldPricePerGram(price);
    if (uid) {
      saveGoldPricePerGram(uid, price);
    }
  }

  function handleUpdateCollabSettings(next: FamilyCollabSettings) {
    setCollabSettings(next);
    if (uid) {
      saveCollabSettings(uid, next);
    }
  }

  async function handleUpdateFamilyName(newFamilyName: string) {
    if (!uid) return;
    await updateFamilyName(uid, newFamilyName, profile?.displayName || 'Anggota Keluarga');
  }

  async function handleImportBatchTransactions(items: TransactionInput[]): Promise<number> {
    if (!uid) return 0;
    return createTransactionsBatch(uid, items);
  }

  async function handleImportFamilyPackage(pkg: FamilyExportPackage) {
    if (!uid) return;

    const sourceByName = new Map(
      fundingSources.map((s) => [s.name.trim().toLowerCase(), s] as const),
    );

    if (Array.isArray(pkg.fundingSources)) {
      for (const src of pkg.fundingSources) {
        const key = (src.name || '').trim().toLowerCase();
        if (key && !sourceByName.has(key)) {
          await createFundingSource(uid, {
            name: src.name,
            accountType: src.accountType || 'bank',
            initialBalance: Number(src.initialBalance) || 0,
          });
        }
      }
    }

    if (Array.isArray(pkg.transactions) && pkg.transactions.length > 0) {
      const txInputs: TransactionInput[] = pkg.transactions.map((t) => {
        const matched = sourceByName.get((t.fundingSourceName || '').trim().toLowerCase());
        return {
          type: t.type === 'income' ? 'income' : 'expense',
          category: t.category || 'Keperluan Rumah Tangga',
          amount: Math.max(1, Math.round(Number(t.amount) || 0)),
          fundingSourceId: matched ? matched.id : '',
          fundingSourceName: t.fundingSourceName || 'Kas Umum',
          description: t.description || t.category || 'Transaksi Impor',
          transactionDate: t.transactionDate || `${monthKey}-01`,
          memberName: t.memberName || 'Bersama',
        };
      });
      await createTransactionsBatch(uid, txInputs);
    }

    if (Array.isArray(pkg.budgets)) {
      const budgetByCat = new Map(budgets.map((b) => [b.category, b.id] as const));
      for (const b of pkg.budgets) {
        if (b.category) {
          await upsertCategoryBudget(
            uid,
            b.category,
            Number(b.monthlyLimit) || 0,
            budgetByCat.get(b.category),
          );
        }
      }
    }

    if (Array.isArray(pkg.reminders)) {
      const existingTitles = new Set(reminders.map((r) => r.title.trim().toLowerCase()));
      for (const r of pkg.reminders) {
        if (r.title && !existingTitles.has(r.title.trim().toLowerCase())) {
          const matched = sourceByName.get((r.fundingSourceName || '').trim().toLowerCase());
          await createBillReminder(uid, {
            title: r.title,
            category: r.category || 'Keperluan Rumah Tangga',
            amount: Math.max(1, Number(r.amount) || 1),
            dueDay: r.dueDay || 1,
            remindDaysBefore: r.remindDaysBefore ?? 3,
            fundingSourceId: matched ? matched.id : '',
            fundingSourceName: r.fundingSourceName || 'Kas Umum',
            isActive: Boolean(r.isActive),
            lastPaidMonth: r.lastPaidMonth || '',
          });
        }
      }
    }

    if (Array.isArray(pkg.goals) && pkg.goals.length > 0) {
      setGoals((prev) => {
        const existingIds = new Set(prev.map((g) => g.id));
        const merged = [...prev];
        for (const g of pkg.goals) {
          if (g && g.title && !existingIds.has(g.id)) {
            merged.push(g);
          }
        }
        saveGoals(uid, merged);
        return merged;
      });
    }

    if (Array.isArray(pkg.transfers) && pkg.transfers.length > 0) {
      setTransfers((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const merged = [...prev];
        for (const trf of pkg.transfers || []) {
          if (trf && trf.id && !existingIds.has(trf.id)) {
            merged.push(trf);
          }
        }
        saveTransfers(uid, merged);
        return merged;
      });
    }

    if (Array.isArray(pkg.shoppingItems) && pkg.shoppingItems.length > 0) {
      setShoppingItems((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const merged = [...prev];
        for (const item of pkg.shoppingItems || []) {
          if (item && item.id && !existingIds.has(item.id)) {
            merged.push(item);
          }
        }
        saveShoppingItems(uid, merged);
        return merged;
      });
    }

    if (Array.isArray(pkg.debts) && pkg.debts.length > 0) {
      setDebts((prev) => {
        const existingIds = new Set(prev.map((d) => d.id));
        const merged = [...prev];
        for (const d of pkg.debts || []) {
          if (d && d.id && !existingIds.has(d.id)) {
            merged.push(d);
          }
        }
        saveDebts(uid, merged);
        return merged;
      });
    }

    if (Array.isArray(pkg.assets) && pkg.assets.length > 0) {
      setAssets((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const merged = [...prev];
        for (const a of pkg.assets || []) {
          if (a && a.id && !existingIds.has(a.id)) {
            merged.push(a);
          }
        }
        saveAssets(uid, merged);
        return merged;
      });
    }
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';
  const showDesktopSidebar = layout === 'sidebar';
  const activeNotifCount = activeNotifications.length;
  const financeNavItems = NAV_ITEMS.filter((i) => i.group === 'finance');
  const utilityNavItems = NAV_ITEMS.filter((i) => i.group === 'utility');
  const topNavPrimaryItems = NAV_ITEMS.filter((i) => TOPNAV_PRIMARY_TABS.includes(i.id));
  const topNavMoreItems = NAV_ITEMS.filter((i) => TOPNAV_MORE_TABS.includes(i.id));
  const activeTopNavMoreItem = topNavMoreItems.find((i) => i.id === activeTab) || null;
  const mobilePrimaryNavItems = NAV_ITEMS.filter((i) => MOBILE_PRIMARY_TABS.includes(i.id));
  const isMobileMoreTabActive = !MOBILE_PRIMARY_TABS.includes(activeTab);

  const showFloatingMiniPlayer =
    Boolean(audioState.sourceKind) && activeTab !== 'media';
  const miniPlayerTitle =
    audioState.sourceKind === 'music'
      ? audioState.track?.title
      : audioState.station?.name;

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar (Sidebar Klasik layout only) */}
      {showDesktopSidebar && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-surface border-r border-line print:hidden">
          <div className="h-16 px-5 flex items-center justify-between gap-2 border-b border-line">
            <button
              type="button"
              onClick={() => openAppearance('branding')}
              className="group flex items-center gap-2 min-w-0 text-left"
              title="Klik untuk ganti nama header"
            >
              <span className="text-lg font-bold tracking-tight text-ink truncate">
                {branding.appName}
              </span>
              <Pencil className="w-3.5 h-3.5 text-ink-subtle opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          </div>

          <nav className="flex-1 px-4 py-5 space-y-5 overflow-y-auto">
            <div className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold text-ink-subtle">
                Keuangan Keluarga
              </p>
              {financeNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-brand-ink' : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavIndicator"
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 bg-brand-soft rounded-lg -z-10"
                      />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'reminders' && activeNotifCount > 0 && (
                      <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                        {activeNotifCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 pt-3 border-t border-line-subtle">
              <p className="px-3 pb-1 text-[11px] font-semibold text-ink-subtle">
                Media & Informasi
              </p>
              {utilityNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`relative w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active ? 'text-brand-ink' : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktopNavIndicator"
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute inset-0 bg-brand-soft rounded-lg -z-10"
                      />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'media' && audioState.isPlaying && (
                      <span className="text-[11px] font-medium text-brand-ink">Aktif</span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="p-4 border-t border-line space-y-2">
            <div className="px-2 pb-1">
              <p className="text-sm font-semibold text-ink truncate">
                {profile?.familyName || 'Keluarga Saya'}
              </p>
              <p className="text-xs text-ink-subtle truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => setPinSettingsOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-brand" />
              <span>Pusat Keamanan</span>
            </button>
            <button
              type="button"
              onClick={() => openAppearance('appearance')}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5 text-brand" />
              <span>Header, Tema & Banner</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmSignOutOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${showDesktopSidebar ? 'lg:pl-64 print:lg:pl-0' : ''}`}>
        {/* Top Bar (56px on mobile, 64px on desktop) */}
        <header className="h-14 lg:h-16 bg-surface/95 backdrop-blur-md border-b border-line sticky top-0 z-30 print:hidden">
          <div
            className={`h-full px-4 sm:px-8 flex items-center justify-between gap-2 sm:gap-3 ${
              showDesktopSidebar ? '' : 'max-w-7xl mx-auto w-full'
            }`}
          >
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => openAppearance('branding')}
                title="Klik untuk ganti nama header"
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } group flex items-center gap-1.5 text-base sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 min-w-0`}
              >
                <span className="truncate max-w-[165px] sm:max-w-[260px]">{branding.appName}</span>
                <Pencil className="w-3.5 h-3.5 text-ink-subtle opacity-60 group-hover:opacity-100 shrink-0" />
              </button>
              {showDesktopSidebar && (
                <>
                  <button
                    type="button"
                    onClick={() => openAppearance('branding')}
                    title="Ganti nama header"
                    className="hidden lg:inline text-ink-subtle hover:text-ink transition-colors truncate max-w-[220px]"
                  >
                    {branding.appName}
                  </button>
                  <span className="hidden lg:inline text-line">/</span>
                  <h1 className="hidden lg:block font-semibold text-ink truncate">
                    {activeNavLabel}
                  </h1>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="hidden sm:flex items-center border border-line rounded-lg bg-surface-hover">
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                  className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-medium text-ink whitespace-nowrap tabular-nums min-w-[116px] text-center">
                  {formatMonthLabel(monthKey)}
                </span>
                <button
                  type="button"
                  onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                  className="min-h-[40px] min-w-[38px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                  aria-label="Bulan berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleTogglePrivacyMask}
                className={`inline-flex items-center justify-center min-h-[40px] min-w-[40px] border rounded-lg transition-colors shrink-0 ${
                  privacyMasked
                    ? 'bg-brand-soft text-brand-ink border-brand/30'
                    : 'text-ink-muted bg-surface border-line hover:text-ink hover:bg-surface-hover'
                }`}
                aria-label={privacyMasked ? 'Tampilkan nominal saldo' : 'Samarkan nominal saldo'}
                title={privacyMasked ? 'Tampilkan Nominal (Privasi Aktif)' : 'Samarkan Nominal (Mode Privasi)'}
              >
                {privacyMasked ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setPinSettingsOpen(true)}
                className={`hidden sm:inline-flex items-center justify-center min-h-[40px] min-w-[40px] border rounded-lg transition-colors shrink-0 ${
                  hasPinConfigured
                    ? 'bg-brand-soft text-brand-ink border-brand/30'
                    : 'text-ink-muted bg-surface border-line hover:text-ink hover:bg-surface-hover'
                }`}
                aria-label="Kunci PIN keamanan aplikasi"
                title={hasPinConfigured ? 'Kunci PIN Aktif · Klik untuk atur/kunci' : 'Atur Kunci PIN Aplikasi'}
              >
                {hasPinConfigured ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                className="relative inline-flex items-center justify-center min-h-[40px] min-w-[40px] text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg transition-colors shrink-0"
                aria-label={
                  activeNotifCount > 0
                    ? `Buka notifikasi (${activeNotifCount} pengingat)`
                    : 'Buka notifikasi'
                }
                title="Notifikasi & Pengingat"
              >
                <Bell className="w-4 h-4" />
                {activeNotifCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums leading-none">
                    {activeNotifCount > 9 ? '9+' : activeNotifCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openAppearance('appearance')}
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:px-3 text-xs font-medium text-ink-muted bg-surface border border-line hover:text-ink hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap shrink-0`}
                aria-label="Pengaturan header, tema dan banner"
                title="Header, Tema & Banner"
              >
                <Palette className="w-4 h-4 text-brand shrink-0" />
                <span className="hidden md:inline">Tampilan</span>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => openNewTransaction('expense')}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Catat Transaksi</span>
                <span className="sm:hidden">Catat</span>
              </motion.button>

              <button
                type="button"
                onClick={() => setConfirmSignOutOpen(true)}
                className={`${
                  showDesktopSidebar ? 'lg:hidden' : ''
                } min-h-[40px] min-w-[40px] hidden sm:flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors`}
                aria-label="Keluar akun"
                title="Keluar akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Horizontal Tab Bar (Tablet for Sidebar mode; Tablet + Desktop for Topnav & Compact modes) */}
        <nav
          aria-label="Navigasi utama"
          className={`hidden md:block ${
            showDesktopSidebar ? 'lg:hidden' : ''
          } sticky top-14 lg:top-16 z-20 bg-surface/95 backdrop-blur-md border-b border-line print:hidden`}
        >
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-0.5 lg:gap-1 min-w-0">
              <div className="flex items-center gap-0.5 lg:gap-1 overflow-x-auto no-scrollbar">
                {topNavPrimaryItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const compactLabel =
                    item.id === 'goals'
                      ? 'Target'
                      : item.id === 'reports'
                        ? 'Tren & PDF'
                        : item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToTab(item.id)}
                      className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 ${
                        layout === 'compact' ? 'py-2.5' : 'py-3'
                      } text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active ? 'text-brand-ink' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-brand' : ''}`} />
                      <span className="xl:hidden">{compactLabel}</span>
                      <span className="hidden xl:inline">{item.label}</span>
                      {item.id === 'reminders' && activeNotifCount > 0 && (
                        <span className="text-xs font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                          {activeNotifCount}
                        </span>
                      )}
                      {active && (
                        <motion.span
                          layoutId="horizontalNavIndicator"
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute bottom-0 inset-x-2 h-0.5 bg-brand rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Overflow / Utility Menu Dropdown (never clipped) */}
              <div ref={desktopMoreRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setDesktopMoreOpen((prev) => !prev)}
                  aria-expanded={desktopMoreOpen}
                  aria-haspopup="menu"
                  className={`relative flex items-center gap-1.5 px-2.5 lg:px-3 ${
                    layout === 'compact' ? 'py-2.5' : 'py-3'
                  } text-xs lg:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTopNavMoreItem ? 'text-brand-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {activeTopNavMoreItem ? (
                    <>
                      <activeTopNavMoreItem.icon className="w-3.5 h-3.5 shrink-0 text-brand" />
                      <span>
                        {activeTopNavMoreItem.id === 'media'
                          ? 'Media'
                          : activeTopNavMoreItem.label}
                      </span>
                    </>
                  ) : (
                    <span>Lainnya</span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      desktopMoreOpen ? 'rotate-180' : ''
                    }`}
                  />
                  {activeTopNavMoreItem && (
                    <motion.span
                      layoutId="horizontalNavIndicator"
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute bottom-0 inset-x-2 h-0.5 bg-brand rounded-full"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {desktopMoreOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.98 }}
                      transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 lg:left-0 mt-1.5 w-60 bg-surface border border-line rounded-xl shadow-xl p-1.5 z-40 space-y-1"
                    >
                      <p className="px-2.5 pt-1 pb-0.5 text-[11px] font-semibold text-ink-subtle">
                        Fitur & Integrasi
                      </p>
                      {topNavMoreItems
                        .filter(
                          (i) =>
                            i.id === 'shopping' ||
                            i.id === 'debts' ||
                            i.id === 'assets' ||
                            i.id === 'zakat' ||
                            i.id === 'sheets' ||
                            i.id === 'collab',
                        )
                        .map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              role="menuitem"
                              type="button"
                              onClick={() => navigateToTab(item.id)}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-brand-soft text-brand-ink'
                                  : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`} />
                                <span>{item.label}</span>
                              </span>
                              {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                            </button>
                          );
                        })}

                      <div className="my-1 border-t border-line-subtle" />

                      <p className="px-2.5 pt-0.5 pb-0.5 text-[11px] font-semibold text-ink-subtle">
                        Media & Informasi
                      </p>
                      {topNavMoreItems
                        .filter((i) => i.id === 'media' || i.id === 'guide' || i.id === 'changelog')
                        .map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              role="menuitem"
                              type="button"
                              onClick={() => navigateToTab(item.id)}
                              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-brand-soft text-brand-ink'
                                  : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-brand' : 'text-ink-subtle'}`} />
                                <span>{item.label}</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                {item.id === 'media' && audioState.isPlaying && (
                                  <span className="text-[11px] font-medium text-brand-ink">Aktif</span>
                                )}
                                {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                              </span>
                            </button>
                          );
                        })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {!showDesktopSidebar && (
              <p className="hidden xl:block text-xs text-ink-subtle truncate max-w-[180px] shrink-0">
                {profile?.familyName || 'Keluarga Saya'}
              </p>
            )}
          </div>
        </nav>

        <main
          className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-8 pb-24 md:pb-8 ${
            layout === 'compact' ? 'py-4 sm:py-5' : 'py-4 sm:py-8'
          }`}
        >
          {!TABS_WITHOUT_MONTH_FILTER.includes(activeTab) && (
            <div className="sm:hidden mb-4 flex items-center justify-between bg-surface border border-line rounded-xl p-1 print:hidden">
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-ink whitespace-nowrap tabular-nums">
                {formatMonthLabel(monthKey)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${layout}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  layout={layout}
                  monthKey={monthKey}
                  loading={dataLoading}
                  transactions={transactions}
                  monthTransactions={monthTransactions}
                  fundingSources={fundingSources}
                  transfers={transfers}
                  budgets={budgets}
                  reminders={reminders}
                  seeding={seeding}
                  bannerSettings={bannerSettings}
                  onSeedSample={handleSeedSample}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenNewSource={openNewSource}
                  onOpenTransfer={() => setTransferModalOpen(true)}
                  onEditTransaction={openEditTransaction}
                  onDeleteTransaction={setDeletingTx}
                  onNavigateLedgerCategory={(cat) => {
                    setLedgerCategoryFilter(cat);
                    setActiveTab('ledger');
                  }}
                  onNavigateTab={navigateToTab}
                  onOpenBannerSettings={() => openAppearance('banner')}
                />
              )}

              {activeTab === 'ledger' && (
                <LedgerView
                  layout={layout}
                  monthKey={monthKey}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  memberOptions={memberOptions}
                  initialCategoryFilter={ledgerCategoryFilter}
                  onClearInitialCategory={() => setLedgerCategoryFilter('all')}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenImportCsv={() => setImportModalOpen(true)}
                  onEditTransaction={openEditTransaction}
                  onDuplicateTransaction={handleDuplicateTransaction}
                  onDeleteTransaction={setDeletingTx}
                />
              )}

              {activeTab === 'sources' && (
                <FundingSourcesView
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  onOpenNewSource={openNewSource}
                  onOpenTransfer={() => setTransferModalOpen(true)}
                  onEditSource={openEditSource}
                  onDeleteSource={setDeletingSource}
                  onDeleteTransfer={handleDeleteTransfer}
                />
              )}

              {activeTab === 'goals' && (
                <GoalsView
                  goals={goals}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  onSaveGoal={handleSaveGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onRecordContribution={handleRecordGoalContribution}
                  onCreateDebtFromSim={handleSaveDebt}
                />
              )}

              {activeTab === 'reminders' && (
                <RemindersView
                  layout={layout}
                  monthKey={monthKey}
                  reminders={reminders}
                  transactions={transactions}
                  debts={debts}
                  browserNotifEnabled={browserNotifEnabled}
                  onToggleBrowserNotif={handleToggleBrowserNotif}
                  seeding={seedingReminders}
                  onSeedSampleReminders={handleSeedSampleReminders}
                  onOpenNewReminder={openNewReminder}
                  onEditReminder={openEditReminder}
                  onDeleteReminder={setDeletingReminder}
                  onPayReminder={openPayReminder}
                  onTogglePaidThisMonth={handleTogglePaidThisMonth}
                  onToggleActive={handleToggleReminderActive}
                  onQuickAddOnDate={(dateStr) => openNewTransaction('expense', dateStr)}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsView
                  uid={uid}
                  layout={layout}
                  monthKey={monthKey}
                  monthTransactions={monthTransactions}
                  budgets={budgets}
                  defaultSourceId={fundingSources[0]?.id || ''}
                  onSaveBudget={handleSaveBudget}
                  onRecordEventExpense={handleRecordZakatOrThrToLedger}
                />
              )}

              {activeTab === 'shopping' && (
                <ShoppingWishlistView
                  items={shoppingItems}
                  onSaveItem={handleSaveShoppingItem}
                  onToggleChecked={handleToggleShoppingChecked}
                  onDeleteItem={handleDeleteShoppingItem}
                  onClearChecked={handleClearCheckedShopping}
                  onPurchaseToLedger={handlePurchaseShoppingToLedger}
                />
              )}

              {activeTab === 'debts' && (
                <DebtsView
                  items={debts}
                  onSaveItem={handleSaveDebt}
                  onDeleteItem={handleDeleteDebt}
                  onRecordPaymentToLedger={handleRecordDebtPaymentToLedger}
                />
              )}

              {activeTab === 'assets' && (
                <AssetsNetWorthView
                  uid={uid}
                  assets={assets}
                  goldPricePerGram={goldPricePerGram}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  transfers={transfers}
                  debts={debts}
                  onSaveAsset={handleSaveAsset}
                  onDeleteAsset={handleDeleteAsset}
                  onUpdateGoldPrice={handleUpdateGoldPrice}
                  onNavigateTab={navigateToTab}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  appName={branding.appName}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  monthKey={monthKey}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
                  goals={goals}
                  transfers={transfers}
                />
              )}

              {activeTab === 'zakat' && (
                <ZakatThrView
                  monthIncomeTotal={monthIncomeTotal}
                  totalBalance={totalCurrentBalance}
                  defaultSourceId={fundingSources[0]?.id || ''}
                  onRecordToLedger={handleRecordZakatOrThrToLedger}
                />
              )}

              {activeTab === 'sheets' && uid && (
                <GoogleSheetsView
                  uid={uid}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  monthKey={monthKey}
                  linkedSpreadsheetId={profile?.linkedSpreadsheetId || ''}
                  linkedSpreadsheetTitle={profile?.linkedSpreadsheetTitle || ''}
                  transactions={transactions}
                  fundingSources={fundingSources}
                  budgets={budgets}
                />
              )}

              {activeTab === 'collab' && uid && (
                <FamilyCollabView
                  uid={uid}
                  userEmail={user.email || ''}
                  familyName={profile?.familyName || 'Keluarga Saya'}
                  collabSettings={collabSettings}
                  fundingSources={fundingSources}
                  transactions={transactions}
                  budgets={budgets}
                  reminders={reminders}
                  goals={goals}
                  transfers={transfers}
                  shoppingItems={shoppingItems}
                  debts={debts}
                  assets={assets}
                  onUpdateCollabSettings={handleUpdateCollabSettings}
                  onUpdateFamilyName={handleUpdateFamilyName}
                  onImportFamilyPackage={handleImportFamilyPackage}
                />
              )}

              {activeTab === 'media' && (
                <MediaView
                  audioState={audioState}
                  musicTracks={allMusicTracks}
                  radioStations={allRadioStations}
                  youtubeItems={allYoutubeItems}
                  activeYoutubeId={activeYoutubeId}
                  onPlayTrack={handlePlayTrack}
                  onPlayStation={handlePlayStation}
                  onTogglePlayPause={handleTogglePlayPause}
                  onStopAudio={handleStopAudio}
                  onNextTrack={handleNextTrack}
                  onPrevTrack={handlePrevTrack}
                  onChangeVolume={(vol) =>
                    setAudioState((prev) => ({ ...prev, volume: vol, muted: vol === 0 }))
                  }
                  onToggleMute={() =>
                    setAudioState((prev) => ({ ...prev, muted: !prev.muted }))
                  }
                  onAddMusicTrack={handleAddMusicTrack}
                  onDeleteMusicTrack={handleDeleteMusicTrack}
                  onAddRadioStation={handleAddRadioStation}
                  onDeleteRadioStation={handleDeleteRadioStation}
                  onSelectYoutube={setActiveYoutubeId}
                  onAddYoutubeItem={handleAddYoutubeItem}
                  onDeleteYoutubeItem={handleDeleteYoutubeItem}
                />
              )}

              {activeTab === 'guide' && (
                <GuideView onNavigateTab={navigateToTab} />
              )}

              {activeTab === 'changelog' && <ChangelogView />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Persistent Compact Mini-Player when Musik/Radio is playing outside Media tab */}
      <AnimatePresence>
        {showFloatingMiniPlayer && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-18 md:bottom-5 right-3 left-3 md:left-auto md:w-80 z-30 bg-surface border border-line rounded-xl px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5 print:hidden"
          >
            <button
              type="button"
              onClick={() => navigateToTab('media')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <span className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
                {audioState.sourceKind === 'radio' ? (
                  <Radio className="w-4 h-4" />
                ) : (
                  <Disc3 className={`w-4 h-4 ${audioState.isPlaying ? 'animate-spin' : ''}`} />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink truncate">
                  {miniPlayerTitle || 'Audio Aktif'}
                </span>
                <span className="block text-[11px] text-ink-subtle truncate">
                  {audioState.buffering
                    ? 'Menghubungkan...'
                    : audioState.isPlaying
                      ? 'Sedang diputar · Ketuk buka Media'
                      : 'Dijeda · Ketuk buka Media'}
                </span>
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlayPause}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-brand text-white hover:bg-brand-hover transition-colors"
                aria-label={audioState.isPlaying ? 'Jeda audio' : 'Putar audio'}
              >
                {audioState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleStopAudio}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-ink-subtle hover:text-red-600 dark:hover:text-red-400 transition-colors"
                aria-label="Hentikan pemutaran"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (64px) */}
      <nav
        aria-label="Navigasi utama mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-surface/95 backdrop-blur-md border-t border-line grid grid-cols-6 items-center print:hidden"
      >
        {mobilePrimaryNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToTab(item.id)}
              className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 px-0.5 transition-colors ${
                active ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobileNavIndicator"
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute top-0 inset-x-2 h-0.5 bg-brand rounded-full"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none whitespace-nowrap truncate max-w-full">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-1 px-0.5 transition-colors ${
            isMobileMoreTabActive ? 'text-brand-ink font-semibold' : 'text-ink-subtle hover:text-ink'
          }`}
          aria-label="Menu lainnya"
        >
          {isMobileMoreTabActive && (
            <motion.span
              layoutId="mobileNavIndicator"
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-0 inset-x-2 h-0.5 bg-brand rounded-full"
            />
          )}
          <Menu className="w-5 h-5" />
          <span className="text-[10px] leading-none whitespace-nowrap">Menu</span>
        </button>
      </nav>

      {/* Mobile "Menu Lainnya" Bottom Sheet */}
      <AnimatePresence>
        {mobileMoreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileMoreOpen(false)}
            className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-950/50 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-surface border-t border-line rounded-t-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-line-subtle">
                <div>
                  <p className="text-sm font-semibold text-ink">{branding.appName}</p>
                  <p className="text-xs text-ink-subtle">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-subtle"
                  aria-label="Tutup menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 max-h-[52vh] overflow-y-auto">
                {(['sources', 'budgets', 'shopping', 'debts', 'assets', 'reports', 'zakat', 'sheets', 'collab', 'guide', 'changelog'] as ActiveTab[]).map((tabId) => {
                  const cfg = NAV_ITEMS.find((n) => n.id === tabId);
                  if (!cfg) return null;
                  const Icon = cfg.icon;
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      onClick={() => navigateToTab(tabId)}
                      className={`flex items-center gap-2.5 p-3 min-h-[48px] rounded-xl border text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-brand bg-brand-soft text-brand-ink'
                          : 'border-line bg-surface-hover text-ink'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-brand shrink-0" />
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-line-subtle grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    openAppearance('branding');
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line text-xs font-medium text-ink"
                >
                  <Palette className="w-4 h-4 text-brand shrink-0" />
                  <span>Tema</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setPinSettingsOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line text-xs font-medium text-ink"
                >
                  <Lock className="w-4 h-4 text-brand shrink-0" />
                  <span>Kunci PIN</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setConfirmSignOutOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line text-xs font-medium text-red-600 dark:text-red-400"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <NotificationsModal
        open={notificationsOpen}
        notifications={liveNotifications}
        dismissedIds={dismissedIds}
        onDismiss={handleDismissNotification}
        onRestoreDismissed={handleRestoreNotifications}
        onPayReminderById={(remId) => {
          const target = reminders.find((r) => r.id === remId);
          if (target) openPayReminder(target);
        }}
        onMarkReminderPaidById={async (remId) => {
          const target = reminders.find((r) => r.id === remId);
          if (target) await handleTogglePaidThisMonth(target, true);
        }}
        onNavigateTab={navigateToTab}
        onClose={() => setNotificationsOpen(false)}
      />

      <AppearanceModal
        open={appearanceModalOpen}
        initialSection={appearanceInitialSection}
        theme={theme}
        layout={layout}
        branding={branding}
        bannerSettings={bannerSettings}
        onSelectTheme={setTheme}
        onSelectLayout={setLayout}
        onSaveBranding={setBranding}
        onSaveBannerSettings={setBannerSettings}
        onClose={() => setAppearanceModalOpen(false)}
      />

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        prefillTransaction={txPrefill}
        defaultType={txDefaultType}
        fundingSources={fundingSources}
        memberOptions={memberOptions}
        onClose={() => {
          setTxModalOpen(false);
          setTxPrefill(null);
          setPayingReminderId(null);
          setPurchasingShoppingId(null);
        }}
        onSave={handleSaveTransaction}
      />

      <TransferModal
        open={transferModalOpen}
        fundingSources={fundingSources}
        transactions={transactions}
        transfers={transfers}
        memberOptions={memberOptions}
        onClose={() => setTransferModalOpen(false)}
        onSaveTransfer={handleSaveTransfer}
      />

      <ImportModal
        open={importModalOpen}
        fundingSources={fundingSources}
        memberOptions={memberOptions}
        onImportBatch={handleImportBatchTransactions}
        onClose={() => setImportModalOpen(false)}
      />

      <FundingSourceModal
        open={sourceModalOpen}
        editingSource={editingSource}
        onClose={() => setSourceModalOpen(false)}
        onSave={handleSaveSource}
      />

      <ReminderModal
        open={reminderModalOpen}
        editingReminder={editingReminder}
        fundingSources={fundingSources}
        onClose={() => setReminderModalOpen(false)}
        onSave={handleSaveReminder}
      />

      <ConfirmModal
        open={Boolean(deletingTx)}
        title="Hapus Transaksi?"
        description={
          deletingTx
            ? `Catatan "${deletingTx.description}" (${deletingTx.category}) akan dihapus permanen dari buku kas keluarga.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteTx}
        onCancel={() => setDeletingTx(null)}
      />

      <ConfirmModal
        open={Boolean(deletingSource)}
        title="Hapus Sumber Dana?"
        description={
          deletingSource
            ? `Sumber dana "${deletingSource.name}" akan dihapus dari daftar rekening aktif. Riwayat transaksi lama tetap tersimpan.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteSource}
        onCancel={() => setDeletingSource(null)}
      />

      <ConfirmModal
        open={Boolean(deletingReminder)}
        title="Hapus Pengingat Tagihan?"
        description={
          deletingReminder
            ? `Jadwal pengingat "${deletingReminder.title}" (${deletingReminder.category}) akan dihapus permanen.`
            : ''
        }
        busy={deleteBusy}
        onConfirm={handleConfirmDeleteReminder}
        onCancel={() => setDeletingReminder(null)}
      />

      <ConfirmModal
        open={confirmSignOutOpen}
        title="Keluar dari Akun?"
        confirmLabel="Keluar"
        description={`Anda sedang masuk sebagai ${user.email}. Anda dapat masuk kembali kapan saja untuk mengakses buku kas keluarga.`}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setConfirmSignOutOpen(false)}
      />

      <PinSettingsModal
        open={pinSettingsOpen}
        hasPin={hasPinConfigured}
        emailVerified={Boolean(user.emailVerified)}
        privacyMasked={privacyMasked}
        autoLockMinutes={autoLockMinutes}
        maskOnBlur={maskOnBlur}
        securityLogs={securityLogs}
        onClose={() => setPinSettingsOpen(false)}
        onSavePin={handleSavePin}
        onDisablePin={handleDisablePin}
        onLockNow={handleLockAppNow}
        onChangeAutoLock={handleChangeAutoLock}
        onToggleMaskOnBlur={handleToggleMaskOnBlur}
        onTogglePrivacyMask={handleTogglePrivacyMask}
        onClearLogs={handleClearSecurityLogs}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <FinanceWorkspace />
      </ErrorBoundary>
    </MotionConfig>
  );
}
