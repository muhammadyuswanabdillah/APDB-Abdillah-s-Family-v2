export type EventBudgetCategory =
  | 'Mudik & Lebaran'
  | 'Liburan Keluarga'
  | 'Acara & Syukuran'
  | 'Renovasi & Rumah'
  | 'Sekolah & Kursus'
  | 'Lainnya';

export const EVENT_BUDGET_CATEGORIES: EventBudgetCategory[] = [
  'Mudik & Lebaran',
  'Liburan Keluarga',
  'Acara & Syukuran',
  'Renovasi & Rumah',
  'Sekolah & Kursus',
  'Lainnya',
];

export interface EventBudgetItem {
  id: string;
  title: string;
  estimatedAmount: number;
  actualAmount: number;
  paid: boolean;
}

export interface EventBudgetPlan {
  id: string;
  title: string;
  category: EventBudgetCategory;
  eventDate: string; // YYYY-MM-DD or ''
  targetBudget: number;
  notes: string;
  items: EventBudgetItem[];
  createdAt: string;
}

const STORAGE_PREFIX = 'kas_keluarga_event_budgets_';

export function getSavedEventBudgets(uid: string): EventBudgetPlan[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EventBudgetPlan[]) : [];
  } catch {
    return [];
  }
}

export function saveEventBudgets(uid: string, plans: EventBudgetPlan[]): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(plans));
  } catch {
    // ignore storage failures
  }
}

export function buildSampleMudikPlan(): EventBudgetPlan {
  const year = new Date().getFullYear();
  return {
    id: `evt-${Date.now()}`,
    title: 'Rencana Mudik & Silaturahmi Keluarga',
    category: 'Mudik & Lebaran',
    eventDate: `${year}-04-10`,
    targetBudget: 6_500_000,
    notes: 'Perkiraan biaya perjalanan pulang kampung, BBM, oleh-oleh, dan angpau keluarga.',
    createdAt: new Date().toISOString(),
    items: [
      {
        id: `evti-${Date.now()}-1`,
        title: 'Tiket Kereta / BBM & Tol PP',
        estimatedAmount: 2_200_000,
        actualAmount: 0,
        paid: false,
      },
      {
        id: `evti-${Date.now()}-2`,
        title: 'Oleh-oleh & Bingkisan Orang Tua',
        estimatedAmount: 1_500_000,
        actualAmount: 0,
        paid: false,
      },
      {
        id: `evti-${Date.now()}-3`,
        title: 'Amplop Keponakan & Kerabat',
        estimatedAmount: 1_300_000,
        actualAmount: 0,
        paid: false,
      },
      {
        id: `evti-${Date.now()}-4`,
        title: 'Konsumsi & Cadangan Darurat Perjalanan',
        estimatedAmount: 1_500_000,
        actualAmount: 0,
        paid: false,
      },
    ],
  };
}
