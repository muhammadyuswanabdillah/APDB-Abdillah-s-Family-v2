import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookmarkPlus,
  Loader2,
  Mic,
  Plus,
  ReceiptText,
  ScanLine,
  Sparkles,
  Square,
  Tag,
  Wand2,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  EXPENSE_CATEGORIES,
  FAMILY_MEMBERS,
  formatRupiah,
  getTodayDateString,
  INCOME_CATEGORIES,
  SCHEMA_LIMITS,
} from '../lib/constants';
import {
  BUILTIN_QUICK_TEMPLATES,
  getSavedCustomTemplates,
  QuickTransactionTemplate,
  saveCustomTemplates,
} from '../lib/templatesStorage';
import {
  addCustomSubCategory,
  BUILTIN_QUICK_TAGS,
  CustomSubCategoryMap,
  getCustomSubCategories,
  getSavedCustomTags,
  getSubCategorySuggestions,
  normalizeTagLabel,
  registerUsedTags,
} from '../lib/subCategoriesStorage';
import { FundingSource, TransactionItem, TransactionType } from '../types/finance';
import { TransactionInput } from '../lib/firestoreService';

export interface TransactionPrefill {
  type: TransactionType;
  category: string;
  subCategory?: string;
  tags?: string[];
  amount: number;
  fundingSourceId: string;
  description: string;
  memberName?: string;
  transactionDate?: string;
}

interface TransactionModalProps {
  open: boolean;
  editingTransaction: TransactionItem | null;
  prefillTransaction?: TransactionPrefill | null;
  defaultType?: TransactionType;
  fundingSources: FundingSource[];
  memberOptions?: string[];
  onClose: () => void;
  onSave: (input: TransactionInput) => Promise<void>;
}

interface ScannedLineItem {
  name: string;
  qty?: string;
  price?: number;
}

