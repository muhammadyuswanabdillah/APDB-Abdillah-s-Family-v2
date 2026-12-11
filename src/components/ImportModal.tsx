import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  autoDetectColumns,
  buildDraftsFromCsv,
  CsvColumnMapping,
  CsvImportPreset,
  ImportedTransactionDraft,
  ParsedCsvData,
  parseCsvText,
} from '../lib/csvImporter';
import {
  EXPENSE_CATEGORIES,
  formatRupiah,
  getTodayDateString,
  INCOME_CATEGORIES,
} from '../lib/constants';
import { getSavedImportRules, saveImportRules } from '../lib/importRulesStorage';
import {
  DEFAULT_SUBCATEGORIES_BY_CATEGORY,
  normalizeTagLabel,
  registerUsedTags,
} from '../lib/subCategoriesStorage';
import { TransactionInput } from '../lib/firestoreService';
import { FundingSource, SmartImportRule, TransactionType } from '../types/finance';

interface ImportModalProps {
  open: boolean;
  initialTab?: 'csv' | 'marketplace';
  fundingSources: FundingSource[];
  memberOptions: string[];
  onImportBatch: (items: TransactionInput[]) => Promise<number>;
  onAutoCheckShoppingItems?: (itemNames: string[]) => number;
  onClose: () => void;
}

interface ParsedMarketplaceDraft {
  type: TransactionType;
  marketplace: string;
  merchant: string;
  category: string;
  subCategory: string;
  tags: string[];
  amount: number;
  transactionDate: string;
  description: string;
  items: string[];
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function extractPrimaryKeyword(desc: string): string {
  const words = desc
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^(pembayaran|transaksi|transfer|ke|dari|via|rp|idr)$/.test(w));
  return words[0] || desc.trim().slice(0, 20).toLowerCase();
}

const PRESET_LABELS: Array<{ id: CsvImportPreset; label: string }> = [
  { id: 'auto', label: 'Deteksi Otomatis' },
  { id: 'bank_indonesia', label: 'Mutasi Bank (BCA/Mandiri/BRI/BNI)' },
  { id: 'ewallet_id', label: 'E-Wallet (GoPay/OVO/DANA)' },
  { id: 'marketplace_expense', label: 'Belanja Marketplace (Shopee/Tokped)' },
  { id: 'marketplace_income', label: 'Pencairan Seller Toko (Omzet)' },
];

