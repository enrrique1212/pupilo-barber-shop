import { useEffect, useRef, useState } from 'react';
import { hoursFor } from '../lib/time';
import { addDays, clock, DAYS, localNow, longDate, MONTHS, toHHMM, toMinutes, weekdayOf } from '../lib/time';
import { isActive, type Block, type Booking } from './store';
import { monday } from './Resumen';
import type { Draft } from './Cita';
import { Badge, Field, Glyph, Loading, Sheet, useLoad, usePanel } from './ui';

type View = 'dia' | 'semana' | 'mes';
const PX = 1.35; // píxeles por minuto

/** Reparte en carriles las citas que coinciden, para que ninguna tape a otra. */
export function lanes(list: Booking[]) {
  const sorted = [...list].sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  const out: { b: Booking; lane: number; of: number }[] = [];
  let group: typeof out = [];
  let ends: number[] = [];
  let limit = -1;
  for (const b of sorted) {
    const s = toMinutes(b.time);
    if (s >= limit) { group.forEach((g) => { g.of = ends.length; }); group = []; ends = []; }
    let lane = ends.findIndex((e) => e <= s);
    if (lane < 0) lane = ends.length;
    ends[lane] = s + b.minutes;
    limit = Math.max(limit, s + b.minutes);
    const item = { b, lane, of: 1 };
    group.push(item);
    out.push(item);
  }
  group.forEach((g) => { g.of = ends.length; });
  return out;
}

interface Column { key: string; date: string; barberId?: string; head: string; sub?: string; today?: boolean; list: Booking[]; blocks: Block[] }

