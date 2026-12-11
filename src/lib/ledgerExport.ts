import type * as XLSXType from 'xlsx';
import { TransactionItem } from '../types/finance';

export interface LedgerExportOptions {
  periodLabel: string;
  filenameSlug: string;
  familyName?: string;
}

function sanitizeSpreadsheetText(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  const safe = sanitizeSpreadsheetText(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

function sortChronological(items: TransactionItem[]): TransactionItem[] {
  return [...items].sort((a, b) => a.transactionDate.localeCompare(b.transactionDate));
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportLedgerToCsv(
  transactions: TransactionItem[],
  options: LedgerExportOptions,
): string {
  const sorted = sortChronological(transactions);
  const headers = [
    'No',
    'Tanggal',
    'Jenis',
    'Kategori',
    'Sub-Kategori',
    'Tag',
    'Sumber Dana',
    'Anggota',
    'Keterangan',
    'Nominal (Rp)',
  ];

  const rows = sorted.map((tx, idx) => [
    idx + 1,
    tx.transactionDate,
    tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    tx.category,
    tx.subCategory || '',
    Array.isArray(tx.tags) ? tx.tags.map((t) => `#${t}`).join(' ') : '',
    tx.fundingSourceName || 'Kas Umum',
    tx.memberName || 'Bersama',
    tx.description || '',
    tx.type === 'income' ? tx.amount : -tx.amount,
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const filename = `kas-keluarga-${options.filenameSlug}.csv`;
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}

function applyRupiahFormat(
  XLSX: typeof XLSXType,
  ws: XLSXType.WorkSheet,
  colIndexes: number[],
  startRowIdx: number,
  endRowIdx: number,
): void {
  for (let r = startRowIdx; r <= endRowIdx; r += 1) {
    for (const c of colIndexes) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell && typeof cell.v === 'number') {
        cell.z = '#,##0';
      }
    }
  }
}

export async function exportLedgerToExcel(
  transactions: TransactionItem[],
  options: LedgerExportOptions,
): Promise<string> {
  const XLSX = await import('xlsx');
  const sorted = sortChronological(transactions);
  const totalIncome = sorted
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = sorted
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netCashflow = totalIncome - totalExpense;

  const ledgerAoa: Array<Array<string | number>> = [
    ['ARSIP BUKU KAS KELUARGA', sanitizeSpreadsheetText(options.familyName || 'Keluarga Saya')],
    ['Periode Arsip', sanitizeSpreadsheetText(options.periodLabel), 'Jumlah Transaksi', sorted.length],
    [
      'Total Pemasukan (Rp)',
      totalIncome,
      'Total Pengeluaran (Rp)',
      totalExpense,
      'Selisih Bersih (Rp)',
      netCashflow,
    ],
    [],
    [
      'No',
      'Tanggal',
      'Jenis',
      'Kategori',
      'Sub-Kategori',
      'Tag',
      'Sumber Dana',
      'Anggota',
      'Keterangan',
      'Pemasukan (Rp)',
      'Pengeluaran (Rp)',
      'Nominal Bersih (Rp)',
    ],
    ...sorted.map((tx, idx) => [
      idx + 1,
      tx.transactionDate,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      sanitizeSpreadsheetText(tx.category),
      sanitizeSpreadsheetText(tx.subCategory || ''),
      sanitizeSpreadsheetText(Array.isArray(tx.tags) ? tx.tags.map((t) => `#${t}`).join(' ') : ''),
      sanitizeSpreadsheetText(tx.fundingSourceName || 'Kas Umum'),
      sanitizeSpreadsheetText(tx.memberName || 'Bersama'),
      sanitizeSpreadsheetText(tx.description || ''),
      tx.type === 'income' ? tx.amount : 0,
      tx.type === 'expense' ? tx.amount : 0,
      tx.type === 'income' ? tx.amount : -tx.amount,
    ]),
    [
      '',
      '',
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      `${sorted.length} transaksi`,
      totalIncome,
      totalExpense,
      netCashflow,
    ],
  ];

  const ledgerSheet = XLSX.utils.aoa_to_sheet(ledgerAoa);
  ledgerSheet['!cols'] = [
    { wch: 5 },
    { wch: 13 },
    { wch: 13 },
    { wch: 24 },
    { wch: 22 },
    { wch: 20 },
    { wch: 18 },
    { wch: 14 },
    { wch: 36 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
  ];
  applyRupiahFormat(XLSX, ledgerSheet, [1, 3, 5], 2, 2);
  applyRupiahFormat(XLSX, ledgerSheet, [9, 10, 11], 5, 5 + sorted.length);

  // Build Sheet 2: Category Recap
  const categoryMap = new Map<string, { type: 'income' | 'expense'; category: string; count: number; total: number }>();
  for (const tx of sorted) {
    const key = `${tx.type}:${tx.category}`;
    const current = categoryMap.get(key) || {
      type: tx.type,
      category: tx.category,
      count: 0,
      total: 0,
    };
    current.count += 1;
    current.total += tx.amount;
    categoryMap.set(key, current);
  }
  const categoryRows = Array.from(categoryMap.values()).sort((a, b) => {
    if (a.type !== b.type) return a.type === 'expense' ? -1 : 1;
    return b.total - a.total;
  });

  const recapAoa: Array<Array<string | number>> = [
    ['REKAP PER KATEGORI', sanitizeSpreadsheetText(options.periodLabel)],
    [],
    ['Jenis', 'Kategori', 'Jumlah Transaksi', 'Total Nominal (Rp)', 'Porsi (%)'],
    ...categoryRows.map((row) => {
      const base = row.type === 'expense' ? totalExpense : totalIncome;
      const share = base > 0 ? Number(((row.total / base) * 100).toFixed(1)) : 0;
      return [
        row.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        sanitizeSpreadsheetText(row.category),
        row.count,
        row.total,
        share,
      ];
    }),
  ];

  const recapSheet = XLSX.utils.aoa_to_sheet(recapAoa);
  recapSheet['!cols'] = [
    { wch: 14 },
    { wch: 26 },
    { wch: 18 },
    { wch: 20 },
    { wch: 12 },
  ];
  applyRupiahFormat(XLSX, recapSheet, [3], 3, 3 + categoryRows.length);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ledgerSheet, 'Buku Kas');
  XLSX.utils.book_append_sheet(wb, recapSheet, 'Rekap Kategori');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const filename = `kas-keluarga-${options.filenameSlug}.xlsx`;
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename);
  return filename;
}
