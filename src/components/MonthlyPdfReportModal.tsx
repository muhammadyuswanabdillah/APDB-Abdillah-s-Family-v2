import { PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eraser, FileText, PenTool, Printer, Type, X } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  EXPENSE_CATEGORIES,
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
} from '../lib/constants';
import {
  formatLongIndonesianDate,
  PdfReportSignatureSettings,
  savePdfSignatureSettings,
} from '../lib/pdfReportSignature';
import { computeFundingSourceStats } from '../lib/transfersStorage';
import { CategoryBudget, FundingSource, TransactionItem, TransferRecord } from '../types/finance';

export interface MonthlyReportDataProps {
  appName: string;
  familyName: string;
  monthKey: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets: CategoryBudget[];
  transfers: TransferRecord[];
}

interface MonthlyReportPrintSheetProps extends MonthlyReportDataProps {
  settings: PdfReportSignatureSettings;
  isPreview?: boolean;
}

export function MonthlyReportPrintSheet({
  appName,
  familyName,
  monthKey,
  transactions,
  fundingSources,
  budgets,
  transfers,
  settings,
  isPreview = false,
}: MonthlyReportPrintSheetProps) {
  const report = useMemo(() => {
    const monthTxs = transactions
      .filter((t) => t.transactionDate.startsWith(monthKey))
      .sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));

    const incomeTxs = monthTxs.filter((t) => t.type === 'income');
    const expenseTxs = monthTxs.filter((t) => t.type === 'expense');

    const totalIncome = incomeTxs.reduce((s, t) => s + t.amount, 0);
    const totalExpense = expenseTxs.reduce((s, t) => s + t.amount, 0);
    const netCashflow = totalIncome - totalExpense;
    const savingRate = totalIncome > 0 ? (netCashflow / totalIncome) * 100 : 0;

    const budgetMap = new Map<string, number>();
    budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

    const expCatMap = new Map<string, { spent: number; count: number }>();
    expenseTxs.forEach((tx) => {
      const curr = expCatMap.get(tx.category) ?? { spent: 0, count: 0 };
      curr.spent += tx.amount;
      curr.count += 1;
      expCatMap.set(tx.category, curr);
    });

    const orderedCatKeys = Array.from(
      new Set<string>([...EXPENSE_CATEGORIES, ...expCatMap.keys()]),
    );
    const expenseByCategory = orderedCatKeys
      .map((category) => {
        const info = expCatMap.get(category) ?? { spent: 0, count: 0 };
        const share = totalExpense > 0 ? (info.spent / totalExpense) * 100 : 0;
        const limit = budgetMap.get(category) ?? 0;
        return { category, spent: info.spent, count: info.count, share, limit };
      })
      .filter((r) => r.spent > 0)
      .sort((a, b) => b.spent - a.spent);

    const incCatMap = new Map<string, { amount: number; count: number }>();
    incomeTxs.forEach((tx) => {
      const curr = incCatMap.get(tx.category) ?? { amount: 0, count: 0 };
      curr.amount += tx.amount;
      curr.count += 1;
      incCatMap.set(tx.category, curr);
    });
    const incomeByCategory = Array.from(incCatMap.entries())
      .map(([category, info]) => ({
        category,
        amount: info.amount,
        count: info.count,
        share: totalIncome > 0 ? (info.amount / totalIncome) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const sourceRows = fundingSources.map((src) => ({
      id: src.id,
      name: src.name,
      accountType: ACCOUNT_TYPE_LABELS[src.accountType],
      balance: computeFundingSourceStats(src, transactions, transfers).currentBalance,
    }));
    const unlinkedIncome = transactions
      .filter((t) => !t.fundingSourceId && t.type === 'income')
      .reduce((s, t) => s + t.amount, 0);
    const unlinkedExpense = transactions
      .filter((t) => !t.fundingSourceId && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
    const totalBalance =
      sourceRows.reduce((sum, s) => sum + s.balance, 0) + unlinkedIncome - unlinkedExpense;

    return {
      monthTxs,
      totalIncome,
      totalExpense,
      netCashflow,
      savingRate,
      expenseByCategory,
      incomeByCategory,
      sourceRows,
      totalBalance,
    };
  }, [budgets, fundingSources, monthKey, transactions, transfers]);

  const signPlaceDate = [
    settings.city.trim(),
    formatLongIndonesianDate(settings.signDate),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <article
      className={`bg-white text-slate-900 ${
        isPreview
          ? 'p-6 sm:p-8 rounded-lg border border-slate-200 shadow-sm text-[12px]'
          : 'p-0 text-[11.5px]'
      } leading-relaxed`}
    >
      {/* Official Header / Kop Laporan */}
      <header className="border-b-2 border-slate-900 pb-4 mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            {appName} · Arsip Resmi Keuangan Keluarga
          </p>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
            Laporan Keuangan Bulanan
          </h1>
          <p className="text-xs text-slate-700 mt-0.5">
            Keluarga: <strong className="font-semibold text-slate-900">{familyName}</strong>
          </p>
        </div>

        <div className="sm:text-right text-xs text-slate-700 font-mono tabular-nums space-y-0.5">
          <p className="font-semibold text-slate-900">
            Periode: {formatMonthLabel(monthKey)}
          </p>
          <p className="text-[11px] text-slate-600">
            Total Catatan: {report.monthTxs.length} transaksi
          </p>
        </div>
      </header>

      {/* Executive Summary 4-Column Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 break-inside-avoid">
        <div className="border border-slate-300 rounded-md p-3">
          <p className="text-[10px] font-medium text-slate-500">Total Pemasukan</p>
          <p className="text-sm font-bold font-mono tabular-nums text-emerald-800 mt-1">
            {formatRupiah(report.totalIncome)}
          </p>
        </div>
        <div className="border border-slate-300 rounded-md p-3">
          <p className="text-[10px] font-medium text-slate-500">Total Pengeluaran</p>
          <p className="text-sm font-bold font-mono tabular-nums text-red-700 mt-1">
            {formatRupiah(report.totalExpense)}
          </p>
        </div>
        <div className="border border-slate-300 rounded-md p-3">
          <p className="text-[10px] font-medium text-slate-500">
            Arus Kas Bersih ({report.netCashflow >= 0 ? 'Surplus' : 'Defisit'})
          </p>
          <p
            className={`text-sm font-bold font-mono tabular-nums mt-1 ${
              report.netCashflow >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatRupiah(report.netCashflow)}
          </p>
          <p className="text-[10px] font-mono tabular-nums text-slate-600 mt-0.5">
            Rasio Tabungan: {report.savingRate.toFixed(1)}%
          </p>
        </div>
        <div className="border border-slate-300 rounded-md p-3">
          <p className="text-[10px] font-medium text-slate-500">Total Saldo Dana</p>
          <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatRupiah(report.totalBalance)}
          </p>
          <p className="text-[10px] font-mono tabular-nums text-slate-600 mt-0.5">
            {report.sourceRows.length} sumber dana
          </p>
        </div>
      </section>

      {/* Category & Funding Breakdown */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-5">
        <div className="md:col-span-7 break-inside-avoid">
          <h2 className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
            Rincian Pengeluaran per Kategori
          </h2>
          {report.expenseByCategory.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Tidak ada pengeluaran tercatat pada periode ini.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600 font-semibold">
                  <th className="py-1.5 pr-2">Kategori</th>
                  <th className="py-1.5 px-2 text-right">Trx</th>
                  <th className="py-1.5 px-2 text-right">Nominal</th>
                  <th className="py-1.5 pl-2 text-right">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.expenseByCategory.map((row) => (
                  <tr key={row.category}>
                    <td className="py-1.5 pr-2 font-medium text-slate-800">{row.category}</td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-600">
                      {row.count}x
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-900">
                      {formatRupiah(row.spent)}
                    </td>
                    <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-slate-700">
                      {row.share.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-400 font-bold text-slate-900">
                  <td className="py-1.5 pr-2">Total Pengeluaran</td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                    {report.expenseByCategory.reduce((s, r) => s + r.count, 0)}x
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                    {formatRupiah(report.totalExpense)}
                  </td>
                  <td className="py-1.5 pl-2 text-right font-mono tabular-nums">100,0%</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="md:col-span-5 space-y-4">
          <div className="break-inside-avoid">
            <h2 className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
              Rincian Pemasukan
            </h2>
            {report.incomeByCategory.length === 0 ? (
              <p className="text-xs text-slate-500 py-1.5">
                Tidak ada pemasukan tercatat pada periode ini.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-[11px]">
                <tbody className="divide-y divide-slate-200">
                  {report.incomeByCategory.map((row) => (
                    <tr key={row.category}>
                      <td className="py-1.5 pr-2 font-medium text-slate-800">{row.category}</td>
                      <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-emerald-800 font-semibold">
                        {formatRupiah(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {settings.includeFundingSources && (
            <div className="break-inside-avoid">
              <h2 className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
                Posisi Saldo Sumber Dana
              </h2>
              {report.sourceRows.length === 0 ? (
                <p className="text-xs text-slate-500 py-1.5">Belum ada sumber dana terdaftar.</p>
              ) : (
                <table className="w-full text-left border-collapse text-[11px]">
                  <tbody className="divide-y divide-slate-200">
                    {report.sourceRows.map((src) => (
                      <tr key={src.id}>
                        <td className="py-1.5 pr-2 text-slate-800">
                          <span className="font-medium">{src.name}</span>{' '}
                          <span className="text-[10px] text-slate-500">({src.accountType})</span>
                        </td>
                        <td className="py-1.5 pl-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatRupiah(src.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Detailed Monthly Ledger Table */}
      {settings.includeTransactions && (
        <section className="mb-6">
          <h2 className="text-xs font-bold text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
            Lampiran Daftar Transaksi · {formatMonthLabel(monthKey)}
          </h2>
          {report.monthTxs.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Belum ada transaksi tercatat pada bulan {formatMonthLabel(monthKey)}.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-[10.5px]">
              <thead className="table-header-group">
                <tr className="border-b border-slate-400 bg-slate-100 text-slate-700 font-semibold">
                  <th className="py-1.5 px-2 whitespace-nowrap">Tanggal</th>
                  <th className="py-1.5 px-2">Keterangan</th>
                  <th className="py-1.5 px-2 whitespace-nowrap">Kategori</th>
                  <th className="py-1.5 px-2 whitespace-nowrap">Sumber / Anggota</th>
                  <th className="py-1.5 px-2 text-right whitespace-nowrap">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.monthTxs.map((tx) => (
                  <tr key={tx.id} className="break-inside-avoid">
                    <td className="py-1.5 px-2 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {formatShortDate(tx.transactionDate)}
                    </td>
                    <td className="py-1.5 px-2 text-slate-900">
                      <span className="font-medium">{tx.description}</span>
                      {tx.subCategory ? (
                        <span className="text-slate-500"> · {tx.subCategory}</span>
                      ) : null}
                    </td>
                    <td className="py-1.5 px-2 text-slate-700 whitespace-nowrap">{tx.category}</td>
                    <td className="py-1.5 px-2 text-slate-600 whitespace-nowrap">
                      {tx.fundingSourceName || '-'} · {tx.memberName || '-'}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-800' : 'text-red-700'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatRupiah(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Official Attestation & Head of Household Signature Block */}
      <footer className="border-t-2 border-slate-300 pt-5 mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-end break-inside-avoid">
        <div className="sm:col-span-7 text-[11px] text-slate-600 space-y-1.5">
          <p className="font-semibold text-slate-800">Pernyataan Pengesahan Laporan</p>
          <p>
            Laporan keuangan bulanan periode {formatMonthLabel(monthKey)} ini disusun berdasarkan
            catatan transaksi keluarga {familyName} dan telah diperiksa untuk keperluan arsip
            rumah tangga.
          </p>
          <p className="font-mono text-[10px] text-slate-500 tabular-nums">
            Dokumen dicetak melalui {appName} · {report.monthTxs.length} entri terverifikasi
          </p>
        </div>

        <div className="sm:col-span-5 flex flex-col items-center text-center">
          <p className="text-[11px] text-slate-700">{signPlaceDate}</p>
          <p className="text-[11px] text-slate-600 mt-0.5">Mengetahui &amp; Mengesahkan,</p>
          <p className="text-[11px] font-semibold text-slate-900">
            {settings.headTitle.trim() || 'Kepala Keluarga'}
          </p>

          <div className="h-24 w-52 my-2 flex items-center justify-center">
            {settings.signMode === 'draw' && settings.signatureDataUrl ? (
              <img
                src={settings.signatureDataUrl}
                alt={`Tanda tangan ${settings.headName || 'Kepala Keluarga'}`}
                className="max-h-20 max-w-full object-contain"
              />
            ) : settings.signMode === 'typed' && settings.headName.trim() ? (
              <div className="text-center px-3">
                <p
                  className="text-2xl italic font-serif text-slate-900 tracking-tight"
                  style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                >
                  {settings.headName.trim()}
                </p>
                <p className="text-[9px] font-mono text-slate-500 mt-0.5">
                  Ditandatangani secara digital
                </p>
              </div>
            ) : (
              <span className="text-[10px] text-slate-400 italic">
                (Belum dibubuhkan tanda tangan)
              </span>
            )}
          </div>

          <div className="w-52 border-b border-slate-900 pb-1">
            <p className="text-xs font-bold text-slate-900">
              {settings.headName.trim() || 'Kepala Keluarga'}
            </p>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">
            {settings.headTitle.trim() || 'Kepala Keluarga'}
          </p>
        </div>
      </footer>
    </article>
  );
}

interface MonthlyPdfReportModalProps extends MonthlyReportDataProps {
  open: boolean;
  defaultHeadName?: string;
  memberOptions?: string[];
  settings: PdfReportSignatureSettings;
  onUpdateSettings: (next: PdfReportSignatureSettings) => void;
  onClose: () => void;
}

export function MonthlyPdfReportModal({
  open,
  appName,
  familyName,
  monthKey,
  transactions,
  fundingSources,
  budgets,
  transfers,
  memberOptions = [],
  settings,
  onUpdateSettings,
  onClose,
}: MonthlyPdfReportModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync canvas dimensions and restore saved signature stroke when opened or mode changes
  useEffect(() => {
    if (!open || settings.signMode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.max(window.devicePixelRatio || 1, 2);
    const width = 360;
    const height = 132;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#0f172a';

    if (settings.signatureDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
      };
      img.src = settings.signatureDataUrl;
    }
  }, [open, settings.signMode, settings.signatureDataUrl]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function patchSettings(partial: Partial<PdfReportSignatureSettings>) {
    const next = { ...settings, ...partial };
    onUpdateSettings(next);
    savePdfSignatureSettings(next);
  }

  function getCanvasCoords(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = 360 / rect.width;
    const scaleY = 132 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCanvasCoords(e);
    drawingRef.current = true;
    hasStrokeRef.current = true;
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function handlePointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function commitCanvasSignature() {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) return;
    const dataUrl = canvas.toDataURL('image/png');
    patchSettings({ signatureDataUrl: dataUrl });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  function handlePointerUp(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    commitCanvasSignature();
  }

  function handleClearSignature() {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, 360, 132);
    }
    hasStrokeRef.current = false;
    patchSettings({ signatureDataUrl: '' });
  }

  function handlePrintNow() {
    savePdfSignatureSettings(settings);
    window.print();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-surface border border-line rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="pdf-report-modal-title" className="text-base font-semibold text-ink truncate">
                Cetak Laporan Keuangan Bulanan (PDF)
              </h2>
              <p className="text-xs text-ink-subtle truncate">
                Periode {formatMonthLabel(monthKey)} · Lengkap dengan tanda tangan kepala keluarga
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau laporan PDF"
              className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Left Config & Signature Pad + Right Live A4 Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Signer & Signature Controls */}
          <div className="lg:col-span-4 p-5 border-b lg:border-b-0 lg:border-r border-line space-y-4 bg-surface">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">
                Pengesahan Kepala Keluarga
              </h3>

              <div className="space-y-1.5">
                <label htmlFor="pdf-head-name" className="block text-xs font-medium text-ink-muted">
                  Nama Kepala Keluarga
                </label>
                <input
                  id="pdf-head-name"
                  type="text"
                  value={settings.headName}
                  onChange={(e) => patchSettings({ headName: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  maxLength={80}
                  className="w-full px-3 py-2 min-h-[40px] text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                />
                {memberOptions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {memberOptions.slice(0, 4).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => patchSettings({ headName: m })}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                          settings.headName === m
                            ? 'bg-brand-soft border-brand text-brand-ink'
                            : 'bg-surface-hover border-line text-ink-muted hover:text-ink'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="pdf-head-title" className="block text-xs font-medium text-ink-muted">
                    Jabatan / Peran
                  </label>
                  <input
                    id="pdf-head-title"
                    type="text"
                    value={settings.headTitle}
                    onChange={(e) => patchSettings({ headTitle: e.target.value })}
                    placeholder="Kepala Keluarga"
                    maxLength={50}
                    className="w-full px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="pdf-sign-city" className="block text-xs font-medium text-ink-muted">
                    Kota
                  </label>
                  <input
                    id="pdf-sign-city"
                    type="text"
                    value={settings.city}
                    onChange={(e) => patchSettings({ city: e.target.value })}
                    placeholder="Jakarta"
                    maxLength={40}
                    className="w-full px-3 py-2 min-h-[38px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="pdf-sign-date" className="block text-xs font-medium text-ink-muted">
                  Tanggal Pengesahan
                </label>
                <input
                  id="pdf-sign-date"
                  type="date"
                  value={settings.signDate}
                  onChange={(e) => patchSettings({ signDate: e.target.value })}
                  className="w-full px-3 py-2 min-h-[38px] text-xs font-mono text-ink bg-surface border border-line rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
            </div>

            {/* Signature Mode Selector & Canvas */}
            <div className="space-y-2.5 pt-3 border-t border-line-subtle">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">Tanda Tangan</span>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="w-3 h-3" />
                    Tersimpan
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-lg">
                <button
                  type="button"
                  onClick={() => patchSettings({ signMode: 'draw' })}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    settings.signMode === 'draw'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Corengan Tangan</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchSettings({ signMode: 'typed' })}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    settings.signMode === 'typed'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Nama Digital</span>
                </button>
              </div>

              {settings.signMode === 'draw' ? (
                <div className="space-y-2">
                  <div className="relative bg-white border border-slate-300 rounded-lg overflow-hidden">
                    <canvas
                      ref={canvasRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className="w-full h-32 block touch-none cursor-crosshair"
                      aria-label="Area tanda tangan kepala keluarga"
                    />
                    <div className="pointer-events-none absolute inset-x-4 bottom-4 border-b border-dashed border-slate-300" />
                    {!settings.signatureDataUrl && (
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                        Goreskan tanda tangan di sini
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-subtle">
                      Tersimpan otomatis di perangkat
                    </span>
                    <button
                      type="button"
                      onClick={handleClearSignature}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 rounded-md transition-colors"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-white border border-slate-300 text-center">
                  <p
                    className="text-2xl italic font-serif text-slate-900"
                    style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                  >
                    {settings.headName.trim() || 'Kepala Keluarga'}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Pratinjau tanda tangan digital
                  </p>
                </div>
              )}
            </div>

            {/* Attachment Checkboxes */}
            <div className="space-y-2 pt-3 border-t border-line-subtle">
              <span className="block text-xs font-semibold text-ink">Lampiran Laporan</span>
              <label className="flex items-center gap-2.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeFundingSources}
                  onChange={(e) => patchSettings({ includeFundingSources: e.target.checked })}
                  className="rounded border-line text-brand focus:ring-brand"
                />
                <span>Sertakan saldo sumber dana keluarga</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeTransactions}
                  onChange={(e) => patchSettings({ includeTransactions: e.target.checked })}
                  className="rounded border-line text-brand focus:ring-brand"
                />
                <span>Sertakan daftar rincian transaksi bulan ini</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handlePrintNow}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Cetak / Simpan sebagai PDF</span>
            </button>
          </div>

          {/* Right Panel: Scrollable A4 Paper Live Preview */}
          <div className="lg:col-span-8 p-4 sm:p-6 bg-surface-muted/70 overflow-y-auto">
            <div className="max-w-[780px] mx-auto">
              <MonthlyReportPrintSheet
                appName={appName}
                familyName={familyName}
                monthKey={monthKey}
                transactions={transactions}
                fundingSources={fundingSources}
                budgets={budgets}
                transfers={transfers}
                settings={settings}
                isPreview
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
