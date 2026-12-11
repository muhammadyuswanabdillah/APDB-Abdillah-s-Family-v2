import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

export function PWAInstallButton({
  variant = 'header',
  appName = 'Kas Keluarga',
}: {
  variant?: 'header' | 'sidebar' | 'sheet' | 'card';
  appName?: string;
}) {
  const { canPromptInstall, canShowIosHint, isInstalled, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled) return null;
  if (!canPromptInstall && !canShowIosHint) return null;

  async function handleClick() {
    if (canPromptInstall) {
      await install();
    } else if (canShowIosHint) {
      setIosGuideOpen(true);
    }
  }

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-brand-ink bg-brand-soft hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-brand shrink-0" />
          <span>Pasang App ke HP</span>
        </button>
      ) : variant === 'sheet' || variant === 'card' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full flex items-center justify-center gap-2 p-2.5 min-h-[44px] rounded-xl border border-brand/30 bg-brand-soft text-xs font-semibold text-brand-ink"
        >
          <Smartphone className="w-4 h-4 text-brand shrink-0" />
          <span>Pasang {appName} ke Layar Utama</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          title={`Pasang ${appName} ke layar utama HP / desktop`}
          className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-brand-ink bg-brand-soft border border-brand/25 hover:opacity-90 rounded-lg transition-opacity whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-brand shrink-0" />
          <span>Pasang App</span>
        </button>
      )}

      {iosGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setIosGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface border border-line rounded-2xl p-5 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-2.5">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-brand" />
                <h3 className="text-sm font-semibold text-ink">Pasang di iPhone / iPad</h3>
              </div>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="p-1 text-ink-subtle hover:text-ink"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs text-ink-muted list-decimal pl-4 leading-relaxed">
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari di bawah atau atas layar.</li>
              <li>Gulir ke bawah dan pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
              <li>Ketuk <strong>Tambah</strong> agar Kas Keluarga muncul sebagai ikon aplikasi mandiri.</li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 bg-amber-600 text-white rounded-xl shadow-lg flex items-center gap-2 text-xs font-medium whitespace-nowrap print:hidden"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode Offline · Data tersimpan di perangkat & otomatis sinkron saat terhubung</span>
    </div>
  );
}
