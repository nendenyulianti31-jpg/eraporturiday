import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export default function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  if (!total) return null;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, total);
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter((value) => value === 1 || value === pageCount || Math.abs(value - current) <= 1);
  const visible = pages.reduce((result, value, index) => {
    if (index && value - pages[index - 1] > 1) result.push('ellipsis-' + value);
    result.push(value);
    return result;
  }, []);

  return (
    <nav className="pagination-bar" aria-label="Navigasi halaman">
      <div className="pagination-summary">
        <span aria-live="polite" aria-atomic="true">Menampilkan <strong>{start}–{end}</strong> dari <strong>{total}</strong> data</span>
        <label className="pagination-size">
          <span>Baris</span>
          <select className="form-select form-select-sm" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} aria-label="Jumlah data per halaman">
            {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <div className="pagination pagination-controls">
        <button type="button" className="page-link pagination-icon" onClick={() => onPageChange(1)} disabled={current === 1} aria-label="Halaman pertama"><ChevronsLeft size={16} aria-hidden="true" /></button>
        <button type="button" className="pagination-icon" onClick={() => onPageChange(current - 1)} disabled={current === 1} aria-label="Halaman sebelumnya"><ChevronLeft size={16} aria-hidden="true" /></button>
        {visible.map((value) => typeof value === 'string'
          ? <span key={value} className="page-link pagination-ellipsis" aria-hidden="true">…</span>
          : <button key={value} type="button" onClick={() => onPageChange(value)} aria-label={`Halaman ${value}`} aria-current={value === current ? 'page' : undefined} className={`pagination-number ${value === current ? 'is-current' : ''}`}>{value}</button>)}
        <button type="button" className="pagination-icon" onClick={() => onPageChange(current + 1)} disabled={current === pageCount} aria-label="Halaman berikutnya"><ChevronRight size={16} aria-hidden="true" /></button>
        <button type="button" className="pagination-icon" onClick={() => onPageChange(pageCount)} disabled={current === pageCount} aria-label="Halaman terakhir"><ChevronsRight size={16} aria-hidden="true" /></button>
      </div>
    </nav>
  );
}