function Grid({ columns, from, to, open, create, removeBlock }: {
  columns: Column[]; from: number; to: number; open: (b: Booking) => void; create: (d: Draft) => void; removeBlock: (b: Block) => void;
}) {
  const now = localNow();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Al abrir, la hora actual queda a la vista.
    if (box.current && columns.some((c) => c.date === now.date)) box.current.scrollTop = Math.max(0, (now.minutes - from - 60) * PX);
  }, []);
  const hours = Array.from({ length: Math.ceil((to - from) / 60) }, (_, i) => from + i * 60);
  return (
    <div className="ad-grid" ref={box} tabIndex={0} role="region" aria-label="Agenda por horas" style={{ '--cols': columns.length } as React.CSSProperties}>
      <div className="ad-gh"><span />{columns.map((c) => <div key={c.key} className={c.today ? 'today' : ''}><b>{c.head}</b>{c.sub && <small>{c.sub}</small>}</div>)}</div>
      <div className="ad-gb" style={{ height: (to - from) * PX }}>
        <div className="ad-hours" aria-hidden="true">{hours.map((h) => <span key={h} style={{ top: (h - from) * PX }}>{h / 60 % 12 || 12} {h < 720 ? 'am' : 'pm'}</span>)}</div>
        {columns.map((c) => (
          <div key={c.key} className="ad-col" style={{ backgroundSize: `100% ${60 * PX}px` }} onClick={(e) => {
            if (e.target !== e.currentTarget) return;
            const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
            create({ date: c.date, time: toHHMM(from + Math.floor(y / PX / 30) * 30), barberId: c.barberId });
          }}>
            {c.date === now.date && now.minutes > from && now.minutes < to && <i className="ad-line" style={{ top: (now.minutes - from) * PX }} />}
            {c.blocks.map((b) => {
              const s = Math.max(from, toMinutes(b.from));
              return <button key={b.id} type="button" className="ad-block" style={{ top: (s - from) * PX, height: (Math.min(to, toMinutes(b.to)) - s) * PX }} onClick={() => removeBlock(b)}>{b.reason || 'Bloqueado'}<span className="sr">, quitar bloqueo</span></button>;
            })}
            {lanes(c.list).map(({ b, lane, of }) => (
              <button key={b.id} type="button" className={`ad-ev s-${b.status} ${b.minutes < 30 ? 'short' : ''}`} onClick={() => open(b)} aria-label={`${clock(b.time)}, ${b.name}, ${b.services.map((s) => s.name).join(' y ')}`}
                style={{ top: (toMinutes(b.time) - from) * PX + 1, height: Math.max(b.minutes * PX - 2, 22), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                <b>{b.name}</b><small>{clock(b.time)}, {b.services.map((s) => s.name).join(' + ')}</small>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const List = ({ list, open }: { list: Booking[]; open: (b: Booking) => void }) => (
  <ul className="ad-list">{list.map((b) => (
    <li key={b.id}><button type="button" className="ad-row" onClick={() => open(b)}><span className="t">{clock(b.time)}</span><span><b>{b.name}</b><small>{b.services.map((s) => s.name).join(' + ')}</small></span><Badge status={b.status} /></button></li>
  ))}</ul>
);

export function Agenda({ open, create }: { open: (b: Booking) => void; create: (d: Draft) => void }) {
  const { act, store } = usePanel();
  const now = localNow();
  const phone = matchMedia('(max-width:760px)').matches;
  const [view, setView] = useState<View>(phone ? 'dia' : 'semana');
  const [date, setDate] = useState(now.date);
  const [hidden, setHidden] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const first = view === 'dia' ? date : view === 'semana' ? monday(date) : monday(`${date.slice(0, 8)}01`);
  const n = view === 'dia' ? 1 : view === 'semana' ? 7 : 42;
  const last = addDays(first, n - 1);
  const { data, error, retry } = useLoad((s) => Promise.all([s.bookings(first, last), s.barbers(), s.hours(), s.specialDays(), s.blocks(first, last)]), [first, last]);

  const move = (k: number) => {
    if (view !== 'mes') return setDate(addDays(date, k * (view === 'dia' ? 1 : 7)));
    const [y, m] = date.split('-').map(Number);
    const i = y * 12 + m - 1 + k;
    setDate(`${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`);
  };
  const month = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1];
  const title = view === 'dia' ? longDate(date)
    : view === 'mes' ? `${month(date)} ${date.slice(0, 4)}`
      : `${Number(first.slice(8))}${month(first) === month(last) ? '' : ` de ${month(first)}`} al ${Number(last.slice(8))} de ${month(last)}`;

  let body = <Loading error={error} retry={retry} />;
  if (data) {
    const [all, barbers, hours, special, blocks] = data;
    const list = all.filter((b) => hidden || isActive(b.status));
    const days = Array.from({ length: n }, (_, i) => addDays(first, i));
    const specials = special.map((s) => ({ date: s.date, label: s.label, hours: s.open && s.close ? { open: s.open, close: s.close } : null }));
    const spans = days.map((d) => hoursFor(d, hours, specials)).filter((h) => h !== null);
    const from = Math.floor(Math.min(...spans.map((h) => toMinutes(h.open)), ...list.map((b) => toMinutes(b.time)), 540) / 60) * 60;
    const to = Math.ceil(Math.max(...spans.map((h) => toMinutes(h.close)), ...list.map((b) => toMinutes(b.time) + b.minutes), 720) / 60) * 60;
    const removeBlock = (b: Block) => {
      if (confirm(`¿Quitar el bloqueo de ${clock(b.from)} a ${clock(b.to)}?`)) act(() => store.removeBlock(b.id), 'Bloqueo quitado.');
    };
    const closedNote = (d: string) => {
      const s = specials.find((x) => x.date === d);
      return s?.label || (hoursFor(d, hours, specials) ? undefined : 'Cerrado');
    };
    if (view === 'dia') {
      const team = barbers.filter((b) => b.active || list.some((x) => x.barberId === b.id));
      body = (
        <>
          {closedNote(date) && <p className="ad-note">{closedNote(date)}</p>}
          {team.length ? <Grid key={date} from={from} to={to} open={open} create={create} removeBlock={removeBlock} columns={team.map((b) => ({
            key: b.id, date, barberId: b.id, head: b.name, list: list.filter((x) => x.barberId === b.id), blocks: blocks.filter((x) => !x.barberId || x.barberId === b.id),
          }))} /> : <div className="ad-empty"><p>Agrega un barbero para empezar a usar la agenda.</p><a className="ad-link" href="#equipo">Ir a Equipo</a></div>}
        </>
      );
    } else if (view === 'semana') {
      body = phone ? (
        <div className="ad-days">{days.map((d) => {
          const mine = list.filter((b) => b.date === d);
          return <section key={d}><h2><button type="button" onClick={() => { setDate(d); setView('dia'); }}>{longDate(d)}</button></h2>{mine.length ? <List list={mine} open={open} /> : <p className="ad-empty">{closedNote(d) ?? 'Sin citas.'}</p>}</section>;
        })}</div>
      ) : <Grid key={first} from={from} to={to} open={open} create={create} removeBlock={removeBlock} columns={days.map((d) => ({
        key: d, date: d, today: d === now.date, head: `${DAYS[weekdayOf(d)].slice(0, 3)} ${Number(d.slice(8))}`, sub: closedNote(d), list: list.filter((b) => b.date === d), blocks: blocks.filter((b) => b.date === d),
      }))} />;
    } else {
      body = (
        <div className="ad-month">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d} aria-hidden="true">{DAYS[d].slice(0, phone ? 1 : 3)}</span>)}
          {days.map((d) => {
            const mine = list.filter((b) => b.date === d);
            const wait = mine.filter((b) => b.status === 'pending').length;
            return (
              <button key={d} type="button" className={`${d.slice(0, 7) === date.slice(0, 7) ? '' : 'out'} ${d === now.date ? 'today' : ''}`} onClick={() => { setDate(d); setView('dia'); }}
                aria-label={`${longDate(d)}: ${mine.length} citas${wait ? `, ${wait} por confirmar` : ''}`}>
                <b>{Number(d.slice(8))}</b>
                {mine.length > 0 && <span>{mine.length}{!phone && (mine.length === 1 ? ' cita' : ' citas')}</span>}
                {wait > 0 && <em>{wait}{!phone && ' por confirmar'}</em>}
                {!mine.length && closedNote(d) && !phone && <small>{closedNote(d)}</small>}
              </button>
            );
          })}
        </div>
      );
    }
  }
  return (
    <>
      <div className="ad-head">
        <h1>{title[0].toUpperCase() + title.slice(1)}</h1>
        <button type="button" className="btn small" onClick={() => create({ date, time: '10:00' })}>Nueva cita</button>
      </div>
      <div className="ad-tools">
        <div className="ad-nav">
          <button type="button" className="ad-ic" onClick={() => move(-1)} aria-label="Anterior"><Glyph d="M15 5l-7 7 7 7" /></button>
          <button type="button" className="ad-link" onClick={() => setDate(now.date)}>Hoy</button>
          <button type="button" className="ad-ic" onClick={() => move(1)} aria-label="Siguiente"><Glyph d="M9 5l7 7-7 7" /></button>
        </div>
        <div className="ad-seg" role="group" aria-label="Vista">{([['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']] as [View, string][]).map(([k, l]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>)}</div>
        <button type="button" className="ad-link" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>{hidden ? 'Ocultar canceladas' : 'Ver canceladas'}</button>
        <button type="button" className="ad-link" onClick={() => setBlocking(true)}>Bloquear horas</button>
      </div>
      {body}
      {blocking && data && <BlockForm date={date} barbers={data[1].filter((b) => b.active)} onClose={() => setBlocking(false)} />}
    </>
  );
}

function BlockForm({ date, barbers, onClose }: { date: string; barbers: { id: string; name: string }[]; onClose: () => void }) {
  const { act, store } = usePanel();
  const [v, set] = useState({ date, from: '12:00', to: '13:00', barberId: '', reason: '' });
  const [err, setErr] = useState('');
  return (
    <Sheet title="Bloquear horas" onClose={onClose} foot={<><p className="ad-err" role="alert">{err}</p><button type="submit" form="bloqueo" className="btn wide">Bloquear</button></>}>
      <form id="bloqueo" className="ad-form" onSubmit={async (e) => {
        e.preventDefault();
        if (v.from >= v.to) return setErr('La hora final debe ser después de la inicial.');
        if (await act(() => store.addBlock({ ...v, barberId: v.barberId || null }), 'Horas bloqueadas.')) onClose();
      }}>
        <p className="ad-note">Nadie podrá reservar en ese rango. Las citas que ya existan no se cancelan.</p>
        <Field label="Quién"><select value={v.barberId} onChange={(e) => set({ ...v, barberId: e.target.value })}><option value="">Toda la barbería</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Fecha"><input type="date" required value={v.date} onChange={(e) => set({ ...v, date: e.target.value })} /></Field>
        <div className="two">
          <Field label="Desde"><input type="time" required value={v.from} onChange={(e) => set({ ...v, from: e.target.value })} /></Field>
          <Field label="Hasta"><input type="time" required value={v.to} onChange={(e) => set({ ...v, to: e.target.value })} /></Field>
        </div>
        <Field label="Motivo (opcional)"><input maxLength={160} value={v.reason} onChange={(e) => set({ ...v, reason: e.target.value })} /></Field>
      </form>
    </Sheet>
  );
}