interface ScanReceiptResponse {
  type?: TransactionType;
  category?: string;
  subCategory?: string;
  tags?: string[];
  amount?: number;
  transactionDate?: string;
  merchant?: string;
  description?: string;
  confidenceNote?: string;
  items?: ScannedLineItem[];
  transcript?: string;
  fundingSourceName?: string;
  memberName?: string;
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function mergeTags(existing: string[], incoming: unknown): string[] {
  if (!Array.isArray(incoming)) return existing;
  const seen = new Set(existing);
  const out = [...existing];
  for (const raw of incoming) {
    if (typeof raw !== 'string') continue;
    const norm = normalizeTagLabel(raw);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
    if (out.length >= 8) break;
  }
  return out;
}

export function TransactionModal({
  open,
  editingTransaction,
  prefillTransaction = null,
  defaultType = 'expense',
  fundingSources,
  memberOptions,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [subCategory, setSubCategory] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [showNewSubCat, setShowNewSubCat] = useState(false);
  const [newSubCatInput, setNewSubCatInput] = useState('');
  const [customSubCatMap, setCustomSubCatMap] = useState<CustomSubCategoryMap>({});
  const [savedCustomTags, setSavedCustomTags] = useState<string[]>([]);

  const [amountInput, setAmountInput] = useState('');
  const [fundingSourceId, setFundingSourceId] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(getTodayDateString());
  const [memberName, setMemberName] = useState<string>('Bersama');
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [scannedItems, setScannedItems] = useState<ScannedLineItem[]>([]);

  const [quickText, setQuickText] = useState('');
  const [parsingText, setParsingText] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceParsing, setVoiceParsing] = useState(false);

  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<QuickTransactionTemplate[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  const liveTranscriptRef = useRef('');
  const recordTimerRef = useRef<number | null>(null);

  const templateUid = auth.currentUser?.uid || 'guest';

  const effectiveMemberOptions = useMemo(() => {
    const base =
      memberOptions && memberOptions.length > 0 ? [...memberOptions] : [...FAMILY_MEMBERS];
    if (memberName && !base.includes(memberName)) {
      base.push(memberName);
    }
    return base;
  }, [memberOptions, memberName]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...BUILTIN_QUICK_TEMPLATES],
    [customTemplates],
  );

  const subCategoryChoices = useMemo(() => {
    const suggestions = getSubCategorySuggestions(category, customSubCatMap, type);
    if (
      subCategory.trim() &&
      !suggestions.some((s) => s.toLowerCase() === subCategory.trim().toLowerCase())
    ) {
      return [subCategory.trim(), ...suggestions];
    }
    return suggestions;
  }, [category, customSubCatMap, type, subCategory]);

  const quickTagChoices = useMemo(() => {
    const merged = [...tags, ...savedCustomTags, ...BUILTIN_QUICK_TAGS];
    return Array.from(new Set(merged.map(normalizeTagLabel).filter(Boolean))).slice(0, 16);
  }, [tags, savedCustomTags]);

  function cleanupAudioCapture() {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore stop error
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
  }

  useEffect(() => {
    if (!open) {
      cleanupAudioCapture();
      return;
    }
    if (editingTransaction) {
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setSubCategory(editingTransaction.subCategory || '');
      setTags(Array.isArray(editingTransaction.tags) ? editingTransaction.tags.slice(0, 8) : []);
      setAmountInput(String(editingTransaction.amount));
      const stillExists = fundingSources.some((s) => s.id === editingTransaction.fundingSourceId);
      setFundingSourceId(stillExists ? editingTransaction.fundingSourceId : '');
      setDescription(editingTransaction.description);
      setTransactionDate(editingTransaction.transactionDate);
      setMemberName(editingTransaction.memberName || 'Bersama');
    } else if (prefillTransaction) {
      setType(prefillTransaction.type);
      setCategory(prefillTransaction.category);
      setSubCategory(prefillTransaction.subCategory || '');
      setTags(Array.isArray(prefillTransaction.tags) ? prefillTransaction.tags.slice(0, 8) : []);
      setAmountInput(String(prefillTransaction.amount));
      const stillExists = fundingSources.some((s) => s.id === prefillTransaction.fundingSourceId);
      setFundingSourceId(
        stillExists ? prefillTransaction.fundingSourceId : fundingSources[0]?.id || '',
      );
      setDescription(prefillTransaction.description);
      setTransactionDate(
        prefillTransaction.transactionDate &&
          SCHEMA_LIMITS.DATE_PATTERN.test(prefillTransaction.transactionDate)
          ? prefillTransaction.transactionDate
          : getTodayDateString(),
      );
      setMemberName(prefillTransaction.memberName || 'Bersama');
    } else {
      const nextType = defaultType;
      setType(nextType);
      setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setSubCategory('');
      setTags([]);
      setAmountInput('');
      setFundingSourceId(fundingSources[0]?.id || '');
      setDescription('');
      setTransactionDate(getTodayDateString());
      setMemberName('Bersama');
    }
    setCustomTemplates(getSavedCustomTemplates(templateUid));
    setCustomSubCatMap(getCustomSubCategories(templateUid));
    setSavedCustomTags(getSavedCustomTags(templateUid));
    setTagInput('');
    setShowNewSubCat(false);
    setNewSubCatInput('');
    setReceiptPreviewUrl(null);
    setScannedItems([]);
    setQuickText('');
    setScanNotice(null);
    setErrorMsg(null);
  }, [open, editingTransaction, prefillTransaction, defaultType, fundingSources, templateUid]);

  useEffect(() => {
    return () => {
      cleanupAudioCapture();
    };
  }, []);

  function handleApplyTemplate(tpl: QuickTransactionTemplate) {
    setType(tpl.type);
    setCategory(tpl.category);
    setSubCategory('');
    setAmountInput(String(tpl.amount));
    setDescription(tpl.description);
    if (effectiveMemberOptions.includes(tpl.memberName)) {
      setMemberName(tpl.memberName);
    }
    setScanNotice(`Template "${tpl.label}" diterapkan.`);
    setErrorMsg(null);
  }

  function handleSaveCurrentAsTemplate() {
    const numericAmount = Number(amountInput.replace(/[^\d]/g, '') || '0');
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Isi nominal terlebih dahulu sebelum menyimpan sebagai template.');
      return;
    }
    const cleanDesc = (description.trim() || category).slice(0, 40);
    const nextItem: QuickTransactionTemplate = {
      id: `tpl-custom-${Date.now()}`,
      label: `${cleanDesc} (${formatRupiah(numericAmount).replace('Rp ', '')})`,
      type,
      category,
      amount: Math.round(numericAmount),
      description: description.trim() || category,
      memberName: memberName || 'Bersama',
    };
    const next = [nextItem, ...customTemplates].slice(0, 12);
    setCustomTemplates(next);
    saveCustomTemplates(templateUid, next);
    setScanNotice(`Tersimpan sebagai template "${cleanDesc}".`);
    setErrorMsg(null);
  }

