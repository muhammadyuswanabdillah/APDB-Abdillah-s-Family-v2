import { FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CheckCircle2,
  Clock,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  AutoLockMinutes,
  getPinLockoutStatus,
  PinVerificationResult,
} from '../lib/privacyPin';
import { SecurityEventLog } from '../lib/securityLog';

interface PinLockScreenProps {
  appName: string;
  userEmail: string;
  uid: string;
  onVerify: (pin: string) => Promise<PinVerificationResult>;
  onResetAndSignOut: () => Promise<void>;
}

export function PinLockScreen({
  appName,
  userEmail,
  uid,
  onVerify,
  onResetAndSignOut,
}: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [cooldownSec, setCooldownSec] = useState<number>(() => getPinLockoutStatus(uid).lockedSeconds);

  useEffect(() => {
    setCooldownSec(getPinLockoutStatus(uid).lockedSeconds);
  }, [uid]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      const next = getPinLockoutStatus(uid).lockedSeconds;
      setCooldownSec(next);
      if (next <= 0) {
        setError(null);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec, uid]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (cooldownSec > 0) return;
    if (!/^\d{4,6}$/.test(pin)) {
      setError('Masukkan PIN 4 hingga 6 digit angka.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const result = await onVerify(pin);
      if (!result.ok) {
        setPin('');
        if (result.lockedSeconds > 0) {
          setCooldownSec(result.lockedSeconds);
          setError(
            `Terlalu banyak percobaan salah. Akses dijeda ${result.lockedSeconds} detik demi keamanan.`,
          );
        } else {
          setError(
            `PIN tidak sesuai. Tersisa ${result.attemptsLeft} percobaan sebelum jeda keamanan otomatis.`,
          );
        }
      }
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm bg-surface border border-line rounded-2xl p-6 sm:p-7 shadow-lg space-y-5"
      >
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
            {cooldownSec > 0 ? (
              <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400" />
            ) : (
              <Lock className="w-6 h-6" />
            )}
          </div>
          <h1 className="text-lg font-bold text-ink">{appName} Terkunci</h1>
          <p className="text-xs text-ink-subtle leading-relaxed">
            Masukkan PIN keamanan untuk membuka catatan keuangan akun{' '}
            <span className="font-medium text-ink">{userEmail}</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="unlock-pin-input" className="block text-xs font-medium text-ink-muted">
              PIN Keamanan (4–6 digit)
            </label>
            <input
              id="unlock-pin-input"
              type="password"
              inputMode="numeric"
              pattern="\d*"
              maxLength={6}
              disabled={cooldownSec > 0}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/[^\d]/g, '').slice(0, 6));
                if (error && cooldownSec <= 0) setError(null);
              }}
              placeholder="••••"
              className="w-full px-4 py-3 min-h-[48px] text-center font-mono text-lg tracking-[0.45em] text-ink bg-surface-hover border border-line rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand disabled:opacity-50"
            />
          </div>

          {cooldownSec > 0 ? (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 text-center tabular-nums" role="alert">
              Perlindungan anti-tebak aktif. Coba kembali dalam {cooldownSec} detik.
            </p>
          ) : (
            error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 text-center" role="alert">
                {error}
              </p>
            )
          )}

          <button
            type="submit"
            disabled={checking || pin.length < 4 || cooldownSec > 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] text-sm font-medium text-white bg-brand hover:bg-brand-hover rounded-xl transition-colors disabled:opacity-55"
          >
            <Unlock className="w-4 h-4" />
            <span>
              {cooldownSec > 0
                ? `Terkunci (${cooldownSec} dtk)`
                : checking
                  ? 'Memeriksa...'
                  : 'Buka Kunci Aplikasi'}
            </span>
          </button>
        </form>

        <div className="pt-3 border-t border-line-subtle text-center">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-medium text-ink-subtle hover:text-ink transition-colors"
            >
              Lupa PIN? Hapus PIN & keluar akun
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-ink-muted">
                PIN lokal perangkat ini akan dihapus dan Anda harus masuk ulang dengan akun Google.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1.5 text-xs font-medium text-ink-muted border border-line rounded-lg hover:bg-surface-hover"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => void onResetAndSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Reset PIN & Keluar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

type SecurityModalTab = 'pin' | 'shield' | 'logs';

interface PinSettingsModalProps {
  open: boolean;
  hasPin: boolean;
  emailVerified: boolean;
  privacyMasked: boolean;
  autoLockMinutes: AutoLockMinutes;
  maskOnBlur: boolean;
  securityLogs: SecurityEventLog[];
  onClose: () => void;
  onSavePin: (newPin: string, currentPin?: string) => Promise<string | null>;
  onDisablePin: (currentPin: string) => Promise<string | null>;
  onLockNow: () => void;
  onChangeAutoLock: (minutes: AutoLockMinutes) => void;
  onToggleMaskOnBlur: (enabled: boolean) => void;
  onTogglePrivacyMask: () => void;
  onClearLogs: () => void;
}

