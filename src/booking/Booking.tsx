import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { business, primaryPhone, whatsappNumber } from '../config/business';
import { features } from '../config/features';
import { barbers } from '../data/barbers';
import { publicHours, specialDays } from '../data/hours';
import { categories, services, servicesAreDemo } from '../data/services';
import { track } from '../lib/analytics';
import { availableSlots, explain, requestBooking } from '../lib/backend';
import {
  bookingMessage, cheaperCombo, isValidName, isValidPhone, money, pick, slotsFor, suggestions,
  toggleService, totals, whatsappUrl,
} from '../lib/booking';
import { addDays, clock, DAYS, localNow, longDate, MONTHS, toMinutes, weekdayOf } from '../lib/time';
import './booking.css';

export interface OpenRequest {
  from: string;
  services?: string[];
  barber?: string | null;
  reference?: { title: string; url?: string; thumb?: string } | null;
}

type Step = 'servicios' | 'barbero' | 'fecha' | 'datos' | 'resumen';
const STEPS: { id: Step; title: string }[] = [
  { id: 'servicios', title: '¿Qué te vas a hacer?' },
  ...(features.team && barbers.length ? [{ id: 'barbero' as const, title: '¿Con quién?' }] : []),
  { id: 'fecha', title: '¿Cuándo te queda bien?' },
  { id: 'datos', title: '¿A nombre de quién?' },
  { id: 'resumen', title: 'Revisa tu solicitud' },
];
/** true = agenda real en base de datos; false = preferencias por WhatsApp. */
const live = features.backendBooking;

const icon = (d: string, s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const CHECK = 'M5 12.5l4.5 4.5L19 7';
const LEFT = 'M15 5l-7 7 7 7';
const RIGHT = 'M9 5l7 7-7 7';
const CLOSE = 'M6 6l12 12M18 6L6 18';

/** Número que sube o baja hasta el nuevo total. */
function Count({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 320));
      from.current = start + (value - start) * (1 - (1 - k) ** 3);
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="num"><span aria-hidden="true">{format(shown)}</span><span className="sr">{format(value)}</span></span>;
}

function Option({ on, onClick, children, role = 'checkbox' }: {
  on: boolean; onClick: () => void; children: ReactNode; role?: 'checkbox' | 'radio';
}) {
  return (
    <button type="button" role={role} aria-checked={on} className="bk-opt" onClick={onClick}>
      <i>{on && icon(CHECK, 16)}</i>{children}
    </button>
  );
}

// Lo que el cliente escribe se recuerda solo mientras la pestaña esté abierta.
const DRAFT = 'pupilo:reserva';
const loadDraft = (): { name?: string; phone?: string; comments?: string } => {
  try { return JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}'); } catch { return {}; }
};
const saveDraft = (d: object) => {
  try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* navegación privada */ }
};

/** Las fotos del equipo ya están optimizadas en la página: se reutilizan. */
const barberPhoto = (id: string) => {
  const img = document.querySelector<HTMLImageElement>(`[data-barber-card="${id}"] figure img`);
  return img ? img.currentSrc || img.src : null;
};