  function handleDeleteCustomTemplate(id: string) {
    const next = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(next);
    saveCustomTemplates(templateUid, next);
  }

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  function handleTypeSwitch(nextType: TransactionType) {
    setType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category as never)) {
      setCategory(list[0]);
      setSubCategory('');
    }
  }

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    const suggestions = getSubCategorySuggestions(nextCategory, customSubCatMap, type);
    if (subCategory && !suggestions.includes(subCategory)) {
      setSubCategory('');
    }
  }

  function handleAddCustomSubCategory() {
    const clean = newSubCatInput.trim().slice(0, 60);
    if (!clean) return;
    const updated = addCustomSubCategory(templateUid, category, clean);
    setCustomSubCatMap(updated);
    setSubCategory(clean);
    setNewSubCatInput('');
    setShowNewSubCat(false);
  }

  function handleToggleTag(tag: string) {
    const norm = normalizeTagLabel(tag);
    if (!norm) return;
    setTags((prev) => {
      if (prev.includes(norm)) {
        return prev.filter((t) => t !== norm);
      }
      if (prev.length >= 8) {
        setErrorMsg('Maksimal 8 tag per transaksi.');
        return prev;
      }
      return [...prev, norm];
    });
  }

  function handleAddTagInput() {
    const parts = tagInput
      .split(/[,\s]+/)
      .map(normalizeTagLabel)
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => mergeTags(prev, parts));
    setTagInput('');
  }

  function applyParsedPayload(payload: ScanReceiptResponse) {
    const detectedType: TransactionType = payload.type === 'income' ? 'income' : 'expense';
    const allowedCats = detectedType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const detectedCategory =
      payload.category && allowedCats.includes(payload.category as never)
        ? payload.category
        : allowedCats[0];

    setType(detectedType);
    setCategory(detectedCategory);
    if (typeof payload.subCategory === 'string' && payload.subCategory.trim()) {
      setSubCategory(payload.subCategory.trim().slice(0, 60));
    }
    if (Array.isArray(payload.tags) && payload.tags.length > 0) {
      setTags((prev) => mergeTags(prev, payload.tags));
    }
    if (typeof payload.amount === 'number' && payload.amount > 0) {
      setAmountInput(String(Math.round(payload.amount)));
    }
    if (payload.transactionDate && SCHEMA_LIMITS.DATE_PATTERN.test(payload.transactionDate)) {
      setTransactionDate(payload.transactionDate);
    }
    if (payload.fundingSourceName) {
      const matchedSource = fundingSources.find(
        (s) => s.name.toLowerCase() === payload.fundingSourceName!.toLowerCase(),
      );
      if (matchedSource) setFundingSourceId(matchedSource.id);
    }
    if (payload.memberName) {
      const matchedMember = effectiveMemberOptions.find(
        (m) => m.toLowerCase() === payload.memberName!.toLowerCase(),
      );
      if (matchedMember) setMemberName(matchedMember);
    }
    if (payload.description) {
      setDescription(payload.description.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX));
    } else if (payload.merchant) {
      setDescription(payload.merchant.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX));
    }
  }

  async function handleScanReceiptFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setScanNotice(null);

    if (file.size > 7 * 1024 * 1024) {
      setErrorMsg('Ukuran foto struk atau screenshot maksimal 7 MB.');
      e.target.value = '';
      return;
    }

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      e.target.value = '';
      return;
    }

    setScanning(true);
    try {
      const dataUrl = await readFileAsBase64(file);
      setReceiptPreviewUrl(dataUrl);
      setScannedItems([]);

      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: file.type || 'image/jpeg',
        }),
      });

      const payload = (await res.json()) as ScanReceiptResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal memindai struk dengan AI.');
      }

      applyParsedPayload(payload);
      if (Array.isArray(payload.items) && payload.items.length > 0) {
        setScannedItems(payload.items.slice(0, 8));
      }

      setScanNotice(
        payload.confidenceNote ||
          (payload.items && payload.items.length > 0
            ? `Berhasil mengekstrak ${payload.items.length} item belanja dari struk. Periksa kembali lalu simpan.`
            : 'Data struk berhasil dibaca AI. Silakan periksa kembali sebelum menyimpan.'),
      );
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Gagal membaca struk atau screenshot. Coba unggah foto yang lebih jelas.',
      );
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  }

  async function handleSmartTextParse() {
    const cleanText = quickText.trim();
    if (!cleanText) return;
    setErrorMsg(null);
    setScanNotice(null);

    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    setParsingText(true);
    try {
      const res = await fetch('/api/smart-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: cleanText,
          todayDate: getTodayDateString(),
          sourceNames: fundingSources.map((s) => s.name),
          memberNames: effectiveMemberOptions,
        }),
      });
      const payload = (await res.json()) as ScanReceiptResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal mengurai kalimat transaksi.');
      }

      applyParsedPayload(payload);
      setScanNotice('Kalimat berhasil diisi otomatis oleh AI. Periksa kembali lalu simpan.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memahami kalimat. Coba tulis nominal lebih jelas.',
      );
    } finally {
      setParsingText(false);
    }
  }

  async function submitRecordedAudioBlob(blob: Blob, mimeType: string) {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      setErrorMsg('Sesi login tidak ditemukan. Silakan masuk ulang.');
      return;
    }

    setVoiceParsing(true);
    setErrorMsg(null);
    try {
      const audioBase64 = await readFileAsBase64(blob);
      const res = await fetch('/api/voice-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          transcriptHint: liveTranscriptRef.current,
          todayDate: getTodayDateString(),
          sourceNames: fundingSources.map((s) => s.name),
          memberNames: effectiveMemberOptions,
        }),
      });
      const payload = (await res.json()) as ScanReceiptResponse;
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal memproses rekaman suara.');
      }
      applyParsedPayload(payload);
      if (payload.transcript) {
        setQuickText(payload.transcript);
        setScanNotice(`Suara dikenali: "${payload.transcript}"`);
      } else {
        setScanNotice('Rekaman suara berhasil diisi ke formulir. Periksa kembali lalu simpan.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memahami suara. Coba ucapkan lebih dekat ke mikrofon.',
      );
    } finally {
      setVoiceParsing(false);
    }
  }

  async function handleToggleVoiceRecording() {
    if (recording) {
      // Stop active recording; onstop callback submits blob
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
        speechRecRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    setErrorMsg(null);
    setScanNotice(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'Browser atau pratinjau ini belum mendukung perekaman mikrofon langsung. Silakan ketik kalimat transaksi.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      liveTranscriptRef.current = '';

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const tracks = mediaStreamRef.current?.getTracks() || [];
        tracks.forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        const outMime = chosenMime || recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: outMime });
        audioChunksRef.current = [];
        setRecordSeconds(0);

        if (blob.size < 400 && !liveTranscriptRef.current.trim()) {
          setErrorMsg('Rekaman suara terlalu singkat. Tekan mic lalu ucapkan nominal transaksi.');
          return;
        }
        void submitRecordedAudioBlob(blob, outMime);
      };

      // Optional browser speech-to-text hint for resilience
      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechCtor) {
        try {
          const rec = new SpeechCtor();
          rec.lang = 'id-ID';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev) => {
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i += 1) {
              const seg = ev.results[i]?.[0]?.transcript;
              if (seg) parts.push(seg);
            }
            liveTranscriptRef.current = parts.join(' ').trim();
          };
          rec.onerror = () => {
            // fallback gracefully to server audio transcription
          };
          rec.start();
          speechRecRef.current = rec;
        } catch {
          // ignore SpeechRecognition init failure
        }
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);

      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= 20) {
            if (recordTimerRef.current !== null) {
              window.clearInterval(recordTimerRef.current);
              recordTimerRef.current = null;
            }
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
              mediaRecorderRef.current.stop();
            }
            setRecording(false);
          }
          return next;
        });
      }, 1000);
    } catch {
      cleanupAudioCapture();
      setErrorMsg(
        'Izin mikrofon ditolak atau perangkat audio tidak tersedia. Izinkan akses mikrofon pada browser.',
      );
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amountInput.replace(/[^\d]/g, '') || '0');
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMsg('Nominal harus lebih besar dari Rp 0.');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(transactionDate)) {
      setErrorMsg('Format tanggal tidak valid.');
      return;
    }

    const selectedSource = fundingSources.find((s) => s.id === fundingSourceId);
    const sourceIdToSave = selectedSource ? selectedSource.id : '';
    const sourceNameToSave = selectedSource ? selectedSource.name : 'Kas Umum';
    const trimmedDesc = description.trim() || category;
    const cleanSubCat = subCategory.trim().slice(0, 60);

    setSaving(true);
    setErrorMsg(null);
    try {
      if (tags.length > 0) {
        registerUsedTags(templateUid, tags);
      }
      await onSave({
        type,
        category,
        subCategory: cleanSubCat,
        tags,
        amount: numericAmount,
        fundingSourceId: sourceIdToSave,
        fundingSourceName: sourceNameToSave,
        description: trimmedDesc.slice(0, SCHEMA_LIMITS.DESCRIPTION_MAX),
        transactionDate,
        memberName: memberName.trim().slice(0, SCHEMA_LIMITS.MEMBER_MAX) || 'Bersama',
      });
      onClose();
    } catch (error) {
      console.error(error);
      setErrorMsg('Gagal menyimpan transaksi. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const formattedPreview = amountInput
    ? new Intl.NumberFormat('id-ID').format(Number(amountInput.replace(/[^\d]/g, '') || '0'))
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="bg-surface text-ink border border-line rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl"
          >
            <div className="w-10 h-1.5 bg-line rounded-full mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-3 sm:pb-4">
              <h3 className="text-base font-semibold text-ink">
                {editingTransaction ? 'Ubah Transaksi' : 'Catat Transaksi Keluarga'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingTransaction && (
                <div className="p-3.5 bg-brand-soft/50 border border-brand/25 rounded-xl space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Sparkles className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink">
                          Isi Otomatis AI (Struk, Suara, atau Ketik)
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Unggah foto struk multi-item, rekam suara, atau ketik kalimat transaksi.
                        </p>
                      </div>
                    </div>
                    <label
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        scanning
                          ? 'bg-surface border border-line text-ink-subtle cursor-wait'
                          : 'bg-surface border border-brand/40 text-brand-ink hover:bg-surface-hover cursor-pointer'
                      }`}
                    >
                      {scanning ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Memindai...</span>
                        </>
                      ) : (
                        <>
                          <ScanLine className="w-3.5 h-3.5" />
                          <span>Scan Struk / Foto</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleScanReceiptFile}
                        disabled={scanning || parsingText || voiceParsing || saving}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Voice + Natural Text Input Bar */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleVoiceRecording()}
                      disabled={scanning || parsingText || voiceParsing || saving}
                      aria-label={recording ? 'Hentikan rekaman suara' : 'Catat transaksi dengan suara'}
                      title={recording ? 'Tekan untuk selesai merekam' : 'Rekam suara transaksi'}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        recording
                          ? 'bg-red-600 text-white border-red-600 animate-pulse'
                          : voiceParsing
                            ? 'bg-surface border-line text-ink-subtle cursor-wait'
                            : 'bg-surface border-line text-ink hover:border-brand hover:text-brand-ink'
                      }`}
                    >
                      {voiceParsing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Mengurai...</span>
                        </>
                      ) : recording ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span className="font-mono tabular-nums">{recordSeconds}d</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Suara</span>
                        </>
                      )}
                    </button>

                    <input
                      type="text"
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleSmartTextParse();
                        }
                      }}
                      maxLength={400}
                      placeholder={
                        recording
                          ? 'Bicara sekarang... mis. "Beli bensin 100rb pakai BCA"'
                          : 'Ketik cepat: Mis. Beli token listrik 200rb pakai BCA'
                      }
                      className="flex-1 min-w-0 px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSmartTextParse()}
                      disabled={parsingText || scanning || voiceParsing || recording || !quickText.trim()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {parsingText ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      <span>{parsingText ? 'Mengisi...' : 'Isi'}</span>
                    </button>
                  </div>

                  {/* Receipt Preview + Extracted Multi-Item List */}
                  {(receiptPreviewUrl || scannedItems.length > 0) && (
                    <div className="pt-2 border-t border-brand/20 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {receiptPreviewUrl && (
                            <img
                              src={receiptPreviewUrl}
                              alt="Pratinjau struk belanja"
                              className="w-11 h-11 rounded-md object-cover border border-line shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink inline-flex items-center gap-1">
                              <ReceiptText className="w-3.5 h-3.5 text-brand-ink shrink-0" />
                              <span>
                                {scannedItems.length > 0
                                  ? `Rincian ${scannedItems.length} Item Terbaca`
                                  : 'Foto Struk Terlampir'}
                              </span>
                            </p>
                            <p className="text-[11px] text-ink-subtle">
                              Nominal total otomatis terisi dari struk
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptPreviewUrl(null);
                            setScannedItems([]);
                          }}
                          className="text-[11px] font-medium text-ink-subtle hover:text-ink px-2 py-1 rounded-md"
                        >
                          Tutup
                        </button>
                      </div>

                      {scannedItems.length > 0 && (
                        <div className="bg-surface border border-line rounded-lg divide-y divide-line-subtle max-h-32 overflow-y-auto">
                          {scannedItems.map((it, idx) => (
                            <div
                              key={`${it.name}-${idx}`}
                              className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="text-ink truncate">
                                {it.qty ? `${it.qty} ` : ''}
                                {it.name}
                              </span>
                              {typeof it.price === 'number' && it.price > 0 && (
                                <span className="font-mono tabular-nums text-ink-muted shrink-0">
                                  {formatRupiah(it.price)}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1 border-t border-brand/15">
                    <p className="text-[11px] font-medium text-ink-muted">
                      Template Cepat 1-Klik:
                    </p>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {allTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="inline-flex items-center bg-surface border border-line rounded-lg shrink-0 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => handleApplyTemplate(tpl)}
                            className="px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-hover transition-colors whitespace-nowrap"
                          >
                            {tpl.label}
                          </button>
                          {!tpl.isBuiltin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomTemplate(tpl.id)}
                              className="px-1.5 py-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 border-l border-line-subtle"
                              aria-label={`Hapus template ${tpl.label}`}
                              title="Hapus template"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {scanNotice && (
                <p
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2"
                  role="status"
                >
                  {scanNotice}
                </p>
              )}

              <div className="relative grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-lg">
                {(
                  [
                    ['expense', 'Pengeluaran', 'Pengeluaran'],
                    ['income', 'Pemasukan / Sumber Dana', 'Pemasukan'],
                  ] as const
                ).map(([itemType, label, mobileLabel]) => {
                  const active = type === itemType;
                  return (
                    <button
                      key={itemType}
                      type="button"
                      onClick={() => handleTypeSwitch(itemType)}
                      className={`relative z-10 py-2.5 px-2.5 sm:px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                        active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="txTypePill"
                          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                          className="absolute inset-0 bg-surface rounded-md shadow-xs -z-10"
                        />
                      )}
                      <span className="sm:hidden">{mobileLabel}</span>
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tx-category" className="block text-xs font-medium text-ink-muted">
                    {type === 'income' ? 'Kategori Pemasukan' : 'Kategori Pengeluaran'}
                  </label>
                  <select
                    id="tx-category"
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="tx-subcategory"
                      className="block text-xs font-medium text-ink-muted"
                    >
                      Sub-Kategori (Opsional)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewSubCat((prev) => !prev)}
                      className="text-[11px] font-medium text-brand-ink hover:underline inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Kustom</span>
                    </button>
                  </div>
                  {showNewSubCat ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newSubCatInput}
                        onChange={(e) => setNewSubCatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSubCategory();
                          }
                        }}
                        maxLength={60}
                        placeholder="Nama sub-kategori..."
                        className="flex-1 min-w-0 px-3 py-2 min-h-[44px] text-sm text-ink bg-surface border border-brand rounded-lg focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSubCategory}
                        className="px-3 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg shrink-0"
                      >
                        Pakai
                      </button>
                    </div>
                  ) : (
                    <select
                      id="tx-subcategory"
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    >
                      <option value="">— Tanpa sub-kategori —</option>
                      {subCategoryChoices.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-ink-muted">
                    Nominal (Rp)
                  </label>
                  <input
                    id="tx-amount"
                    type="text"
                    inputMode="numeric"
                    value={formattedPreview}
                    onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Contoh: 250.000"
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-date" className="block text-xs font-medium text-ink-muted">
                    Tanggal
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="tx-source" className="block text-xs font-medium text-ink-muted">
                    {type === 'income' ? 'Masuk ke Sumber Dana' : 'Diambil dari Sumber Dana'}
                  </label>
                  <select
                    id="tx-source"
                    value={fundingSourceId}
                    onChange={(e) => setFundingSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    <option value="">Kas Umum (Tanpa Rekening)</option>
                    {fundingSources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-member" className="block text-xs font-medium text-ink-muted">
                    Dicatat oleh / Untuk
                  </label>
                  <select
                    id="tx-member"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {effectiveMemberOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tx-desc" className="block text-xs font-medium text-ink-muted">
                  Keterangan
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  maxLength={SCHEMA_LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'income'
                      ? 'Contoh: Gaji bulanan atau bonus proyek'
                      : 'Contoh: Belanja mingguan, isi bensin, tiket KRL'
                  }
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                />
              </div>

              {/* #Tag Multi-Tagging */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tx-tag-input"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>Tag Transaksi (#tag, maks. 8)</span>
                  </label>
                  {tags.length > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-brand-ink">
                      {tags.length}/8 aktif
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="tx-tag-input"
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        handleAddTagInput();
                      }
                    }}
                    maxLength={32}
                    placeholder="Tambah tag (mis. rutin, promo, anak) lalu Enter..."
                    className="flex-1 min-w-0 px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                  <button
                    type="button"
                    onClick={handleAddTagInput}
                    disabled={!tagInput.trim()}
                    className="px-3 py-2 min-h-[38px] text-xs font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-50"
                  >
                    + Tag
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {quickTagChoices.map((t) => {
                    const active = tags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleToggleTag(t)}
                        aria-pressed={active}
                        className={`px-2.5 py-1 min-h-[30px] text-xs font-mono rounded-lg border transition-colors ${
                          active
                            ? 'bg-brand-soft border-brand text-brand-ink font-semibold'
                            : 'bg-surface border-line text-ink-subtle hover:text-ink hover:border-brand/40'
                        }`}
                      >
                        #{t}
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5">
                {!editingTransaction ? (
                  <button
                    type="button"
                    onClick={handleSaveCurrentAsTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Simpan jadi Template</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover transition-colors"
                  >
                    Batal
                  </button>
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.98 }}
                    disabled={saving}
                    className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
                  </motion.button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
