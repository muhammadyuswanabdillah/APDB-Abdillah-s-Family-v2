import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  MessageSquareShare,
  Pencil,
  Plus,
  RefreshCw,
  ScanLine,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthKey,
  getTodayDateString,
  INCOME_CATEGORIES,
} from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addSharedLedgerBatch,
  addSharedLedgerEntry,
  createFamilyRoom,
  deleteSharedLedgerEntry,
  joinFamilyRoomByCode,
  SharedLedgerInput,
  syncOwnSharedLedgerMembership,
  TransactionInput,
  updateSharedLedgerEntry,
} from '../lib/firestoreService';
import { FamilyExportPackage } from '../lib/familyCollab';
import {
  buildMonthlyRecapWaText,
  buildWaShareHref,
  fetchMessagingStatus,
  getSavedMessagingPrefs,
  MessagingServerStatus,
  saveMessagingPrefs,
  sendTelegramMessage,
  sendWhatsAppCloudMessage,
  syncTelegramCashDrafts,
  TelegramCashDraft,
} from '../lib/messagingHelper';
import {
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyChatRoom,
  FamilyCollabMember,
  FamilyCollabSettings,
  FundingSource,
  SavingsGoal,
  SharedLedgerEntry,
  ShoppingWishlistItem,
  TransactionItem,
  TransactionType,
  TransferRecord,
} from '../types/finance';

interface FamilyCollabViewProps {
  uid: string;
  userEmail: string;
  displayName?: string;
  familyName: string;
  monthKey?: string;
  collabSettings: FamilyCollabSettings;
  fundingSources: FundingSource[];
  transactions: TransactionItem[];
  budgets: CategoryBudget[];
  reminders: BillReminder[];
  goals: SavingsGoal[];
  transfers?: TransferRecord[];
  shoppingItems?: ShoppingWishlistItem[];
  debts?: DebtReceivableItem[];
  assets?: FamilyAssetItem[];
  chatRooms?: FamilyChatRoom[];
  selectedChatRoomId?: string;
  onSelectChatRoom?: (roomId: string) => void;
  onUpdateCollabSettings: (next: FamilyCollabSettings) => void;
  onUpdateFamilyName: (newFamilyName: string) => Promise<void>;
  onImportFamilyPackage: (pkg: FamilyExportPackage) => Promise<void>;
  onImportBatchTransactions?: (items: TransactionInput[]) => Promise<number>;
  onOpenMarketplaceImport?: () => void;
  onOpenLiveChat?: () => void;
  cloudSyncNeedsRulesDeploy?: boolean;
}

