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
          <section role="alert" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <span className="text-xl font-bold">!</span>
            </div>
            <h1 className="mt-4 text-lg font-semibold text-slate-900">Halaman mengalami kendala</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Aplikasi mengalami kesalahan saat menampilkan halaman. Sesi dan data yang sudah tersimpan tidak dihapus.
              Muat ulang aplikasi untuk memulihkan tampilan.
            </p>
            {this.state.errorMessage && (
              <details className="mt-3 rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-left">
                <summary className="cursor-pointer text-xs font-semibold text-amber-900">Detail teknis untuk pemeriksaan</summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-4 text-slate-700">{this.state.errorMessage}</pre>
                {this.state.componentStack && <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words text-[9px] leading-4 text-slate-500">{this.state.componentStack}</pre>}
              </details>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-[#14325C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#102849]"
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