export function ImportModal({
  open,
  initialTab = 'csv',
  fundingSources,
  memberOptions,
  onImportBatch,
  onAutoCheckShoppingItems,
  onClose,
}: ImportModalProps) {
  const [activeMode, setActiveMode] = useState<'csv' | 'marketplace'>(initialTab);
  const ruleUid = auth.currentUser?.uid || 'guest';

  // Smart Import Rules states
  const [importRules, setImportRules] = useState<SmartImportRule[]>([]);
  const [showRulesPanel, setShowRulesPanel] = useState(false);
  const [ruleKeyword, setRuleKeyword] = useState('');
  const [ruleMatchMode, setRuleMatchMode] = useState<'contains' | 'startsWith'>('contains');
  const [ruleType, setRuleType] = useState<TransactionType>('expense');
  const [ruleCategory, setRuleCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [ruleSubCategory, setRuleSubCategory] = useState('');
  const [ruleTagsText, setRuleTagsText] = useState('');

  useEffect(() => {
    if (open) {
      setActiveMode(initialTab);
      setImportRules(getSavedImportRules(ruleUid));
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [open, initialTab, ruleUid]);

  // CSV states
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedCsvData | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [sourcePresetMode, setSourcePresetMode] = useState<CsvImportPreset>('auto');
  const [drafts, setDrafts] = useState<ImportedTransactionDraft[]>([]);
  const [targetSourceId, setTargetSourceId] = useState('');
  const [defaultMember, setDefaultMember] = useState('Bersama');
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Marketplace order text / screenshot states
  const [orderRawText, setOrderRawText] = useState('');
  const [orderParsing, setOrderParsing] = useState(false);
  const [orderDraft, setOrderDraft] = useState<ParsedMarketplaceDraft | null>(null);
  const [autoCheckWishlist, setAutoCheckWishlist] = useState(true);

  const selectedCount = useMemo(() => drafts.filter((d) => d.selected).length, [drafts]);
  const selectedTotal = useMemo(
    () => drafts.filter((d) => d.selected).reduce((s, d) => s + d.amount, 0),
    [drafts],
  );
  const matchedRuleCount = useMemo(
    () => drafts.filter((d) => Boolean(d.matchedRuleKeyword)).length,
    [drafts],
  );

  function rebuildDrafts(
    csvData: ParsedCsvData,
    colMap: CsvColumnMapping,
    mode: CsvImportPreset,
    rulesToUse: SmartImportRule[] = importRules,
  ) {
    const nextDrafts = buildDraftsFromCsv(csvData, colMap, mode, rulesToUse);
    setDrafts(nextDrafts);
    if (nextDrafts.length === 0) {
      setErrorMsg(
        'Belum ada baris nominal yang terbaca. Coba sesuaikan pemetaan kolom di bawah.',
      );
    } else {
      setErrorMsg(null);
    }
  }

  function persistAndApplyRules(nextRules: SmartImportRule[]) {
    setImportRules(nextRules);
    saveImportRules(ruleUid, nextRules);
    if (parsed && mapping) {
      rebuildDrafts(parsed, mapping, sourcePresetMode, nextRules);
    }
  }

  function handleAddSmartRule() {
    const cleanKw = ruleKeyword.trim().slice(0, 60);
    if (!cleanKw) return;
    const parsedTags = ruleTagsText
      .split(/[,\s]+/)
      .map(normalizeTagLabel)
      .filter(Boolean)
      .slice(0, 8);
    const nextRule: SmartImportRule = {
      id: `rule-${Date.now()}`,
      keyword: cleanKw,
      matchMode: ruleMatchMode,
      type: ruleType,
      category: ruleCategory,
      subCategory: ruleSubCategory.trim().slice(0, 60),
      tags: parsedTags,
      isActive: true,
    };
    const nextRules = [nextRule, ...importRules];
    persistAndApplyRules(nextRules);
    setRuleKeyword('');
    setRuleSubCategory('');
    setRuleTagsText('');
    setSuccessMsg(`Aturan impor untuk kata kunci "${cleanKw}" berhasil disimpan.`);
  }

  function handleToggleRuleActive(id: string) {
    const nextRules = importRules.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r));
    persistAndApplyRules(nextRules);
  }

  function handleDeleteRule(id: string) {
    const nextRules = importRules.filter((r) => r.id !== id);
    persistAndApplyRules(nextRules);
  }

  function handleSaveRowAsRule(row: ImportedTransactionDraft) {
    const kw = extractPrimaryKeyword(row.description);
    if (!kw) return;
    const exists = importRules.some(
      (r) => r.keyword.toLowerCase() === kw.toLowerCase() && r.type === row.type,
    );
    const nextRule: SmartImportRule = {
      id: `rule-${Date.now()}`,
      keyword: kw,
      matchMode: 'contains',
      type: row.type,
      category: row.category,
      subCategory: row.subCategory.trim().slice(0, 60),
      tags: row.tags.slice(0, 8),
      isActive: true,
    };
    const nextRules = exists
      ? importRules.map((r) =>
          r.keyword.toLowerCase() === kw.toLowerCase() && r.type === row.type ? nextRule : r,
        )
      : [nextRule, ...importRules];
    persistAndApplyRules(nextRules);
    setShowRulesPanel(true);
    setSuccessMsg(
      `Aturan disimpan: kata kunci "${kw}" otomatis masuk ke ${row.category}${
        row.subCategory ? ` (${row.subCategory})` : ''
      }.`,
    );
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const csvData = parseCsvText(text);
      if (csvData.headers.length === 0 || csvData.rows.length === 0) {
        setParsed(null);
        setDrafts([]);
        setErrorMsg('File CSV kosong atau format kolom tidak terbaca.');
        return;
      }
      const detected = autoDetectColumns(csvData.headers, sourcePresetMode);
      setParsed(csvData);
      setMapping(detected);
      if (!targetSourceId && fundingSources[0]) {
        setTargetSourceId(fundingSources[0].id);
      }
      rebuildDrafts(csvData, detected, sourcePresetMode, importRules);
    } catch {
      setErrorMsg('Gagal membaca file CSV. Pastikan file berformat .csv atau .tsv UTF-8.');
    } finally {
      e.target.value = '';
    }
  }

  function handleMappingChange(field: keyof CsvColumnMapping, val: number) {
    if (!parsed || !mapping) return;
    const nextMap = { ...mapping, [field]: val };
    setMapping(nextMap);
    rebuildDrafts(parsed, nextMap, sourcePresetMode, importRules);
  }

  function handleModeChange(mode: CsvImportPreset) {
    setSourcePresetMode(mode);
    if (parsed) {
      const nextMap = autoDetectColumns(parsed.headers, mode);
      setMapping(nextMap);
      rebuildDrafts(parsed, nextMap, mode, importRules);
    }
  }

  function toggleRow(id: string) {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, selected: !d.selected } : d)),
    );
  }

  function updateRow(id: string, patch: Partial<ImportedTransactionDraft>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  async function handleConfirmImport() {
    const chosen = drafts.filter((d) => d.selected && d.amount > 0);
    if (chosen.length === 0) {
      setErrorMsg('Pilih minimal 1 baris transaksi untuk diimpor.');
      return;
    }

    const srcObj = fundingSources.find((s) => s.id === targetSourceId);
    const srcId = srcObj ? srcObj.id : '';
    const srcName = srcObj ? srcObj.name : 'Kas Umum';

    setImporting(true);
    setErrorMsg(null);
    try {
      const allUsedTags = chosen.flatMap((d) => d.tags || []);
      if (allUsedTags.length > 0) registerUsedTags(ruleUid, allUsedTags);

      const payload: TransactionInput[] = chosen.map((d) => ({
        type: d.type,
        category: d.category,
        subCategory: d.subCategory || '',
        tags: d.tags || [],
        amount: d.amount,
        fundingSourceId: srcId,
        fundingSourceName: srcName,
        description: d.description,
        transactionDate: d.transactionDate,
        memberName: d.memberName || defaultMember || 'Bersama',
      }));
      const count = await onImportBatch(payload);
      setSuccessMsg(`Berhasil mengimpor ${count} transaksi ke Buku Kas.`);
      window.setTimeout(() => {
        setParsed(null);
        setDrafts([]);
        setFileName('');
        setSuccessMsg(null);
        onClose();
      }, 1100);
    } catch {
      setErrorMsg('Gagal menyimpan data impor ke Firestore. Silakan coba lagi.');
    } finally {
      setImporting(false);
    }
  }

  async function handleParseOrderText() {
    if (!orderRawText.trim()) return;
    setOrderParsing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi login tidak valid.');
      const res = await fetch('/api/parse-marketplace', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          rawText: orderRawText.trim(),
          todayDate: getTodayDateString(),
        }),
      });
      const json = (await res.json()) as Partial<ParsedMarketplaceDraft> & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menganalisis teks pesanan.');
      }
      if (!targetSourceId && fundingSources[0]) {
        setTargetSourceId(fundingSources[0].id);
      }
      setOrderDraft({
        type: json.type === 'income' ? 'income' : 'expense',
        marketplace: json.marketplace || 'Marketplace',
        merchant: json.merchant || '',
        category: json.category || EXPENSE_CATEGORIES[0],
        subCategory: '',
        tags: ['marketplace'],
        amount: Number(json.amount) || 0,
        transactionDate: json.transactionDate || getTodayDateString(),
        description: json.description || 'Belanja Marketplace',
        items: Array.isArray(json.items) ? json.items : [],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca teks pesanan.');
    } finally {
      setOrderParsing(false);
    }
  }

  async function handleOrderScreenshot(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOrderParsing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const dataUrl = await readFileAsBase64(file);
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Sesi login tidak valid.');
      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
        }),
      });
      const json = (await res.json()) as {
        type?: TransactionType;
        category?: string;
        subCategory?: string;
        tags?: string[];
        amount?: number;
        transactionDate?: string;
        merchant?: string;
        description?: string;
        items?: Array<{ name?: string }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal memindai screenshot pesanan.');
      }
      if (!targetSourceId && fundingSources[0]) {
        setTargetSourceId(fundingSources[0].id);
      }
      const extractedItems = Array.isArray(json.items)
        ? json.items.map((i) => String(i.name || '').trim()).filter(Boolean)
        : [];
      setOrderDraft({
        type: json.type === 'income' ? 'income' : 'expense',
        marketplace: json.merchant || 'Marketplace',
        merchant: json.merchant || '',
        category: json.category || EXPENSE_CATEGORIES[0],
        subCategory: json.subCategory || '',
        tags: Array.isArray(json.tags) ? json.tags : ['marketplace'],
        amount: Number(json.amount) || 0,
        transactionDate: json.transactionDate || getTodayDateString(),
        description: json.description || 'Belanja Marketplace',
        items: extractedItems.length > 0 ? extractedItems : json.description ? [json.description] : [],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memindai screenshot.');
    } finally {
      setOrderParsing(false);
      e.target.value = '';
    }
  }

  async function handleSaveParsedOrder() {
    if (!orderDraft || orderDraft.amount <= 0) {
      setErrorMsg('Pastikan nominal transaksi lebih dari Rp 0.');
      return;
    }
    const srcObj = fundingSources.find((s) => s.id === targetSourceId);
    setImporting(true);
    setErrorMsg(null);
    try {
      if (orderDraft.tags.length > 0) registerUsedTags(ruleUid, orderDraft.tags);
      await onImportBatch([
        {
          type: orderDraft.type,
          category: orderDraft.category,
          subCategory: orderDraft.subCategory || '',
          tags: orderDraft.tags || [],
          amount: orderDraft.amount,
          fundingSourceId: srcObj ? srcObj.id : '',
          fundingSourceName: srcObj ? srcObj.name : 'Kas Umum',
          description: orderDraft.description.slice(0, 150),
          transactionDate: orderDraft.transactionDate,
          memberName: defaultMember || 'Bersama',
        },
      ]);
      let checkedWishlistCount = 0;
      if (autoCheckWishlist && onAutoCheckShoppingItems && orderDraft.items.length > 0) {
        checkedWishlistCount = onAutoCheckShoppingItems(orderDraft.items);
      }
      setSuccessMsg(
        checkedWishlistCount > 0
          ? `Pesanan tersimpan & ${checkedWishlistCount} item wishlist otomatis ditandai selesai.`
          : 'Pesanan marketplace berhasil disimpan ke Buku Kas.',
      );
      window.setTimeout(() => {
        setOrderDraft(null);
        setOrderRawText('');
        setSuccessMsg(null);
        onClose();
      }, 1200);
    } catch {
      setErrorMsg('Gagal menyimpan pesanan marketplace ke Buku Kas.');
    } finally {
      setImporting(false);
    }
  }

  const ruleCategoryList = ruleType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const ruleSubCatSuggestions = DEFAULT_SUBCATEGORIES_BY_CATEGORY[ruleCategory] || [];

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
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-4xl w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />

            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-brand shrink-0" />
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    Impor Bank, E-Wallet & Marketplace (Shopee / Tokopedia / TikTok)
                  </h3>
                  <p className="text-xs text-ink-subtle mt-0.5">
                    Unggah CSV dengan aturan kata kunci pintar, atau tempel/scan screenshot pesanan marketplace.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                aria-label="Tutup modal impor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg w-full sm:w-fit overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode('csv');
                    setErrorMsg(null);
                  }}
                  className={`px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeMode === 'csv'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  1. Impor File CSV (Bank & Toko)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMode('marketplace');
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeMode === 'marketplace'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-brand" />
                  <span>2. Tempel / Scan Pesanan Marketplace</span>
                </button>
              </div>

              {activeMode === 'csv' && (
                <button
                  type="button"
                  onClick={() => setShowRulesPanel((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Aturan Impor Pintar ({importRules.filter((r) => r.isActive).length})</span>
                  {showRulesPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>

            {activeMode === 'csv' ? (
              <>
                {showRulesPanel && (
                  <div className="p-4 bg-surface-hover border border-line rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-ink">
                          Aturan Kategorisasi Otomatis Berdasarkan Kata Kunci
                        </p>
                        <p className="text-[11px] text-ink-subtle">
                          Setiap baris CSV yang mengandung kata kunci di bawah otomatis diberi kategori, sub-kategori, dan tag.
                        </p>
                      </div>
                      {parsed && mapping && (
                        <button
                          type="button"
                          onClick={() => rebuildDrafts(parsed, mapping, sourcePresetMode, importRules)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-brand-ink bg-brand-soft rounded-lg hover:opacity-90"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Terapkan Ulang</span>
                        </button>
                      )}
                    </div>

                    {/* Add New Rule Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end pt-1">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Kata Kunci</label>
                        <input
                          type="text"
                          value={ruleKeyword}
                          onChange={(e) => setRuleKeyword(e.target.value)}
                          placeholder="mis. alfamart / pln"
                          maxLength={60}
                          className="w-full px-2.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Cocokkan</label>
                        <select
                          value={ruleMatchMode}
                          onChange={(e) =>
                            setRuleMatchMode(e.target.value === 'startsWith' ? 'startsWith' : 'contains')
                          }
                          className="w-full px-2 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                        >
                          <option value="contains">Mengandung</option>
                          <option value="startsWith">Diawali</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Jenis & Kategori</label>
                        <div className="flex gap-1">
                          <select
                            value={ruleType}
                            onChange={(e) => {
                              const nextType: TransactionType =
                                e.target.value === 'income' ? 'income' : 'expense';
                              setRuleType(nextType);
                              setRuleCategory(
                                nextType === 'income'
                                  ? INCOME_CATEGORIES[0]
                                  : EXPENSE_CATEGORIES[0],
                              );
                            }}
                            className="px-1.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                          >
                            <option value="expense">Keluar</option>
                            <option value="income">Masuk</option>
                          </select>
                          <select
                            value={ruleCategory}
                            onChange={(e) => setRuleCategory(e.target.value)}
                            className="flex-1 min-w-0 px-2 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                          >
                            {ruleCategoryList.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Sub-Kategori</label>
                        <input
                          type="text"
                          list="smart-rule-subcats"
                          value={ruleSubCategory}
                          onChange={(e) => setRuleSubCategory(e.target.value)}
                          placeholder="Opsional..."
                          maxLength={60}
                          className="w-full px-2.5 py-1.5 min-h-[36px] text-xs text-ink bg-surface border border-line rounded-lg"
                        />
                        <datalist id="smart-rule-subcats">
                          {ruleSubCatSuggestions.map((s) => (
                            <option key={s} value={s} />
                          ))}
                        </datalist>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Tag (#tag)</label>
                        <input
                          type="text"
                          value={ruleTagsText}
                          onChange={(e) => setRuleTagsText(e.target.value)}
                          placeholder="mis. rutin, promo"
                          className="w-full px-2.5 py-1.5 min-h-[36px] text-xs font-mono text-ink bg-surface border border-line rounded-lg"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddSmartRule}
                        disabled={!ruleKeyword.trim()}
                        className="inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Aturan</span>
                      </button>
                    </div>

                    {/* Existing Rules List */}
                    <div className="divide-y divide-line-subtle bg-surface border border-line rounded-lg max-h-44 overflow-y-auto">
                      {importRules.length === 0 ? (
                        <p className="p-3 text-xs text-ink-subtle text-center">
                          Belum ada aturan impor. Tambahkan kata kunci di atas.
                        </p>
                      ) : (
                        importRules.map((rule) => (
                          <div
                            key={rule.id}
                            className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                              !rule.isActive ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={rule.isActive}
                                onChange={() => handleToggleRuleActive(rule.id)}
                                className="w-4 h-4 accent-brand shrink-0"
                                aria-label={`Aktifkan aturan ${rule.keyword}`}
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-ink truncate">
                                  <span className="font-mono text-brand-ink">"{rule.keyword}"</span>
                                  {' → '}
                                  {rule.category}
                                  {rule.subCategory ? ` · ${rule.subCategory}` : ''}
                                </p>
                                {rule.tags.length > 0 && (
                                  <p className="text-[11px] font-mono text-ink-subtle truncate">
                                    {rule.tags.map((t) => `#${t}`).join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              className="p-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded"
                              aria-label={`Hapus aturan ${rule.keyword}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-5 space-y-1.5">
                    <label className="block text-xs font-medium text-ink-muted">
                      1. Pilih File CSV / TSV
                    </label>
                    <label className="flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] border border-dashed border-brand/60 bg-brand-soft/40 hover:bg-brand-soft/70 text-brand-ink rounded-lg cursor-pointer text-xs font-semibold transition-colors">
                      <Upload className="w-4 h-4 shrink-0" />
                      <span className="truncate">{fileName || 'Pilih File .CSV / .TSV'}</span>
                      <input
                        type="file"
                        accept=".csv,.tsv,.txt,text/csv"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="md:col-span-4 space-y-1.5">
                    <label htmlFor="import-mode" className="block text-xs font-medium text-ink-muted">
                      2. Preset Format Laporan
                    </label>
                    <select
                      id="import-mode"
                      value={sourcePresetMode}
                      onChange={(e) => handleModeChange(e.target.value as CsvImportPreset)}
                      className="w-full px-3 py-2.5 min-h-[44px] text-xs text-ink border border-line rounded-lg bg-surface"
                    >
                      {PRESET_LABELS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3 space-y-1.5">
                    <label htmlFor="import-source" className="block text-xs font-medium text-ink-muted">
                      3. Sumber Dana Tujuan
                    </label>
                    <select
                      id="import-source"
                      value={targetSourceId}
                      onChange={(e) => setTargetSourceId(e.target.value)}
                      className="w-full px-3 py-2.5 min-h-[44px] text-xs text-ink border border-line rounded-lg bg-surface"
                    >
                      <option value="">Kas Umum</option>
                      {fundingSources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {parsed && mapping && (
                  <div className="p-4 bg-surface-hover border border-line rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">
                        Pemetaan Kolom CSV ({parsed.rows.length} baris ditemukan)
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-ink-subtle">Anggota default:</span>
                        <select
                          value={defaultMember}
                          onChange={(e) => setDefaultMember(e.target.value)}
                          className="px-2 py-1 text-xs text-ink bg-surface border border-line rounded-md"
                          aria-label="Anggota default impor"
                        >
                          {memberOptions.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      {(
                        [
                          ['dateCol', 'Kolom Tanggal'],
                          ['descCol', 'Kolom Keterangan / Produk'],
                          ['amountCol', 'Kolom Nominal'],
                          ['categoryCol', 'Kolom Kategori (Opsional)'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field} className="space-y-1">
                          <label className="block text-[11px] text-ink-subtle">{label}</label>
                          <select
                            value={mapping[field]}
                            onChange={(e) => handleMappingChange(field, Number(e.target.value))}
                            className="w-full px-2.5 py-2 text-xs text-ink bg-surface border border-line rounded-lg"
                          >
                            <option value={-1}>-- Tidak dipakai --</option>
                            {parsed.headers.map((h, i) => (
                              <option key={`${h}-${i}`} value={i}>
                                {h || `Kolom ${i + 1}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {drafts.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink">
                        Pratinjau Transaksi ({selectedCount} dipilih · Total{' '}
                        <span className="font-mono tabular-nums">{formatRupiah(selectedTotal)}</span>
                        {matchedRuleCount > 0 && (
                          <span className="text-brand-ink"> · {matchedRuleCount} cocok aturan pintar</span>
                        )}
                        )
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((prev) => prev.map((d) => ({ ...d, selected: true })))
                          }
                          className="text-brand-ink hover:underline"
                        >
                          Pilih Semua
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDrafts((prev) => prev.map((d) => ({ ...d, selected: false })))
                          }
                          className="text-ink-subtle hover:underline"
                        >
                          Batalkan Semua
                        </button>
                      </div>
                    </div>

                    <div className="border border-line rounded-xl overflow-x-auto max-h-72 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-surface-hover border-b border-line text-ink-subtle">
                          <tr>
                            <th className="py-2 px-3 w-8">Pilih</th>
                            <th className="py-2 px-2">Tanggal</th>
                            <th className="py-2 px-2">Keterangan</th>
                            <th className="py-2 px-2">Jenis</th>
                            <th className="py-2 px-2">Kategori & Sub</th>
                            <th className="py-2 px-3 text-right">Nominal</th>
                            <th className="py-2 px-2 text-right">Aturan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line-subtle">
                          {drafts.slice(0, 120).map((row) => {
                            const catList =
                              row.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                            return (
                              <tr key={row.id} className="hover:bg-surface-hover">
                                <td className="py-2 px-3">
                                  <input
                                    type="checkbox"
                                    checked={row.selected}
                                    onChange={() => toggleRow(row.id)}
                                    className="w-4 h-4 accent-brand"
                                    aria-label={`Pilih ${row.description}`}
                                  />
                                </td>
                                <td className="py-2 px-2 font-mono tabular-nums whitespace-nowrap text-ink-subtle">
                                  {row.transactionDate}
                                </td>
                                <td className="py-2 px-2 min-w-[180px]">
                                  <input
                                    type="text"
                                    value={row.description}
                                    onChange={(e) =>
                                      updateRow(row.id, { description: e.target.value })
                                    }
                                    className="w-full px-2 py-1 text-xs bg-transparent border border-transparent hover:border-line focus:border-brand rounded"
                                  />
                                  {(row.matchedRuleKeyword || row.tags.length > 0) && (
                                    <p className="px-2 text-[11px] text-ink-subtle">
                                      {row.matchedRuleKeyword ? `Cocok: "${row.matchedRuleKeyword}"` : ''}
                                      {row.matchedRuleKeyword && row.tags.length > 0 ? ' · ' : ''}
                                      {row.tags.map((t) => `#${t}`).join(' ')}
                                    </p>
                                  )}
                                </td>
                                <td className="py-2 px-2">
                                  <select
                                    value={row.type}
                                    onChange={(e) => {
                                      const nextType = e.target.value as TransactionType;
                                      const nextCat =
                                        nextType === 'income'
                                          ? INCOME_CATEGORIES[0]
                                          : EXPENSE_CATEGORIES[0];
                                      updateRow(row.id, { type: nextType, category: nextCat });
                                    }}
                                    className="px-2 py-1 text-xs bg-surface border border-line rounded"
                                  >
                                    <option value="expense">Keluar</option>
                                    <option value="income">Masuk</option>
                                  </select>
                                </td>
                                <td className="py-2 px-2 space-y-1">
                                  <select
                                    value={row.category}
                                    onChange={(e) =>
                                      updateRow(row.id, { category: e.target.value })
                                    }
                                    className="w-full px-2 py-1 text-xs bg-surface border border-line rounded"
                                  >
                                    {catList.map((c) => (
                                      <option key={c} value={c}>
                                        {c}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    value={row.subCategory}
                                    onChange={(e) =>
                                      updateRow(row.id, { subCategory: e.target.value })
                                    }
                                    placeholder="Sub-kategori..."
                                    className="w-full px-2 py-0.5 text-[11px] text-ink-muted bg-transparent border border-line-subtle rounded"
                                  />
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                                  {formatRupiah(row.amount)}
                                </td>
                                <td className="py-2 px-2 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveRowAsRule(row)}
                                    title="Simpan pola baris ini jadi Aturan Pintar"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-brand-ink hover:bg-brand-soft rounded"
                                  >
                                    <BookmarkPlus className="w-3 h-3" />
                                    <span>Aturan</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-surface-hover border border-line rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink">
                      Tempel Teks Rincian Pesanan / Chat WA, atau Unggah Screenshot Checkout
                    </p>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg cursor-pointer">
                      {orderParsing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ScanLine className="w-3.5 h-3.5" />
                      )}
                      <span>Scan Screenshot Pesanan</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleOrderScreenshot}
                        disabled={orderParsing}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={orderRawText}
                    onChange={(e) => setOrderRawText(e.target.value)}
                    placeholder="Contoh: Tempel teks email Shopee / Tokopedia / TikTok Shop (mis. Pesanan Shopee #261209 Beras Ramos 5kg + Minyak Goreng Total Pembayaran Rp 148.500 via ShopeePay)"
                    className="w-full px-3 py-2.5 text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/30"
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={orderParsing || !orderRawText.trim()}
                      onClick={handleParseOrderText}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50"
                    >
                      {orderParsing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      <span>{orderParsing ? 'Menganalisis...' : 'Baca Rincian Pesanan'}</span>
                    </button>
                  </div>
                </div>

                {orderDraft && (
                  <div className="p-4 border border-brand/30 bg-brand-soft/20 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-ink">
                        Hasil Pembacaan ({orderDraft.marketplace}
                        {orderDraft.merchant ? ` · ${orderDraft.merchant}` : ''})
                      </p>
                      <span className="font-mono text-sm font-bold tabular-nums text-brand-ink">
                        {formatRupiah(orderDraft.amount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Kategori</label>
                        <select
                          value={orderDraft.category}
                          onChange={(e) =>
                            setOrderDraft((prev) =>
                              prev ? { ...prev, category: e.target.value } : prev,
                            )
                          }
                          className="w-full px-2.5 py-2 text-xs bg-surface border border-line rounded-lg"
                        >
                          {(orderDraft.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(
                            (c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ),
                          )}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Sub-Kategori</label>
                        <input
                          type="text"
                          value={orderDraft.subCategory}
                          onChange={(e) =>
                            setOrderDraft((prev) =>
                              prev ? { ...prev, subCategory: e.target.value } : prev,
                            )
                          }
                          placeholder="Opsional..."
                          maxLength={60}
                          className="w-full px-2.5 py-2 text-xs bg-surface border border-line rounded-lg"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Sumber Dana</label>
                        <select
                          value={targetSourceId}
                          onChange={(e) => setTargetSourceId(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs bg-surface border border-line rounded-lg"
                        >
                          <option value="">Kas Umum</option>
                          {fundingSources.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Tanggal</label>
                        <input
                          type="date"
                          value={orderDraft.transactionDate}
                          onChange={(e) =>
                            setOrderDraft((prev) =>
                              prev ? { ...prev, transactionDate: e.target.value } : prev,
                            )
                          }
                          className="w-full px-2.5 py-2 text-xs bg-surface border border-line rounded-lg"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Keterangan</label>
                        <input
                          type="text"
                          value={orderDraft.description}
                          onChange={(e) =>
                            setOrderDraft((prev) =>
                              prev ? { ...prev, description: e.target.value } : prev,
                            )
                          }
                          className="w-full px-2.5 py-2 text-xs bg-surface border border-line rounded-lg"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-ink-subtle">Nominal (Rp)</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={String(orderDraft.amount)}
                          onChange={(e) =>
                            setOrderDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    amount: Number(e.target.value.replace(/[^\d]/g, '') || '0'),
                                  }
                                : prev,
                            )
                          }
                          className="w-full px-2.5 py-2 font-mono text-xs bg-surface border border-line rounded-lg"
                        />
                      </div>
                    </div>

                    {orderDraft.items.length > 0 && onAutoCheckShoppingItems && (
                      <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={autoCheckWishlist}
                          onChange={(e) => setAutoCheckWishlist(e.target.checked)}
                          className="w-4 h-4 accent-brand rounded"
                        />
                        <span>
                          Cocokkan & centang otomatis barang di Belanja & Wishlist ({orderDraft.items.join(', ')})
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <div
                className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-3 text-xs font-medium"
                role="status"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3 border-t border-line-subtle">
              <button
                type="button"
                onClick={onClose}
                disabled={importing}
                className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover"
              >
                Batal
              </button>
              {activeMode === 'csv' ? (
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={importing || selectedCount === 0}
                  className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 transition-colors"
                >
                  {importing ? 'Mengimpor...' : `Impor ${selectedCount} Transaksi`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveParsedOrder}
                  disabled={importing || !orderDraft || orderDraft.amount <= 0}
                  className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 transition-colors"
                >
                  {importing ? 'Menyimpan...' : 'Simpan Pesanan ke Buku Kas'}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