export function Booking({ request, onClose }: { request: OpenRequest & { key: number }; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const draft = useMemo(loadDraft, []);
  const rules = business.booking;

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [ids, setIds] = useState<string[]>([]);
  const [barber, setBarber] = useState<string | null>(null);
  const [now, setNow] = useState(localNow);
  const [week, setWeek] = useState(0);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [name, setName] = useState(draft.name ?? '');
  const [phone, setPhone] = useState(draft.phone ?? '');
  const [comments, setComments] = useState(draft.comments ?? '');
  const [website, setWebsite] = useState('');
  const [reference, setReference] = useState<OpenRequest['reference']>(null);
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [remote, setRemote] = useState<{ key: string; slots: string[] | null; error?: string }>({ key: '', slots: null });
  const [retry, setRetry] = useState(0);

  const focusTitle = () => requestAnimationFrame(() => {
    body.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  });

  // Cada apertura trae su propia selección; los datos del cliente se conservan.
  useEffect(() => {
    let next: string[] = [];
    for (const id of request.services ?? []) next = toggleService(next, id, services).selected;
    if (next.length) setIds(next);
    setReference(request.reference ?? null);
    if (request.barber !== undefined) setBarber(request.barber);
    setNow(localNow());
    setStep(0); setDir(1); setSent(false); setCode(''); setNotice(''); setErrors({}); setCopied(false);
    if (!dialog.current!.open) dialog.current!.showModal();
    document.documentElement.style.overflow = 'hidden';
    focusTitle();
    track('reserva_iniciada', { origen: request.from });
  }, [request.key]);

  useEffect(() => saveDraft({ name, phone, comments }), [name, phone, comments]);

  const { price, minutes } = totals(ids, services);
  const chosen = pick(ids, services);
  const extras = suggestions(ids, services);
  const combo = cheaperCombo(ids, services);
  const localSlots = (d: string) => (publicHours ? slotsFor(d, minutes, now, publicHours, specialDays, rules) : []);

  const firstOpen = useMemo(() => {
    for (let i = 0; i <= rules.maxDaysAhead; i++) {
      const d = addDays(now.date, i);
      if (localSlots(d).length) return d;
    }
    return now.date;
  }, [now, minutes]);
  const day = date && localSlots(date).length ? date : firstOpen;

  const slotKey = `${day}|${ids.join()}|${barber ?? ''}|${retry}`;
  const fresh = remote.key === slotKey;
  const slots = live ? (fresh ? remote.slots : null) : localSlots(day);
  const loadError = live && fresh ? remote.error : undefined;

  const id = STEPS[step].id;
  useEffect(() => {
    if (!live || id !== 'fecha' || !ids.length) return;
    let stale = false;
    availableSlots(day, ids, barber)
      .then((s) => { if (!stale) setRemote({ key: slotKey, slots: s.map((t) => t.slice(0, 5)) }); })
      .catch((e) => { if (!stale) setRemote({ key: slotKey, slots: null, error: explain(e) }); });
    return () => { stale = true; };
  }, [slotKey, id]);

  const go = (n: number, message = '') => {
    setDir(n > step ? 1 : -1);
    setStep(n); setNotice(message); setErrors({});
    focusTitle();
  };
  const goTo = (s: Step, message = '') => go(STEPS.findIndex((x) => x.id === s), message);

  const choose = (sid: string) => {
    const r = toggleService(ids, sid, services);
    const s = services.find((x) => x.id === sid)!;
    setIds(r.selected);
    setNotice(r.replaced.length ? `${s.name} reemplaza a ${r.replaced.map((x) => x.name).join(' y ')}.` : '');
    if (r.selected.includes(sid)) track('servicio_seleccionado', { servicio: sid, valor: s.price });
  };

  const next = () => {
    if (id === 'servicios' && !ids.length) return setNotice('Elige al menos un servicio para continuar.');
    if (id === 'fecha') {
      if (!time || !slots?.includes(time)) return setNotice('Elige una hora para continuar.');
      setDate(day);
    }
    if (id === 'datos') {
      const e: typeof errors = {};
      if (!isValidName(name)) e.name = 'Escribe tu nombre.';
      if (!isValidPhone(phone)) e.phone = 'Revisa el teléfono: deben ser 10 dígitos, por ejemplo 809 555 0123.';
      if (e.name || e.phone) {
        setErrors(e);
        dialog.current?.querySelector<HTMLInputElement>(e.name ? '#bk-name' : '#bk-phone')?.focus();
        return;
      }
      track('formulario_completado', { valor: price });
    }
    go(step + 1);
  };

  // Si al volver atrás cambió el servicio, la hora elegida puede ya no caber.
  useEffect(() => {
    if (id === 'resumen' && !live && time && !localSlots(date).includes(time)) goTo('fecha', 'Con ese servicio la hora cambió. Elige otra.');
  }, [id]);

  const message = bookingMessage({
    business: business.name, name, phone, services: chosen.map((s) => s.name),
    barber: barbers.length ? barbers.find((b) => b.id === barber)?.name ?? null : undefined,
    date: date || day, time: time || '00:00', price, comments, reference, code,
  });
  const wa = whatsappNumber ? whatsappUrl(whatsappNumber, message) : null;

  const openedWhatsapp = () => {
    track('whatsapp_abierto', { origen: 'reserva', valor: price });
    setSent(true);
    focusTitle();
  };
  const register = async () => {
    setBusy(true); setNotice('');
    try {
      const r = await requestBooking({
        p_name: name.trim(), p_phone: phone, p_services: ids, p_barber: barber, p_date: date, p_time: time,
        p_comments: comments, p_reference: reference ? `${reference.title} ${reference.url ?? ''}`.trim() : '', p_website: website,
      });
      setCode(r.code); setSent(true); focusTitle();
      track('solicitud_registrada', { valor: price });
    } catch (e) {
      if ((e as Error).message === 'hora_no_disponible') {
        setTime(''); setRetry((n) => n + 1); goTo('fecha', explain(e));
      } else setNotice(explain(e));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // Navegadores internos sin permiso de portapapeles.
      dialog.current!.querySelector<HTMLTextAreaElement>('#bk-msg')?.select();
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const days = Array.from({ length: 7 }, (_, i) => addDays(now.date, week * 7 + i));
  const lastWeek = Math.floor(rules.maxDaysAhead / 7);
  const months = [...new Set([days[0], days[6]].map((d) => MONTHS[Number(d.slice(5, 7)) - 1]))].join(' y ');
  const groups = [
    { label: 'Mañana', test: (m: number) => m < 720 },
    { label: 'Tarde', test: (m: number) => m >= 720 && m < 1080 },
    { label: 'Noche', test: (m: number) => m >= 1080 },
  ].map((g) => ({ label: g.label, slots: (slots ?? []).filter((t) => g.test(toMinutes(t))) })).filter((g) => g.slots.length);

  return (
    <dialog
      ref={dialog} className="bk" aria-labelledby="bk-title"
      onClose={() => { document.documentElement.style.overflow = ''; onClose(); }}
      onMouseDown={(e) => { if (e.target === dialog.current) dialog.current!.close(); }}
    >
      <div className="bk-in">
        <header className="bk-head">
          {!sent && step > 0
            ? <button type="button" className="bk-ic" onClick={() => go(step - 1)} aria-label="Paso anterior">{icon(LEFT, 24)}</button>
            : <span className="bk-ic" />}
          <div
            className="bk-prog" role="progressbar" aria-label="Progreso de la reserva" aria-valuemin={1} aria-valuemax={STEPS.length}
            aria-valuenow={sent ? STEPS.length : step + 1} aria-valuetext={sent ? 'Completado' : `Paso ${step + 1} de ${STEPS.length}`}
          >
            {STEPS.map((s, i) => <i key={s.id} className={sent || i <= step ? 'on' : ''} />)}
          </div>
          <button type="button" className="bk-ic" onClick={() => dialog.current!.close()} aria-label="Cerrar">{icon(CLOSE, 24)}</button>
        </header>

        <div className="bk-body" ref={body}>
          <div className="bk-step" key={sent ? 'fin' : id} style={{ '--dir': dir } as CSSProperties}>
            <h2 id="bk-title" ref={heading} tabIndex={-1}>
              {sent ? (code ? 'Solicitud registrada' : 'Falta un paso') : STEPS[step].title}
            </h2>

            {!sent && reference && (id === 'servicios' || id === 'resumen') && (
              <div className="bk-ref">
                {reference.thumb && <img src={reference.thumb} alt="" width="64" height="74" />}
                <p>Estilo de referencia<b>{reference.title}</b></p>
                <button type="button" onClick={() => setReference(null)}>Quitar</button>
              </div>
            )}

            {!sent && id === 'servicios' && (
              <>
                {categories.map((c) => {
                  const list = services.filter((s) => s.category === c.id);
                  return list.length > 0 && (
                    <fieldset key={c.id}>
                      <legend>{c.label}</legend>
                      {list.map((s) => (
                        <Option key={s.id} on={ids.includes(s.id)} onClick={() => choose(s.id)}>
                          <span><b>{s.name}</b><small>{s.minutes} min</small></span>
                          <span className="bk-price num">{money(s.price)}</span>
                        </Option>
                      ))}
                    </fieldset>
                  );
                })}
                {combo ? (
                  <div className="bk-tip">
                    <p>“{combo.service.name}” cubre lo mismo y te ahorra {money(combo.saves)}.</p>
                    <button type="button" onClick={() => { setIds([combo.service.id]); setNotice(`Cambiado a ${combo.service.name}.`); }}>Cambiar</button>
                  </div>
                ) : extras.length > 0 && (
                  <div className="bk-tip">
                    <p>¿Le sumas algo?</p>
                    {extras.map((s) => <button key={s.id} type="button" onClick={() => choose(s.id)}>{s.name} +{money(s.price)}</button>)}
                  </div>
                )}
                {servicesAreDemo && <p className="tag">Precios de ejemplo, por confirmar con la barbería.</p>}
              </>
            )}

            {!sent && id === 'barbero' && (
              <div role="radiogroup" aria-labelledby="bk-title">
                {[null, ...barbers].map((b) => {
                  const pic = b && barberPhoto(b.id);
                  return (
                    <Option
                      key={b?.id ?? 'cualquiera'} role="radio" on={barber === (b?.id ?? null)}
                      onClick={() => { setBarber(b?.id ?? null); track('barbero_seleccionado', { barbero: b?.id ?? 'cualquiera' }); }}
                    >
                      {pic && <img src={pic} alt="" width="56" height="65" />}
                      <span><b>{b?.name ?? 'Cualquier barbero disponible'}</b><small>{b?.specialty ?? 'Más opciones de horario'}</small></span>
                    </Option>
                  );
                })}
              </div>
            )}

            {!sent && id === 'fecha' && (
              <>
                <div className="bk-week">
                  <button type="button" className="bk-ic" disabled={week === 0} onClick={() => setWeek(week - 1)} aria-label="Semana anterior">{icon(LEFT)}</button>
                  <p aria-live="polite">{months}</p>
                  <button type="button" className="bk-ic" disabled={week >= lastWeek} onClick={() => setWeek(week + 1)} aria-label="Semana siguiente">{icon(RIGHT)}</button>
                </div>
                <div className="bk-days" key={week} role="radiogroup" aria-label="Día">
                  {days.map((d) => {
                    const off = !localSlots(d).length;
                    return (
                      <button
                        key={d} type="button" role="radio" aria-checked={d === day} disabled={off} data-date={d}
                        aria-label={`${longDate(d)}${off ? ', no disponible' : ''}`}
                        onClick={() => { setDate(d); setNotice(''); }}
                      >
                        <small>{DAYS[weekdayOf(d)].slice(0, 3)}</small><b>{Number(d.slice(8))}</b>
                      </button>
                    );
                  })}
                </div>
                <p className="bk-date">{longDate(day)}</p>
                {live && !slots && !loadError && (
                  <div className="bk-load" role="status"><span className="sr">Buscando horas libres…</span>{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</div>
                )}
                {loadError && <div className="bk-tip"><p>{loadError}</p><button type="button" onClick={() => setRetry(retry + 1)}>Reintentar</button></div>}
                {slots && !groups.length && <p className="bk-note">Ese día ya no tiene horas libres para {minutes} min. Prueba con otro.</p>}
                <div role="radiogroup" aria-label="Hora">
                  {groups.map((g) => (
                    <div className="bk-slots" key={g.label}>
                      <h3>{g.label}</h3>
                      <div>
                        {g.slots.map((t) => (
                          <button key={t} type="button" role="radio" aria-checked={t === time} data-time={t} onClick={() => { setTime(t); setNotice(''); }}>{clock(t)}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="bk-note">{live ? 'Solo se muestran horas libres en la agenda.' : 'Estas horas son tu preferencia. La barbería confirma si están disponibles.'}</p>
              </>
            )}

            {!sent && id === 'datos' && (
              <form noValidate onSubmit={(e) => { e.preventDefault(); next(); }}>
                <label htmlFor="bk-name">Nombre</label>
                <input id="bk-name" autoComplete="name" autoCapitalize="words" maxLength={80} required value={name} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'e-name' : undefined} onChange={(e) => setName(e.target.value)} />
                {errors.name && <p className="bk-err" id="e-name" role="alert">{errors.name}</p>}
                <label htmlFor="bk-phone">Teléfono</label>
                <input id="bk-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={22} required value={phone} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'e-phone' : 'h-phone'} onChange={(e) => setPhone(e.target.value)} />
                {errors.phone
                  ? <p className="bk-err" id="e-phone" role="alert">{errors.phone}</p>
                  : <p className="bk-hint" id="h-phone">Para confirmarte la cita.</p>}
                <label htmlFor="bk-comments">Comentarios <small>(opcional)</small></label>
                <textarea id="bk-comments" rows={3} maxLength={300} value={comments} onChange={(e) => setComments(e.target.value)} />
                {/* Trampa para robots: una persona nunca ve ni llena este campo. */}
                <div className="sr" aria-hidden="true"><input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} /></div>
                <button type="submit" hidden />
              </form>
            )}

            {!sent && id === 'resumen' && (
              <>
                <dl className="bk-sum">
                  <div>
                    <dt>Servicio</dt>
                    <dd>{chosen.map((s) => <span key={s.id}>{s.name} <em className="num">{money(s.price)}</em></span>)}</dd>
                    <dd className="ed"><button type="button" onClick={() => goTo('servicios')} aria-label="Modificar servicio">Modificar</button></dd>
                  </div>
                  {barbers.length > 0 && (
                    <div>
                      <dt>Barbero</dt>
                      <dd>{barbers.find((b) => b.id === barber)?.name ?? 'Cualquiera disponible'}</dd>
                      <dd className="ed"><button type="button" onClick={() => goTo('barbero')} aria-label="Modificar barbero">Modificar</button></dd>
                    </div>
                  )}
                  <div>
                    <dt>Fecha y hora solicitada</dt>
                    <dd><span>{longDate(date || day)}</span><span>{clock(time || '00:00')}, unos {minutes} min</span></dd>
                    <dd className="ed"><button type="button" onClick={() => goTo('fecha')} aria-label="Modificar fecha y hora">Modificar</button></dd>
                  </div>
                  <div>
                    <dt>Cliente</dt>
                    <dd><span>{name.trim()}</span><span className="num">{phone.trim()}</span>{comments.trim() && <span>{comments.trim()}</span>}</dd>
                    <dd className="ed"><button type="button" onClick={() => goTo('datos')} aria-label="Modificar datos">Modificar</button></dd>
                  </div>
                </dl>
                <p className="bk-total"><span>Total estimado</span><b className="num">{money(price)}</b></p>
                <p className="bk-note">
                  {live ? 'La barbería revisará tu solicitud y te la confirmará.' : 'Se abrirá WhatsApp con el mensaje escrito. Nada se envía hasta que tú lo hagas.'}
                </p>
              </>
            )}

            {sent && (
              <>
                <p className="bk-big" role="status">
                  {code
                    ? `Tu código es ${code}. La barbería te confirmará la cita.`
                    : 'Envía el mensaje en WhatsApp para completar tu solicitud. La barbería te confirmará la disponibilidad.'}
                </p>
                <label htmlFor="bk-msg">{code ? 'Avisa también por WhatsApp si quieres' : '¿No se abrió WhatsApp? Copia el mensaje o llama.'}</label>
                <textarea id="bk-msg" readOnly rows={9} value={message} />
                <div className="bk-alt">
                  {wa && <a href={wa} target="_blank" rel="noopener noreferrer">{code ? 'Abrir WhatsApp' : 'Abrir WhatsApp otra vez'}</a>}
                  <button type="button" onClick={copy}>{copied ? 'Copiado' : 'Copiar mensaje'}</button>
                  {primaryPhone && <a href={`tel:${primaryPhone.e164}`} onClick={() => track('llamar_clic', { origen: 'reserva' })}>Llamar al {primaryPhone.display}</a>}
                </div>
              </>
            )}
          </div>
        </div>

        <footer className="bk-foot">
          <p className="bk-msg" role="alert">{notice}</p>
          {!sent && id !== 'resumen' && (
            <div className="bk-go">
              <p>
                {ids.length
                  ? <><b><Count value={price} format={money} /></b><small className="num">{minutes} min</small></>
                  : <small>Sin servicios aún</small>}
              </p>
              <button type="button" className="btn" onClick={next} data-next>Continuar</button>
            </div>
          )}
          {!sent && id === 'resumen' && (live
            ? <button type="button" className="btn wide" onClick={register} disabled={busy} data-send>{busy ? 'Enviando…' : 'Solicitar cita'}</button>
            : wa && <a className="btn wide" href={wa} target="_blank" rel="noopener noreferrer" onClick={openedWhatsapp} data-send>Solicitar cita por WhatsApp</a>)}
          {sent && <button type="button" className="btn wide" onClick={() => dialog.current!.close()}>Listo</button>}
        </footer>
      </div>
    </dialog>
  );
}
