import {
  ACCOUNT_TYPE_LABELS,
  EXPENSE_CATEGORIES,
  formatMonthLabel,
} from './constants';
import { CategoryBudget, FundingSource, TransactionItem } from '../types/finance';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const REPORT_TABS = ['Ringkasan', 'Buku Kas', 'Sumber Dana', 'Anggaran'] as const;

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
}

export class SheetsAuthExpiredError extends Error {
  constructor(message = 'Sesi izin Google Sheets berakhir. Silakan hubungkan kembali akun Google Anda.') {
    super(message);
    this.name = 'SheetsAuthExpiredError';
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_\-]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  if (/^[a-zA-Z0-9_\-]+$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    throw new SheetsAuthExpiredError();
  }

  if (!response.ok) {
    let message = `Permintaan Google Sheets gagal (${response.status}).`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string,
): Promise<SpreadsheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,sheets.properties.title`,
    accessToken,
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet Tanpa Judul',
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
  };
}

export async function createFamilySpreadsheet(
  accessToken: string,
  title: string,
): Promise<SpreadsheetMetadata> {
  const cleanTitle = title.trim() || 'Laporan Kas Keluarga';
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: cleanTitle,
        locale: 'id_ID',
      },
      sheets: REPORT_TABS.map((tabTitle) => ({
        properties: { title: tabTitle },
      })),
    }),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || cleanTitle,
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
  };
}

export async function readSheetPreview(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
): Promise<string[][]> {
  const encodedRange = encodeURIComponent(`'${sheetTitle.replace(/'/g, "''")}'!A1:G20`);
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodedRange}`,
    accessToken,
  );
  return data.values || [];
}

export interface SyncReportParams {
  monthKey: string;
  familyName: string;
  transactions: TransactionItem[];
  fundingSources: FundingSource[];
  budgets: CategoryBudget[];
}

export async function syncFamilyReportToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  params: SyncReportParams,
): Promise<SpreadsheetMetadata> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);

  // Ensure all 4 structured report tabs exist without assuming Sheet1
  const missingTabs = REPORT_TABS.filter((tab) => !meta.sheetTitles.includes(tab));
  if (missingTabs.length > 0) {
    await sheetsFetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: missingTabs.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });
  }

  // Clear existing contents in the 4 report tabs before writing fresh snapshot
  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: REPORT_TABS.map((tab) => `'${tab}'!A1:Z5000`),
      }),
    },
  );

  const { monthKey, familyName, transactions, fundingSources, budgets } = params;
  const monthTx = transactions.filter((t) => t.transactionDate.startsWith(monthKey));
  const monthIncome = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const monthExpense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const totalInitial = fundingSources.reduce((s, x) => s + x.initialBalance, 0);
  const allIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const allExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalBalance = totalInitial + allIncome - allExpense;

  const budgetMap = new Map<string, number>();
  budgets.forEach((b) => budgetMap.set(b.category, b.monthlyLimit));

  // Tab 1: Ringkasan
  const ringkasanRows: Array<Array<string | number>> = [
    ['LAPORAN KEUANGAN KELUARGA', familyName],
    ['Periode Laporan', formatMonthLabel(monthKey)],
    ['Diperbarui Pada', new Date().toLocaleString('id-ID')],
    [],
    ['RINGKASAN ARUS KAS', 'Nominal (Rp)'],
    ['Total Saldo Seluruh Sumber Dana', totalBalance],
    ['Pemasukan Bulan Terpilih', monthIncome],
    ['Pengeluaran Bulan Terpilih', monthExpense],
    ['Arus Kas Bersih Bulan Terpilih', monthIncome - monthExpense],
    [],
    ['RINCIAN PENGELUARAN PER POS', 'Realisasi Bulan Ini (Rp)', 'Batas Anggaran (Rp)', 'Selisih (Rp)'],
    ...EXPENSE_CATEGORIES.map((cat) => {
      const spent = monthTx
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      const limit = budgetMap.get(cat) ?? 0;
      const diff = limit > 0 ? limit - spent : 0;
      return [cat, spent, limit, diff];
    }),
  ];

  // Tab 2: Buku Kas
  const sortedTx = [...transactions].sort((a, b) =>
    b.transactionDate.localeCompare(a.transactionDate),
  );
  const bukuKasRows: Array<Array<string | number>> = [
    ['Tanggal', 'Jenis', 'Kategori', 'Sumber Dana', 'Anggota', 'Keterangan', 'Nominal (Rp)'],
    ...sortedTx.map((tx) => [
      tx.transactionDate,
      tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
      tx.category,
      tx.fundingSourceName,
      tx.memberName,
      tx.description,
      tx.type === 'income' ? tx.amount : -tx.amount,
    ]),
  ];

  // Tab 3: Sumber Dana
  const sumberDanaRows: Array<Array<string | number>> = [
    ['Nama Sumber Dana', 'Jenis Akun', 'Saldo Awal (Rp)', 'Total Masuk (Rp)', 'Total Keluar (Rp)', 'Saldo Saat Ini (Rp)'],
    ...fundingSources.map((src) => {
      const totalIn = transactions
        .filter((t) => t.fundingSourceId === src.id && t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const totalOut = transactions
        .filter((t) => t.fundingSourceId === src.id && t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      return [
        src.name,
        ACCOUNT_TYPE_LABELS[src.accountType],
        src.initialBalance,
        totalIn,
        totalOut,
        src.initialBalance + totalIn - totalOut,
      ];
    }),
  ];

  // Tab 4: Anggaran
  const anggaranRows: Array<Array<string | number>> = [
    ['Kategori Pengeluaran', 'Batas Bulanan (Rp)', 'Terpakai Bulan Ini (Rp)', 'Sisa / Selisih (Rp)', 'Status'],
    ...EXPENSE_CATEGORIES.map((cat) => {
      const limit = budgetMap.get(cat) ?? 0;
      const spent = monthTx
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      let status = 'Belum diatur';
      if (limit > 0) {
        if (spent > limit) status = 'Melebihi batas';
        else if (spent / limit >= 0.85) status = 'Mendekati batas';
        else status = 'Aman';
      }
      return [cat, limit, spent, limit > 0 ? limit - spent : 0, status];
    }),
  ];

  await sheetsFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: "'Ringkasan'!A1", values: ringkasanRows },
          { range: "'Buku Kas'!A1", values: bukuKasRows },
          { range: "'Sumber Dana'!A1", values: sumberDanaRows },
          { range: "'Anggaran'!A1", values: anggaranRows },
        ],
      }),
    },
  );

  return await getSpreadsheetMetadata(accessToken, spreadsheetId);
}
