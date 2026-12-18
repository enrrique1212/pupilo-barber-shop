import { useMemo, useState } from 'react';
import { money } from '../lib/booking';
import { addDays, clock, longDate, localNow, MONTHS, toHHMM, toMinutes, weekdayOf } from '../lib/time';
import { statusLabel, type Booking, type Status } from './store';
import { Badge, Bars, Columns, Loading, useLoad, usePanel, type Datum } from './ui';

const ranges = [{ days: 7, label: '7 días' }, { days: 30, label: '30 días' }, { days: 90, label: '90 días' }];
const shortDate = (d: string) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
const count = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Cifras del período. Solo cuentan pagos registrados: abrir WhatsApp no es una cita ni un ingreso. */
export function summarize(list: Booking[], from: string, to: string, barberName: (id: string) => string) {
  const inside = list.filter((b) => b.date >= from && b.date <= to);
  const paid = inside.filter((b) => b.payment);
  const income = paid.reduce((n, b) => n + b.payment!.amount, 0);
  const by = (s: Status) => inside.filter((b) => b.status === s).length;
  const tally = (pairs: [string, number][]) => {
    const m = new Map<string, number>();
    for (const [k, v] of pairs) m.set(k, (m.get(k) ?? 0) + v);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const kept = inside.filter((b) => b.status !== 'cancelled');

  const span = Math.round((+new Date(to) - +new Date(from)) / 864e5) + 1;
  const size = span > 45 ? 7 : 1;
  const series: Datum[] = [];
  for (let i = 0; i < span; i += size) {
    const a = addDays(from, i);
    const z = addDays(a, size - 1) > to ? to : addDays(a, size - 1);
    series.push({
      key: a, tick: shortDate(a), label: size === 1 ? longDate(a) : `${shortDate(a)} al ${shortDate(z)}`,
      value: paid.filter((b) => b.date >= a && b.date <= z).reduce((n, b) => n + b.payment!.amount, 0),
    });
  }
  const hours = kept.map((b) => Math.floor(toMinutes(b.time) / 60));
  const demand: Datum[] = hours.length
    ? Array.from({ length: Math.max(...hours) - Math.min(...hours) + 1 }, (_, i) => Math.min(...hours) + i).map((h) => ({
      key: String(h), label: `De ${clock(toHHMM(h * 60))} a ${clock(toHHMM(h * 60 + 60))}`, tick: `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`, value: hours.filter((x) => x === h).length,
    })) : [];
  const perClient = tally(inside.filter((b) => b.status === 'completed').map((b) => [b.clientId, 1]));
  const team = [...new Set(inside.map((b) => b.barberId))].map((id) => {
    const mine = inside.filter((b) => b.barberId === id);
    return { id, name: barberName(id), done: mine.filter((b) => b.status === 'completed').length, income: mine.reduce((n, b) => n + (b.payment?.amount ?? 0), 0) };
  }).sort((a, b) => b.done - a.done);
  return {
    total: inside.length, income, ticket: paid.length ? income / paid.length : 0, paidCount: paid.length,
    status: (['confirmed', 'pending', 'completed', 'cancelled', 'no_show'] as Status[]).map((s) => ({ s, n: by(s) })),
    services: tally(kept.flatMap((b) => b.services.map((s): [string, number] => [s.name, 1]))).slice(0, 6).map(([k, v]) => ({ key: k, label: k, value: v })),
    series, weekly: size === 7, demand, team,
    unpaid: inside.filter((b) => b.status === 'completed' && !b.payment).length,
    clients: perClient.length, recurring: perClient.filter(([, n]) => n > 1).length,
  };
}

export function Resumen({ open }: { open: (b: Booking) => void }) {
  const { act, store, role } = usePanel();
  const [days, setDays] = useState(30);
  const now = localNow();
  const { data, error, retry } = useLoad((s) => Promise.all([s.bookings(addDays(now.date, -89), addDays(now.date, 60)), s.barbers()]));
  const name = (id: string) => data?.[1].find((b) => b.id === id)?.name ?? 'Sin asignar';
  const r = useMemo(() => data && summarize(data[0], addDays(now.date, 1 - days), now.date, name), [data, days, now.date]);
  if (!data || !r) return <Loading error={error} retry={retry} />;

  const waiting = data[0].filter((b) => b.status === 'pending' && b.date >= now.date).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = data[0].filter((b) => b.date === now.date && b.status !== 'cancelled');
  const next = today.filter((b) => toMinutes(b.time) >= now.minutes && b.status === 'confirmed').sort((a, b) => a.time.localeCompare(b.time))[0];

  return (
    <>
      <section className="ad-now">
        <h1>{longDate(now.date)}</h1>
        <p>{plural(today.length, 'cita hoy', 'citas hoy')}. {next ? <>La próxima es a las {clock(next.time)}, con {next.name}.</> : 'No quedan citas confirmadas para hoy.'}</p>
      </section>

      <section aria-labelledby="wait-t">
        <h2 id="wait-t">Por confirmar {waiting.length > 0 && <b className="ad-count">{waiting.length}</b>}</h2>
        {waiting.length ? (
          <ul className="ad-list">
            {waiting.slice(0, 5).map((b) => (
              <li key={b.id}>
                <button type="button" className="ad-row" onClick={() => open(b)}>
                  <span><b>{b.name}</b><small>{b.services.map((s) => s.name).join(' + ')}</small></span>
                  <span><b>{clock(b.time)}</b><small>{b.date === now.date ? 'Hoy' : b.date === addDays(now.date, 1) ? 'Mañana' : shortDate(b.date)}</small></span>
                </button>
                <button type="button" className="btn small" onClick={() => act(() => store.setStatus(b.id, 'confirmed'), 'Cita confirmada. Recuerda avisarle al cliente.')}>Confirmar</button>
              </li>
            ))}
          </ul>
        ) : <p className="ad-empty">No hay solicitudes pendientes.</p>}
        {waiting.length > 5 && <a className="ad-link" href="#agenda">Ver las {waiting.length} en la agenda</a>}
      </section>

      <section aria-labelledby="sum-t">
        <div className="ad-head">
          <h2 id="sum-t">Resultados</h2>
          <div className="ad-seg" role="group" aria-label="Período">
            {ranges.map((x) => <button key={x.days} type="button" aria-pressed={days === x.days} onClick={() => setDays(x.days)}>{x.label}</button>)}
          </div>
        </div>
        <div className="ad-figures">
          {role === 'owner' && (
            <div className="ad-hero">
              <p>Ingresos registrados</p>
              <strong>{money(r.income)}</strong>
              <p>{r.paidCount ? <>Ticket promedio de <b>{money(r.ticket)}</b> en {plural(r.paidCount, 'pago', 'pagos')}.</> : 'Registra un pago al completar una cita.'}</p>
              {r.unpaid > 0 && <p>{plural(r.unpaid, 'cita completada', 'citas completadas')} sin pago registrado.</p>}
            </div>
          )}
          <div className="ad-states">
            <p><b>{count(r.total)}</b> solicitudes</p>
            <ul>{r.status.map(({ s, n }) => <li key={s}><Badge status={s} /><b>{count(n)}</b><span className="sr">{statusLabel[s]}</span></li>)}</ul>
          </div>
        </div>
      </section>

      <div className="ad-charts">
        {role === 'owner' && <Columns title={r.weekly ? 'Ingresos por semana' : 'Ingresos por día'} data={r.series} format={money} unit="Ingresos" />}
        <Columns title="Citas por hora del día" data={r.demand} format={count} unit="Citas" />
        <Bars title="Servicios más pedidos" data={r.services} format={count} />
        <figure className="ad-chart">
          <figcaption>Por barbero</figcaption>
          {r.team.length ? (
            <table className="ad-team"><thead><tr><th scope="col">Barbero</th><th scope="col">Completadas</th>{role === 'owner' && <th scope="col">Ingresos</th>}</tr></thead>
              <tbody>{r.team.map((t) => <tr key={t.id}><th scope="row">{t.name}</th><td>{count(t.done)}</td>{role === 'owner' && <td>{money(t.income)}</td>}</tr>)}</tbody></table>
          ) : <p className="ad-empty">Todavía no hay datos en este período.</p>}
          <p className="ad-note">{r.clients ? <><b>{r.recurring} de {r.clients}</b> clientes atendidos volvieron más de una vez en este período.</> : 'Aquí verás cuántos clientes vuelven.'}</p>
        </figure>
      </div>
    </>
  );
}
// Semana que empieza en lunes.
export const monday = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));