export function FamilyCollabView({
  uid,
  userEmail,
  displayName = 'Anggota Keluarga',
  familyName,
  monthKey = getCurrentMonthKey(),
  collabSettings,
  fundingSources,
  transactions,
  budgets,
  reminders,
  goals,
  transfers = [],
  shoppingItems = [],
  debts = [],
  assets = [],
  chatRooms = [],
  selectedChatRoomId = '',
  onSelectChatRoom,
  onUpdateCollabSettings,
  onUpdateFamilyName,
  onImportFamilyPackage,
  onImportBatchTransactions,
  onOpenMarketplaceImport,
  onOpenLiveChat,
  cloudSyncNeedsRulesDeploy = false,
}: FamilyCollabViewProps) {
  const [familyNameInput, setFamilyNameInput] = useState(familyName);
  const [savingName, setSavingName] = useState(false);
  const [nameSavedMsg, setNameSavedMsg] = useState(false);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Anggota Keluarga');
  const [newMemberEmail, setNewMemberEmail] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [importingPkg, setImportingPkg] = useState(false);

  // Real-time Shared Family Ledger state
  const activeRoomId = useMemo(() => {
    if (selectedChatRoomId && chatRooms.some((r) => r.roomId === selectedChatRoomId)) {
      return selectedChatRoomId;
    }
    return chatRooms[0]?.roomId || '';
  }, [chatRooms, selectedChatRoomId]);

  const activeRoom = useMemo(
    () => chatRooms.find((r) => r.roomId === activeRoomId) || null,
    [chatRooms, activeRoomId],
  );

  const [quickRoomName, setQuickRoomName] = useState('');
  const [quickJoinCode, setQuickJoinCode] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomMsg, setRoomMsg] = useState<string | null>(null);

  const [sharedEntries, setSharedEntries] = useState<SharedLedgerEntry[]>([]);
  const [sharedLoading, setSharedLoading] = useState(false);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const syncedLedgerSigRef = useRef<string>('');

  const [showSharedForm, setShowSharedForm] = useState(false);
  const [editingSharedId, setEditingSharedId] = useState<string | null>(null);
  const [sharedType, setSharedType] = useState<TransactionType>('expense');
  const [sharedCategory, setSharedCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [sharedAmountInput, setSharedAmountInput] = useState('');
  const [sharedSourceName, setSharedSourceName] = useState('Kas Bersama');
  const [sharedDescription, setSharedDescription] = useState('');
  const [sharedDate, setSharedDate] = useState(getTodayDateString());
  const [sharedMemberName, setSharedMemberName] = useState(displayName);
  const [sharedSaving, setSharedSaving] = useState(false);
  const [sharedActionMsg, setSharedActionMsg] = useState<string | null>(null);

  // WhatsApp & Telegram Hub state
  const [msgPrefs, setMsgPrefs] = useState(() => getSavedMessagingPrefs(uid));
  const [msgStatus, setMsgStatus] = useState<MessagingServerStatus>({
    telegramConfigured: false,
    whatsappConfigured: false,
  });
  const [msgFeedback, setMsgFeedback] = useState<string | null>(null);
  const [msgError, setMsgError] = useState<string | null>(null);
  const [copiedRecap, setCopiedRecap] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [syncingTg, setSyncingTg] = useState(false);
  const [tgDrafts, setTgDrafts] = useState<Array<TelegramCashDraft & { selected: boolean }>>([]);
  const [importingTg, setImportingTg] = useState(false);
  const [showTokenGuide, setShowTokenGuide] = useState(false);
  const [copiedVarName, setCopiedVarName] = useState<string | null>(null);

  useEffect(() => {
    setFamilyNameInput(familyName);
  }, [familyName]);

  useEffect(() => {
    setMsgPrefs(getSavedMessagingPrefs(uid));
    let mounted = true;
    void fetchMessagingStatus()
      .then((s) => {
        if (mounted) setMsgStatus(s);
      })
      .catch(() => {
        // ignore status error
      });
    return () => {
      mounted = false;
    };
  }, [uid]);

  // Listen to shared ledger entries in active room
  useEffect(() => {
    if (!activeRoomId || !uid) {
      setSharedEntries([]);
      setSharedLoading(false);
      return;
    }

    setSharedLoading(true);
    setSharedError(null);
    const ledgerQuery = query(
      collection(db, 'familyRooms', activeRoomId, 'ledger'),
      where('memberUids', 'array-contains', uid),
      limit(150),
    );

    const unsubscribe = onSnapshot(
      ledgerQuery,
      (snap) => {
        const items: SharedLedgerEntry[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SharedLedgerEntry, 'id'>),
          }))
          .sort((a, b) => {
            const dateCmp = b.transactionDate.localeCompare(a.transactionDate);
            if (dateCmp !== 0) return dateCmp;
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setSharedEntries(items);
        setSharedLoading(false);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `familyRooms/${activeRoomId}/ledger`,
          );
        } catch (err) {
          setSharedError(
            err instanceof Error ? err.message : 'Gagal memuat Buku Kas Bersama.',
          );
        }
        setSharedLoading(false);
      },
    );

    return unsubscribe;
  }, [activeRoomId, uid]);

  // Keep own shared ledger entries synced when new members join the room
  useEffect(() => {
    if (!activeRoom || !uid || sharedEntries.length === 0) return;
    const targetMembers = [...activeRoom.memberUids].sort().join(',');
    const staleIds = sharedEntries
      .filter((e) => {
        if (e.authorId !== uid) return false;
        const entryMembers = Array.isArray(e.memberUids) ? [...e.memberUids].sort().join(',') : '';
        return entryMembers !== targetMembers;
      })
      .map((e) => e.id);
    if (staleIds.length === 0) return;
    const sig = `${activeRoom.roomId}:${targetMembers}:${staleIds.length}`;
    if (syncedLedgerSigRef.current === sig) return;
    syncedLedgerSigRef.current = sig;
    void syncOwnSharedLedgerMembership(activeRoom.roomId, staleIds).catch(() => {
      // silent background sync
    });
  }, [activeRoom, uid, sharedEntries]);

  const sharedStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const item of sharedEntries) {
      if (item.type === 'income') income += item.amount;
      else expense += item.amount;
    }
    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [sharedEntries]);

  const monthlyRecapText = useMemo(() => {
    const monthTx = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
    const incomeTotal = monthTx
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const expenseTotal = monthTx
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    const catMap = new Map<string, number>();
    for (const t of monthTx) {
      if (t.type !== 'expense') continue;
      catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
    }
    const topCategories = Array.from(catMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const srcTotal = fundingSources.reduce((s, f) => s + f.initialBalance, 0);
    const allTxNet = transactions.reduce(
      (s, t) => s + (t.type === 'income' ? t.amount : -t.amount),
      0,
    );

    return buildMonthlyRecapWaText({
      familyName,
      monthLabel: formatMonthLabel(monthKey),
      incomeTotal,
      expenseTotal,
      totalBalance: srcTotal + allTxNet,
      topCategories,
    });
  }, [transactions, fundingSources, familyName, monthKey]);

  const monthlyRecapWaHref = useMemo(
    () => buildWaShareHref(monthlyRecapText, msgPrefs.defaultWaPhone),
    [monthlyRecapText, msgPrefs.defaultWaPhone],
  );

  async function handleCreateQuickRoom(e: FormEvent) {
    e.preventDefault();
    if (!quickRoomName.trim()) return;
    setRoomBusy(true);
    setRoomMsg(null);
    setSharedError(null);
    try {
      const id = await createFamilyRoom(uid, quickRoomName.trim());
      setQuickRoomName('');
      onSelectChatRoom?.(id);
      setRoomMsg(`Ruang keluarga ${id} berhasil dibuat! Bagikan kode ini ke akun keluarga lain.`);
    } catch (err) {
      setSharedError(err instanceof Error ? err.message : 'Gagal membuat ruang keluarga.');
    } finally {
      setRoomBusy(false);
    }
  }

  async function handleJoinQuickRoom(e: FormEvent) {
    e.preventDefault();
    if (!quickJoinCode.trim()) return;
    setRoomBusy(true);
    setRoomMsg(null);
    setSharedError(null);
    try {
      const id = await joinFamilyRoomByCode(uid, quickJoinCode.trim());
      setQuickJoinCode('');
      onSelectChatRoom?.(id);
      setRoomMsg(`Berhasil bergabung ke ruang keluarga ${id}.`);
    } catch (err) {
      setSharedError(err instanceof Error ? err.message : 'Gagal bergabung ke ruang.');
    } finally {
      setRoomBusy(false);
    }
  }

  function openAddSharedForm() {
    setEditingSharedId(null);
    setSharedType('expense');
    setSharedCategory(EXPENSE_CATEGORIES[0]);
    setSharedAmountInput('');
    setSharedSourceName(fundingSources[0]?.name || 'Kas Bersama');
    setSharedDescription('');
    setSharedDate(getTodayDateString());
    setSharedMemberName(displayName);
    setShowSharedForm(true);
  }

  function openEditSharedForm(entry: SharedLedgerEntry) {
    setEditingSharedId(entry.id);
    setSharedType(entry.type);
    setSharedCategory(entry.category);
    setSharedAmountInput(String(entry.amount));
    setSharedSourceName(entry.fundingSourceName);
    setSharedDescription(entry.description);
    setSharedDate(entry.transactionDate);
    setSharedMemberName(entry.memberName);
    setShowSharedForm(true);
  }

  async function handleSaveSharedEntry(e: FormEvent) {
    e.preventDefault();
    if (!activeRoomId) return;
    const amt = Math.max(1, Number(sharedAmountInput.replace(/[^\d]/g, '') || '0'));
    if (amt <= 0) return;

    const payload: SharedLedgerInput = {
      type: sharedType,
      category: sharedCategory,
      amount: amt,
      fundingSourceName: sharedSourceName.trim() || 'Kas Bersama',
      description: sharedDescription.trim() || sharedCategory,
      transactionDate: sharedDate || getTodayDateString(),
      memberName: sharedMemberName.trim() || displayName,
    };

    setSharedSaving(true);
    setSharedError(null);
    setSharedActionMsg(null);
    try {
      if (editingSharedId) {
        await updateSharedLedgerEntry(activeRoomId, editingSharedId, uid, displayName, payload);
        setSharedActionMsg('Catatan kas bersama berhasil diperbarui.');
      } else {
        await addSharedLedgerEntry(activeRoomId, uid, displayName, payload);
        setSharedActionMsg('Transaksi berhasil dicatat ke Buku Kas Bersama.');
      }
      setShowSharedForm(false);
      setEditingSharedId(null);
    } catch (err) {
      setSharedError(err instanceof Error ? err.message : 'Gagal menyimpan ke Kas Bersama.');
    } finally {
      setSharedSaving(false);
    }
  }

  async function handleCopyPersonalMonthToShared() {
    if (!activeRoomId) return;
    const monthTx = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
    if (monthTx.length === 0) {
      setSharedActionMsg(`Tidak ada transaksi pribadi pada bulan ${formatMonthLabel(monthKey)}.`);
      return;
    }
    setSharedSaving(true);
    setSharedError(null);
    setSharedActionMsg(null);
    try {
      const inputs: SharedLedgerInput[] = monthTx.map((t) => ({
        type: t.type,
        category: t.category,
        amount: t.amount,
        fundingSourceName: t.fundingSourceName || 'Kas Umum',
        description: t.description,
        transactionDate: t.transactionDate,
        memberName: t.memberName || displayName,
      }));
      const count = await addSharedLedgerBatch(activeRoomId, uid, displayName, inputs);
      setSharedActionMsg(
        `Berhasil menyalin ${count} transaksi bulan ${formatMonthLabel(monthKey)} ke Buku Kas Bersama.`,
      );
    } catch (err) {
      setSharedError(err instanceof Error ? err.message : 'Gagal menyalin transaksi.');
    } finally {
      setSharedSaving(false);
    }
  }

  async function handleDeleteShared(entryId: string) {
    if (!activeRoomId) return;
    setSharedError(null);
    try {
      await deleteSharedLedgerEntry(activeRoomId, entryId);
    } catch (err) {
      setSharedError(err instanceof Error ? err.message : 'Gagal menghapus catatan bersama.');
    }
  }

  function handleSaveMessagingPrefsForm(e: FormEvent) {
    e.preventDefault();
    saveMessagingPrefs(uid, msgPrefs);
    setMsgError(null);
    setMsgFeedback('Nomor WhatsApp & Telegram Chat ID berhasil disimpan di perangkat.');
    window.setTimeout(() => setMsgFeedback(null), 3000);
  }

  async function handleCopyMonthlyRecap() {
    try {
      await navigator.clipboard.writeText(monthlyRecapText);
      setCopiedRecap(true);
      window.setTimeout(() => setCopiedRecap(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleSendRecapTelegram() {
    if (!msgPrefs.telegramChatId.trim()) {
      setMsgError('Isi Telegram Chat ID terlebih dahulu.');
      return;
    }
    setSendingMsg(true);
    setMsgError(null);
    setMsgFeedback(null);
    try {
      await sendTelegramMessage(msgPrefs.telegramChatId, monthlyRecapText);
      setMsgFeedback('Rekap keuangan bulanan berhasil dikirim ke Bot Telegram.');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal mengirim ke Telegram.');
    } finally {
      setSendingMsg(false);
    }
  }

  async function handleSendRecapWaCloud() {
    if (!msgPrefs.defaultWaPhone.trim()) {
      setMsgError('Isi Nomor WhatsApp tujuan (mis. 62812...) terlebih dahulu.');
      return;
    }
    setSendingMsg(true);
    setMsgError(null);
    setMsgFeedback(null);
    try {
      await sendWhatsAppCloudMessage(msgPrefs.defaultWaPhone, monthlyRecapText);
      setMsgFeedback('Rekap keuangan berhasil dikirim melalui WhatsApp Cloud API.');
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal mengirim via WA Cloud API.');
    } finally {
      setSendingMsg(false);
    }
  }

  async function handlePullTelegramDrafts() {
    setSyncingTg(true);
    setMsgError(null);
    setMsgFeedback(null);
    try {
      const res = await syncTelegramCashDrafts(msgPrefs.telegramChatId);
      setTgDrafts(res.drafts.map((d) => ({ ...d, selected: true })));
      if (res.drafts.length === 0) {
        setMsgFeedback(
          `Bot memeriksa ${res.totalUpdates} pesan terbaru, belum ada pesan berformat "/catat ..." atau nominal transaksi.`,
        );
      } else {
        setMsgFeedback(
          `Ditemukan ${res.drafts.length} catatan transaksi dari Telegram. Periksa lalu klik Impor.`,
        );
      }
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal menarik pesan dari Telegram.');
    } finally {
      setSyncingTg(false);
    }
  }

  async function handleImportTgDrafts() {
    if (!onImportBatchTransactions) return;
    const chosen = tgDrafts.filter((d) => d.selected && d.amount > 0);
    if (chosen.length === 0) return;

    const defaultSrc = fundingSources[0];
    setImportingTg(true);
    setMsgError(null);
    try {
      const count = await onImportBatchTransactions(
        chosen.map((d) => ({
          type: d.type,
          category: d.category,
          amount: d.amount,
          fundingSourceId: defaultSrc ? defaultSrc.id : '',
          fundingSourceName: defaultSrc ? defaultSrc.name : 'Kas Umum',
          description: d.description,
          transactionDate: d.transactionDate,
          memberName: d.memberName || displayName,
        })),
      );
      setTgDrafts([]);
      setMsgFeedback(`Berhasil mengimpor ${count} transaksi dari Telegram ke Buku Kas!`);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal mengimpor catatan Telegram.');
    } finally {
      setImportingTg(false);
    }
  }

  async function handleSaveFamilyName(e: FormEvent) {
    e.preventDefault();
    if (!familyNameInput.trim()) return;
    setSavingName(true);
    try {
      await onUpdateFamilyName(familyNameInput.trim());
      setNameSavedMsg(true);
      window.setTimeout(() => setNameSavedMsg(false), 2500);
    } finally {
      setSavingName(false);
    }
  }

  function handleAddMember(e: FormEvent) {
    e.preventDefault();
    const cleanName = newMemberName.trim();
    if (!cleanName) return;
    if (collabSettings.members.some((m) => m.name.toLowerCase() === cleanName.toLowerCase())) {
      return;
    }
    const nextMember: FamilyCollabMember = {
      id: `mem-${Date.now()}`,
      name: cleanName.slice(0, 40),
      role: newMemberRole.trim().slice(0, 40) || 'Anggota Keluarga',
      email: newMemberEmail.trim().slice(0, 120),
      addedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateCollabSettings({
      ...collabSettings,
      members: [...collabSettings.members, nextMember],
    });
    setNewMemberName('');
    setNewMemberEmail('');
  }

  function handleDeleteMember(id: string) {
    if (collabSettings.members.length <= 1) return;
    onUpdateCollabSettings({
      ...collabSettings,
      members: collabSettings.members.filter((m) => m.id !== id),
    });
  }

  async function handleCopyUidOrCode(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleExportPackage() {
    const pkg: FamilyExportPackage = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      familyName,
      sourceUid: uid,
      fundingSources: fundingSources.map((s) => ({
        name: s.name,
        accountType: s.accountType,
        initialBalance: s.initialBalance,
      })),
      transactions: transactions.map((t) => ({
        type: t.type,
        category: t.category,
        amount: t.amount,
        fundingSourceName: t.fundingSourceName,
        description: t.description,
        transactionDate: t.transactionDate,
        memberName: t.memberName,
      })),
      budgets: budgets.map((b) => ({
        category: b.category,
        monthlyLimit: b.monthlyLimit,
      })),
      reminders: reminders.map((r) => ({
        title: r.title,
        category: r.category,
        amount: r.amount,
        dueDay: r.dueDay,
        remindDaysBefore: r.remindDaysBefore,
        fundingSourceName: r.fundingSourceName,
        isActive: r.isActive,
        lastPaidMonth: r.lastPaidMonth,
      })),
      goals,
      transfers,
      shoppingItems,
      debts,
      assets,
    };

    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `paket-kas-keluarga-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSyncStatus('Paket cadangan & sinkronisasi keluarga (.json) berhasil diunduh.');
  }

  async function handleImportPackageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncError(null);
    setSyncStatus(null);

    if (file.size > 5 * 1024 * 1024) {
      setSyncError('Ukuran file paket cadangan maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    setImportingPkg(true);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FamilyExportPackage;
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.transactions)) {
        throw new Error('Format file paket keluarga tidak valid.');
      }
      if (parsed.transactions.length > 500) {
        throw new Error('Jumlah transaksi dalam 1 file paket dibatasi maksimal 500 catatan.');
      }
      if (Array.isArray(parsed.fundingSources) && parsed.fundingSources.length > 50) {
        throw new Error('Jumlah sumber dana dalam 1 file paket dibatasi maksimal 50 rekening.');
      }
      await onImportFamilyPackage(parsed);
      setSyncStatus(
        `Berhasil mengimpor ${parsed.fundingSources?.length || 0} sumber dana, ${parsed.transactions.length} transaksi, dan ${parsed.goals?.length || 0} target tabungan.`,
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Gagal membaca file paket keluarga.',
      );
    } finally {
      setImportingPkg(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      {cloudSyncNeedsRulesDeploy && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-ink leading-relaxed">
          <strong>Sinkronisasi Cloud Lanjutan Siap:</strong> Transaksi, Sumber Dana, Anggaran, dan Tagihan sudah tersinkron real-time. Modul tambahan (Target Tabungan, Amplop Sinking Fund, Jatah Mingguan, Hutang, Aset, Garansi, Harga Pokok, Obrolan, dan Buku Kas Bersama) saat ini aman tersimpan di perangkat — publikasikan pembaruan <span className="font-mono">firestore.rules</span> di Firebase Console agar seluruh modul ikut tersinkron otomatis lintas perangkat.
        </div>
      )}
      {/* Real-Time Cross-Account Shared Family Ledger */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">
                Buku Kas Bersama Real-Time (Lintas Akun Google)
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Catat pemasukan dan pengeluaran keluarga bersama pasangan atau anggota lain dengan akun Google berbeda secara real-time dalam satu ruang grup.
            </p>
          </div>

          {chatRooms.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeRoomId}
                onChange={(e) => onSelectChatRoom?.(e.target.value)}
                aria-label="Pilih ruang kas bersama"
                className="px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line rounded-lg"
              >
                {chatRooms.map((r) => (
                  <option key={r.roomId} value={r.roomId}>
                    {r.name} ({r.roomId})
                  </option>
                ))}
              </select>
              {activeRoom && (
                <button
                  type="button"
                  onClick={() => handleCopyUidOrCode(activeRoom.roomId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-mono text-ink bg-surface-hover border border-line rounded-lg"
                  title="Salin kode ruang untuk dibagikan"
                >
                  {copiedCode ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{activeRoom.roomId}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {chatRooms.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <form
              onSubmit={handleCreateQuickRoom}
              className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
            >
              <p className="text-xs font-semibold text-ink">Buat Ruang Kas & Obrolan Keluarga Baru</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={quickRoomName}
                  onChange={(e) => setQuickRoomName(e.target.value)}
                  placeholder="Mis. Kas Rumah Tangga Abdillah"
                  className="flex-1 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  disabled={roomBusy}
                  className="px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg shrink-0"
                >
                  Buat Ruang
                </button>
              </div>
            </form>

            <form
              onSubmit={handleJoinQuickRoom}
              className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
            >
              <p className="text-xs font-semibold text-ink">Gabung ke Ruang Anggota Lain</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={quickJoinCode}
                  onChange={(e) => setQuickJoinCode(e.target.value.toUpperCase())}
                  placeholder="Kode Ruang (mis. FAM-8K4M2P9X)"
                  className="flex-1 px-3 py-2 min-h-[40px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  disabled={roomBusy}
                  className="px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg shrink-0"
                >
                  Gabung
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 bg-surface-hover/50 border border-line rounded-xl space-y-0.5">
                <p className="text-xs text-ink-subtle">Pemasukan Bersama</p>
                <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatRupiah(sharedStats.income)}
                </p>
              </div>
              <div className="p-4 bg-surface-hover/50 border border-line rounded-xl space-y-0.5">
                <p className="text-xs text-ink-subtle">Pengeluaran Bersama</p>
                <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {formatRupiah(sharedStats.expense)}
                </p>
              </div>
              <div className="p-4 bg-surface-hover/50 border border-line rounded-xl space-y-0.5">
                <p className="text-xs text-ink-subtle">
                  Saldo Kas Bersama ({activeRoom?.memberUids.length || 1} akun)
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-ink">
                  {formatRupiah(sharedStats.balance)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (showSharedForm ? setShowSharedForm(false) : openAddSharedForm())}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                >
                  {showSharedForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showSharedForm ? 'Tutup Form' : 'Catat ke Kas Bersama'}</span>
                </button>

                <button
                  type="button"
                  disabled={sharedSaving}
                  onClick={handleCopyPersonalMonthToShared}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-brand" />
                  <span>Salin Transaksi {formatMonthLabel(monthKey)} ke Bersama</span>
                </button>
              </div>

              {onOpenLiveChat && (
                <button
                  type="button"
                  onClick={onOpenLiveChat}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Buka Live Chat</span>
                </button>
              )}
            </div>

            {showSharedForm && (
              <form
                onSubmit={handleSaveSharedEntry}
                className="p-4 bg-surface-hover border border-line rounded-xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    {editingSharedId ? 'Ubah Catatan Kas Bersama' : 'Tambah Catatan Kas Bersama'}
                  </p>
                  <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setSharedType('expense');
                        setSharedCategory(EXPENSE_CATEGORIES[0]);
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded ${
                        sharedType === 'expense' ? 'bg-surface text-red-600 shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Keluar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSharedType('income');
                        setSharedCategory(INCOME_CATEGORIES[0]);
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded ${
                        sharedType === 'income' ? 'bg-surface text-emerald-700 shadow-xs' : 'text-ink-muted'
                      }`}
                    >
                      Masuk
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <select
                    value={sharedCategory}
                    onChange={(e) => setSharedCategory(e.target.value)}
                    className="px-3 py-2 min-h-[40px] bg-surface border border-line rounded-lg text-ink"
                  >
                    {(sharedType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={sharedAmountInput}
                    onChange={(e) => setSharedAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Nominal (Rp)"
                    className="px-3 py-2 min-h-[40px] font-mono bg-surface border border-line rounded-lg text-ink"
                  />

                  <input
                    type="date"
                    value={sharedDate}
                    onChange={(e) => setSharedDate(e.target.value)}
                    className="px-3 py-2 min-h-[40px] bg-surface border border-line rounded-lg text-ink"
                  />

                  <input
                    type="text"
                    required
                    value={sharedDescription}
                    onChange={(e) => setSharedDescription(e.target.value)}
                    placeholder="Keterangan belanja / pemasukan"
                    className="sm:col-span-2 px-3 py-2 min-h-[40px] bg-surface border border-line rounded-lg text-ink"
                  />

                  <input
                    type="text"
                    value={sharedSourceName}
                    onChange={(e) => setSharedSourceName(e.target.value)}
                    placeholder="Rekening / Dompet"
                    className="px-3 py-2 min-h-[40px] bg-surface border border-line rounded-lg text-ink"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSharedForm(false);
                      setEditingSharedId(null);
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-ink bg-surface border border-line rounded-lg"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={sharedSaving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
                  >
                    {sharedSaving ? 'Menyimpan...' : 'Simpan ke Bersama'}
                  </button>
                </div>
              </form>
            )}

            {sharedLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-ink-subtle">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memuat Buku Kas Bersama...</span>
              </div>
            ) : sharedEntries.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-line rounded-xl space-y-1">
                <p className="text-sm font-medium text-ink">Buku Kas Bersama Masih Kosong</p>
                <p className="text-xs text-ink-subtle">
                  Mulai catat transaksi di sini atau salin transaksi bulan ini agar pasangan/anggota ruang langsung melihatnya.
                </p>
              </div>
            ) : (
              <div className="border border-line rounded-xl divide-y divide-line-subtle max-h-80 overflow-y-auto">
                {sharedEntries.map((entry) => {
                  const isMine = entry.authorId === uid;
                  const isRoomOwner = activeRoom?.ownerId === uid;
                  return (
                    <div
                      key={entry.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-ink truncate">
                          {entry.description}{' '}
                          <span className="font-normal text-ink-subtle">({entry.category})</span>
                        </p>
                        <p className="text-ink-subtle truncate">
                          {formatShortDate(entry.transactionDate)} · {entry.fundingSourceName} ·{' '}
                          Oleh <span className="text-ink font-medium">{entry.authorName}</span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            entry.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {entry.type === 'income' ? '+' : '-'}
                          {formatRupiah(entry.amount)}
                        </span>

                        {isMine && (
                          <button
                            type="button"
                            onClick={() => openEditSharedForm(entry)}
                            className="p-1.5 text-ink-subtle hover:text-ink rounded"
                            aria-label={`Ubah ${entry.description}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(isMine || isRoomOwner) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteShared(entry.id)}
                            className="p-1.5 text-ink-subtle hover:text-red-600 rounded"
                            aria-label={`Hapus ${entry.description}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {roomMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{roomMsg}</p>
        )}
        {sharedActionMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {sharedActionMsg}
          </p>
        )}
        {sharedError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {sharedError}
          </p>
        )}
      </section>

      {/* WhatsApp, Telegram Bot & Marketplace Connector Hub */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MessageSquareShare className="w-5 h-5 text-emerald-600 shrink-0" />
              <h3 className="text-base font-semibold text-ink">
                Hub WhatsApp, Bot Telegram & Impor Marketplace
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Bagikan rekap keuangan ke WhatsApp pasangan dalam 1 klik, atau hubungkan Bot Telegram untuk mencatat pengeluaran langsung lewat chat <code className="font-mono text-brand-ink">/catat</code>.
            </p>
          </div>

          {onOpenMarketplaceImport && (
            <button
              type="button"
              onClick={onOpenMarketplaceImport}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg shrink-0"
            >
              <ScanLine className="w-4 h-4" />
              <span>Impor / Scan Pesanan Shopee & Tokped</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSaveMessagingPrefsForm} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label className="block text-xs font-medium text-ink-muted">
              Nomor WhatsApp Pasangan / Grup Tujuan
            </label>
            <input
              type="text"
              value={msgPrefs.defaultWaPhone}
              onChange={(e) => setMsgPrefs((p) => ({ ...p, defaultWaPhone: e.target.value }))}
              placeholder="Mis. 081234567890 atau 6281234567890"
              className="w-full px-3 py-2.5 min-h-[42px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
            />
          </div>

          <div className="md:col-span-5 space-y-1">
            <label className="block text-xs font-medium text-ink-muted">
              Telegram Chat ID (Opsional · Cek via @userinfobot)
            </label>
            <input
              type="text"
              value={msgPrefs.telegramChatId}
              onChange={(e) => setMsgPrefs((p) => ({ ...p, telegramChatId: e.target.value }))}
              placeholder="Mis. 123456789 atau -100123456789"
              className="w-full px-3 py-2.5 min-h-[42px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full px-4 py-2.5 min-h-[42px] text-xs font-semibold text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg"
            >
              Simpan Tujuan
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={monthlyRecapWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
          >
            <MessageSquareShare className="w-4 h-4" />
            <span>Kirim Rekap {formatMonthLabel(monthKey)} ke WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopyMonthlyRecap}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg"
          >
            {copiedRecap ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedRecap ? 'Rekap Tersalin' : 'Salin Teks Rekap'}</span>
          </button>

          {msgStatus.telegramConfigured && (
            <>
              <button
                type="button"
                disabled={sendingMsg || !msgPrefs.telegramChatId}
                onClick={handleSendRecapTelegram}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Rekap ke Telegram</span>
              </button>

              <button
                type="button"
                disabled={syncingTg}
                onClick={handlePullTelegramDrafts}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingTg ? 'animate-spin' : ''}`} />
                <span>{syncingTg ? 'Membaca Telegram...' : 'Tarik Chat /catat Telegram'}</span>
              </button>
            </>
          )}

          {msgStatus.whatsappConfigured && msgPrefs.defaultWaPhone && (
            <button
              type="button"
              disabled={sendingMsg}
              onClick={handleSendRecapWaCloud}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim via WA Cloud API</span>
            </button>
          )}
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-subtle">
            <span>
              Status Integrasi Server: Bot Telegram ({msgStatus.telegramConfigured ? 'Aktif' : 'Belum diset'}) · WhatsApp Cloud API ({msgStatus.whatsappConfigured ? 'Aktif' : 'Belum diset'}).
            </span>
            <button
              type="button"
              onClick={() => setShowTokenGuide((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-ink hover:underline"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{showTokenGuide ? 'Tutup Panduan Token' : 'Cara Pasang Token (Jika Sudah Ada)'}</span>
            </button>
          </div>

          {showTokenGuide && (
            <div className="p-4 bg-surface-hover border border-line rounded-xl space-y-3 text-xs text-ink-muted">
              <p className="font-semibold text-ink">
                Keamanan Token Server (Settings &gt; Secrets)
              </p>
              <p className="leading-relaxed">
                Demi keamanan akun, token bot rahasia tidak disimpan di browser dan hanya dimasukkan lewat panel <strong className="text-ink">Settings &gt; Secrets</strong> pada server aplikasi. Fitur <strong className="text-ink">Kirim ke WhatsApp 1-klik</strong> tetap aktif sepenuhnya tanpa perlu token apa pun.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {[
                  {
                    name: 'TELEGRAM_BOT_TOKEN',
                    hint: 'Buat bot gratis lewat @BotFather (/newbot) di Telegram.',
                    active: msgStatus.telegramConfigured,
                  },
                  {
                    name: 'WHATSAPP_CLOUD_TOKEN',
                    hint: 'Token akses dari Meta for Developers > WhatsApp API.',
                    active: msgStatus.whatsappConfigured,
                  },
                  {
                    name: 'WHATSAPP_PHONE_NUMBER_ID',
                    hint: 'ID nomor pengirim WhatsApp Business dari dashboard Meta.',
                    active: msgStatus.whatsappConfigured,
                  },
                ].map((v) => (
                  <div
                    key={v.name}
                    className="p-3 bg-surface border border-line rounded-lg space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono text-[11px] font-semibold text-ink truncate">
                        {v.name}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(v.name);
                            setCopiedVarName(v.name);
                            window.setTimeout(() => setCopiedVarName(null), 1800);
                          } catch {
                            // ignore
                          }
                        }}
                        className="p-1 text-ink-subtle hover:text-ink rounded shrink-0"
                        title={`Salin nama variabel ${v.name}`}
                      >
                        {copiedVarName === v.name ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-ink-subtle leading-snug">{v.hint}</p>
                    <p className="text-[11px] font-medium text-ink">
                      Status: {v.active ? 'Terpasang di server' : 'Opsional (belum diisi)'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {tgDrafts.length > 0 && (
          <div className="border border-brand/30 bg-brand-soft/20 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">
                Draf Transaksi dari Bot Telegram ({tgDrafts.length} pesan)
              </p>
              <button
                type="button"
                disabled={importingTg || tgDrafts.every((d) => !d.selected)}
                onClick={handleImportTgDrafts}
                className="px-3.5 py-2 min-h-[36px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50"
              >
                {importingTg ? 'Mengimpor...' : 'Impor Pilihan ke Buku Kas'}
              </button>
            </div>
            <div className="divide-y divide-line-subtle bg-surface border border-line rounded-lg overflow-hidden">
              {tgDrafts.map((d) => (
                <label
                  key={d.updateId}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-surface-hover"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={d.selected}
                      onChange={() =>
                        setTgDrafts((prev) =>
                          prev.map((x) =>
                            x.updateId === d.updateId ? { ...x, selected: !x.selected } : x,
                          ),
                        )
                      }
                      className="w-4 h-4 accent-brand shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">
                        {d.description} ({d.category})
                      </p>
                      <p className="text-ink-subtle truncate">
                        {d.transactionDate} · Dari {d.senderName}: "{d.rawText}"
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-ink shrink-0">
                    {formatRupiah(d.amount)}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {msgFeedback && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
            {msgFeedback}
          </p>
        )}
        {msgError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
            {msgError}
          </p>
        )}
      </section>

      {/* Family Identity & Multi-Account Overview */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-brand shrink-0" />
              <h2 className="text-base font-semibold text-ink">
                Identitas Keluarga & Daftar Pencatat
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted">
              Kelola nama keluarga dan daftar anggota pencatat transaksi agar pilihan anggota tersedia saat mencatat kas.
            </p>
          </div>
          <div className="text-xs font-mono text-ink-subtle">
            Akun aktif: <span className="text-ink font-medium">{userEmail}</span>
          </div>
        </div>

        <form onSubmit={handleSaveFamilyName} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor="collab-family-name" className="block text-xs font-medium text-ink-muted">
              Nama Keluarga / Grup Kas
            </label>
            <input
              id="collab-family-name"
              type="text"
              value={familyNameInput}
              onChange={(e) => setFamilyNameInput(e.target.value)}
              maxLength={80}
              className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg"
            />
          </div>
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-medium text-ink-muted">Kode Keluarga Anda</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={collabSettings.familyCode}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono text-ink bg-surface-hover border border-line rounded-lg"
              />
              <button
                type="button"
                onClick={() => handleCopyUidOrCode(collabSettings.familyCode)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-line rounded-lg bg-surface hover:bg-surface-hover text-ink-muted"
                aria-label="Salin kode keluarga"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={savingName}
              className="w-full px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              {savingName ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </div>
        </form>
        {nameSavedMsg && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Nama keluarga berhasil diperbarui.
          </p>
        )}
      </section>

      {/* Family Members Manager */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-line-subtle pb-3">
          <h3 className="text-base font-semibold text-ink">Daftar Anggota Pencatat</h3>
          <p className="text-xs text-ink-subtle mt-0.5">
            Anggota yang ditambahkan di sini otomatis muncul pada pilihan "Dicatat oleh / Untuk" saat mencatat transaksi.
          </p>
        </div>

        <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            placeholder="Nama anggota (mis. Kakak / Adik)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <input
            type="text"
            value={newMemberRole}
            onChange={(e) => setNewMemberRole(e.target.value)}
            placeholder="Peran (mis. Anak, Bendahara)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <input
            type="email"
            value={newMemberEmail}
            onChange={(e) => setNewMemberEmail(e.target.value)}
            placeholder="Email Google anggota (opsional)"
            className="px-3 py-2.5 min-h-[42px] text-xs text-ink bg-surface border border-line rounded-lg"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Anggota</span>
          </button>
        </form>

        <div className="divide-y divide-line-subtle">
          {collabSettings.members.map((m) => (
            <div key={m.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink truncate">{m.name}</p>
                <p className="text-xs text-ink-subtle truncate">
                  {m.role}
                  {m.email ? ` · ${m.email}` : ''}
                </p>
              </div>
              {collabSettings.members.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteMember(m.id)}
                  className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg shrink-0"
                  aria-label={`Hapus anggota ${m.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Account Sync Package + Cloud Guide */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-semibold text-ink">
            Sinkronisasi Paket Data Keluarga (.JSON)
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            Bagikan seluruh catatan (sumber dana, transaksi, anggaran, pengingat, dan target tabungan) ke akun Google anggota keluarga lain atau buat cadangan penuh kapan saja.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportPackage}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor Paket Keluarga</span>
            </button>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg cursor-pointer">
              <Upload className="w-4 h-4 text-brand" />
              <span>{importingPkg ? 'Mengimpor...' : 'Impor Paket dari Anggota'}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportPackageFile}
                disabled={importingPkg}
                className="hidden"
              />
            </label>
          </div>

          {syncStatus && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
              {syncStatus}
            </p>
          )}
          {syncError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {syncError}
            </p>
          )}
        </div>

        <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-3">
          <h3 className="text-base font-semibold text-ink">
            Dua Cara Kolaborasi Real-Time Antar Akun
          </h3>
          <ol className="space-y-2 text-xs text-ink-muted leading-relaxed">
            <li>
              <strong className="text-ink">1. Buku Kas Bersama Lintas Akun (di atas):</strong> Buat atau gabung ke ruang grup menggunakan kode <code className="font-mono">FAM-...</code> agar beberapa akun Google berbeda dapat mencatat ke satu Buku Kas Bersama secara real-time.
            </li>
            <li>
              <strong className="text-ink">2. Ekspor Paket Keluarga (.JSON) / Google Sheets:</strong> Cadangkan atau pindahkan seluruh pos anggaran, target tabungan, dan riwayat mutasi antar akun Google secara instan.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
