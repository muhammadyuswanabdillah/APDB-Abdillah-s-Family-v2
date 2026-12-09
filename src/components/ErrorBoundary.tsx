import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi gangguan saat memuat data keuangan.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      let friendly = 'Terjadi gangguan saat memproses permintaan database. Silakan muat ulang halaman.';
      if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Kuota harian database tercapai. Kuota akan diperbarui kembali keesokan hari.';
      } else if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Sesi Anda tidak memiliki izin untuk operasi ini. Silakan masuk ulang.';
      }

      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Terjadi Kendala</h2>
            <p className="text-sm text-ink-muted leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
