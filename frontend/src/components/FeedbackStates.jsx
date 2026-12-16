import {
  AlertCircle, CheckCircle2, Inbox, LoaderCircle, RefreshCw
} from 'lucide-react';

export function LoadingState({
  title = 'Memuat data',
  description = 'Sedang mengambil data terbaru.',
  compact = false
}) {
  return (
    <section className={`flex flex-col items-center justify-center rounded-2xl border border-line bg-white px-5 text-center ${compact ? 'min-h-36 py-7' : 'min-h-56 py-10'}`} role="status" aria-live="polite">
      <LoaderCircle size={compact ? 22 : 28} className="animate-spin text-brand-600" aria-hidden="true"/>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-md text-xs leading-5 text-muted">{description}</p>}
    </section>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Belum ada data',
  description = 'Data akan tampil di sini setelah tersedia.',
  actionLabel,
  onAction
}) {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-500"><Icon size={22}/></div>
      <h2 className="mt-3 text-sm font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted">{description}</p>
      {actionLabel && onAction && <button type="button" onClick={onAction} className="button-secondary mt-4 min-h-10 gap-2"><RefreshCw size={14}/>{actionLabel}</button>}
    </section>
  );
}

export function ErrorState({
  title = 'Data belum dapat dimuat',
  message = 'Terjadi kendala saat mengambil data.',
  description = 'Periksa koneksi internet dan akses akun, lalu coba lagi.',
  onRetry,
  retryLabel = 'Coba lagi'
}) {
  return (
    <section className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm" role="alert">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><AlertCircle size={19}/></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-1 break-words text-xs leading-5 text-red-700">{message}</p>
          {description && <p className="mt-1 text-xs leading-5 text-muted">{description}</p>}
          {onRetry && <button type="button" onClick={onRetry} className="button-secondary mt-3 min-h-9 gap-2 px-3 text-xs"><RefreshCw size={13}/>{retryLabel}</button>}
        </div>
      </div>
    </section>
  );
}

export function SuccessMessage({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div role="status" aria-live="polite" className="save-confirmation flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      <CheckCircle2 size={17} className="mt-0.5 shrink-0"/>
      <span className="min-w-0 flex-1">{message}</span>
      {onDismiss && <button type="button" onClick={onDismiss} className="ml-2 shrink-0 rounded-md p-1 text-emerald-700 hover:bg-emerald-100" aria-label="Tutup pemberitahuan">×</button>}
    </div>
  );
}

export function DisabledHint({ disabled, message, children }) {
  return (
    <div className="inline-flex min-w-0 flex-col items-start" title={disabled ? message : undefined}>
      {children}
      {disabled && message && <span className="mt-1 max-w-56 text-[10px] leading-4 text-muted">{message}</span>}
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5 }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white" role="status" aria-label="Memuat susunan tabel">
      <div className="border-b border-line bg-slate-50 px-4 py-3">
        <div className="skeleton-shimmer h-3 w-40 rounded"/>
      </div>
      <div className="overflow-hidden px-4">
        <div className="grid gap-3 border-b border-line py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, index) => <div key={index} className="skeleton-shimmer h-3 rounded"/>)}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid items-center gap-3 border-b border-line py-3 last:border-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }, (_, column) => <div key={column} className={`skeleton-shimmer h-8 rounded ${column === 0 ? 'w-2/3' : 'w-full'}`}/>)}
          </div>
        ))}
      </div>
    </section>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Memuat ringkasan">
      <div className="rounded-2xl border border-line bg-white p-5">
        <div className="skeleton-shimmer h-3 w-32 rounded"/>
        <div className="skeleton-shimmer mt-3 h-7 w-52 rounded"/>
        <div className="skeleton-shimmer mt-2 h-3 w-72 max-w-full rounded"/>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="rounded-2xl border border-line bg-white p-4">
          <div className="skeleton-shimmer h-3 w-2/3 rounded"/>
          <div className="skeleton-shimmer mt-4 h-8 w-1/3 rounded"/>
          <div className="skeleton-shimmer mt-3 h-3 w-4/5 rounded"/>
        </div>)}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => <div key={index} className="rounded-2xl border border-line bg-white p-4">
          <div className="skeleton-shimmer h-4 w-36 rounded"/>
          <div className="skeleton-shimmer mt-4 h-48 w-full rounded-xl"/>
        </div>)}
      </div>
    </div>
  );
}
