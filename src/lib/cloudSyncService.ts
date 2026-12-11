import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getTodayDateString, SCHEMA_LIMITS } from './constants';
import { EventBudgetPlan } from './eventBudgetsStorage';
import {
  CurrencyRatesToIdr,
  getDefaultCurrencyRates,
  WarrantyTaxItem,
} from './warrantyStorage';
import {
  DebtReceivableItem,
  FamilyAssetItem,
  FamilyCollabSettings,
  MemberAllowance,
  SavingsGoal,
  ShoppingWishlistItem,
  SinkingFundEnvelope,
  StaplePriceRecord,
  TransferRecord,
} from '../types/finance';

export function sanitizeDocId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
  return s.length > 0 ? s : fallback;
}

function clampAmount(val: number | undefined | null, min = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.min(Math.max(num, min), SCHEMA_LIMITS.MAX_AMOUNT);
}

function validDateOrFallback(val: string | undefined | null, fallback = ''): string {
  if (typeof val === 'string' && SCHEMA_LIMITS.DATE_PATTERN.test(val)) return val;
  return fallback;
}

function validMonthOrEmpty(val: string | undefined | null): string {
  if (typeof val === 'string' && SCHEMA_LIMITS.MONTH_PATTERN.test(val)) return val;
  return '';
}

