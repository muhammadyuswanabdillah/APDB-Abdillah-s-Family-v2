import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getCurrentMonthKey, SCHEMA_LIMITS } from './constants';
import { AccountType, TransactionType, UserProfile } from '../types/finance';

function clampText(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

export async function ensureUserProfile(user: User): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const displayName = clampText(user.displayName || 'Anggota Keluarga', SCHEMA_LIMITS.FAMILY_NAME_MAX, 'Keluarga');
    const email = clampText(user.email || 'user@example.com', 150, 'user@example.com');
    const familyName = clampText(
      user.displayName ? `Keluarga ${user.displayName.split(' ')[0]}` : 'Keluarga Saya',
      SCHEMA_LIMITS.FAMILY_NAME_MAX,
      'Keluarga Saya',
    );
    const payload = {
      uid: user.uid,
      displayName,
      email,
      familyName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      familyName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateFamilyName(uid: string, familyName: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampText(displayName, SCHEMA_LIMITS.FAMILY_NAME_MAX, 'Anggota Keluarga'),
      familyName: clampText(familyName, SCHEMA_LIMITS.FAMILY_NAME_MAX, 'Keluarga Saya'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLinkedSpreadsheet(
  uid: string,
  spreadsheetId: string,
  spreadsheetTitle: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      linkedSpreadsheetId: spreadsheetId.trim().slice(0, 128),
      linkedSpreadsheetTitle: spreadsheetTitle.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface TransactionInput {
  type: TransactionType;
  category: string;
  amount: number;
  fundingSourceId: string;
  fundingSourceName: string;
  description: string;
  transactionDate: string;
  memberName: string;
}

export async function createTransaction(ownerId: string, input: TransactionInput): Promise<void> {
  const path = 'transactions';
  const amount = Math.min(Math.max(Number(input.amount) || 0, 1), SCHEMA_LIMITS.MAX_AMOUNT);
  const transactionDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.transactionDate)
    ? input.transactionDate
    : `${getCurrentMonthKey()}-01`;

  try {
    await addDoc(collection(db, path), {
      ownerId,
      type: input.type,
      category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX, 'Lainnya'),
      amount,
      fundingSourceId: input.fundingSourceId.trim().slice(0, 128),
      fundingSourceName: clampText(input.fundingSourceName, SCHEMA_LIMITS.NAME_MAX, 'Kas Umum'),
      description: clampText(input.description, SCHEMA_LIMITS.DESCRIPTION_MAX, input.category),
      transactionDate,
      memberName: clampText(input.memberName, SCHEMA_LIMITS.MEMBER_MAX, 'Bersama'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  transactionId: string,
  input: TransactionInput,
): Promise<void> {
  const path = `transactions/${transactionId}`;
  const amount = Math.min(Math.max(Number(input.amount) || 0, 1), SCHEMA_LIMITS.MAX_AMOUNT);
  const transactionDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.transactionDate)
    ? input.transactionDate
    : `${getCurrentMonthKey()}-01`;

  try {
    await updateDoc(doc(db, 'transactions', transactionId), {
      type: input.type,
      category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX, 'Lainnya'),
      amount,
      fundingSourceId: input.fundingSourceId.trim().slice(0, 128),
      fundingSourceName: clampText(input.fundingSourceName, SCHEMA_LIMITS.NAME_MAX, 'Kas Umum'),
      description: clampText(input.description, SCHEMA_LIMITS.DESCRIPTION_MAX, input.category),
      transactionDate,
      memberName: clampText(input.memberName, SCHEMA_LIMITS.MEMBER_MAX, 'Bersama'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTransaction(transactionId: string): Promise<void> {
  const path = `transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTransactionsBatch(
  ownerId: string,
  items: TransactionInput[],
): Promise<number> {
  if (items.length === 0) return 0;
  const CHUNK_SIZE = 400;
  let totalWritten = 0;

  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const slice = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const input of slice) {
      const amount = Math.min(Math.max(Number(input.amount) || 0, 1), SCHEMA_LIMITS.MAX_AMOUNT);
      const transactionDate = SCHEMA_LIMITS.DATE_PATTERN.test(input.transactionDate)
        ? input.transactionDate
        : `${getCurrentMonthKey()}-01`;
      const ref = doc(collection(db, 'transactions'));
      batch.set(ref, {
        ownerId,
        type: input.type,
        category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX, 'Lainnya'),
        amount,
        fundingSourceId: input.fundingSourceId.trim().slice(0, 128),
        fundingSourceName: clampText(input.fundingSourceName, SCHEMA_LIMITS.NAME_MAX, 'Kas Umum'),
        description: clampText(input.description, SCHEMA_LIMITS.DESCRIPTION_MAX, input.category),
        transactionDate,
        memberName: clampText(input.memberName, SCHEMA_LIMITS.MEMBER_MAX, 'Bersama'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      totalWritten += 1;
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions');
    }
  }
  return totalWritten;
}

export interface FundingSourceInput {
  name: string;
  accountType: AccountType;
  initialBalance: number;
}

export async function createFundingSource(ownerId: string, input: FundingSourceInput): Promise<void> {
  const path = 'fundingSources';
  const initialBalance = Math.min(Math.max(Number(input.initialBalance) || 0, 0), SCHEMA_LIMITS.MAX_AMOUNT);
  try {
    await addDoc(collection(db, path), {
      ownerId,
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX, 'Rekening Keluarga'),
      accountType: input.accountType,
      initialBalance,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFundingSource(sourceId: string, input: FundingSourceInput): Promise<void> {
  const path = `fundingSources/${sourceId}`;
  const initialBalance = Math.min(Math.max(Number(input.initialBalance) || 0, 0), SCHEMA_LIMITS.MAX_AMOUNT);
  try {
    await updateDoc(doc(db, 'fundingSources', sourceId), {
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX, 'Rekening Keluarga'),
      accountType: input.accountType,
      initialBalance,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFundingSource(sourceId: string): Promise<void> {
  const path = `fundingSources/${sourceId}`;
  try {
    await deleteDoc(doc(db, 'fundingSources', sourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCategoryBudget(
  ownerId: string,
  category: string,
  monthlyLimit: number,
  existingBudgetId?: string,
): Promise<void> {
  const safeLimit = Math.min(Math.max(Number(monthlyLimit) || 0, 0), SCHEMA_LIMITS.MAX_AMOUNT);
  const safeCategory = clampText(category, SCHEMA_LIMITS.CATEGORY_MAX, 'Keperluan Rumah Tangga');

  if (existingBudgetId) {
    const path = `categoryBudgets/${existingBudgetId}`;
    try {
      await updateDoc(doc(db, 'categoryBudgets', existingBudgetId), {
        category: safeCategory,
        monthlyLimit: safeLimit,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return;
  }

  const path = 'categoryBudgets';
  try {
    await addDoc(collection(db, path), {
      ownerId,
      category: safeCategory,
      monthlyLimit: safeLimit,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function seedSampleFamilyData(ownerId: string, monthKey: string): Promise<void> {
  const batch = writeBatch(db);

  const bankRef = doc(collection(db, 'fundingSources'));
  const cashRef = doc(collection(db, 'fundingSources'));

  batch.set(bankRef, {
    ownerId,
    name: 'Rekening Utama BCA',
    accountType: 'bank',
    initialBalance: 8500000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(cashRef, {
    ownerId,
    name: 'Dompet Tunai Rumah',
    accountType: 'cash',
    initialBalance: 1200000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const sampleEntries: Array<{
    type: TransactionType;
    category: string;
    amount: number;
    sourceRef: typeof bankRef;
    sourceName: string;
    description: string;
    day: string;
    memberName: string;
  }> = [
    {
      type: 'income',
      category: 'Gaji Bulanan',
      amount: 14500000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Gaji bulanan dan tunjangan keluarga',
      day: '01',
      memberName: 'Ayah',
    },
    {
      type: 'expense',
      category: 'Angsuran Rumah',
      amount: 4200000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Cicilan KPR bulan berjalan',
      day: '03',
      memberName: 'Bersama',
    },
    {
      type: 'expense',
      category: 'Kasih Orang Tua',
      amount: 1500000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Kiriman rutin untuk orang tua',
      day: '04',
      memberName: 'Bersama',
    },
    {
      type: 'expense',
      category: 'Keperluan Rumah Tangga',
      amount: 1850000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Belanja bahan pokok dan kebutuhan dapur',
      day: '05',
      memberName: 'Ibu',
    },
    {
      type: 'expense',
      category: 'Listrik',
      amount: 650000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Token listrik rumah 2200VA',
      day: '06',
      memberName: 'Ibu',
    },
    {
      type: 'expense',
      category: 'Tagihan Internet',
      amount: 420000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Tagihan Wi-Fi rumah bulanan',
      day: '06',
      memberName: 'Ayah',
    },
    {
      type: 'expense',
      category: 'BBM',
      amount: 350000,
      sourceRef: cashRef,
      sourceName: 'Dompet Tunai Rumah',
      description: 'Pengisian BBM kendaraan keluarga',
      day: '07',
      memberName: 'Ayah',
    },
    {
      type: 'expense',
      category: 'Dana Liburan',
      amount: 1000000,
      sourceRef: bankRef,
      sourceName: 'Rekening Utama BCA',
      description: 'Sisihan dana liburan keluarga akhir tahun',
      day: '08',
      memberName: 'Bersama',
    },
  ];

  for (const item of sampleEntries) {
    const txRef = doc(collection(db, 'transactions'));
    batch.set(txRef, {
      ownerId,
      type: item.type,
      category: item.category,
      amount: item.amount,
      fundingSourceId: item.sourceRef.id,
      fundingSourceName: item.sourceName,
      description: item.description,
      transactionDate: `${monthKey}-${item.day}`,
      memberName: item.memberName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'transactions');
  }
}

export interface BillReminderInput {
  title: string;
  category: string;
  amount: number;
  dueDay: number;
  remindDaysBefore: number;
  fundingSourceId: string;
  fundingSourceName: string;
  isActive: boolean;
  lastPaidMonth: string;
}

function sanitizeReminderInput(input: BillReminderInput) {
  const amount = Math.min(Math.max(Number(input.amount) || 1, 1), SCHEMA_LIMITS.MAX_AMOUNT);
  const dueDay = Math.min(Math.max(Math.round(Number(input.dueDay) || 1), 1), 31);
  const remindDaysBefore = Math.min(
    Math.max(Math.round(Number(input.remindDaysBefore) || 0), 0),
    14,
  );
  const lastPaidMonth = SCHEMA_LIMITS.MONTH_PATTERN.test(input.lastPaidMonth)
    ? input.lastPaidMonth
    : '';
  return {
    title: clampText(input.title, SCHEMA_LIMITS.REMINDER_TITLE_MAX, 'Tagihan Rutin'),
    category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX, 'Keperluan Rumah Tangga'),
    amount,
    dueDay,
    remindDaysBefore,
    fundingSourceId: input.fundingSourceId.trim().slice(0, 128),
    fundingSourceName: clampText(input.fundingSourceName, SCHEMA_LIMITS.NAME_MAX, 'Kas Umum'),
    isActive: Boolean(input.isActive),
    lastPaidMonth,
  };
}

export async function createBillReminder(
  ownerId: string,
  input: BillReminderInput,
): Promise<void> {
  const path = 'billReminders';
  const safe = sanitizeReminderInput(input);
  try {
    await addDoc(collection(db, path), {
      ownerId,
      ...safe,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBillReminder(
  reminderId: string,
  input: BillReminderInput,
): Promise<void> {
  const path = `billReminders/${reminderId}`;
  const safe = sanitizeReminderInput(input);
  try {
    await updateDoc(doc(db, 'billReminders', reminderId), {
      ...safe,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setBillReminderPaidMonth(
  reminderId: string,
  lastPaidMonth: string,
): Promise<void> {
  const path = `billReminders/${reminderId}`;
  const safeMonth = SCHEMA_LIMITS.MONTH_PATTERN.test(lastPaidMonth) ? lastPaidMonth : '';
  try {
    await updateDoc(doc(db, 'billReminders', reminderId), {
      lastPaidMonth: safeMonth,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleBillReminderActive(
  reminderId: string,
  isActive: boolean,
): Promise<void> {
  const path = `billReminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'billReminders', reminderId), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBillReminder(reminderId: string): Promise<void> {
  const path = `billReminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'billReminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleReminders(
  ownerId: string,
  fundingSourceId: string,
  fundingSourceName: string,
): Promise<void> {
  const batch = writeBatch(db);
  const safeSourceId = fundingSourceId.trim().slice(0, 128);
  const safeSourceName = clampText(fundingSourceName, SCHEMA_LIMITS.NAME_MAX, 'Kas Umum');

  const presets = [
    {
      title: 'Angsuran KPR Rumah',
      category: 'Angsuran Rumah',
      amount: 4200000,
      dueDay: 5,
      remindDaysBefore: 3,
    },
    {
      title: 'Token / Tagihan Listrik PLN',
      category: 'Listrik',
      amount: 650000,
      dueDay: 15,
      remindDaysBefore: 3,
    },
    {
      title: 'Tagihan Internet & Wi-Fi Rumah',
      category: 'Tagihan Internet',
      amount: 420000,
      dueDay: 20,
      remindDaysBefore: 2,
    },
    {
      title: 'Kiriman Bulanan Orang Tua',
      category: 'Kasih Orang Tua',
      amount: 1500000,
      dueDay: 1,
      remindDaysBefore: 2,
    },
  ];

  for (const item of presets) {
    const ref = doc(collection(db, 'billReminders'));
    batch.set(ref, {
      ownerId,
      title: item.title,
      category: item.category,
      amount: item.amount,
      dueDay: item.dueDay,
      remindDaysBefore: item.remindDaysBefore,
      fundingSourceId: safeSourceId,
      fundingSourceName: safeSourceName,
      isActive: true,
      lastPaidMonth: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'billReminders');
  }
}
