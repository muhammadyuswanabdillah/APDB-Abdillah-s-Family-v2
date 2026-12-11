import { EXPENSE_CATEGORIES, getTodayDateString, INCOME_CATEGORIES } from './constants';
import { matchSmartImportRule } from './importRulesStorage';
import { SmartImportRule, TransactionType } from '../types/finance';

export type CsvImportPreset =
  | 'auto'
  | 'bank_indonesia'
  | 'ewallet_id'
  | 'marketplace_expense'
  | 'marketplace_income';

export interface ParsedCsvData {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export interface CsvColumnMapping {
  dateCol: number;
  descCol: number;
  amountCol: number;
  debitCol: number;
  creditCol: number;
  typeCol: number;
  categoryCol: number;
  memberCol: number;
}

export interface ImportedTransactionDraft {
  id: string;
  selected: boolean;
  transactionDate: string;
  type: TransactionType;
  category: string;
  subCategory: string;
  tags: string[];
  matchedRuleKeyword?: string;
  amount: number;
  description: string;
  memberName: string;
}

function detectDelimiter(sample: string): string {
  const firstLines = sample.split(/\r?\n/).slice(0, 8).join('\n');
  const commaCount = (firstLines.match(/,/g) || []).length;
  const semiCount = (firstLines.match(/;/g) || []).length;
  const tabCount = (firstLines.match(/\t/g) || []).length;
  if (tabCount > commaCount && tabCount > semiCount) return '\t';
  if (semiCount > commaCount) return ';';
  return ',';
}

export function parseCsvText(rawText: string): ParsedCsvData {
  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    return { headers: [], rows: [], delimiter: ',' };
  }

  const delimiter = detectDelimiter(cleanText);
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && ch === delimiter) {
      row.push(cell.trim());
      cell = '';
      continue;
    }

    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        matrix.push(row);
      }
      row = [];
      cell = '';
      continue;
    }

    cell += ch;
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    matrix.push(row);
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [], delimiter };
  }

  // Find the first row that looks like a real bank/marketplace header (skip metadata preamble lines)
  const headerIdx = matrix.findIndex((r) => {
    const nonEmpty = r.filter(Boolean);
    if (nonEmpty.length < 2) return false;
    const joined = nonEmpty.join(' ').toLowerCase();
    return /tanggal|tgl|date|waktu|keterangan|nominal|jumlah|debet|debit|kredit|produk|mutasi|total/.test(
      joined,
    );
  });
  const resolvedIdx =
    headerIdx >= 0 ? headerIdx : Math.max(0, matrix.findIndex((r) => r.filter(Boolean).length >= 2));

  return {
    headers: matrix[resolvedIdx],
    rows: matrix.slice(resolvedIdx + 1),
    delimiter,
  };
}

export function autoDetectColumns(
  headers: string[],
  preset: CsvImportPreset = 'auto',
): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase());
  const findIndex = (patterns: string[]) =>
    lower.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateCol = findIndex([
    'tanggal transaksi',
    'tgl transaksi',
    'waktu pesanan',
    'waktu dibuat',
    'waktu pembayaran',
    'tanggal',
    'tgl',
    'date',
    'waktu',
    'created',
  ]);

  const descCol =
    preset === 'marketplace_expense' || preset === 'marketplace_income'
      ? findIndex([
          'nama produk',
          'produk',
          'keterangan',
          'deskripsi',
          'nama toko',
          'no. pesanan',
          'description',
          'catatan',
          'item',
        ])
      : findIndex([
          'keterangan',
          'uraian',
          'deskripsi',
          'merchant',
          'nama produk',
          'produk',
          'description',
          'catatan',
          'transaksi',
          'detail',
        ]);

  const amountCol =
    preset === 'marketplace_income'
      ? findIndex([
          'total penghasilan',
          'dana dilepaskan',
          'penghasilan bersih',
          'nominal',
          'total pembayaran',
          'jumlah',
          'amount',
          'nilai',
        ])
      : findIndex([
          'total pembayaran',
          'total harga',
          'total pesanan',
          'nominal',
          'jumlah',
          'mutasi',
          'amount',
          'nilai',
          'harga',
        ]);

  return {
    dateCol,
    descCol,
    amountCol,
    debitCol: findIndex(['debet', 'debit', 'uang keluar', 'keluar', 'pengeluaran']),
    creditCol: findIndex(['kredit', 'credit', 'uang masuk', 'masuk', 'pemasukan', 'penghasilan']),
    typeCol: findIndex(['jenis', 'tipe', 'type', 'arus', 'dk', 'd/k', 'dr/cr']),
    categoryCol: findIndex(['kategori', 'category', 'pos']),
    memberCol: findIndex(['anggota', 'member', 'pembeli', 'oleh']),
  };
}

