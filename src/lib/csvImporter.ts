import { EXPENSE_CATEGORIES, getTodayDateString, INCOME_CATEGORIES } from './constants';
import { TransactionType } from '../types/finance';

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
  amount: number;
  description: string;
  memberName: string;
}

function detectDelimiter(sample: string): string {
  const firstLines = sample.split(/\r?\n/).slice(0, 5).join('\n');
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

  // Find the first row that looks like a real header (at least 2 non-empty cells)
  const headerIdx = matrix.findIndex((r) => r.filter(Boolean).length >= 2);
  if (headerIdx === -1) {
    return { headers: matrix[0], rows: matrix.slice(1), delimiter };
  }

  return {
    headers: matrix[headerIdx],
    rows: matrix.slice(headerIdx + 1),
    delimiter,
  };
}

export function autoDetectColumns(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase());

  const findIndex = (patterns: string[]) =>
    lower.findIndex((h) => patterns.some((p) => h.includes(p)));

  return {
    dateCol: findIndex(['tanggal', 'tgl', 'date', 'waktu pesanan', 'waktu dibuat', 'created']),
    descCol: findIndex([
      'keterangan',
      'deskripsi',
      'nama produk',
      'produk',
      'uraian',
      'description',
      'catatan',
      'item',
      'detail',
    ]),
    amountCol: findIndex([
      'nominal',
      'jumlah',
      'total pembayaran',
      'total harga',
      'total pesanan',
      'amount',
      'nilai',
      'harga',
    ]),
    debitCol: findIndex(['debet', 'debit', 'keluar', 'pengeluaran']),
    creditCol: findIndex(['kredit', 'credit', 'masuk', 'pemasukan', 'penghasilan']),
    typeCol: findIndex(['jenis', 'tipe', 'type', 'arus', 'mutasi']),
    categoryCol: findIndex(['kategori', 'category', 'pos']),
    memberCol: findIndex(['anggota', 'member', 'pembeli', 'oleh']),
  };
}

export function parseIndonesianDate(raw: string): string {
  const val = raw.trim();
  if (!val) return getTodayDateString();

  // YYYY-MM-DD or YYYY/MM/DD (with optional timestamp)
  const isoMatch = val.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = val.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD MMM YYYY (Indonesian/English short months)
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
  const isNeg = cleaned.startsWith('-') || cleaned.includes('(');
  // Remove Rp, IDR, spaces
  let numPart = cleaned.replace(/rp|idr|\s|\(|\)/gi, '');
  // Handle Indonesian "1.250.000,00" vs US "1,250,000.00"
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
  if (/internet|wifi|indihome|biznet|firstmedia|myrepublic|telkom|paket data/.test(text)) {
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
  defaultSourceMode: 'marketplace_expense' | 'marketplace_income' | 'auto',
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
        const val = parseIndonesianAmount(cols[mapping.amountCol] || '');
        if (val < 0) {
          amount = Math.abs(val);
          txType = 'expense';
        } else {
          amount = val;
          if (/masuk|income|kredit|credit|pencairan|penjualan/.test(rawType)) {
            txType = 'income';
          } else if (/keluar|expense|debet|debit|belanja/.test(rawType)) {
            txType = 'expense';
          } else if (defaultSourceMode === 'marketplace_income') {
            txType = 'income';
          } else if (defaultSourceMode === 'marketplace_expense') {
            txType = 'expense';
          } else {
            txType = /gaji|pencairan|penjualan|masuk|cr\b/.test(rawDesc.toLowerCase()) ? 'income' : 'expense';
          }
        }
      }

      if (amount <= 0) return null;

      const cleanDesc = rawDesc.trim() || 'Transaksi Impor CSV';
      return {
        id: `csv-${idx}-${Date.now()}`,
        selected: true,
        transactionDate: parseIndonesianDate(rawDate),
        type: txType,
        category: inferCategory(cleanDesc, txType, rawCat),
        amount,
        description: cleanDesc.slice(0, 150),
        memberName: rawMember.trim().slice(0, 40) || 'Bersama',
      };
    })
    .filter((item): item is ImportedTransactionDraft => item !== null);
}
