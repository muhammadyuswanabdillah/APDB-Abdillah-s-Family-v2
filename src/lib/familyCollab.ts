import { FAMILY_MEMBERS } from './constants';
import {
  BillReminder,
  CategoryBudget,
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyCollabSettings,
  FundingSource,
  SavingsGoal,
  ShoppingWishlistItem,
  TransactionItem,
  TransferRecord,
} from '../types/finance';

function collabStorageKey(uid: string): string {
  return `kas_keluarga_collab_v1_${uid}`;
}

export function generateFamilyCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const prefix = clean.slice(0, 4) || 'KELU';
  const suffix = clean.slice(-4) || '2026';
  return `KAS-${prefix}-${suffix}`;
}

export function getSavedCollabSettings(uid: string): FamilyCollabSettings {
  const defaultMembers = FAMILY_MEMBERS.map((name, idx) => ({
    id: `default-${idx}`,
    name,
    role: name === 'Bersama' ? 'Pencatatan Bersama' : 'Anggota Keluarga',
    email: '',
    addedAt: '2026-07-25',
  }));

  try {
    const raw = window.localStorage.getItem(collabStorageKey(uid));
    if (!raw) {
      return {
        familyCode: generateFamilyCode(uid),
        sharedOwnerUid: '',
        members: defaultMembers,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FamilyCollabSettings>;
    return {
      familyCode: parsed.familyCode || generateFamilyCode(uid),
      sharedOwnerUid: typeof parsed.sharedOwnerUid === 'string' ? parsed.sharedOwnerUid : '',
      members:
        Array.isArray(parsed.members) && parsed.members.length > 0
          ? parsed.members
          : defaultMembers,
    };
  } catch {
    return {
      familyCode: generateFamilyCode(uid),
      sharedOwnerUid: '',
      members: defaultMembers,
    };
  }
}

export function saveCollabSettings(uid: string, settings: FamilyCollabSettings): void {
  try {
    window.localStorage.setItem(collabStorageKey(uid), JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export interface FamilyExportPackage {
  schemaVersion: 1;
  exportedAt: string;
  familyName: string;
  sourceUid: string;
  fundingSources: Array<Pick<FundingSource, 'name' | 'accountType' | 'initialBalance'>>;
  transactions: Array<
    Pick<
      TransactionItem,
      'type' | 'category' | 'amount' | 'fundingSourceName' | 'description' | 'transactionDate' | 'memberName'
    > & {
      subCategory?: string;
      tags?: string[];
    }
  >;
  budgets: Array<Pick<CategoryBudget, 'category' | 'monthlyLimit'>>;
  reminders: Array<
    Pick<
      BillReminder,
      'title' | 'category' | 'amount' | 'dueDay' | 'remindDaysBefore' | 'fundingSourceName' | 'isActive' | 'lastPaidMonth'
    >
  >;
  goals: SavingsGoal[];
  transfers?: TransferRecord[];
  shoppingItems?: ShoppingWishlistItem[];
  debts?: DebtReceivableItem[];
  assets?: FamilyAssetItem[];
}

export const MULTI_ACCOUNT_FIRESTORE_RULES_SNIPPET = `// Tambahkan aturan keluarga bersama pada firestore.rules di Firebase Console:
// 1. Buat koleksi familyGroups/{groupId} dengan field memberUids (array UID) & memberEmails (array email).
// 2. Izinkan akses baca/tulis transaksi jika request.auth.uid == resource.data.ownerId
//    atau request.auth.uid in get(/databases/$(database)/documents/familyGroups/$(resource.data.ownerId)).data.memberUids.`;
