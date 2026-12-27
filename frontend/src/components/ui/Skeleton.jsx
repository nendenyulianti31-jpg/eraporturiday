function SkeletonBlock({ className = '' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg skeleton-shimmer ${className}`}/>;
}

export function SkeletonText({ lines = 2, className = '' }) {
  return <div role="status" aria-busy="true" aria-label="Memuat data" className={`space-y-2 ${className}`}>
    {Array.from({ length: lines }, (_, index) => <SkeletonBlock key={index} className={index === lines - 1 ? 'h-3 w-2/3' : 'h-3.5 w-full'}/>)}
  </div>;
}

export function SkeletonTable({ rows = 5, columns = 4 }) {
  return <div role="status" aria-busy="true" aria-label="Memuat tabel" className="overflow-hidden rounded-xl border border-line bg-[var(--rz-surface)]">
    <div className="flex gap-4 border-b border-line bg-[var(--rz-surface-muted)] px-4 py-3">{Array.from({ length: columns }, (_, i) => <SkeletonBlock key={i} className="h-3 flex-1"/>)}</div>
    {Array.from({ length: rows }, (_, row) => <div key={row} className="flex gap-4 border-b border-line px-4 py-4 last:border-0">{Array.from({ length: columns }, (_, col) => <SkeletonBlock key={col} className={`h-4 flex-1 ${col === 0 ? 'max-w-[180px]' : ''}`}/>)}</div>)}
  </div>;
}

export function SkeletonCard({ className = '' }) {
  return <div role="status" aria-busy="true" aria-label="Memuat konten" className={`rounded-xl border border-line bg-[var(--rz-surface)] p-4 ${className}`}>
    <SkeletonBlock className="mb-4 h-3 w-1/3"/><SkeletonBlock className="mb-2 h-7 w-1/2"/><SkeletonBlock className="h-3 w-2/3"/>
  </div>;
}

export default SkeletonBlock;
