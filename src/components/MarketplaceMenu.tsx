import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Lock,
  LogOut,
  Palette,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ALL_MENUS_ICON,
  ALL_MENUS_TILE_CLASS,
  MARKETPLACE_GROUP_TITLES,
  MARKETPLACE_QUICK_ACTIONS,
  MARKETPLACE_TABS,
  MarketplaceCategoryGroup,
  MarketplaceTabMeta,
} from '../lib/marketplaceMenuConfig';
import { ActiveTab, TransactionType } from '../types/finance';
import { PWAInstallButton } from './PWAControls';

interface MarketplaceQuickGridProps {
  activeTab?: ActiveTab;
  activeNotifCount: number;
  hasTransfers: boolean;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenTransfer?: () => void;
  onOpenImportMarketplace?: () => void;
  onOpenAllMenus: () => void;
}

interface QuickTileDef {
  key: string;
  label: string;
  icon: MarketplaceTabMeta['icon'];
  iconBoxClass: string;
  badgeCount?: number;
  tabletExtra?: boolean;
  onClick: () => void;
}

export function MarketplaceQuickGrid({
  activeNotifCount,
  hasTransfers,
  onNavigateTab,
  onOpenNewTransaction,
  onOpenTransfer,
  onOpenImportMarketplace,
  onOpenAllMenus,
}: MarketplaceQuickGridProps) {
  const tabMap = useMemo(() => {
    const map = new Map<ActiveTab, MarketplaceTabMeta>();
    MARKETPLACE_TABS.forEach((item) => map.set(item.id, item));
    return map;
  }, []);

  const ledgerMeta = tabMap.get('ledger')!;
  const sourcesMeta = tabMap.get('sources')!;
  const shoppingMeta = tabMap.get('shopping')!;
  const debtsMeta = tabMap.get('debts')!;
  const collabMeta = tabMap.get('collab')!;
  const goalsMeta = tabMap.get('goals')!;
  const remindersMeta = tabMap.get('reminders')!;
  const budgetsMeta = tabMap.get('budgets')!;
  const chatMeta = tabMap.get('chat')!;

  const addExpenseAction = MARKETPLACE_QUICK_ACTIONS.find((a) => a.id === 'add_expense')!;
  const transferAction = MARKETPLACE_QUICK_ACTIONS.find((a) => a.id === 'transfer')!;
  const importAction = MARKETPLACE_QUICK_ACTIONS.find((a) => a.id === 'import_marketplace')!;
  const AllMenusIcon = ALL_MENUS_ICON;

  const tiles: QuickTileDef[] = [
    {
      key: 'add_expense',
      label: addExpenseAction.shortLabel,
      icon: addExpenseAction.icon,
      iconBoxClass: addExpenseAction.iconBoxClass,
      onClick: () => onOpenNewTransaction('expense'),
    },
    {
      key: 'ledger',
      label: ledgerMeta.shortLabel,
      icon: ledgerMeta.icon,
      iconBoxClass: ledgerMeta.iconBoxClass,
      onClick: () => onNavigateTab('ledger'),
    },
    hasTransfers && onOpenTransfer
      ? {
          key: 'transfer',
          label: transferAction.shortLabel,
          icon: transferAction.icon,
          iconBoxClass: transferAction.iconBoxClass,
          onClick: onOpenTransfer,
        }
      : {
          key: 'sources',
          label: sourcesMeta.shortLabel,
          icon: sourcesMeta.icon,
          iconBoxClass: sourcesMeta.iconBoxClass,
          onClick: () => onNavigateTab('sources'),
        },
    {
      key: 'import_marketplace',
      label: importAction.shortLabel,
      icon: importAction.icon,
      iconBoxClass: importAction.iconBoxClass,
      onClick: () =>
        onOpenImportMarketplace ? onOpenImportMarketplace() : onNavigateTab('ledger'),
    },
    {
      key: 'shopping',
      label: shoppingMeta.shortLabel,
      icon: shoppingMeta.icon,
      iconBoxClass: shoppingMeta.iconBoxClass,
      onClick: () => onNavigateTab('shopping'),
    },
    {
      key: 'debts',
      label: debtsMeta.shortLabel,
      icon: debtsMeta.icon,
      iconBoxClass: debtsMeta.iconBoxClass,
      onClick: () => onNavigateTab('debts'),
    },
    {
      key: 'collab',
      label: collabMeta.shortLabel,
      icon: collabMeta.icon,
      iconBoxClass: collabMeta.iconBoxClass,
      onClick: () => onNavigateTab('collab'),
    },
    // Tablet-only extra row items so mobile stays 4x2 (8) and tablet stays 6x2 (12)
    {
      key: 'goals',
      label: goalsMeta.shortLabel,
      icon: goalsMeta.icon,
      iconBoxClass: goalsMeta.iconBoxClass,
      tabletExtra: true,
      onClick: () => onNavigateTab('goals'),
    },
    {
      key: 'reminders',
      label: remindersMeta.shortLabel,
      icon: remindersMeta.icon,
      iconBoxClass: remindersMeta.iconBoxClass,
      badgeCount: activeNotifCount,
      tabletExtra: true,
      onClick: () => onNavigateTab('reminders'),
    },
    {
      key: 'budgets',
      label: budgetsMeta.shortLabel,
      icon: budgetsMeta.icon,
      iconBoxClass: budgetsMeta.iconBoxClass,
      tabletExtra: true,
      onClick: () => onNavigateTab('budgets'),
    },
    {
      key: 'chat',
      label: chatMeta.shortLabel,
      icon: chatMeta.icon,
      iconBoxClass: chatMeta.iconBoxClass,
      tabletExtra: true,
      onClick: () => onNavigateTab('chat'),
    },
    {
      key: 'all_menus',
      label: 'Semua Menu',
      icon: AllMenusIcon,
      iconBoxClass: ALL_MENUS_TILE_CLASS,
      onClick: onOpenAllMenus,
    },
  ];

  return (
    <section
      aria-label="Menu cepat fitur keluarga"
      className="lg:hidden bg-surface border border-line rounded-2xl p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-sm font-semibold text-ink">Menu Layanan Keluarga</h2>
        <button
          type="button"
          onClick={onOpenAllMenus}
          className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-ink hover:underline min-h-[36px] px-1 whitespace-nowrap"
        >
          <span>Lihat Semua</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-6 gap-x-2 gap-y-3">
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <motion.button
              key={tile.key}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={tile.onClick}
              className={`${
                tile.tabletExtra ? 'hidden sm:flex' : 'flex'
              } flex-col items-center justify-start gap-1.5 py-1 px-0.5 min-h-[44px] rounded-xl hover:bg-surface-hover transition-colors group`}
            >
              <div
                className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border flex items-center justify-center transition-transform group-hover:-translate-y-0.5 ${tile.iconBoxClass}`}
              >
                <Icon className="w-5 h-5" />
                {typeof tile.badgeCount === 'number' && tile.badgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums leading-none shadow-xs">
                    {tile.badgeCount > 9 ? '9+' : tile.badgeCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-tight font-medium text-ink text-center line-clamp-2 max-w-[74px]">
                {tile.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

interface MarketplaceMenuSheetProps {
  open: boolean;
  activeTab: ActiveTab;
  appName: string;
  userEmail: string;
  activeNotifCount: number;
  hasPinConfigured: boolean;
  audioPlaying: boolean;
  hasTransfers: boolean;
  onClose: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenNewTransaction: (type?: TransactionType) => void;
  onOpenTransfer: () => void;
  onOpenImportMarketplace: () => void;
  onOpenAppearance: () => void;
  onOpenPinSettings: () => void;
  onRequestSignOut: () => void;
}

const GROUPS: MarketplaceCategoryGroup[] = ['transaksi', 'perencanaan', 'keluarga'];

export function MarketplaceMenuSheet({
  open,
  activeTab,
  appName,
  userEmail,
  activeNotifCount,
  hasPinConfigured,
  audioPlaying,
  hasTransfers,
  onClose,
  onNavigateTab,
  onOpenNewTransaction,
  onOpenTransfer,
  onOpenImportMarketplace,
  onOpenAppearance,
  onOpenPinSettings,
  onRequestSignOut,
}: MarketplaceMenuSheetProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTabs = useMemo(() => {
    if (!normalizedQuery) return MARKETPLACE_TABS;
    return MARKETPLACE_TABS.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.shortLabel.toLowerCase().includes(normalizedQuery) ||
        item.keywords.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const handleClose = () => {
    setSearchQuery('');
    onClose();
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setSearchQuery('');
    onNavigateTab(tab);
    onClose();
  };

  const handleQuickAction = (
    id: 'add_expense' | 'add_income' | 'transfer' | 'import_marketplace',
  ) => {
    setSearchQuery('');
    onClose();
    if (id === 'add_expense') {
      onOpenNewTransaction('expense');
    } else if (id === 'add_income') {
      onOpenNewTransaction('income');
    } else if (id === 'transfer') {
      if (hasTransfers) {
        onOpenTransfer();
      } else {
        onNavigateTab('sources');
      }
    } else if (id === 'import_marketplace') {
      onOpenImportMarketplace();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={handleClose}
          className="lg:hidden fixed inset-0 z-50 flex items-end md:items-center md:justify-center bg-slate-950/55 backdrop-blur-[2px] md:p-6"
        >
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-2xl bg-surface border-t md:border border-line rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[86vh]"
          >
            {/* Mobile drag bar */}
            <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-line" />
            </div>

            {/* Header */}
            <div className="px-4 sm:px-6 pt-2 md:pt-4 pb-3 border-b border-line-subtle flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-semibold text-ink truncate">
                  Semua Layanan · {appName}
                </p>
                <p className="text-xs text-ink-subtle truncate">{userEmail}</p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-ink-subtle hover:text-ink hover:bg-surface-hover transition-colors shrink-0"
                aria-label="Tutup semua layanan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search bar + optional mobile PWA Install Banner */}
            <div className="px-4 sm:px-6 pt-3 pb-2 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari menu, misal: shopee, zakat, split bill, tagihan..."
                  className="w-full min-h-[42px] pl-9 pr-9 py-2 text-xs sm:text-sm bg-surface-hover border border-line rounded-xl text-ink placeholder:text-ink-subtle focus:outline-none focus:border-brand"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-ink-subtle hover:text-ink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex justify-start">
                <PWAInstallButton appName={appName} variant="card" />
              </div>
            </div>

            {/* Scrollable categorized icon grid */}
            <div className="px-4 sm:px-6 py-3 space-y-5 overflow-y-auto flex-1">
              {/* Quick Actions strip when not filtering */}
              {!normalizedQuery && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-ink-subtle">Aksi Cepat</p>
                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {MARKETPLACE_QUICK_ACTIONS.filter(
                      (action) =>
                        action.id === 'add_expense' ||
                        action.id === 'add_income' ||
                        action.id === 'transfer' ||
                        action.id === 'import_marketplace',
                    ).map((action) => {
                      const Icon = action.icon;
                      return (
                        <button
                          key={action.id}
                          type="button"
                          onClick={() =>
                            handleQuickAction(
                              action.id as
                                | 'add_expense'
                                | 'add_income'
                                | 'transfer'
                                | 'import_marketplace',
                            )
                          }
                          className="flex flex-col items-center justify-start gap-1.5 py-1.5 px-1 min-h-[44px] rounded-xl hover:bg-surface-hover transition-colors"
                        >
                          <div
                            className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${action.iconBoxClass}`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="text-[11px] font-medium text-ink text-center leading-tight line-clamp-1">
                            {action.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredTabs.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <p className="text-sm font-medium text-ink">Menu tidak ditemukan</p>
                  <p className="text-xs text-ink-subtle">
                    Coba kata kunci lain seperti kas, belanja, aset, atau chat.
                  </p>
                </div>
              ) : (
                GROUPS.map((groupKey) => {
                  const items = filteredTabs.filter((item) => item.group === groupKey);
                  if (items.length === 0) return null;
                  return (
                    <div key={groupKey} className="space-y-2.5">
                      <p className="text-xs font-semibold text-ink-subtle">
                        {MARKETPLACE_GROUP_TITLES[groupKey]}
                      </p>
                      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-x-2 gap-y-3">
                        {items.map((item) => {
                          const Icon = item.icon;
                          const active = activeTab === item.id;
                          const showNotifBadge =
                            item.id === 'reminders' && activeNotifCount > 0;
                          const showMediaActive = item.id === 'media' && audioPlaying;
                          return (
                            <motion.button
                              key={item.id}
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => handleSelectTab(item.id)}
                              className={`flex flex-col items-center justify-start gap-1.5 py-1.5 px-1 min-h-[44px] rounded-xl transition-colors ${
                                active
                                  ? 'bg-brand-soft/60 ring-1 ring-brand/40'
                                  : 'hover:bg-surface-hover'
                              }`}
                            >
                              <div
                                className={`relative w-11 h-11 rounded-2xl border flex items-center justify-center ${item.iconBoxClass}`}
                              >
                                <Icon className="w-5 h-5" />
                                {showNotifBadge && (
                                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-mono font-semibold tabular-nums leading-none">
                                    {activeNotifCount > 9 ? '9+' : activeNotifCount}
                                  </span>
                                )}
                                {showMediaActive && (
                                  <span className="absolute -bottom-1 px-1.5 py-0.5 rounded-full bg-brand text-white text-[9px] font-semibold leading-none">
                                    Play
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] leading-tight text-center line-clamp-2 max-w-[74px] ${
                                  active ? 'font-semibold text-brand-ink' : 'font-medium text-ink'
                                }`}
                              >
                                {item.shortLabel}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Utility Bar */}
            <div className="px-4 sm:px-6 py-3 border-t border-line-subtle grid grid-cols-3 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenAppearance();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line hover:bg-surface-hover text-xs font-medium text-ink transition-colors"
              >
                <Palette className="w-4 h-4 text-brand shrink-0" />
                <span className="truncate">Tema & Banner</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenPinSettings();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line hover:bg-surface-hover text-xs font-medium text-ink transition-colors"
              >
                {hasPinConfigured ? (
                  <ShieldCheck className="w-4 h-4 text-brand shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-brand shrink-0" />
                )}
                <span className="truncate">Kunci PIN</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onRequestSignOut();
                }}
                className="flex items-center justify-center gap-1.5 p-2.5 min-h-[44px] rounded-xl border border-line hover:bg-surface-hover text-xs font-medium text-red-600 dark:text-red-400 transition-colors"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="truncate">Keluar</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
