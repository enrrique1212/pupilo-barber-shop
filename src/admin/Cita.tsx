import { useState } from 'react';
import { business } from '../config/business';
import { isValidName, isValidPhone, money, whatsappUrl } from '../lib/booking';
import { clock, longDate } from '../lib/time';
import { phoneText, type Booking, type BookingInput, type Method, type Status } from './store';
import { Badge, Confirm, Field, Loading, Sheet, useLoad, usePanel } from './ui';

export interface Draft { date: string; time: string; barberId?: string }

/** Formulario para crear, editar o reprogramar. */
export function CitaForm({ booking, draft, onClose }: { booking?: Booking; draft?: Draft; onClose: () => void }) {
  const { act, store } = usePanel();
  const { data, error, retry } = useLoad((s) => Promise.all([s.services(), s.barbers()]));
  const [v, set] = useState({
    name: booking?.name ?? '', phone: booking ? phoneText(booking.phone) : '', services: booking?.services.map((s) => s.id) ?? [],
    barberId: booking?.barberId ?? draft?.barberId ?? '', date: booking?.date ?? draft!.date, time: booking?.time ?? draft!.time, comments: booking?.comments ?? '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const put = (p: Partial<typeof v>) => { set({ ...v, ...p }); setErr(''); };
  if (!data) return <Sheet title="Cita" onClose={onClose}><Loading error={error} retry={retry} /></Sheet>;
  const services = data[0].filter((s) => s.active || v.services.includes(s.id));
  const barbers = data[1].filter((b) => b.active || b.id === v.barberId);
  const chosen = services.filter((s) => v.services.includes(s.id));
  const barberId = v.barberId || barbers[0]?.id || '';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidName(v.name)) return setErr('Escribe el nombre del cliente.');
    if (!isValidPhone(v.phone)) return setErr('Revisa el teléfono: deben ser 10 dígitos.');
    if (!chosen.length) return setErr('Elige al menos un servicio.');
    if (!barberId) return setErr('Primero agrega un barbero en Equipo.');
    setBusy(true);
    const input: BookingInput = { id: booking?.id ?? null, ...v, barberId, status: booking && booking.status !== 'cancelled' ? booking.status : 'confirmed' };
    if (await act(() => store.saveBooking(input), booking ? 'Cambios guardados. Avísale al cliente.' : 'Cita creada.')) onClose();
    setBusy(false);
  };
  return (
    <Sheet title={booking ? 'Editar cita' : 'Nueva cita'} onClose={onClose} foot={(
      <>
        <p className="ad-err" role="alert">{err}</p>
        <div className="ad-go"><p><b>{money(chosen.reduce((n, s) => n + s.price, 0))}</b><small>{chosen.reduce((n, s) => n + s.minutes, 0)} min</small></p>
          <button type="submit" form="cita" className="btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button></div>
      </>
    )}>
      <form id="cita" className="ad-form" onSubmit={save} noValidate>
        <div className="two">
          <Field label="Nombre"><input value={v.name} maxLength={80} autoComplete="off" onChange={(e) => put({ name: e.target.value })} /></Field>
          <Field label="Teléfono"><input type="tel" value={v.phone} maxLength={22} autoComplete="off" onChange={(e) => put({ phone: e.target.value })} /></Field>
        </div>
        <fieldset><legend>Servicios</legend>
          <div className="ad-chips">{services.map((s) => (
            <button key={s.id} type="button" aria-pressed={v.services.includes(s.id)} onClick={() => put({ services: v.services.includes(s.id) ? v.services.filter((x) => x !== s.id) : [...v.services, s.id] })}>{s.name}</button>
          ))}</div>
        </fieldset>
        <div className="two">
          <Field label="Fecha"><input type="date" value={v.date} required onChange={(e) => put({ date: e.target.value })} /></Field>
          <Field label="Hora"><input type="time" step={300} value={v.time} required onChange={(e) => put({ time: e.target.value })} /></Field>
        </div>
        <Field label="Barbero"><select value={barberId} onChange={(e) => put({ barberId: e.target.value })}>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Comentarios"><textarea rows={2} maxLength={300} value={v.comments} onChange={(e) => put({ comments: e.target.value })} /></Field>
      </form>
    </Sheet>
  );
}

