import { ChangeEvent, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  autoDetectColumns,
  buildDraftsFromCsv,
  CsvColumnMapping,
  ImportedTransactionDraft,
  ParsedCsvData,
  parseCsvText,
} from '../lib/csvImporter';
import {
  EXPENSE_CATEGORIES,
  formatRupiah,
  INCOME_CATEGORIES,
} from '../lib/constants';
import { TransactionInput } from '../lib/firestoreService';
import { FundingSource, TransactionType } from '../types/finance';

interface ImportModalProps {
  open: boolean;
  fundingSources: FundingSource[];
  memberOptions: string[];
  onImportBatch: (items: TransactionInput[]) => Promise<number>;
  onClose: () => void;
}

export function ImportModal({
  open,
  fundingSources,
  memberOptions,
  onImportBatch,
  onClose,
}: ImportModalProps) {
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedCsvData | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [sourcePresetMode, setSourcePresetMode] = useState<
    'auto' | 'marketplace_expense' | 'marketplace_income'
  >('auto');
  const [drafts, setDrafts] = useState<ImportedTransactionDraft[]>([]);
  const [targetSourceId, setTargetSourceId] = useState('');
  const [defaultMember, setDefaultMember] = useState('Bersama');
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedCount = useMemo(() => drafts.filter((d) => d.selected).length, [drafts]);
  const selectedTotal = useMemo(
    () => drafts.filter((d) => d.selected).reduce((s, d) => s + d.amount, 0),
    [drafts],
  );

  function rebuildDrafts(
    csvData: ParsedCsvData,
    colMap: CsvColumnMapping,
    mode: 'auto' | 'marketplace_expense' | 'marketplace_income',
  ) {
    const nextDrafts = buildDraftsFromCsv(csvData, colMap, mode);
    setDrafts(nextDrafts);
    if (nextDrafts.length === 0) {
      setErrorMsg(
        'Belum ada baris nominal yang terbaca. Coba sesuaikan pemetaan kolom di bawah.',
      );
    } else {
      setErrorMsg(null);
    }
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
      const detected = autoDetectColumns(csvData.headers);
      setParsed(csvData);
      setMapping(detected);
      if (!targetSourceId && fundingSources[0]) {
        setTargetSourceId(fundingSources[0].id);
      }
      rebuildDrafts(csvData, detected, sourcePresetMode);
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
    rebuildDrafts(parsed, nextMap, sourcePresetMode);
  }

  function handleModeChange(mode: 'auto' | 'marketplace_expense' | 'marketplace_income') {
    setSourcePresetMode(mode);
    if (parsed && mapping) {
      rebuildDrafts(parsed, mapping, mode);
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
      const payload: TransactionInput[] = chosen.map((d) => ({
        type: d.type,
        category: d.category,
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
                    Impor CSV Marketplace & Mutasi Bank
                  </h3>
                  <p className="text-xs text-ink-subtle mt-0.5">
                    Unggah file CSV dari Shopee, Tokopedia, TikTok Shop, mutasi BCA/Mandiri/BRI, atau CSV Buku Kas.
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

            {/* File Upload & Mode Selector */}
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
                  2. Jenis Laporan Sumber
                </label>
                <select
                  id="import-mode"
                  value={sourcePresetMode}
                  onChange={(e) =>
                    handleModeChange(
                      e.target.value as 'auto' | 'marketplace_expense' | 'marketplace_income',
                    )
                  }
                  className="w-full px-3 py-2.5 min-h-[44px] text-xs text-ink border border-line rounded-lg bg-surface"
                >
                  <option value="auto">Deteksi Otomatis (Mutasi / Kas)</option>
                  <option value="marketplace_expense">Belanja Marketplace (Pengeluaran)</option>
                  <option value="marketplace_income">Pencairan Toko Marketplace (Pemasukan)</option>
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

            {/* Column Mapper when CSV loaded */}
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

            {/* Preview Table */}
            {drafts.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-ink">
                    Pratinjau Transaksi ({selectedCount} dipilih · Total{' '}
                    <span className="font-mono tabular-nums">{formatRupiah(selectedTotal)}</span>)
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
                        <th className="py-2 px-2">Kategori</th>
                        <th className="py-2 px-3 text-right">Nominal</th>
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
                            <td className="py-2 px-2">
                              <select
                                value={row.category}
                                onChange={(e) =>
                                  updateRow(row.id, { category: e.target.value })
                                }
                                className="px-2 py-1 text-xs bg-surface border border-line rounded"
                              >
                                {catList.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                              {formatRupiah(row.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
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
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importing || selectedCount === 0}
                className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-50 transition-colors"
              >
                {importing ? 'Mengimpor...' : `Impor ${selectedCount} Transaksi`}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
