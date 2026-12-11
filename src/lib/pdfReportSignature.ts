export type SignatureMode = 'draw' | 'typed';

export interface PdfReportSignatureSettings {
  headName: string;
  headTitle: string;
  city: string;
  signDate: string;
  signMode: SignatureMode;
  signatureDataUrl: string;
  includeTransactions: boolean;
  includeFundingSources: boolean;
}

const STORAGE_KEY = 'kas_keluarga_pdf_signature_v1';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultSignatureSettings(defaultHeadName?: string): PdfReportSignatureSettings {
  return {
    headName: defaultHeadName?.trim() || 'Kepala Keluarga',
    headTitle: 'Kepala Keluarga',
    city: 'Jakarta',
    signDate: getTodayIso(),
    signMode: 'draw',
    signatureDataUrl: '',
    includeTransactions: true,
    includeFundingSources: true,
  };
}

export function loadPdfSignatureSettings(defaultHeadName?: string): PdfReportSignatureSettings {
  const defaults = getDefaultSignatureSettings(defaultHeadName);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PdfReportSignatureSettings>;
    return {
      headName:
        typeof parsed.headName === 'string' && parsed.headName.trim()
          ? parsed.headName
          : defaults.headName,
      headTitle:
        typeof parsed.headTitle === 'string' && parsed.headTitle.trim()
          ? parsed.headTitle
          : defaults.headTitle,
      city: typeof parsed.city === 'string' ? parsed.city : defaults.city,
      signDate:
        typeof parsed.signDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.signDate)
          ? parsed.signDate
          : defaults.signDate,
      signMode: parsed.signMode === 'typed' ? 'typed' : 'draw',
      signatureDataUrl:
        typeof parsed.signatureDataUrl === 'string' &&
        parsed.signatureDataUrl.startsWith('data:image/png;base64,')
          ? parsed.signatureDataUrl
          : '',
      includeTransactions:
        typeof parsed.includeTransactions === 'boolean' ? parsed.includeTransactions : true,
      includeFundingSources:
        typeof parsed.includeFundingSources === 'boolean' ? parsed.includeFundingSources : true,
    };
  } catch {
    return defaults;
  }
}

export function savePdfSignatureSettings(settings: PdfReportSignatureSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function formatLongIndonesianDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}