const notice = (b: Booking) => {
  const when = `${longDate(b.date).toLowerCase()} a las ${clock(b.time).replace(/\u00a0/g, ' ')}`;
  const text = b.status === 'cancelled' ? `tu cita del ${when} fue cancelada. Escríbenos para buscar otra hora.`
    : b.status === 'confirmed' ? `tu cita quedó confirmada para el ${when}. ¡Te esperamos!` : `sobre tu solicitud para el ${when}: `;
  return `Hola, ${b.name}. Te escribe ${business.name}: ${text}`;
};

/** Detalle con las acciones que corresponden al estado actual. */
export function CitaDetalle({ booking: b, onClose, onEdit }: { booking: Booking; onClose: () => void; onEdit: () => void }) {
  const { act, store, role } = usePanel();
  const { data: barbers } = useLoad((s) => s.barbers());
  const [pay, setPay] = useState(false);
  const [amount, setAmount] = useState(String(b.payment?.amount ?? b.total));
  const [method, setMethod] = useState<Method>(b.payment?.method ?? 'efectivo');
  const to = (status: Status, msg: string) => act(() => store.setStatus(b.id, status), msg).then((ok) => ok && onClose());
  const open = b.status === 'pending' || b.status === 'confirmed';
  return (
    <Sheet title={b.name} onClose={onClose} foot={pay ? (
      <form className="ad-pay" onSubmit={(e) => {
        e.preventDefault();
        act(() => store.complete(b.id, Math.max(0, Math.round(Number(amount) || 0)), method), 'Cita completada.').then((ok) => ok && onClose());
      }}>
        <Field label="Cobrado (RD$)"><input type="number" inputMode="numeric" min={0} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        <Field label="Forma de pago"><select value={method} onChange={(e) => setMethod(e.target.value as Method)}><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="tarjeta">Tarjeta</option></select></Field>
        <button type="submit" className="btn">Registrar pago</button>
      </form>
    ) : (
      <div className="ad-actions">
        {b.status === 'pending' && <button type="button" className="btn" onClick={() => to('confirmed', 'Cita confirmada. Recuerda avisarle al cliente.')}>Confirmar</button>}
        {b.status === 'confirmed' && <button type="button" className="btn" onClick={() => setPay(true)}>Completar y cobrar</button>}
        {b.status === 'completed' && !b.payment && <button type="button" className="btn" onClick={() => setPay(true)}>Registrar pago</button>}
        {open && <button type="button" className="ad-link" onClick={onEdit}>Reprogramar o editar</button>}
        {b.status === 'confirmed' && <button type="button" className="ad-link" onClick={() => to('no_show', 'Marcada como no asistió.')}>No asistió</button>}
        {(b.status === 'cancelled' || b.status === 'no_show') && <button type="button" className="btn" onClick={() => to('confirmed', 'Cita reactivada.')}>Reactivar</button>}
        {open && <Confirm label="Cancelar cita" sure="¿Cancelar esta cita?" onConfirm={() => to('cancelled', 'Cita cancelada. La hora quedó libre.')} />}
      </div>
    )}>
      <p className="ad-top"><Badge status={b.status} /><span className="num">{b.code}</span></p>
      <dl className="ad-dl">
        <div><dt>Cuándo</dt><dd>{longDate(b.date)}, {clock(b.time)} ({b.minutes} min)</dd></div>
        <div><dt>Servicio</dt><dd>{b.services.map((s) => s.name).join(' + ')}</dd></div>
        <div><dt>Barbero</dt><dd>{barbers?.find((x) => x.id === b.barberId)?.name ?? '…'}</dd></div>
        <div><dt>Total estimado</dt><dd>{money(b.total)}</dd></div>
        {role === 'owner' && b.payment && <div><dt>Cobrado</dt><dd>{money(b.payment.amount)}, {b.payment.method}</dd></div>}
        {b.reference && <div><dt>Referencia</dt><dd>{b.reference}</dd></div>}
        {b.comments && <div><dt>Comentario</dt><dd>{b.comments}</dd></div>}
        <div><dt>Origen</dt><dd>{b.source === 'web' ? 'Página web' : 'Panel'}, pedida el {longDate(b.requestedOn).toLowerCase()}</dd></div>
        <div><dt>Teléfono</dt><dd>{phoneText(b.phone)}</dd></div>
      </dl>
      {store.mode === 'demo'
        ? <p className="ad-note">En la demostración los teléfonos son inventados: no se puede llamar ni escribir.</p>
        : <p className="ad-contact"><a className="ad-link" href={`tel:+${b.phone}`}>Llamar</a><a className="ad-link" href={whatsappUrl(b.phone, notice(b))} target="_blank" rel="noopener noreferrer">Avisar por WhatsApp</a></p>}
    </Sheet>
  );
}
