import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Plus,
  RefreshCw,
  Table2,
  Unlink,
} from 'lucide-react';
import {
  getCachedSheetsAccessToken,
  signInWithGoogleSheets,
} from '../lib/firebase';
import { saveLinkedSpreadsheet } from '../lib/firestoreService';
import {
  createFamilySpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  readSheetPreview,
  SheetsAuthExpiredError,
  SpreadsheetMetadata,
  syncFamilyReportToSpreadsheet,
} from '../lib/googleSheetsService';
import { formatMonthLabel } from '../lib/constants';
import { CategoryBudget, FundingSource, TransactionItem } from '../types/finance';
import { ConfirmModal } from './ConfirmModal';

interface GoogleSheetsViewProps {
  uid: string;
  familyName: string;
  monthKey: string;
  linkedSpreadsheetId: string;
  linkedSpreadsheetTitle: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets: CategoryBudget[];
}

export function GoogleSheetsView({
  uid,
  familyName,
  monthKey,
  linkedSpreadsheetId,
  linkedSpreadsheetTitle,
  transactions,
  fundingSources,
  budgets,
}: GoogleSheetsViewProps) {
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getCachedSheetsAccessToken()));
  const [authorizing, setAuthorizing] = useState(false);

  const [newSheetTitle, setNewSheetTitle] = useState(
    `Laporan Kas Keluarga ${new Date().getFullYear()}`,
  );
  const [existingInput, setExistingInput] = useState('');

  const [metadata, setMetadata] = useState<SpreadsheetMetadata | null>(null);
  const [selectedPreviewTab, setSelectedPreviewTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [confirmUnlinkOpen, setConfirmUnlinkOpen] = useState(false);

  useEffect(() => {
    setHasToken(Boolean(getCachedSheetsAccessToken()));
  }, []);

  useEffect(() => {
    const token = getCachedSheetsAccessToken();
    if (!token || !linkedSpreadsheetId) {
      setMetadata(null);
      setPreviewRows([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const meta = await getSpreadsheetMetadata(token, linkedSpreadsheetId);
        if (!cancelled) {
          setMetadata(meta);
          setSelectedPreviewTab((prev) =>
            prev && meta.sheetTitles.includes(prev) ? prev : meta.sheetTitles[0] || '',
          );
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof SheetsAuthExpiredError) {
            setHasToken(false);
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [linkedSpreadsheetId, hasToken]);

  async function handleAuthorizeSheets() {
    setAuthorizing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await signInWithGoogleSheets();
      if (res.accessToken) {
        setHasToken(true);
        setStatusMessage('Izin Google Sheets aktif untuk sesi ini.');
      } else {
        setErrorMessage('Token akses Google Sheets belum diterima. Silakan coba lagi.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Gagal menghubungkan sesi Google Sheets. Pastikan pop-up diizinkan.');
    } finally {
      setAuthorizing(false);
    }
  }

  async function requireAccessToken(): Promise<string | null> {
    const existing = getCachedSheetsAccessToken();
    if (existing) return existing;
    setHasToken(false);
    setErrorMessage('Sesi Google Sheets perlu dihubungkan ulang terlebih dahulu.');
    return null;
  }

  async function handleCreateSpreadsheet() {
    const token = await requireAccessToken();
    if (!token) return;

    setBusyAction('create');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await createFamilySpreadsheet(token, newSheetTitle);
      const syncedMeta = await syncFamilyReportToSpreadsheet(token, created.spreadsheetId, {
        monthKey,
        familyName,
        transactions,
        fundingSources,
        budgets,
      });
      await saveLinkedSpreadsheet(uid, syncedMeta.spreadsheetId, syncedMeta.title);
      setMetadata(syncedMeta);
      setSelectedPreviewTab(syncedMeta.sheetTitles[0] || '');
      setStatusMessage(
        `Spreadsheet "${syncedMeta.title}" berhasil dibuat dan diisi dengan laporan keuangan terbaru.`,
      );
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        setHasToken(false);
      }
      setErrorMessage(err instanceof Error ? err.message : 'Gagal membuat Google Sheet.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLinkExistingSpreadsheet() {
    const token = await requireAccessToken();
    if (!token) return;

    const extracted = extractSpreadsheetId(existingInput);
    if (!extracted) {
      setErrorMessage('Masukkan URL atau ID Google Sheets yang valid.');
      return;
    }

    setBusyAction('link');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const meta = await getSpreadsheetMetadata(token, extracted);
      await saveLinkedSpreadsheet(uid, meta.spreadsheetId, meta.title);
      setMetadata(meta);
      setSelectedPreviewTab(meta.sheetTitles[0] || '');
      setExistingInput('');
      setStatusMessage(
        `Berhasil terhubung ke "${meta.title}". Klik "Sinkronkan Laporan" kapan saja untuk memperbarui data.`,
      );
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        setHasToken(false);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Tidak dapat membaca file tersebut. Pastikan akun Google Anda memiliki akses edit.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmedSync() {
    const token = await requireAccessToken();
    if (!token || !linkedSpreadsheetId) {
      setConfirmSyncOpen(false);
      return;
    }

    setBusyAction('sync');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const syncedMeta = await syncFamilyReportToSpreadsheet(token, linkedSpreadsheetId, {
        monthKey,
        familyName,
        transactions,
        fundingSources,
        budgets,
      });
      setMetadata(syncedMeta);
      if (syncedMeta.title !== linkedSpreadsheetTitle) {
        await saveLinkedSpreadsheet(uid, syncedMeta.spreadsheetId, syncedMeta.title);
      }
      setConfirmSyncOpen(false);
      setStatusMessage(
        `Laporan berhasil disinkronkan ke "${syncedMeta.title}" (${transactions.length} transaksi, ${fundingSources.length} sumber dana).`,
      );
      if (selectedPreviewTab && syncedMeta.sheetTitles.includes(selectedPreviewTab)) {
        const rows = await readSheetPreview(token, linkedSpreadsheetId, selectedPreviewTab);
        setPreviewRows(rows);
      }
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        setHasToken(false);
      }
      setConfirmSyncOpen(false);
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menyinkronkan ke Google Sheets.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLoadPreview(tabTitle: string) {
    const token = await requireAccessToken();
    if (!token || !linkedSpreadsheetId || !tabTitle) return;

    setSelectedPreviewTab(tabTitle);
    setLoadingPreview(true);
    setErrorMessage(null);
    try {
      const rows = await readSheetPreview(token, linkedSpreadsheetId, tabTitle);
      setPreviewRows(rows);
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        setHasToken(false);
      }
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat pratinjau sheet.');
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleConfirmUnlink() {
    setBusyAction('unlink');
    setErrorMessage(null);
    try {
      await saveLinkedSpreadsheet(uid, '', '');
      setMetadata(null);
      setPreviewRows([]);
      setConfirmUnlinkOpen(false);
      setStatusMessage('Tautan spreadsheet dilepas dari profil. File di Google Drive tetap aman.');
    } finally {
      setBusyAction(null);
    }
  }

  const sheetUrl = linkedSpreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${linkedSpreadsheetId}/edit`
    : '';

  return (
    <div className="space-y-6">
      {/* Header / Authorization Banner */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-brand shrink-0" />
            <h2 className="text-base font-semibold text-ink">
              Integrasi Laporan Google Sheets
            </h2>
          </div>
          <p className="text-sm text-ink-muted leading-relaxed">
            Ekspor dan sinkronkan tab Ringkasan, Buku Kas, Sumber Dana, dan Anggaran ke file Google Sheets keluarga Anda.
          </p>
        </div>

        {!hasToken ? (
          <button
            type="button"
            onClick={handleAuthorizeSheets}
            disabled={authorizing}
            className="inline-flex items-center justify-center gap-3 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>{authorizing ? 'Menghubungkan...' : 'Hubungkan Google Sheets'}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>Akses Google Sheets aktif</span>
          </div>
        )}
      </section>

      {statusMessage && (
        <div
          className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 rounded-xl px-4 py-3 text-sm"
          role="status"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-xl px-4 py-3 text-sm"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {/* Linked Spreadsheet Status Card */}
      {linkedSpreadsheetId ? (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-line-subtle pb-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-ink-subtle">Spreadsheet Terhubung</p>
              <h3 className="text-lg font-semibold text-ink truncate">
                {metadata?.title || linkedSpreadsheetTitle || 'Spreadsheet Keluarga'}
              </h3>
              <p className="text-xs text-ink-subtle font-mono truncate">
                ID: {linkedSpreadsheetId}
                {metadata?.sheetTitles.length
                  ? ` · Tab: ${metadata.sheetTitles.join(', ')}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka di Google Sheets</span>
              </a>

              <button
                type="button"
                onClick={() => setConfirmSyncOpen(true)}
                disabled={!hasToken || busyAction !== null}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
                <span>
                  {busyAction === 'sync' ? 'Menyinkronkan...' : 'Sinkronkan Laporan Sekarang'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmUnlinkOpen(true)}
                disabled={busyAction !== null}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors whitespace-nowrap"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Putuskan</span>
              </button>
            </div>
          </div>

          {/* Live Sheet Preview */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-ink-subtle" />
                <span className="text-sm font-semibold text-ink">Pratinjau Isi Sheet</span>
              </div>

              {hasToken && metadata && metadata.sheetTitles.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Pilih tab Google Sheet"
                    value={selectedPreviewTab}
                    onChange={(e) => handleLoadPreview(e.target.value)}
                    className="px-3 py-2 min-h-[44px] text-xs text-ink border border-line rounded-lg bg-surface focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  >
                    {metadata.sheetTitles.map((tab) => (
                      <option key={tab} value={tab}>
                        {tab}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleLoadPreview(selectedPreviewTab)}
                    disabled={loadingPreview || !selectedPreviewTab}
                    className="px-3.5 py-2 min-h-[44px] text-xs font-medium text-ink bg-surface-muted hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
                  >
                    {loadingPreview ? 'Memuat...' : 'Muat Pratinjau'}
                  </button>
                </div>
              )}
            </div>

            {!hasToken ? (
              <p className="text-xs text-ink-subtle py-4">
                Klik tombol "Hubungkan Google Sheets" di atas untuk menyinkronkan atau melihat pratinjau langsung isi spreadsheet Anda.
              </p>
            ) : previewRows.length === 0 ? (
              <p className="text-xs text-ink-subtle py-4">
                Pilih tab lalu klik "Muat Pratinjau" untuk memeriksa isi baris di Google Sheets.
              </p>
            ) : (
              <div className="overflow-x-auto border border-line rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <tbody className="divide-y divide-line-subtle">
                    {previewRows.map((row, rowIdx) => (
                      <tr key={rowIdx} className={rowIdx === 0 ? 'bg-surface-hover font-semibold' : ''}>
                        {row.map((cell, cellIdx) => (
                          <td key={cellIdx} className="py-2 px-3 text-ink-muted whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : (
        /* Setup Options when no spreadsheet is linked */
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-ink">
                1. Buat Spreadsheet Baru
              </h3>
              <p className="text-xs text-ink-subtle leading-relaxed">
                Otomatis membuat file baru di Google Drive Anda lengkap dengan tab Ringkasan, Buku Kas, Sumber Dana, dan Anggaran.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-sheet-title" className="block text-xs font-medium text-ink-muted">
                Nama File Google Sheets
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                maxLength={120}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <button
              type="button"
              onClick={handleCreateSpreadsheet}
              disabled={!hasToken || busyAction !== null}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {busyAction === 'create' ? 'Membuat File...' : 'Buat & Ekspor Laporan'}
              </span>
            </button>
          </div>

          <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-ink">
                2. Hubungkan File yang Sudah Ada
              </h3>
              <p className="text-xs text-ink-subtle leading-relaxed">
                Tempel tautan (URL) atau ID Google Sheets yang sudah Anda miliki untuk dijadikan tujuan laporan rutin.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="existing-sheet-url" className="block text-xs font-medium text-ink-muted">
                URL atau ID Google Sheets
              </label>
              <input
                id="existing-sheet-url"
                type="text"
                value={existingInput}
                onChange={(e) => setExistingInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full px-3 py-2.5 min-h-[44px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>

            <button
              type="button"
              onClick={handleLinkExistingSpreadsheet}
              disabled={!hasToken || busyAction !== null}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-surface-hover disabled:opacity-50 transition-colors"
            >
              <Link2 className="w-4 h-4" />
              <span>{busyAction === 'link' ? 'Memeriksa...' : 'Periksa & Hubungkan'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Mandatory Explicit Confirmation Before Mutating Google Sheet */}
      <ConfirmModal
        open={confirmSyncOpen}
        title="Sinkronkan Laporan ke Google Sheets?"
        confirmLabel="Ya, Perbarui Sheet"
        busy={busyAction === 'sync'}
        description={`Tindakan ini akan memperbarui tab Ringkasan, Buku Kas, Sumber Dana, dan Anggaran di file "${
          metadata?.title || linkedSpreadsheetTitle || 'Google Sheets'
        }" untuk periode ${formatMonthLabel(monthKey)} (${transactions.length} transaksi dan ${
          fundingSources.length
        } sumber dana).`}
        onConfirm={handleConfirmedSync}
        onCancel={() => setConfirmSyncOpen(false)}
      />

      <ConfirmModal
        open={confirmUnlinkOpen}
        title="Putuskan Tautan Google Sheets?"
        confirmLabel="Putuskan Tautan"
        busy={busyAction === 'unlink'}
        description="Tautan file akan dilepas dari aplikasi Kas Keluarga. File spreadsheet asli di Google Drive Anda tidak akan dihapus."
        onConfirm={handleConfirmUnlink}
        onCancel={() => setConfirmUnlinkOpen(false)}
      />
    </div>
  );
}