export function parseIndonesianDate(raw: string): string {
  const val = raw.trim();
  if (!val) return getTodayDateString();

  const isoMatch = val.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const dmyMatch = val.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // Short DD/MM without year (common in BCA CSV statements, e.g. "05/12")
  const shortDmy = val.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (shortDmy) {
    const [, d, m] = shortDmy;
    const currentYear = getTodayDateString().slice(0, 4);
    return `${currentYear}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const monthNames: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    mei: '05',
    may: '05',
    jun: '06',
    jul: '07',
    agu: '08',
    ags: '08',
    aug: '08',
    sep: '09',
    okt: '10',
    oct: '10',
    nov: '11',
    nop: '11',
    des: '12',
    dec: '12',
  };
  const textMatch = val.toLowerCase().match(/(\d{1,2})\s+([a-z]{3,})\s+(\d{4})/);
  if (textMatch) {
    const [, d, monRaw, y] = textMatch;
    const m = monthNames[monRaw.slice(0, 3)];
    if (m) return `${y}-${m}-${d.padStart(2, '0')}`;
  }

  return getTodayDateString();
}

export function parseIndonesianAmount(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 0;
  const hasDb = /\b(db|dr|debet|debit)\b/i.test(cleaned);
  const isNeg = cleaned.startsWith('-') || cleaned.includes('(') || hasDb;
  let numPart = cleaned.replace(/rp|idr|db|cr|dr|debet|debit|kredit|credit|\s|\(|\)/gi, '');
  if (/\.\d{3}(?:[.,]|$)/.test(numPart) && numPart.includes(',')) {
    numPart = numPart.replace(/\./g, '').replace(',', '.');
  } else if (/,\d{3}(?:[.,]|$)/.test(numPart) && numPart.includes('.')) {
    numPart = numPart.replace(/,/g, '');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(numPart)) {
    numPart = numPart.replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+$/.test(numPart)) {
    numPart = numPart.replace(/,/g, '');
  } else {
    numPart = numPart.replace(/[^\d.-]/g, '');
  }

  const parsed = Math.round(Math.abs(Number(numPart) || 0));
  return isNeg ? -parsed : parsed;
}

export function inferCategory(description: string, type: TransactionType, rawCategory?: string): string {
  const exactList = type === 'income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
  if (rawCategory) {
    const found = exactList.find((c) => c.toLowerCase() === rawCategory.trim().toLowerCase());
    if (found) return found;
  }

  const text = `${rawCategory || ''} ${description}`.toLowerCase();

  if (type === 'income') {
    if (/gaji|payroll|salary|tunjangan/.test(text)) return 'Gaji Bulanan';
    if (/bonus|thr|insentif/.test(text)) return 'Bonus & Tunjangan';
    if (/dividen|bunga|deposito|reksadana|saham|invest/.test(text)) return 'Investasi & Dividen';
    if (/shopee|tokopedia|tiktok|lazada|jual|omzet|usaha|order|pencairan/.test(text)) {
      return 'Usaha & Sampingan';
    }
    return 'Sumber Dana Lainnya';
  }

  if (/pln|listrik|token|kwh/.test(text)) return 'Listrik';
  if (/internet|wifi|indihome|biznet|firstmedia|myrepublic|telkom|paket data|pulsa/.test(text)) {
    return 'Tagihan Internet';
  }
  if (/kpr|cicilan|angsuran|kredit rumah|btn|mortg/.test(text)) return 'Angsuran Rumah';
  if (/orang tua|ibu|ayah|bapak|mama|papa|kiriman/.test(text)) return 'Kasih Orang Tua';
  if (/pertamina|shell|bbm|bensin|pertalite|pertamax|solar|spbu/.test(text)) return 'BBM';
  if (/kereta|kai|krl|commuter|mrt|lrt|whoosh/.test(text)) return 'Tiket Kereta';
  if (/parkir|stasiun/.test(text)) return 'Parkir Stasiun';
  if (/hotel|tiket pesawat|wisata|liburan|traveloka|tiket\.com/.test(text)) return 'Dana Liburan';
  return 'Keperluan Rumah Tangga';
}

export function buildDraftsFromCsv(
  parsed: ParsedCsvData,
  mapping: CsvColumnMapping,
  defaultSourceMode: CsvImportPreset,
  importRules: SmartImportRule[] = [],
): ImportedTransactionDraft[] {
  return parsed.rows
    .map((cols, idx): ImportedTransactionDraft | null => {
      const rawDate = mapping.dateCol >= 0 ? cols[mapping.dateCol] || '' : '';
      const rawDesc =
        mapping.descCol >= 0 ? cols[mapping.descCol] || '' : cols.filter(Boolean).slice(0, 2).join(' · ');
      const rawCat = mapping.categoryCol >= 0 ? cols[mapping.categoryCol] || '' : '';
      const rawMember = mapping.memberCol >= 0 ? cols[mapping.memberCol] || '' : 'Bersama';
      const rawType = mapping.typeCol >= 0 ? (cols[mapping.typeCol] || '').toLowerCase() : '';

      let amount = 0;
      let txType: TransactionType = 'expense';

      if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
        const debitVal = mapping.debitCol >= 0 ? Math.abs(parseIndonesianAmount(cols[mapping.debitCol] || '')) : 0;
        const creditVal = mapping.creditCol >= 0 ? Math.abs(parseIndonesianAmount(cols[mapping.creditCol] || '')) : 0;
        if (creditVal > 0 && debitVal === 0) {
          amount = creditVal;
          txType = 'income';
        } else if (debitVal > 0) {
          amount = debitVal;
          txType = 'expense';
        }
      }

      if (amount === 0 && mapping.amountCol >= 0) {
        const rawAmountCell = cols[mapping.amountCol] || '';
        const hasCrSuffix = /\b(cr|kredit|credit)\b/i.test(rawAmountCell);
        const hasDbSuffix = /\b(db|dr|debet|debit)\b/i.test(rawAmountCell);
        const val = parseIndonesianAmount(rawAmountCell);

        if (val < 0 || hasDbSuffix) {
          amount = Math.abs(val);
          txType = 'expense';
        } else {
          amount = val;
          if (hasCrSuffix || /^(cr|k)$/.test(rawType.trim()) || /masuk|income|kredit|credit|pencairan|penjualan/.test(rawType)) {
            txType = 'income';
          } else if (/^(db|dr|d)$/.test(rawType.trim()) || /keluar|expense|debet|debit|belanja/.test(rawType)) {
            txType = 'expense';
          } else if (defaultSourceMode === 'marketplace_income') {
            txType = 'income';
          } else if (defaultSourceMode === 'marketplace_expense') {
            txType = 'expense';
          } else {
            txType = /gaji|pencairan|penjualan|masuk|top up masuk|\bcr\b/.test(rawDesc.toLowerCase())
              ? 'income'
              : 'expense';
          }
        }
      }

      if (amount <= 0) return null;

      const cleanDesc = rawDesc.trim() || 'Transaksi Impor CSV';
      const matchedRule = matchSmartImportRule(cleanDesc, importRules);

      let finalType = txType;
      if (matchedRule && mapping.debitCol < 0 && mapping.creditCol < 0 && mapping.typeCol < 0) {
        finalType = matchedRule.type;
      }

      const validCats: readonly string[] =
        finalType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const finalCategory =
        matchedRule && matchedRule.type === finalType && validCats.includes(matchedRule.category)
          ? matchedRule.category
          : inferCategory(cleanDesc, finalType, rawCat);

      return {
        id: `csv-${idx}-${Date.now()}`,
        selected: true,
        transactionDate: parseIndonesianDate(rawDate),
        type: finalType,
        category: finalCategory,
        subCategory: matchedRule?.subCategory || '',
        tags: matchedRule?.tags ? [...matchedRule.tags] : [],
        matchedRuleKeyword: matchedRule?.keyword,
        amount,
        description: cleanDesc.slice(0, 150),
        memberName: rawMember.trim().slice(0, 40) || 'Bersama',
      };
    })
    .filter((item): item is ImportedTransactionDraft => item !== null);
}