async function upsertDocClean(
  collectionName: string,
  rawId: string,
  ownerId: string,
  fields: Record<string, unknown>,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(rawId, collectionName);
  const path = `${collectionName}/${docId}`;
  const ref = doc(db, collectionName, docId);

  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function deleteDocClean(collectionName: string, rawId: string): Promise<void> {
  const docId = sanitizeDocId(rawId, collectionName);
  const path = `${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(db, collectionName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Goals ---
function buildGoalFields(g: SavingsGoal) {
  return {
    title: clampStr(g.title, 100, 'Target Tabungan'),
    category: clampStr(g.category, 60, 'Lainnya'),
    targetAmount: clampAmount(g.targetAmount, 1),
    savedAmount: clampAmount(g.savedAmount, 0),
    targetDate: validMonthOrEmpty(g.targetDate),
    linkedSourceId: g.linkedSourceId ? sanitizeDocId(g.linkedSourceId, 'src') : '',
    notes: clampStr(g.notes, 200, ''),
  };
}

export async function upsertCloudGoal(
  uid: string,
  goal: SavingsGoal,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(goal.id, 'goal');
  const path = `familyGoals/${docId}`;
  const ref = doc(db, 'familyGoals', docId);
  const fields = buildGoalFields(goal);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: validDateOrFallback(goal.createdAt, getTodayDateString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudGoal = (id: string) => deleteDocClean('familyGoals', id);

// --- Debts & Receivables ---
function buildDebtFields(d: DebtReceivableItem) {
  const payments = Array.isArray(d.payments)
    ? d.payments.slice(0, 50).map((p) => ({
        id: clampStr(p.id, 60, `pay-${Date.now()}`),
        amount: clampAmount(p.amount, 0),
        date: validDateOrFallback(p.date, getTodayDateString()),
        note: clampStr(p.note, 120, ''),
      }))
    : [];
  return {
    kind: d.kind === 'receivable' ? 'receivable' : 'debt',
    counterparty: clampStr(d.counterparty, 80, 'Pihak Lain'),
    title: clampStr(d.title, 100, 'Catatan Hutang'),
    totalAmount: clampAmount(d.totalAmount, 1),
    paidAmount: clampAmount(d.paidAmount, 0),
    dueDate: validDateOrFallback(d.dueDate, ''),
    notes: clampStr(d.notes, 200, ''),
    payments,
  };
}

export async function upsertCloudDebt(
  uid: string,
  item: DebtReceivableItem,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(item.id, 'debt');
  const path = `familyDebts/${docId}`;
  const ref = doc(db, 'familyDebts', docId);
  const fields = buildDebtFields(item);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: validDateOrFallback(item.createdAt, getTodayDateString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudDebt = (id: string) => deleteDocClean('familyDebts', id);

// --- Shopping & Cart ---
function buildShoppingFields(item: ShoppingWishlistItem) {
  const priority =
    item.priority === 'Bulanan' || item.priority === 'Wishlist' ? item.priority : 'Penting';
  return {
    title: clampStr(item.title, 100, 'Barang Belanja'),
    category: clampStr(item.category, 60, 'Keperluan Rumah Tangga'),
    estimatedPrice: clampAmount(item.estimatedPrice, 0),
    actualPrice: clampAmount(item.actualPrice ?? item.estimatedPrice, 0),
    quantity: Math.min(Math.max(Math.round(Number(item.quantity) || 1), 1), 999),
    priority,
    checked: Boolean(item.checked),
    inCart: Boolean(item.inCart),
    notes: clampStr(item.notes, 160, ''),
  };
}

export async function upsertCloudShoppingItem(
  uid: string,
  item: ShoppingWishlistItem,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(item.id, 'shop');
  const path = `familyShopping/${docId}`;
  const ref = doc(db, 'familyShopping', docId);
  const fields = buildShoppingFields(item);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: validDateOrFallback(item.createdAt, getTodayDateString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudShoppingItem = (id: string) => deleteDocClean('familyShopping', id);

// --- Assets ---
function buildAssetFields(asset: FamilyAssetItem) {
  return {
    name: clampStr(asset.name, 100, 'Aset Keluarga'),
    category: clampStr(asset.category, 60, 'Deposito & Lainnya'),
    estimatedValue: clampAmount(asset.estimatedValue, 0),
    goldGrams: Math.min(Math.max(Number(asset.goldGrams) || 0, 0), 1_000_000),
    notes: clampStr(asset.notes, 200, ''),
    updatedAtStr: validDateOrFallback(asset.updatedAt, getTodayDateString()),
  };
}

export const upsertCloudAsset = (
  uid: string,
  asset: FamilyAssetItem,
  knownCloudIds?: Set<string>,
) => upsertDocClean('familyAssets', asset.id, uid, buildAssetFields(asset), knownCloudIds);

export const deleteCloudAsset = (id: string) => deleteDocClean('familyAssets', id);

// --- Transfers ---
function buildTransferFields(tr: TransferRecord) {
  return {
    fromSourceId: sanitizeDocId(tr.fromSourceId || 'src_from', 'src'),
    fromSourceName: clampStr(tr.fromSourceName, 60, 'Sumber Asal'),
    toSourceId: sanitizeDocId(tr.toSourceId || 'src_to', 'src'),
    toSourceName: clampStr(tr.toSourceName, 60, 'Sumber Tujuan'),
    amount: clampAmount(tr.amount, 1),
    transferDate: validDateOrFallback(tr.transferDate, getTodayDateString()),
    memberName: clampStr(tr.memberName, 60, 'Bersama'),
    notes: clampStr(tr.notes, 160, ''),
  };
}

export async function upsertCloudTransfer(
  uid: string,
  tr: TransferRecord,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(tr.id, 'trf');
  const path = `familyTransfers/${docId}`;
  const ref = doc(db, 'familyTransfers', docId);
  const fields = buildTransferFields(tr);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: clampStr(tr.createdAt, 40, new Date().toISOString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudTransfer = (id: string) => deleteDocClean('familyTransfers', id);

// --- Event Budgets ---
function buildEventBudgetFields(plan: EventBudgetPlan) {
  const items = Array.isArray(plan.items)
    ? plan.items.slice(0, 50).map((it) => ({
        id: clampStr(it.id, 60, `evti-${Date.now()}`),
        title: clampStr(it.title, 80, 'Pos Acara'),
        estimatedAmount: clampAmount(it.estimatedAmount, 0),
        actualAmount: clampAmount(it.actualAmount, 0),
        paid: Boolean(it.paid),
      }))
    : [];
  return {
    title: clampStr(plan.title, 90, 'Rencana Acara'),
    category: clampStr(plan.category, 60, 'Lainnya'),
    eventDate: validDateOrFallback(plan.eventDate, ''),
    targetBudget: clampAmount(plan.targetBudget, 0),
    notes: clampStr(plan.notes, 180, ''),
    items,
  };
}

export async function upsertCloudEventBudget(
  uid: string,
  plan: EventBudgetPlan,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(plan.id, 'evt');
  const path = `familyEventBudgets/${docId}`;
  const ref = doc(db, 'familyEventBudgets', docId);
  const fields = buildEventBudgetFields(plan);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: clampStr(plan.createdAt, 40, new Date().toISOString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudEventBudget = (id: string) => deleteDocClean('familyEventBudgets', id);

// --- Warranties & STNK ---
function buildWarrantyFields(item: WarrantyTaxItem) {
  return {
    name: clampStr(item.name, 100, 'Dokumen / Garansi'),
    category: clampStr(item.category, 60, 'Pajak & STNK'),
    referenceNumber: clampStr(item.referenceNumber, 80, ''),
    expiryDate: validDateOrFallback(item.expiryDate, getTodayDateString()),
    estimatedCost: clampAmount(item.estimatedCost, 0),
    notes: clampStr(item.notes, 180, ''),
    updatedAtStr: validDateOrFallback(item.updatedAt, getTodayDateString()),
  };
}

export const upsertCloudWarranty = (
  uid: string,
  item: WarrantyTaxItem,
  knownCloudIds?: Set<string>,
) => upsertDocClean('familyWarranties', item.id, uid, buildWarrantyFields(item), knownCloudIds);

export const deleteCloudWarranty = (id: string) => deleteDocClean('familyWarranties', id);

// --- Sinking Funds ---
function buildSinkingFundFields(sf: SinkingFundEnvelope) {
  return {
    title: clampStr(sf.title, 100, 'Amplop Sinking Fund'),
    category: clampStr(sf.category, 60, 'Lainnya'),
    targetAmount: clampAmount(sf.targetAmount, 1),
    savedAmount: clampAmount(sf.savedAmount, 0),
    monthlyAllocation: clampAmount(sf.monthlyAllocation, 0),
    targetMonth: validMonthOrEmpty(sf.targetMonth),
    lastContributedMonth: validMonthOrEmpty(sf.lastContributedMonth),
    notes: clampStr(sf.notes, 180, ''),
  };
}

export async function upsertCloudSinkingFund(
  uid: string,
  sf: SinkingFundEnvelope,
  knownCloudIds?: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(sf.id, 'sink');
  const path = `familySinkingFunds/${docId}`;
  const ref = doc(db, 'familySinkingFunds', docId);
  const fields = buildSinkingFundFields(sf);
  try {
    let exists = knownCloudIds ? knownCloudIds.has(docId) : false;
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      await updateDoc(ref, { ...fields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...fields,
        createdAtStr: validDateOrFallback(sf.createdAt, getTodayDateString()),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const deleteCloudSinkingFund = (id: string) => deleteDocClean('familySinkingFunds', id);

// --- Weekly Member Allowances ---
function buildAllowanceFields(al: MemberAllowance) {
  return {
    memberName: clampStr(al.memberName, 60, 'Anggota'),
    weeklyLimit: clampAmount(al.weeklyLimit, 0),
    notes: clampStr(al.notes, 160, ''),
    updatedAtStr: validDateOrFallback(al.updatedAt, getTodayDateString()),
  };
}

export const upsertCloudAllowance = (
  uid: string,
  al: MemberAllowance,
  knownCloudIds?: Set<string>,
) => upsertDocClean('familyAllowances', al.id, uid, buildAllowanceFields(al), knownCloudIds);

export const deleteCloudAllowance = (id: string) => deleteDocClean('familyAllowances', id);

// --- Staple Prices ---
function buildStaplePriceFields(sp: StaplePriceRecord) {
  return {
    itemName: clampStr(sp.itemName, 80, 'Kebutuhan Pokok'),
    unitLabel: clampStr(sp.unitLabel, 40, 'per pcs'),
    price: clampAmount(sp.price, 1),
    storeName: clampStr(sp.storeName, 60, ''),
    recordedDate: validDateOrFallback(sp.recordedDate, getTodayDateString()),
    notes: clampStr(sp.notes, 160, ''),
  };
}

export const upsertCloudStaplePrice = (
  uid: string,
  sp: StaplePriceRecord,
  knownCloudIds?: Set<string>,
) => upsertDocClean('familyStaplePrices', sp.id, uid, buildStaplePriceFields(sp), knownCloudIds);

export const deleteCloudStaplePrice = (id: string) => deleteDocClean('familyStaplePrices', id);

// --- User Preferences (goldPricePerGram, fxRates, collabSettings) ---
export interface CloudUserPreferences {
  uid: string;
  goldPricePerGram: number;
  fxRates: CurrencyRatesToIdr;
  familyCode: string;
  sharedOwnerUid: string;
  collabMembers: FamilyCollabSettings['members'];
}

export async function saveCloudUserPreferences(
  uid: string,
  prefs: {
    goldPricePerGram: number;
    fxRates: CurrencyRatesToIdr;
    collabSettings: FamilyCollabSettings;
  },
): Promise<void> {
  const docId = sanitizeDocId(uid, 'uid');
  const path = `userPreferences/${docId}`;
  const ref = doc(db, 'userPreferences', docId);
  const defaults = getDefaultCurrencyRates();
  const cleanRates: CurrencyRatesToIdr = {
    USD: Number(prefs.fxRates.USD) > 0 ? Number(prefs.fxRates.USD) : defaults.USD,
    SAR: Number(prefs.fxRates.SAR) > 0 ? Number(prefs.fxRates.SAR) : defaults.SAR,
    SGD: Number(prefs.fxRates.SGD) > 0 ? Number(prefs.fxRates.SGD) : defaults.SGD,
    MYR: Number(prefs.fxRates.MYR) > 0 ? Number(prefs.fxRates.MYR) : defaults.MYR,
    JPY: Number(prefs.fxRates.JPY) > 0 ? Number(prefs.fxRates.JPY) : defaults.JPY,
    EUR: Number(prefs.fxRates.EUR) > 0 ? Number(prefs.fxRates.EUR) : defaults.EUR,
    GBP: Number(prefs.fxRates.GBP) > 0 ? Number(prefs.fxRates.GBP) : defaults.GBP,
    AUD: Number(prefs.fxRates.AUD) > 0 ? Number(prefs.fxRates.AUD) : defaults.AUD,
  };
  const safeGold = Math.min(Math.max(Math.round(prefs.goldPricePerGram || 1_550_000), 100_000), 100_000_000);
  const safeMembers = Array.isArray(prefs.collabSettings.members)
    ? prefs.collabSettings.members.slice(0, 20).map((m) => ({
        id: clampStr(m.id, 60, `m-${Date.now()}`),
        name: clampStr(m.name, 60, 'Anggota'),
        role: clampStr(m.role, 60, 'Anggota Keluarga'),
        email: clampStr(m.email, 120, ''),
        addedAt: clampStr(m.addedAt, 20, getTodayDateString()),
      }))
    : [];

  const updateFields = {
    goldPricePerGram: safeGold,
    fxRates: cleanRates,
    familyCode: clampStr(prefs.collabSettings.familyCode, 40, 'KAS-KELUARGA'),
    sharedOwnerUid: prefs.collabSettings.sharedOwnerUid
      ? sanitizeDocId(prefs.collabSettings.sharedOwnerUid, 'partner')
      : '',
    collabMembers: safeMembers,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        uid: docId,
        ...updateFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Safe One-Time Local -> Cloud Batch Migration ---
export async function migrateCollectionToCloudBatch<T extends { id: string }>(
  uid: string,
  collectionName: string,
  items: T[],
  buildDoc: (item: T) => Record<string, unknown>,
): Promise<void> {
  if (!uid || items.length === 0) return;
  const migrationFlagKey = `kas_cloud_migrated_${collectionName}_${uid}`;
  try {
    if (window.localStorage.getItem(migrationFlagKey) === '1') return;
  } catch {
    // proceed
  }

  const slice = items.slice(0, 200);
  const batch = writeBatch(db);
  for (const item of slice) {
    const id = sanitizeDocId(item.id, collectionName);
    const ref = doc(db, collectionName, id);
    batch.set(ref, {
      ownerId: uid,
      ...buildDoc(item),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
    try {
      window.localStorage.setItem(migrationFlagKey, '1');
    } catch {
      // ignore
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionName);
  }
}

export const cloudMigrationBuilders = {
  goal: (g: SavingsGoal) => ({
    ...buildGoalFields(g),
    createdAtStr: validDateOrFallback(g.createdAt, getTodayDateString()),
  }),
  debt: (d: DebtReceivableItem) => ({
    ...buildDebtFields(d),
    createdAtStr: validDateOrFallback(d.createdAt, getTodayDateString()),
  }),
  shopping: (s: ShoppingWishlistItem) => ({
    ...buildShoppingFields(s),
    createdAtStr: validDateOrFallback(s.createdAt, getTodayDateString()),
  }),
  asset: (a: FamilyAssetItem) => buildAssetFields(a),
  transfer: (t: TransferRecord) => ({
    ...buildTransferFields(t),
    createdAtStr: clampStr(t.createdAt, 40, new Date().toISOString()),
  }),
  eventBudget: (e: EventBudgetPlan) => ({
    ...buildEventBudgetFields(e),
    createdAtStr: clampStr(e.createdAt, 40, new Date().toISOString()),
  }),
  warranty: (w: WarrantyTaxItem) => buildWarrantyFields(w),
  sinkingFund: (sf: SinkingFundEnvelope) => ({
    ...buildSinkingFundFields(sf),
    createdAtStr: validDateOrFallback(sf.createdAt, getTodayDateString()),
  }),
  allowance: (al: MemberAllowance) => buildAllowanceFields(al),
  staplePrice: (sp: StaplePriceRecord) => buildStaplePriceFields(sp),
};
