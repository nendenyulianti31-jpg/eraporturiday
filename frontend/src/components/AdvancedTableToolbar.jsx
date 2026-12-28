import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  RotateCcw,
  Search,
  X
} from 'lucide-react';

export default function AdvancedTableToolbar({
  search = '',
  onSearch,
  columns = [],
  filterKey = '',
  onFilterKey,
  filterValue = '',
  onFilterValue,
  sortKey = '',
  onSortKey,
  sortDirection = 'asc',
  onSortDirection,
  onReset
}) {
  const hasColumns = Array.isArray(columns) && columns.length > 0;
  const hasActiveControls = Boolean(
    search || filterKey || filterValue || sortKey || sortDirection !== 'asc'
  );

  return (
    <div className="rz-table-toolbar" role="search" aria-label="Pencarian dan pengaturan tabel">
      <label className="rz-table-toolbar-search">
        <span className="rz-table-toolbar-label">Pencarian</span>
        <span className="input-group rz-table-search-group">
          <span className="input-group-text">
            <Search size={16} aria-hidden="true" />
          </span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearch?.(event.target.value)}
            placeholder="Cari data…"
            aria-label="Cari data pada tabel"
            className="form-control"
          />
          {search && (
            <button
              type="button"
              className="rz-table-search-clear"
              onClick={() => onSearch?.('')}
              aria-label="Hapus pencarian"
              title="Hapus pencarian"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </span>
      </label>

      {hasColumns && (
        <div className="rz-table-toolbar-controls">
          <label className="rz-table-toolbar-field">
            <span className="rz-table-toolbar-label">Filter kolom</span>
            <select
              value={filterKey}
              onChange={(event) => onFilterKey?.(event.target.value)}
              className="form-select"
              aria-label="Pilih kolom untuk difilter"
            >
              <option value="">Semua kolom</option>
              {columns.map((column) => (
                <option key={column.key} value={column.key}>{column.label}</option>
              ))}
            </select>
          </label>

          <label className="rz-table-toolbar-field">
            <span className="rz-table-toolbar-label">Kata kunci filter</span>
            <input
              type="text"
              value={filterValue}
              onChange={(event) => onFilterValue?.(event.target.value)}
              disabled={!filterKey}
              placeholder={filterKey ? 'Masukkan nilai…' : 'Pilih kolom dahulu'}
              className="form-control"
              aria-label="Nilai filter kolom"
            />
          </label>

          <label className="rz-table-toolbar-field">
            <span className="rz-table-toolbar-label">Urutkan berdasarkan</span>
            <select
              value={sortKey}
              onChange={(event) => onSortKey?.(event.target.value)}
              className="form-select"
              aria-label="Pilih kolom pengurutan"
            >
              <option value="">Urutan bawaan</option>
              {columns.map((column) => (
                <option key={column.key} value={column.key}>{column.label}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="rz-table-sort-direction"
            onClick={() => onSortDirection?.(sortDirection === 'asc' ? 'desc' : 'asc')}
            disabled={!sortKey}
            aria-label={sortDirection === 'asc' ? 'Urutkan menurun' : 'Urutkan menaik'}
            title={sortDirection === 'asc' ? 'Urutkan menurun' : 'Urutkan menaik'}
          >
            {sortDirection === 'asc'
              ? <><ArrowUp size={15} aria-hidden="true" /><span>A–Z</span></>
              : <><ArrowDown size={15} aria-hidden="true" /><span>Z–A</span></>}
          </button>

          {onReset && hasActiveControls && (
            <button type="button" className="rz-table-reset" onClick={onReset}>
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
