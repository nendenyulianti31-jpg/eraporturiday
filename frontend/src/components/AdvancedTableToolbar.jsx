import { Search } from 'lucide-react';

export default function AdvancedTableToolbar({ search, onSearch }) {
  return (
    <div className="d-flex w-100 align-items-center rz-table-search" role="search" aria-label="Pencarian data tabel">
      <div className="input-group input-group-sm rz-table-search-group" style={{ maxWidth: '24rem' }}>
        <span className="input-group-text bg-body">
          <Search size={15} aria-hidden="true" />
        </span>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Cari data…"
          aria-label="Cari data"
          className="form-control"
        />
      </div>
    </div>
  );
}
