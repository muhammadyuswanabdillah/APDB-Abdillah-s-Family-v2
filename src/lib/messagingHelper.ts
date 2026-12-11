import { auth } from './firebase';
import { formatRupiah } from './constants';
import { AppNotification, TransactionType } from '../types/finance';

export interface MessagingPreferences {
  defaultWaPhone: string;
  telegramChatId: string;
}

export interface MessagingServerStatus {
  telegramConfigured: boolean;
  whatsappConfigured: boolean;
}

export interface TelegramCashDraft {
  updateId: number;
  senderName: string;
  chatId: string;
  rawText: string;
  type: TransactionType;
  category: string;
  amount: number;
  transactionDate: string;
  description: string;
  memberName: string;
}

function getStorageKey(uid: string): string {
  return `kas_keluarga_messaging_${uid || 'default'}`;
}

export function getSavedMessagingPrefs(uid: string): MessagingPreferences {
  try {
    const raw = window.localStorage.getItem(getStorageKey(uid));
    if (!raw) return { defaultWaPhone: '', telegramChatId: '' };
    const parsed = JSON.parse(raw) as Partial<MessagingPreferences>;
    return {
      defaultWaPhone: typeof parsed.defaultWaPhone === 'string' ? parsed.defaultWaPhone : '',
      telegramChatId: typeof parsed.telegramChatId === 'string' ? parsed.telegramChatId : '',
    };
  } catch {
    return { defaultWaPhone: '', telegramChatId: '' };
  }
}

export function saveMessagingPrefs(uid: string, prefs: MessagingPreferences): void {
  try {
    window.localStorage.setItem(
      getStorageKey(uid),
      JSON.stringify({
        defaultWaPhone: prefs.defaultWaPhone.trim().slice(0, 20),
        telegramChatId: prefs.telegramChatId.trim().slice(0, 32),
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('08')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8') && digits.length >= 9) return `62${digits}`;
  return digits.slice(0, 16);
}

export function buildWaShareHref(text: string, phone?: string): string {
  const encoded = encodeURIComponent(text);
  const cleanPhone = phone ? normalizeWaPhone(phone) : '';
  return cleanPhone.length >= 8
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildNotificationsWaText(
  notifications: AppNotification[],
  familyName: string,
): string {
  if (notifications.length === 0) {
    return `*Pengingat ${familyName}*\nSemua tagihan dan anggaran terpantau aman bulan ini.`;
  }
  const lines = notifications.slice(0, 12).map((item, idx) => {
    const amtText = typeof item.amount === 'number' ? ` (${formatRupiah(item.amount)})` : '';
    return `${idx + 1}. *${item.title}*${amtText}\n   ${item.message}`;
  });
  return [
    `*Pengingat Keuangan ${familyName}*`,
    '',
    ...lines,
    '',
    '_Dikirim dari Buku Kas Keluarga_',
  ].join('\n');
}

export function buildMonthlyRecapWaText(params: {
  familyName: string;
  monthLabel: string;
  incomeTotal: number;
  expenseTotal: number;
  totalBalance: number;
  topCategories: Array<{ category: string; amount: number }>;
}): string {
  const net = params.incomeTotal - params.expenseTotal;
  const catLines =
    params.topCategories.length > 0
      ? params.topCategories
          .slice(0, 5)
          .map((c, idx) => `${idx + 1}. ${c.category}: ${formatRupiah(c.amount)}`)
      : ['- Belum ada catatan pengeluaran bulan ini'];

  return [
    `*Rekap Keuangan ${params.familyName} — ${params.monthLabel}*`,
    `• Pemasukan: ${formatRupiah(params.incomeTotal)}`,
    `• Pengeluaran: ${formatRupiah(params.expenseTotal)}`,
    `• Arus Kas Bersih: ${formatRupiah(net)}`,
    `• Total Saldo Saat Ini: ${formatRupiah(params.totalBalance)}`,
    '',
    '*Pos Pengeluaran Teratas:*',
    ...catLines,
  ].join('\n');
}

export function buildSplitBillWaText(params: {
  title: string;
  payer: string;
  totalAmount: number;
  shares: Array<{ name: string; amount: number }>;
}): string {
  const lines = params.shares.map(
    (s, i) => `${i + 1}. ${s.name}: *${formatRupiah(s.amount)}*`,
  );
  return [
    `*Patungan / Split Bill: ${params.title}*`,
    `Total Tagihan: *${formatRupiah(params.totalAmount)}*`,
    `Dibayarkan dulu oleh: *${params.payer}*`,
    '',
    '*Rincian per Orang:*',
    ...lines,
    '',
    '_Mohon transfer bagian masing-masing ya, terima kasih!_',
  ].join('\n');
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('Sesi login tidak valid. Silakan muat ulang halaman.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function fetchMessagingStatus(): Promise<MessagingServerStatus> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) return { telegramConfigured: false, whatsappConfigured: false };
  const res = await fetch('/api/messaging/status', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) return { telegramConfigured: false, whatsappConfigured: false };
  const data = (await res.json()) as {
    telegramReady?: boolean;
    whatsappReady?: boolean;
    telegramConfigured?: boolean;
    whatsappConfigured?: boolean;
  };
  return {
    telegramConfigured: Boolean(data.telegramReady ?? data.telegramConfigured),
    whatsappConfigured: Boolean(data.whatsappReady ?? data.whatsappConfigured),
  };
}

export async function sendTelegramMessage(chatId: string, text: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/telegram-send', {
    method: 'POST',
    headers,
    body: JSON.stringify({ chatId: chatId.trim(), text: text.slice(0, 2000) }),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengirim pesan ke Telegram.');
  }
}

export async function syncTelegramCashDrafts(
  chatId?: string,
): Promise<{ drafts: TelegramCashDraft[]; totalUpdates: number }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/telegram-sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ chatId: chatId?.trim() || '' }),
  });
  const json = (await res.json()) as {
    drafts?: TelegramCashDraft[];
    totalUpdates?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal menarik pesan dari Bot Telegram.');
  }
  const drafts = Array.isArray(json.drafts) ? json.drafts : [];
  return {
    drafts,
    totalUpdates: Number(json.totalUpdates) || drafts.length,
  };
}

export async function sendWhatsAppCloudMessage(
  toPhone: string,
  text: string,
): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/messaging/whatsapp-send', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      phone: normalizeWaPhone(toPhone),
      text: text.slice(0, 2000),
    }),
  });
  const json = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(json.error || 'Gagal mengirim pesan via WhatsApp Cloud API.');
  }
}
