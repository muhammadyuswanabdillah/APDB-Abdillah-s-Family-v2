import { SmartImportRule, TransactionType } from '../types/finance';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './constants';
import { normalizeTagLabel } from './subCategoriesStorage';

function getImportRulesStorageKey(uid: string): string {
  return `kas_keluarga_import_rules_v1_${uid}`;
}

export const DEFAULT_SMART_IMPORT_RULES: SmartImportRule[] = [
  {
    id: 'rule-builtin-pln',
    keyword: 'pln',
    matchMode: 'contains',
    type: 'expense',
    category: 'Listrik',
    subCategory: 'Token Listrik Prabayar',
    tags: ['rutin', 'listrik'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-indihome',
    keyword: 'indihome',
    matchMode: 'contains',
    type: 'expense',
    category: 'Tagihan Internet',
    subCategory: 'Wi-Fi / Fiber Rumah',
    tags: ['rutin', 'wifi'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-biznet',
    keyword: 'biznet',
    matchMode: 'contains',
    type: 'expense',
    category: 'Tagihan Internet',
    subCategory: 'Wi-Fi / Fiber Rumah',
    tags: ['rutin', 'wifi'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-minimarket',
    keyword: 'alfamart',
    matchMode: 'contains',
    type: 'expense',
    category: 'Keperluan Rumah Tangga',
    subCategory: 'Belanja Dapur & Sembako',
    tags: ['harian'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-indomaret',
    keyword: 'indomaret',
    matchMode: 'contains',
    type: 'expense',
    category: 'Keperluan Rumah Tangga',
    subCategory: 'Belanja Dapur & Sembako',
    tags: ['harian'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-pertamina',
    keyword: 'pertamina',
    matchMode: 'contains',
    type: 'expense',
    category: 'BBM',
    subCategory: 'Bensin Mobil Keluarga',
    tags: ['transport'],
    isActive: true,
    isBuiltin: true,
  },
  {
    id: 'rule-builtin-krl',
    keyword: 'krl',
    matchMode: 'contains',
    type: 'expense',
    category: 'Tiket Kereta',
    subCategory: 'KRL Commuter Line',
    tags: ['komuter'],
    isActive: true,
    isBuiltin: true,
  },
];

export function getSavedImportRules(uid: string): SmartImportRule[] {
  try {
    const raw = window.localStorage.getItem(getImportRulesStorageKey(uid));
    if (!raw) {
      return DEFAULT_SMART_IMPORT_RULES;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_SMART_IMPORT_RULES;
    return parsed
      .filter((r): r is SmartImportRule => Boolean(r && typeof r === 'object' && typeof (r as SmartImportRule).keyword === 'string'))
      .map((r) => {
        const type: TransactionType = r.type === 'income' ? 'income' : 'expense';
        const matchMode: SmartImportRule['matchMode'] =
          r.matchMode === 'startsWith' ? 'startsWith' : 'contains';
        const validCats: readonly string[] = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
        const category = validCats.includes(r.category) ? r.category : validCats[0];
        return {
          id: String(r.id || `rule-${Date.now()}`),
          keyword: String(r.keyword).trim().slice(0, 60),
          matchMode,
          type,
          category,
          subCategory: typeof r.subCategory === 'string' ? r.subCategory.trim().slice(0, 60) : '',
          tags: Array.isArray(r.tags)
            ? r.tags.map(normalizeTagLabel).filter(Boolean).slice(0, 8)
            : [],
          isActive: r.isActive !== false,
          isBuiltin: Boolean(r.isBuiltin),
        };
      })
      .filter((r) => r.keyword.length > 0);
  } catch {
    return DEFAULT_SMART_IMPORT_RULES;
  }
}

export function saveImportRules(uid: string, rules: SmartImportRule[]): void {
  try {
    window.localStorage.setItem(getImportRulesStorageKey(uid), JSON.stringify(rules.slice(0, 80)));
  } catch {
    // ignore quota errors
  }
}

export function matchSmartImportRule(
  description: string,
  rules: SmartImportRule[],
): SmartImportRule | null {
  const hay = description.trim().toLowerCase();
  if (!hay) return null;
  for (const rule of rules) {
    if (!rule.isActive) continue;
    const kw = rule.keyword.trim().toLowerCase();
    if (!kw) continue;
    if (rule.matchMode === 'startsWith') {
      if (hay.startsWith(kw)) return rule;
    } else if (hay.includes(kw)) {
      return rule;
    }
  }
  return null;
}
