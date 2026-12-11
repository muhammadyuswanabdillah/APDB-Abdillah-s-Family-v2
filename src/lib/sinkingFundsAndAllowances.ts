import {
  MemberAllowance,
  SinkingFundCategory,
  SinkingFundEnvelope,
  StaplePriceRecord,
} from '../types/finance';
import { getTodayDateString } from './constants';

export const SINKING_FUND_CATEGORIES: SinkingFundCategory[] = [
  'Pajak & Legal',
  'Ibadah & Qurban',
  'Kendaraan',
  'Pendidikan',
  'Rumah & Renovasi',
  'Kesehatan',
  'Lainnya',
];

function sinkingKey(uid: string): string {
  return `kas_keluarga_sinking_v1_${uid}`;
}

function allowancesKey(uid: string): string {
  return `kas_keluarga_allowances_v1_${uid}`;
}

function staplePricesKey(uid: string): string {
  return `kas_keluarga_staple_prices_v1_${uid}`;
}

export function getSavedSinkingFunds(uid: string): SinkingFundEnvelope[] {
  try {
    const raw = window.localStorage.getItem(sinkingKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SinkingFundEnvelope[]) : [];
  } catch {
    return [];
  }
}

export function saveSinkingFunds(uid: string, list: SinkingFundEnvelope[]): void {
  try {
    window.localStorage.setItem(sinkingKey(uid), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function getSavedAllowances(uid: string): MemberAllowance[] {
  try {
    const raw = window.localStorage.getItem(allowancesKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MemberAllowance[]) : [];
  } catch {
    return [];
  }
}

export function saveAllowances(uid: string, list: MemberAllowance[]): void {
  try {
    window.localStorage.setItem(allowancesKey(uid), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function getSavedStaplePrices(uid: string): StaplePriceRecord[] {
  try {
    const raw = window.localStorage.getItem(staplePricesKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StaplePriceRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveStaplePrices(uid: string, list: StaplePriceRecord[]): void {
  try {
    window.localStorage.setItem(staplePricesKey(uid), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function buildSampleSinkingFunds(): SinkingFundEnvelope[] {
  const now = new Date();
  const futureMonth = (offsetMonths: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const today = getTodayDateString();
  const ts = Date.now();

  return [
    {
      id: `sink-${ts}-1`,
      title: 'Pajak Tahunan PBB & STNK Kendaraan',
      category: 'Pajak & Legal',
      targetAmount: 2_400_000,
      savedAmount: 600_000,
      monthlyAllocation: 200_000,
      targetMonth: futureMonth(9),
      lastContributedMonth: '',
      notes: 'Disisihkan setiap awal bulan agar tidak memberatkan saat jatuh tempo.',
      createdAt: today,
    },
    {
      id: `sink-${ts}-2`,
      title: 'Amplop Qurban Idul Adha Keluarga',
      category: 'Ibadah & Qurban',
      targetAmount: 3_600_000,
      savedAmount: 900_000,
      monthlyAllocation: 300_000,
      targetMonth: futureMonth(8),
      lastContributedMonth: '',
      notes: 'Patungan 1 ekor kambing atau 1/7 sapi bersama keluarga.',
      createdAt: today,
    },
    {
      id: `sink-${ts}-3`,
      title: 'Servis Besar & Ganti Ban Kendaraan',
      category: 'Kendaraan',
      targetAmount: 1_800_000,
      savedAmount: 300_000,
      monthlyAllocation: 150_000,
      targetMonth: futureMonth(10),
      lastContributedMonth: '',
      notes: 'Cadangan servis berkala, oli, dan suku cadang tahunan.',
      createdAt: today,
    },
    {
      id: `sink-${ts}-4`,
      title: 'Daftar Ulang & Seragam Sekolah Anak',
      category: 'Pendidikan',
      targetAmount: 4_800_000,
      savedAmount: 1_200_000,
      monthlyAllocation: 400_000,
      targetMonth: futureMonth(7),
      lastContributedMonth: '',
      notes: 'Kebutuhan buku, seragam, dan perlengkapan tahun ajaran baru.',
      createdAt: today,
    },
  ];
}

export interface SalarySplitPreset {
  id: string;
  label: string;
  description: string;
  ratios: Record<string, number>; // category -> percentage (sum <= 100)
}

export const SALARY_SPLIT_PRESETS: SalarySplitPreset[] = [
  {
    id: 'balanced',
    label: '50 / 30 / 20 Seimbang',
    description: '55% kebutuhan pokok & tagihan, 20% cicilan/orang tua, 15% hiburan/cadangan, sisanya tabungan.',
    ratios: {
      'Keperluan Rumah Tangga': 28,
      'Listrik': 6,
      'Tagihan Internet': 4,
      'BBM': 7,
      'Angsuran Rumah': 20,
      'Kasih Orang Tua': 10,
      'Kesehatan': 5,
      'Pakaian': 5,
      'Dana Liburan': 5,
    },
  },
  {
    id: 'family_first',
    label: 'Keluarga + Cicilan Rumah',
    description: 'Fokus porsi KPR/kontrakan 30% dan dapur rumah tangga 26% agar tetap terkendali.',
    ratios: {
      'Keperluan Rumah Tangga': 26,
      'Angsuran Rumah': 30,
      'Listrik': 6,
      'Tagihan Internet': 4,
      'BBM': 6,
      'Kasih Orang Tua': 8,
      'Kesehatan': 5,
      'Pakaian': 3,
      'Dana Liburan': 4,
    },
  },
  {
    id: 'minimal_debt',
    label: 'Hemat & Fokus Tabungan',
    description: 'Menekan pengeluaran konsumtif agar lebih banyak sisa untuk tabungan & sinking fund.',
    ratios: {
      'Keperluan Rumah Tangga': 24,
      'Listrik': 5,
      'Tagihan Internet': 3,
      'BBM': 5,
      'Angsuran Rumah': 10,
      'Kasih Orang Tua': 10,
      'Kesehatan': 5,
      'Pakaian': 3,
      'Dana Liburan': 5,
    },
  },
];

export function getCurrentWeekBounds(referenceDate = new Date()): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const day = referenceDate.getDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMonday,
  );
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;

  const fmtShort = (d: Date) =>
    `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][d.getMonth()]}`;

  return {
    startDate: fmt(monday),
    endDate: fmt(sunday),
    label: `${fmtShort(monday)} – ${fmtShort(sunday)}`,
  };
}
