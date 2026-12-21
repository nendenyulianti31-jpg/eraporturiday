import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { getAcademicCalendarEvents } from './academicCalendarData.js';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function dateKey(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function parseDate(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function shiftDate(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

function eventOccursOn(event, key) {
  return event.startDate <= key && event.endDate >= key;
}

function sourceLabel(source) {
  if (source === 'jabar') return 'Jawa Barat';
  if (source === 'national') return 'Kemendikdasmen';
  return 'Agenda Sekolah';
}

function sourceTone(source) {
  if (source === 'jabar') return 'bg-amber-50 text-amber-800';
  if (source === 'national') return 'bg-blue-50 text-blue-800';
  return 'bg-emerald-50 text-emerald-800';
}

function dateLabel(date) {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

export default function AcademicCalendarMini() {
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const [events, setEvents] = useState(() => getAcademicCalendarEvents());

  useEffect(() => {
    const refresh = () => setEvents(getAcademicCalendarEvents());
    window.addEventListener('academic-calendar-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('academic-calendar-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = shiftDate(first, -first.getDay());
    const end = shiftDate(last, 6 - last.getDay());
    const result = [];
    for (let date = start; date <= end; date = shiftDate(date, 1)) result.push(date);
    return result;
  }, [month]);

  const selectedKey = dateKey(selectedDate);
  const selectedEvents = events.filter((event) => eventOccursOn(event, selectedKey));
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);

  function changeMonth(direction) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(next);
    setSelectedDate(next);
  }

  function goToday() {
    const current = new Date();
    setMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setSelectedDate(current);
  }

  return (
    <section className="w-full max-w-[292px] rounded-2xl border border-line bg-white p-3 shadow-sm" aria-label="Kalender akademik ringkas">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ink"><CalendarDays size={15} className="shrink-0 text-brand-700"/>Kalender Akademik</span>
        <button type="button" onClick={goToday} className="rounded-md px-2 py-1 text-[10px] font-semibold text-brand-700 hover:bg-brand-50">Hari ini</button>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => changeMonth(-1)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Bulan sebelumnya"><ChevronLeft size={16}/></button>
        <h2 className="text-xs font-semibold capitalize text-slate-800">{monthLabel}</h2>
        <button type="button" onClick={() => changeMonth(1)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Bulan berikutnya"><ChevronRight size={16}/></button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((day) => <span key={day} className="pb-1 text-[9px] font-medium text-slate-400">{day}</span>)}
        {days.map((date) => {
          const key = dateKey(date);
          const inMonth = date.getMonth() === month.getMonth();
          const isSelected = key === selectedKey;
          const isToday = key === dateKey(today);
          const hasEvents = events.some((event) => eventOccursOn(event, key));
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedDate(date)}
              aria-pressed={isSelected}
              aria-label={dateLabel(date) + (hasEvents ? ', ada agenda' : '')}
              className={'relative mx-auto flex h-7 w-7 flex-col items-center justify-center rounded-lg text-[11px] tabular-nums transition ' +
                (isSelected ? 'bg-[#14325C] font-semibold text-white shadow-sm ' : inMonth ? 'text-slate-700 hover:bg-slate-100 ' : 'text-slate-300 hover:bg-slate-50 ') +
                (isToday && !isSelected ? 'ring-1 ring-inset ring-[#E8A317] ' : '')}
            >
              <span className="leading-none">{date.getDate()}</span>
              {hasEvents && <span className={'absolute bottom-[2px] h-1 w-1 rounded-full ' + (isSelected ? 'bg-white/90' : 'bg-[#E8A317]')}/>}
            </button>
          );
        })}
      </div>

      <div className="mt-3 border-t border-line pt-2.5" aria-live="polite">
        <p className="mb-2 text-[10px] font-semibold text-slate-500">{dateLabel(selectedDate)}</p>
        {selectedEvents.length ? (
          <div className="space-y-2">
            {selectedEvents.slice(0, 3).map((event) => (
              <article key={event.id} className="min-w-0">
                <div className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"/>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold leading-4 text-ink">{event.title}</p>
                    <span className={'mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-semibold ' + sourceTone(event.source)}>{sourceLabel(event.source)}{event.tentative ? ' · Perkiraan' : ''}</span>
                    {event.description && <p className="mt-1 text-[10px] leading-4 text-muted">{event.description}</p>}
                  </div>
                </div>
              </article>
            ))}
            {selectedEvents.length > 3 && <p className="pl-3.5 text-[10px] font-medium text-brand-700">+{selectedEvents.length - 3} agenda lainnya</p>}
          </div>
        ) : (
          <p className="py-1 text-[10px] text-muted">Tidak ada agenda pada tanggal ini.</p>
        )}
      </div>
    </section>
  );
}
