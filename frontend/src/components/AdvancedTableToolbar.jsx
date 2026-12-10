import { ArrowDownAZ, ArrowUpAZ, Filter, RotateCcw, Search } from 'lucide-react';

export default function AdvancedTableToolbar({ search, onSearch, columns, filterKey, onFilterKey, filterValue, onFilterValue, sortKey, onSortKey, sortDirection, onSortDirection, onReset }) {
  const selected = columns.find((item) => item.key === filterKey);
  return (
    <div className="advanced-filter-panel">
      <label className="advanced-search"><Search size={15}/><input value={search} onChange={(e)=>onSearch(e.target.value)} placeholder="Cari semua kolom…" aria-label="Cari semua kolom"/></label>
      <label className="advanced-control"><span><Filter size={13}/> Filter kolom</span><select value={filterKey} onChange={(e)=>{onFilterKey(e.target.value);onFilterValue('');}}><option value="">Semua kolom</option>{columns.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
      {selected && <label className="advanced-control"><span>Nilai filter</span><input value={filterValue} onChange={(e)=>onFilterValue(e.target.value)} placeholder={`Cari ${selected.label.toLowerCase()}…`}/></label>}
      <label className="advanced-control"><span>Urutkan</span><select value={sortKey} onChange={(e)=>onSortKey(e.target.value)}><option value="">Urutan asli</option>{columns.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
      <label className="advanced-direction"><span>Arah</span><select value={sortDirection} onChange={(e)=>onSortDirection(e.target.value)} aria-label="Arah pengurutan"><option value="asc">Naik (A–Z / kecil–besar)</option><option value="desc">Turun (Z–A / besar–kecil)</option></select></label>
      <button type="button" className="advanced-reset" onClick={onReset}><RotateCcw size={14}/> Reset</button>
    </div>
  );
}
