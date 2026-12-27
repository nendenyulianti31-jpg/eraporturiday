import React from 'react';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', componentStack: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: String(error?.message || error || 'Kesalahan tidak diketahui.') };
  }

  componentDidCatch(error, info) {
    console.error('[e-Rapor] Kesalahan saat menampilkan halaman:', error, info);
    this.setState({ componentStack: String(info?.componentStack || '') });
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#F7F7F5] p-5">
          <section role="alert" aria-describedby="app-error-description" className="w-full max-w-md rz-well rounded-2xl border p-6 text-center shadow-sm">
            <div aria-hidden="true" className="mx-auto flex h-12 w-12 items-center justify-center rz-avatar rounded-full">
              <span className="text-xl font-bold">!</span>
            </div>
            <h1 className="mt-4 text-lg font-semibold text-ink">Halaman mengalami kendala</h1>
            <p id="app-error-description" className="mt-2 text-sm leading-6 text-muted">
              Aplikasi mengalami kesalahan saat menampilkan halaman. Sesi dan data yang sudah tersimpan tidak dihapus.
              Muat ulang aplikasi untuk memulihkan tampilan.
            </p>
            {this.state.errorMessage && (
              <details className="mt-3 rounded-lg border border-line bg-canvas p-3 text-left">
                <summary className="cursor-pointer text-xs font-semibold text-ink">Detail teknis untuk pemeriksaan</summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-4 text-ink">{this.state.errorMessage}</pre>
                {this.state.componentStack && <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words text-[9px] leading-4 text-muted">{this.state.componentStack}</pre>}
              </details>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-10 w-full items-center justify-center button-primary rounded-lg px-4 py-2 text-sm font-semibold"
            >
              Muat ulang aplikasi
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
