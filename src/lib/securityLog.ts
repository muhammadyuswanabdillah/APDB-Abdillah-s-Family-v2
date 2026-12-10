export type SecurityEventKind =
  | 'pin_enabled'
  | 'pin_changed'
  | 'pin_disabled'
  | 'pin_unlock_ok'
  | 'pin_unlock_failed'
  | 'pin_lockout'
  | 'auto_locked'
  | 'manual_locked'
  | 'privacy_masked'
  | 'privacy_unmasked'
  | 'package_exported'
  | 'package_imported'
  | 'autolock_updated';

export interface SecurityEventLog {
  id: string;
  kind: SecurityEventKind;
  title: string;
  detail: string;
  timestamp: string; // ISO
  severity: 'info' | 'warning';
}

const LOG_PREFIX = 'kas_keluarga_security_log_v1_';
const MAX_EVENTS = 35;

export function getSecurityLog(uid: string): SecurityEventLog[] {
  try {
    const raw = localStorage.getItem(`${LOG_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SecurityEventLog[]) : [];
  } catch {
    return [];
  }
}

export function appendSecurityEvent(
  uid: string,
  event: Omit<SecurityEventLog, 'id' | 'timestamp'>,
): SecurityEventLog[] {
  const nextItem: SecurityEventLog = {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: event.kind,
    title: event.title.slice(0, 80),
    detail: event.detail.slice(0, 160),
    severity: event.severity,
    timestamp: new Date().toISOString(),
  };
  const current = getSecurityLog(uid);
  const next = [nextItem, ...current].slice(0, MAX_EVENTS);
  try {
    localStorage.setItem(`${LOG_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function clearSecurityLog(uid: string): void {
  try {
    localStorage.removeItem(`${LOG_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}
