import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';
import { useSheetCollection } from '../utils/useSheetCollection.js';
import { OFFICIAL_EVENTS } from './academicCalendarData.js';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function dateKey(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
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

function dateLabel(date, options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

function eventDateLabel(event) {
  const start = new Date(event.startDate + 'T00:00:00');
  const end = new Date(event.endDate + 'T00:00:00');
  const short = { day: 'numeric', month: 'short' };
  const from = dateLabel(start, short);
  const to = dateLabel(end, short);
  return from === to ? from : from + ' – ' + to;
}

export default function AcademicCalendarMini() {
  const { token } = useAuth();
  const { items: schoolAgenda } = useSheetCollection('wakakur.agenda', token);
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const events = useMemo(() => [
    ...OFFICIAL_EVENTS,
    ...schoolAgenda.map((item) => ({
      ...item,
      startDate: item.startDate || item.date || '',
      endDate: item.endDate || item.date || item.startDate || '',
      source: 'school'
    })).filter((item) => item.startDate && item.endDate)
  ], [schoolAgenda]);

  const monthDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = shiftDate(first, -first.getDay());
    const end = shiftDate(last, 6 - last.getDay());
    const result = [];
    for (let date = start; date <= end; date = shiftDate(date, 1)) result.push(date);
    return result;
  }, [month]);

  const weekDays = useMemo(() => {
    const start = shiftDate(selectedDate, -selectedDate.getDay());
    return Array.from({ length: 7 }, (_, index) => shiftDate(start, index));
  }, [selectedDate]);

  const selectedKey = dateKey(selectedDate);
  const selectedEvents = events.filter((event) => eventOccursOn(event, selectedKey));
  const upcomingEvents = events
    .filter((event) => event.endDate >= todayKey)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 4);
  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month);
  const weekLabel = dateLabel(weekDays[0], { day: 'numeric', month: 'short' }) + ' – ' +
    dateLabel(weekDays[6], { day: 'numeric', month: 'short', year: 'numeric' });

  function changeMonth(direction) {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(next);
    setSelectedDate(next);
  }

  function changeWeek(direction) {
    const next = shiftDate(selectedDate, direction * 7);
    setSelectedDate(next);
    setMonth(new Date(next.getFullYear(), next.getMonth(), 1));
  }

  function goToday() {
    const current = new Date();
    setMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setSelectedDate(current);
  }

  return (
    <section className="academic-calendar-mini w-full rounded-xl border border-line bg-white p-2.5 shadow-sm 2xl:max-w-[420px]" aria-label="Kalender akademik ringkas">
      <div className="lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink"><CalendarDays size={14} className="shrink-0 text-brand-700" aria-hidden="true"/>Kalender Akademik</span>
            <p className="mt-1 text-xs text-muted">{weekLabel}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => changeWeek(-1)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Minggu sebelumnya"><ChevronLeft size={16} aria-hidden="true"/></button>
            <button type="button" onClick={goToday} className="min-h-[44px] rounded-md px-2 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50">Hari ini</button>
            <button type="button" onClick={() => changeWeek(1)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Minggu berikutnya"><ChevronRight size={16} aria-hidden="true"/></button>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1">
          {weekDays.map((date) => {
            const key = dateKey(date);
            const isSelected = key === selectedKey;
            const isToday = key === todayKey;
            const hasEvents = events.some((event) => eventOccursOn(event, key));
            return (
              <button key={key} type="button" onClick={() => setSelectedDate(date)} aria-pressed={isSelected}
                aria-label={dateLabel(date) + (hasEvents ? ', ada agenda' : '')}
                className={'relative flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-2 transition ' +
                  (isSelected ? 'bg-[#14325C] text-white shadow-sm ' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 ') +
                  (isToday && !isSelected ? 'ring-1 ring-inset ring-[#E8A317]' : '')}>
                <span className={'text-xs font-medium ' + (isSelected ? 'text-white/75' : 'text-slate-400')}>{WEEKDAYS[date.getDay()]}</span>
                <span className="text-xs font-semibold tabular-nums">{date.getDate()}</span>
                {hasEvents && <span className={'absolute bottom-1 h-1 w-1 rounded-full ' + (isSelected ? 'bg-white' : 'bg-[#E8A317]')}/>}
              </button>
            );
          })}
        </div>

        <div className="mt-2 border-t border-line pt-2" aria-live="polite">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-600">{dateLabel(selectedDate)}</p>
            <span className="shrink-0 text-xs text-muted">{selectedEvents.length} agenda</span>
          </div>
          {selectedEvents.length ? (
            <div className="space-y-2">
              {selectedEvents.slice(0, 3).map((event) => (
                <article key={event.id} className="flex min-w-0 items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"/>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-4 text-ink">{event.title}</p>
                    <span className={'mt-1 inline-flex rounded-full px-1.5 py-0.5 text-xs font-semibold ' + sourceTone(event.source)}>{sourceLabel(event.source)}{event.tentative ? ' · Perkiraan' : ''}</span>
                    {event.description && <p className="mt-1 text-xs leading-4 text-muted">{event.description}</p>}
                  </div>
                </article>
              ))}
              {selectedEvents.length > 3 && <p className="pl-3.5 text-xs font-medium text-brand-700">+{selectedEvents.length - 3} agenda lainnya</p>}
            </div>
          ) : (
            <p className="py-1 text-xs text-muted">Tidak ada agenda pada tanggal ini.</p>
          )}
        </div>

        <div className="mt-2 border-t border-line pt-2" aria-label="Agenda mendatang">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Agenda Mendatang</h3>
            <span className="text-xs text-muted">3 terdekat</span>
          </div>
          {upcomingEvents.length ? (
            <div className="space-y-2">
              {upcomingEvents.slice(0, 3).map((event) => (
                <article key={event.id} className="flex min-w-0 items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E8A317]"/>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-4 text-ink">{event.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{eventDateLabel(event)} · {sourceLabel(event.source)}{event.tentative ? ' · Perkiraan' : ''}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">Belum ada agenda mendatang.</p>
          )}
        </div>
      </div>

      <div className="hidden lg:grid lg:grid-cols-1 lg:gap-3 2xl:grid-cols-2 2xl:gap-4">
        <div className="order-2 min-w-0 2xl:order-1">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ink"><CalendarDays size={15} className="shrink-0 text-brand-700" aria-hidden="true"/>Kalender Akademik</span>
            <button type="button" onClick={goToday} className="rounded-md px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50">Hari ini</button>
          </div>
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => changeMonth(-1)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Bulan sebelumnya"><ChevronLeft size={16} aria-hidden="true"/></button>
            <h2 aria-live="polite" aria-atomic="true" className="text-xs font-semibold capitalize text-slate-800">{monthLabel}</h2>
            <button type="button" onClick={() => changeMonth(1)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Bulan berikutnya"><ChevronRight size={16} aria-hidden="true"/></button>
          </div>
          <div className="grid grid-cols-7 gap-y-0.5 text-center">
            {WEEKDAYS.map((day) => <span key={day} className="pb-1 text-xs font-medium text-slate-400">{day}</span>)}
            {monthDays.map((date) => {
              const key = dateKey(date);
              const inMonth = date.getMonth() === month.getMonth();
              const isSelected = key === selectedKey;
              const isToday = key === todayKey;
              const hasEvents = events.some((event) => eventOccursOn(event, key));
              return (
                <button key={key} type="button" onClick={() => setSelectedDate(date)} aria-pressed={isSelected}
                  aria-label={dateLabel(date) + (hasEvents ? ', ada agenda' : '')}
                  className={'relative mx-auto flex h-[26px] w-[26px] flex-col items-center justify-center rounded-md text-xs tabular-nums transition ' +
                    (isSelected ? 'bg-[#14325C] font-semibold text-white shadow-sm ' : inMonth ? 'text-slate-700 hover:bg-slate-100 ' : 'text-slate-300 hover:bg-slate-50 ') +
                    (isToday && !isSelected ? 'ring-1 ring-inset ring-[#E8A317] ' : '')}>
                  <span className="leading-none">{date.getDate()}</span>
                  {hasEvents && <span className={'absolute bottom-[2px] h-1 w-1 rounded-full ' + (isSelected ? 'bg-white/90' : 'bg-[#E8A317]')}/>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="order-1 min-w-0 space-y-3 2xl:order-2 2xl:border-l 2xl:border-line 2xl:pl-4">
          <div aria-live="polite">
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-slate-600">{selectedKey === todayKey ? 'Agenda Hari Ini' : 'Agenda ' + dateLabel(selectedDate, { day: 'numeric', month: 'short' })}</h3>
                <p className="mt-0.5 text-xs text-muted">{dateLabel(selectedDate)}</p>
              </div>
              <span className="shrink-0 text-xs text-muted">{selectedEvents.length} agenda</span>
            </div>
            {selectedEvents.length ? (
              <div className="space-y-2">
                {selectedEvents.slice(0, 3).map((event) => (
                  <article key={event.id} className="flex min-w-0 items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"/>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-4 text-ink">{event.title}</p>
                      <span className={'mt-1 inline-flex rounded-full px-1.5 py-0.5 text-xs font-semibold ' + sourceTone(event.source)}>{sourceLabel(event.source)}{event.tentative ? ' · Perkiraan' : ''}</span>
                      {event.description && <p className="mt-1 text-xs leading-4 text-muted">{event.description}</p>}
                    </div>
                  </article>
                ))}
                {selectedEvents.length > 3 && <p className="pl-3.5 text-xs font-medium text-brand-700">+{selectedEvents.length - 3} agenda lainnya</p>}
              </div>
            ) : <p className="py-1 text-xs text-muted">Tidak ada agenda pada tanggal ini.</p>}
          </div>
          <div className="border-t border-line pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Agenda Mendatang</h3>
              <span className="text-xs text-muted">4 terdekat</span>
            </div>
            {upcomingEvents.length ? (
              <div className="space-y-2">
                {upcomingEvents.map((event) => (
                  <article key={event.id} className="flex min-w-0 items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E8A317]"/>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-4 text-ink">{event.title}</p>
                      <p className="mt-0.5 text-xs text-muted">{eventDateLabel(event)} · {sourceLabel(event.source)}{event.tentative ? ' · Perkiraan' : ''}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="text-xs text-muted">Belum ada agenda mendatang.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