const AUTO_LOCK_OPTIONS: Array<{ value: AutoLockMinutes; label: string }> = [
  { value: 3, label: '3 Menit' },
  { value: 5, label: '5 Menit' },
  { value: 15, label: '15 Menit' },
  { value: 30, label: '30 Menit' },
  { value: 0, label: 'Mati' },
];

export function PinSettingsModal({
  open,
  hasPin,
  emailVerified,
  privacyMasked,
  autoLockMinutes,
  maskOnBlur,
  securityLogs,
  onClose,
  onSavePin,
  onDisablePin,
  onLockNow,
  onChangeAutoLock,
  onToggleMaskOnBlur,
  onTogglePrivacyMask,
  onClearLogs,
}: PinSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SecurityModalTab>('pin');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError(null);
    setSuccessMsg(null);
  }, [open, hasPin]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setError('PIN baru harus 4 hingga 6 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setError('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    setBusy(true);
    try {
      const err = await onSavePin(newPin, hasPin ? currentPin : undefined);
      if (err) {
        setError(err);
      } else {
        setSuccessMsg(hasPin ? 'PIN keamanan berhasil diperbarui.' : 'PIN keamanan berhasil diaktifkan.');
        setCurrentPin('');
        setNewPin('');
        setConfirmPin('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    setError(null);
    setSuccessMsg(null);
    if (!/^\d{4,6}$/.test(currentPin)) {
      setError('Masukkan PIN saat ini terlebih dahulu untuk menonaktifkan kunci PIN.');
      return;
    }
    setBusy(true);
    try {
      const err = await onDisablePin(currentPin);
      if (err) {
        setError(err);
      } else {
        setSuccessMsg('Kunci PIN dinonaktifkan di perangkat ini.');
        setCurrentPin('');
      }
    } finally {
      setBusy(false);
    }
  }

  const securityChecks = [
    {
      title: 'Akun Google Terverifikasi',
      detail: emailVerified
        ? 'Identitas akun dan email terverifikasi aktif untuk membaca & menulis data.'
        : 'Menunggu verifikasi email akun.',
      active: emailVerified,
    },
    {
      title: 'Kunci PIN PBKDF2 & Anti-Tebak',
      detail: hasPin
        ? 'PIN dienkripsi acak 100.000 putaran dengan jeda otomatis setelah 5x salah input.'
        : 'Belum aktif — atur PIN 4–6 digit di tab Kunci PIN untuk proteksi perangkat.',
      active: hasPin,
    },
    {
      title: 'Kunci Otomatis Saat Idle',
      detail:
        hasPin && autoLockMinutes > 0
          ? `Aplikasi terkunci otomatis setelah ${autoLockMinutes} menit tanpa aktivitas.`
          : hasPin
            ? 'Kunci otomatis idle saat ini dimatikan.'
            : 'Aktif otomatis setelah Kunci PIN dinyalakan.',
      active: hasPin && autoLockMinutes > 0,
    },
    {
      title: 'Isolasi Data Pemilik & Validasi Server',
      detail:
        'Aturan database membatasi akses hanya ke pemilik akun, dilengkapi pembatas laju permintaan dan validasi berkas di server.',
      active: true,
    },
    {
      title: 'Sensor Layar Privasi & Sandbox Media',
      detail:
        'Tersedia sensor saldo 1-klik, sensor otomatis saat pindah tab, serta isolasi pemutar tautan luar.',
      active: true,
    },
  ];

  const activeScoreCount = securityChecks.filter((c) => c.active).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface border border-line rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-brand shrink-0" />
                <div>
                  <h2 className="text-base font-semibold text-ink">Pusat Keamanan & Privasi</h2>
                  <p className="text-xs text-ink-subtle">
                    {activeScoreCount}/{securityChecks.length} lapisan perlindungan aktif
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-ink rounded-lg"
                aria-label="Tutup pusat keamanan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-Tabs */}
            <div className="px-5 pt-3 shrink-0">
              <div
                role="tablist"
                aria-label="Menu pusat keamanan"
                className="grid grid-cols-3 p-1 bg-surface-hover border border-line rounded-xl gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pin'}
                  onClick={() => setActiveTab('pin')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === 'pin'
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>Kunci PIN</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'shield'}
                  onClick={() => setActiveTab('shield')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === 'shield'
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Perisai</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'logs'}
                  onClick={() => setActiveTab('logs')}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    activeTab === 'logs'
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 shrink-0" />
                  <span>Log ({securityLogs.length})</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {activeTab === 'pin' && (
                <>
                  {hasPin && (
                    <div className="p-3.5 bg-brand-soft border border-brand/25 rounded-xl flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-brand-ink">Kunci PIN Aktif</p>
                        <p className="text-[11px] text-ink-muted">
                          Dilindungi enkripsi acak & blokir sementara bila salah 5 kali.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLockNow();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Kunci Sekarang</span>
                      </button>
                    </div>
                  )}

                  {/* Auto-Lock & Screen Privacy Controls */}
                  <div className="p-4 border border-line rounded-xl space-y-3 bg-surface-hover/40">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <Clock className="w-3.5 h-3.5 text-brand" />
                        <span>Kunci Otomatis Saat Idle</span>
                      </div>
                      <p className="text-[11px] text-ink-subtle">
                        Kunci layar otomatis jika tidak ada aktivitas saat Kunci PIN aktif.
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {AUTO_LOCK_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onChangeAutoLock(opt.value)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              autoLockMinutes === opt.value
                                ? 'bg-brand text-white border-brand'
                                : 'bg-surface border-line text-ink-muted hover:text-ink'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-line-subtle flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-ink">
                          Sensor Saldo Saat Pindah Tab Browser
                        </p>
                        <p className="text-[11px] text-ink-subtle">
                          Otomatis samarkan angka Rupiah jika halaman ditinggal atau diminimalkan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleMaskOnBlur(!maskOnBlur)}
                        className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border shrink-0 transition-colors ${
                          maskOnBlur
                            ? 'bg-brand-soft text-brand-ink border-brand/30'
                            : 'bg-surface text-ink-muted border-line'
                        }`}
                      >
                        {maskOnBlur ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>

                    <div className="pt-2.5 border-t border-line-subtle flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-ink">Mode Privasi Nominal Sekarang</p>
                        <p className="text-[11px] text-ink-subtle">
                          Sembunyikan seluruh angka saldo di layar saat ini.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onTogglePrivacyMask}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border shrink-0 transition-colors ${
                          privacyMasked
                            ? 'bg-brand-soft text-brand-ink border-brand/30'
                            : 'bg-surface text-ink-muted border-line'
                        }`}
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{privacyMasked ? 'Disamarkan' : 'Terlihat'}</span>
                      </button>
                    </div>
                  </div>

                  {/* PIN Form */}
                  <form onSubmit={handleSave} className="space-y-3 pt-1">
                    {hasPin && (
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-muted">PIN Saat Ini</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={currentPin}
                          onChange={(e) =>
                            setCurrentPin(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                          }
                          placeholder="Masukkan PIN lama"
                          className="w-full px-3 py-2.5 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-muted">
                          {hasPin ? 'PIN Baru (4–6 digit)' : 'Buat PIN (4–6 digit)'}
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={newPin}
                          onChange={(e) =>
                            setNewPin(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                          }
                          placeholder="Mis. 123456"
                          className="w-full px-3 py-2.5 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-ink-muted">
                          Ulangi PIN Baru
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={confirmPin}
                          onChange={(e) =>
                            setConfirmPin(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                          }
                          placeholder="Ulangi PIN"
                          className="w-full px-3 py-2.5 min-h-[42px] font-mono text-sm text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                        />
                      </div>
                    </div>

                    {error && (
                      <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                        {error}
                      </p>
                    )}
                    {successMsg && (
                      <p
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400"
                        role="status"
                      >
                        {successMsg}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {hasPin ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemove()}
                          className="px-3 py-2 min-h-[40px] text-xs font-medium text-red-600 dark:text-red-400 border border-line rounded-lg hover:bg-surface-hover"
                        >
                          Nonaktifkan PIN
                        </button>
                      ) : (
                        <span className="text-[11px] text-ink-subtle">
                          PIN tersimpan terenkripsi di perangkat ini.
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg disabled:opacity-60"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{hasPin ? 'Simpan PIN Baru' : 'Aktifkan Kunci PIN'}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}

              {activeTab === 'shield' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-brand-soft border border-brand/25 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-brand-ink">
                        Status Perlindungan Akun
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {activeScoreCount} dari {securityChecks.length} lapisan keamanan aktif.
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-brand-ink tabular-nums">
                      {Math.round((activeScoreCount / securityChecks.length) * 100)}%
                    </span>
                  </div>

                  <div className="divide-y divide-line-subtle border border-line rounded-xl">
                    {securityChecks.map((item) => (
                      <div key={item.title} className="p-3.5 flex items-start gap-3">
                        {item.active ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-xs font-semibold text-ink">{item.title}</p>
                          <p className="text-[11px] text-ink-subtle leading-relaxed">{item.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-ink-subtle">
                      Catatan aktivitas keamanan pada perangkat ini ({securityLogs.length} terbaru).
                    </p>
                    {securityLogs.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearLogs}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-red-600 dark:hover:text-red-400 border border-line rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Bersihkan</span>
                      </button>
                    )}
                  </div>

                  {securityLogs.length === 0 ? (
                    <div className="p-8 text-center border border-line rounded-xl text-xs text-ink-subtle">
                      Belum ada catatan aktivitas keamanan. Aktivitas kunci PIN, mode privasi, dan ekspor data akan muncul di sini.
                    </div>
                  ) : (
                    <div className="divide-y divide-line-subtle border border-line rounded-xl max-h-80 overflow-y-auto">
                      {securityLogs.map((log) => (
                        <div key={log.id} className="p-3 flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-0.5 min-w-0">
                            <p
                              className={`font-semibold ${
                                log.severity === 'warning'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-ink'
                              }`}
                            >
                              {log.title}
                            </p>
                            <p className="text-[11px] text-ink-subtle">{log.detail}</p>
                          </div>
                          <span className="text-[10px] font-mono text-ink-subtle whitespace-nowrap shrink-0 tabular-nums">
                            {new Date(log.timestamp).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
