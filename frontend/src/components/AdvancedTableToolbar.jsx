import { Search } from 'lucide-react';

export default function AdvancedTableToolbar({ search, onSearch }) {
  return (
    <div className="flex w-full items-center">
      <label className="flex min-h-10 w-full max-w-sm items-center gap-2 rounded-lg border border-line bg-white px-3 text-muted focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-50">
        <Search size={15} />
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Cari data…"
          aria-label="Cari data"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
        />
      </label>
    </div>
  );
}
