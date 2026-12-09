import { FundingSource, TransactionItem, TransferRecord } from '../types/finance';

function transfersKey(uid: string): string {
  return `kas_keluarga_transfers_v1_${uid}`;
}

export function getSavedTransfers(uid: string): TransferRecord[] {
  try {
    const raw = window.localStorage.getItem(transfersKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTransfers(uid: string, list: TransferRecord[]): void {
  try {
    window.localStorage.setItem(transfersKey(uid), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function computeFundingSourceStats(
  source: FundingSource,
  transactions: TransactionItem[],
  transfers: TransferRecord[] = [],
): {
  totalIn: number;
  totalOut: number;
  transferIn: number;
  transferOut: number;
  txCount: number;
  currentBalance: number;
} {
  const totalIn = transactions
    .filter((t) => t.fundingSourceId === source.id && t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions
    .filter((t) => t.fundingSourceId === source.id && t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const transferIn = transfers
    .filter((tr) => tr.toSourceId === source.id)
    .reduce((s, tr) => s + tr.amount, 0);
  const transferOut = transfers
    .filter((tr) => tr.fromSourceId === source.id)
    .reduce((s, tr) => s + tr.amount, 0);
  const txCount =
    transactions.filter((t) => t.fundingSourceId === source.id).length +
    transfers.filter((tr) => tr.fromSourceId === source.id || tr.toSourceId === source.id).length;

  return {
    totalIn,
    totalOut,
    transferIn,
    transferOut,
    txCount,
    currentBalance: source.initialBalance + totalIn - totalOut + transferIn - transferOut,
  };
}
