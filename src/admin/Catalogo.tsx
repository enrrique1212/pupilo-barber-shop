import { useState } from 'react';
import { styleLabels } from '../data/gallery';
import type { WeekHours } from '../data/hours';
import { categories } from '../data/services';
import { money } from '../lib/booking';
import { DAYS, hoursText, localNow, longDate } from '../lib/time';
import { phoneText, slug, type AdminBarber, type AdminService, type Booking, type Client, type GalleryRow, type PromotionRow, type SpecialDayRow } from './store';
import { Badge, Check, Confirm, Field, Loading, Sheet, useLoad, usePanel } from './ui';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const WEEK = [1, 2, 3, 4, 5, 6, 0];

// ── Clientes ────────────────────────────────────────────────
export function Clientes({ open }: { open: (b: Booking) => void }) {
  const { role } = usePanel();
  const { data, error, retry } = useLoad((s) => s.clients());
  const [q, setQ] = useState('');
  const [order, setOrder] = useState<'lastVisit' | 'visits' | 'name'>('lastVisit');
  const [who, setWho] = useState<Client | null>(null);
  if (!data) return <Loading error={error} retry={retry} />;
  const digits = q.replace(/\D/g, '');
  const list = data
    .filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()) || (digits.length > 2 && c.phone.includes(digits)))
    .sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name, 'es') : order === 'visits' ? b.visits - a.visits : (b.lastVisit ?? '').localeCompare(a.lastVisit ?? '')));
  return (
    <>
      <h1>Clientes</h1>
      <div className="ad-tools">
        <label className="ad-search"><span className="sr">Buscar por nombre o teléfono</span><input type="search" placeholder="Buscar por nombre o teléfono" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="ad-order"><span>Ordenar por</span><select value={order} onChange={(e) => setOrder(e.target.value as typeof order)}><option value="lastVisit">Última visita</option><option value="visits">Visitas</option><option value="name">Nombre</option></select></label>
      </div>
      {list.length ? (
        <ul className="ad-list">{list.slice(0, 100).map((c) => (
          <li key={c.id}><button type="button" className="ad-row" onClick={() => setWho(c)}>
            <span><b>{c.name}</b><small className="num">{phoneText(c.phone)}</small></span>
            <span><b>{c.visits} {c.visits === 1 ? 'visita' : 'visitas'}</b><small>{c.lastVisit ? longDate(c.lastVisit) : 'Sin visitas'}</small></span>
            {role === 'owner' && <span className="num gold">{money(c.spent)}</span>}
          </button></li>
        ))}</ul>
      ) : <p className="ad-empty">{data.length ? 'Nadie coincide con esa búsqueda.' : 'Los clientes aparecen aquí con su primera cita.'}</p>}
      {list.length > 100 && <p className="ad-note">Se muestran 100 de {list.length}. Usa la búsqueda para encontrar a alguien.</p>}
      {who && <Ficha client={who} onClose={() => setWho(null)} open={(b) => { setWho(null); open(b); }} />}
    </>
  );
}
function Ficha({ client: c, onClose, open }: { client: Client; onClose: () => void; open: (b: Booking) => void }) {
  const { act, store, role } = usePanel();
  const { data } = useLoad((s) => s.clientBookings(c.id));
  const [notes, setNotes] = useState(c.notes);
  return (
    <Sheet title={c.name} onClose={onClose} foot={<button type="button" className="btn wide" disabled={notes === c.notes} onClick={() => act(() => store.saveNotes(c.id, notes), 'Nota guardada.').then((ok) => ok && onClose())}>Guardar nota</button>}>
      <p className="ad-note num">{phoneText(c.phone)}</p>
      <Field label="Notas del personal" hint="Solo las ve el equipo."><textarea rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <h3>Historial</h3>
      {data?.length ? <ul className="ad-list">{data.slice(0, 20).map((b) => <li key={b.id}><button type="button" className="ad-row" onClick={() => open(b)}><span><b>{longDate(b.date)}</b><small>{b.services.map((s) => s.name).join(' + ')}</small></span><Badge status={b.status} /></button></li>)}</ul> : <p className="ad-empty">Sin citas todavía.</p>}
      {role === 'owner' && <p className="ad-erase"><Confirm label="Borrar cliente y su historial" sure="Se borra para siempre." onConfirm={() => act(() => store.removeClient(c.id), 'Cliente borrado.').then((ok) => ok && onClose())} /></p>}
    </Sheet>
  );
}

// ── Servicios ───────────────────────────────────────────────
export function Servicios() {
  const { data, error, retry } = useLoad((s) => s.services());
  const [edit, setEdit] = useState<AdminService | null>(null);
  if (!data) return <Loading error={error} retry={retry} />;
  const blank: AdminService = { id: '', name: '', description: '', price: 0, minutes: 30, category: 'cortes', covers: ['corte'], suggests: [], image: 'ref-herramientas', active: true, sort: data.length };
  return (
    <>
      <div className="ad-head"><h1>Servicios</h1><button type="button" className="btn small" onClick={() => setEdit(blank)}>Agregar</button></div>
      <ul className="ad-list">{data.map((s) => (
        <li key={s.id}><button type="button" className={`ad-row ${s.active ? '' : 'off'}`} onClick={() => setEdit(s)}>
          <span><b>{s.name}</b><small>{categories.find((c) => c.id === s.category)?.label}, {s.minutes} min{s.active ? '' : '. Oculto'}</small></span><span className="num gold">{money(s.price)}</span>
        </button></li>
      ))}</ul>
      {edit && <ServicioForm value={edit} taken={data.map((s) => s.id)} onClose={() => setEdit(null)} />}
    </>
  );
}
function ServicioForm({ value, taken, onClose }: { value: AdminService; taken: string[]; onClose: () => void }) {
  const { act, store } = usePanel();
  const [v, set] = useState(value);
  const [err, setErr] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = v.id || slug(v.name);
    if (v.name.trim().length < 2) return setErr('Escribe el nombre del servicio.');
    if (!v.id && taken.includes(id)) return setErr('Ya existe un servicio con ese nombre.');
    if (!(v.price >= 0) || !(v.minutes >= 5 && v.minutes <= 480)) return setErr('Revisa el precio y la duración (de 5 a 480 minutos).');
    if (await act(() => store.saveService({ ...v, id, name: v.name.trim() }), 'Servicio guardado.')) onClose();
  };
  return (
    <Sheet title={value.id ? 'Editar servicio' : 'Nuevo servicio'} onClose={onClose} foot={<><p className="ad-err" role="alert">{err}</p><button type="submit" form="servicio" className="btn wide">Guardar</button></>}>
      <form id="servicio" className="ad-form" onSubmit={save} noValidate>
        <Field label="Nombre"><input maxLength={80} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} /></Field>
        <Field label="Descripción"><input maxLength={240} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} /></Field>
        <div className="two">
          <Field label="Precio (RD$)"><input type="number" inputMode="numeric" min={0} step={1} value={v.price || ''} onChange={(e) => set({ ...v, price: Math.round(Number(e.target.value)) })} /></Field>
          <Field label="Duración (min)"><input type="number" inputMode="numeric" min={5} max={480} step={5} value={v.minutes || ''} onChange={(e) => set({ ...v, minutes: Math.round(Number(e.target.value)) })} /></Field>
        </div>
        <Field label="Categoría"><select value={v.category} onChange={(e) => set({ ...v, category: e.target.value as AdminService['category'] })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
        <fieldset><legend>Qué incluye</legend>
          <div className="ad-checks">{(['corte', 'barba', 'cejas'] as const).map((p) => <Check key={p} label={cap(p)} checked={v.covers.includes(p)} onChange={(on) => set({ ...v, covers: on ? [...v.covers, p] : v.covers.filter((x) => x !== p) })} />)}</div>
          <small className="ad-note">Evita que alguien elija dos veces lo mismo.</small>
        </fieldset>
        <Check label="Visible para los clientes" checked={v.active} onChange={(active) => set({ ...v, active })} />
      </form>
    </Sheet>
  );
}

// ── Horarios ────────────────────────────────────────────────
function Semana({ value, onChange }: { value: WeekHours; onChange: (h: WeekHours) => void }) {
  const put = (d: number, h: WeekHours[number]) => onChange(value.map((x, i) => (i === d ? h : x)) as WeekHours);
  return (
    <div className="ad-week">{WEEK.map((d) => {
      const h = value[d];
      return (
        <div key={d}>
          <Check label={cap(DAYS[d])} checked={!!h} onChange={(on) => put(d, on ? { open: '08:30', close: '20:30' } : null)} />
          {h ? <p><input type="time" required aria-label={`${cap(DAYS[d])}, abre`} value={h.open} onChange={(e) => put(d, { ...h, open: e.target.value })} /><span>a</span><input type="time" required aria-label={`${cap(DAYS[d])}, cierra`} value={h.close} onChange={(e) => put(d, { ...h, close: e.target.value })} /></p> : <p>Cerrado</p>}
        </div>
      );
    })}</div>
  );
}
const badWeek = (w: WeekHours) => w.some((h) => h && !(h.open < h.close));

// ── Equipo ──────────────────────────────────────────────────
export function Equipo() {
  const { data, error, retry } = useLoad((s) => s.barbers());
  const [edit, setEdit] = useState<AdminBarber | null>(null);
  if (!data) return <Loading error={error} retry={retry} />;
  return (
    <>
      <div className="ad-head"><h1>Equipo</h1><button type="button" className="btn small" onClick={() => setEdit({ id: '', name: '', specialty: '', instagram: '', photoUrl: '', active: true, sort: data.length, hours: null })}>Agregar</button></div>
      {data.length ? <ul className="ad-list">{data.map((b) => (
        <li key={b.id}><button type="button" className={`ad-row ${b.active ? '' : 'off'}`} onClick={() => setEdit(b)}><span><b>{b.name}</b><small>{b.specialty || 'Sin especialidad'}</small></span><span><small>{!b.active ? 'Inactivo' : b.hours ? 'Horario propio' : 'Horario de la barbería'}</small></span></button></li>
      ))}</ul> : <p className="ad-empty">Agrega a tu equipo para repartir las citas.</p>}
      <p className="ad-note">Para un descanso o unas vacaciones, usa “Bloquear horas” en la agenda.</p>
      {edit && <BarberoForm value={edit} taken={data.map((b) => b.id)} onClose={() => setEdit(null)} />}
    </>
  );
}
function BarberoForm({ value, taken, onClose }: { value: AdminBarber; taken: string[]; onClose: () => void }) {
  const { act, store } = usePanel();
  const { data: shop } = useLoad((s) => s.hours());
  const [v, set] = useState(value);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  return (
    <Sheet title={value.id ? 'Editar barbero' : 'Nuevo barbero'} onClose={onClose} foot={<><p className="ad-err" role="alert">{err}</p><button type="submit" form="barbero" className="btn wide">Guardar</button></>}>
      <form id="barbero" className="ad-form" noValidate onSubmit={async (e) => {
        e.preventDefault();
        const id = v.id || slug(v.name);
        if (v.name.trim().length < 2) return setErr('Escribe el nombre.');
        if (!v.id && taken.includes(id)) return setErr('Ya hay alguien con ese nombre.');
        if (v.hours && badWeek(v.hours)) return setErr('Revisa el horario: la salida debe ser después de la entrada.');
        if (await act(() => store.saveBarber({ ...v, id, name: v.name.trim(), instagram: v.instagram.replace(/^@/, '').trim() }, file), 'Barbero guardado.')) onClose();
      }}>
        <Field label="Nombre"><input maxLength={80} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} /></Field>
        <Field label="Especialidad"><input maxLength={120} value={v.specialty} onChange={(e) => set({ ...v, specialty: e.target.value })} /></Field>
        <Field label="Instagram (opcional)"><input maxLength={60} value={v.instagram} onChange={(e) => set({ ...v, instagram: e.target.value })} /></Field>
        <Field label="Foto" hint={v.photoUrl ? 'Ya tiene foto. Elige otra solo para cambiarla.' : 'Sin foto no aparece en la página, pero sí recibe citas.'}><PhotoInput onPick={(f, m) => { setFile(f); setErr(m); }} /></Field>
        <Check label="Recibe citas" checked={v.active} onChange={(active) => set({ ...v, active })} />
        <Check label="Tiene un horario distinto al de la barbería" checked={!!v.hours} onChange={(on) => set({ ...v, hours: on ? shop : null })} />
        {v.hours && <Semana value={v.hours} onChange={(hours) => set({ ...v, hours })} />}
      </form>
    </Sheet>
  );
}

function PhotoInput({ onPick }: { onPick: (f: File | null, error: string) => void }) {
  return <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
    const f = e.target.files?.[0] ?? null;
    const bad = f && (f.size > 8 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(f.type));
    if (bad) e.target.value = '';
    onPick(bad ? null : f, bad ? 'Usa una foto JPG, PNG o WebP de hasta 8 MB.' : '');
  }} />;
}

// ── Contenido ───────────────────────────────────────────────
export function Contenido() {
  const { act, store } = usePanel();
  const { data, error, retry } = useLoad((s) => Promise.all([s.hours(), s.specialDays(), s.promotions(), s.gallery(), s.services()]));
  const [hours, setHours] = useState<WeekHours | null>(null);
  const [special, setSpecial] = useState<SpecialDayRow | null>(null);
  const [promo, setPromo] = useState<PromotionRow | null>(null);
  const [pic, setPic] = useState<GalleryRow | null>(null);
  if (!data) return <Loading error={error} retry={retry} />;
  const [shop, days, promos, gallery, services] = data;
  const today = localNow().date;
  return (
    <>
      <h1>Contenido</h1>
      <p className="ad-note">{store.mode === 'demo' ? 'En la demostración nada de esto cambia la página.' : 'La agenda usa estos datos al instante. La página los toma en la próxima publicación.'}</p>

      <section>
        <h2>Horario</h2>
        <Semana value={hours ?? shop} onChange={setHours} />
        {hours && <p className="ad-saves"><button type="button" className="btn small" onClick={() => (badWeek(hours) ? alert('Revisa el horario: el cierre debe ser después de la apertura.') : act(() => store.saveHours(hours), 'Horario guardado.').then((ok) => ok && setHours(null)))}>Guardar horario</button><button type="button" className="ad-link" onClick={() => setHours(null)}>Descartar</button></p>}
      </section>

      <section>
        <div className="ad-head"><h2>Feriados y días especiales</h2><button type="button" className="ad-link" onClick={() => setSpecial({ date: today, label: '', open: null, close: null })}>Agregar</button></div>
        {days.length ? <ul className="ad-list">{days.map((d) => <li key={d.date}><button type="button" className="ad-row" onClick={() => setSpecial(d)}><span><b>{longDate(d.date)}</b><small>{d.label || 'Sin nombre'}</small></span><span>{hoursText(d.open && d.close ? { open: d.open, close: d.close } : null)}</span></button></li>)}</ul> : <p className="ad-empty">No hay días especiales.</p>}
      </section>

      <section>
        <div className="ad-head"><h2>Promociones</h2><button type="button" className="ad-link" onClick={() => setPromo({ id: '', title: '', detail: '', from: today, to: today, published: false })}>Agregar</button></div>
        {promos.length ? <ul className="ad-list">{promos.map((p) => <li key={p.id}><button type="button" className="ad-row" onClick={() => setPromo(p)}><span><b>{p.title}</b><small>{p.detail}</small></span><span><small>{p.published ? 'Publicada' : 'Borrador'}</small></span></button></li>)}</ul> : <p className="ad-empty">No hay promociones.</p>}
      </section>

      <section>
        <div className="ad-head"><h2>Galería</h2><button type="button" className="ad-link" onClick={() => setPic({ id: '', title: '', category: 'mid-fade', url: '', alt: '', serviceId: '', authentic: false, published: false })}>Agregar foto</button></div>
        {gallery.length ? <ul className="ad-pics">{gallery.map((g) => <li key={g.id}><button type="button" onClick={() => setPic(g)}><img src={g.url} alt={g.alt} loading="lazy" /><b>{g.title}</b><small>{g.published ? 'Publicada' : 'Borrador'}</small></button></li>)}</ul> : <p className="ad-empty">Sube aquí los trabajos propios de la barbería.</p>}
      </section>

      {special && <EspecialForm value={special} onClose={() => setSpecial(null)} />}
      {promo && <PromoForm value={promo} onClose={() => setPromo(null)} />}
      {pic && <FotoForm value={pic} services={services} onClose={() => setPic(null)} />}
    </>
  );
}
function EspecialForm({ value, onClose }: { value: SpecialDayRow; onClose: () => void }) {
  const { act, store } = usePanel();
  const [v, set] = useState(value);
  const closed = !v.open;
  return (
    <Sheet title="Día especial" onClose={onClose} foot={<button type="submit" form="especial" className="btn wide">Guardar</button>}>
      <form id="especial" className="ad-form" onSubmit={async (e) => {
        e.preventDefault();
        if (!closed && !(v.open! < v.close!)) return alert('El cierre debe ser después de la apertura.');
        if (await act(() => store.saveSpecialDay(v), 'Día guardado.')) onClose();
      }}>
        <Field label="Fecha"><input type="date" required value={v.date} onChange={(e) => set({ ...v, date: e.target.value })} /></Field>
        <Field label="Nombre"><input maxLength={60} placeholder="Navidad" value={v.label} onChange={(e) => set({ ...v, label: e.target.value })} /></Field>
        <Check label="Cerrado todo el día" checked={closed} onChange={(on) => set({ ...v, open: on ? null : '08:30', close: on ? null : '16:00' })} />
        {!closed && <div className="two"><Field label="Abre"><input type="time" required value={v.open!} onChange={(e) => set({ ...v, open: e.target.value })} /></Field><Field label="Cierra"><input type="time" required value={v.close!} onChange={(e) => set({ ...v, close: e.target.value })} /></Field></div>}
        <p className="ad-erase"><Confirm label="Quitar este día" sure="¿Quitarlo?" onConfirm={() => act(() => store.removeSpecialDay(v.date), 'Día quitado.').then((ok) => ok && onClose())} /></p>
      </form>
    </Sheet>
  );
}
function PromoForm({ value, onClose }: { value: PromotionRow; onClose: () => void }) {
  const { act, store } = usePanel();
  const [v, set] = useState(value);
  return (
    <Sheet title="Promoción" onClose={onClose} foot={<button type="submit" form="promo" className="btn wide">Guardar</button>}>
      <form id="promo" className="ad-form" onSubmit={async (e) => { e.preventDefault(); if (await act(() => store.savePromotion(v), 'Promoción guardada.')) onClose(); }}>
        <Field label="Título"><input required minLength={2} maxLength={80} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} /></Field>
        <Field label="Detalle"><textarea rows={2} maxLength={240} value={v.detail} onChange={(e) => set({ ...v, detail: e.target.value })} /></Field>
        <div className="two"><Field label="Desde"><input type="date" required value={v.from} onChange={(e) => set({ ...v, from: e.target.value })} /></Field><Field label="Hasta"><input type="date" required min={v.from} value={v.to} onChange={(e) => set({ ...v, to: e.target.value })} /></Field></div>
        <Check label="Publicar en la página" checked={v.published} onChange={(published) => set({ ...v, published })} />
        {v.id && <p className="ad-erase"><Confirm label="Borrar promoción" sure="¿Borrarla?" onConfirm={() => act(() => store.removePromotion(v.id), 'Promoción borrada.').then((ok) => ok && onClose())} /></p>}
      </form>
    </Sheet>
  );
}
function FotoForm({ value, services, onClose }: { value: GalleryRow; services: AdminService[]; onClose: () => void }) {
  const { act, store } = usePanel();
  const [v, set] = useState(value);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  return (
    <Sheet title="Foto de la galería" onClose={onClose} foot={<><p className="ad-err" role="alert">{err}</p><button type="submit" form="foto" className="btn wide">Guardar</button></>}>
      <form id="foto" className="ad-form" noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (!file && !v.url) return setErr('Elige una foto.');
        if (v.title.trim().length < 2) return setErr('Escribe el nombre del corte.');
        if (v.published && !v.authentic) return setErr('Para publicarla, confirma que es un trabajo propio y con permiso.');
        if (await act(() => store.savePhoto(v, file), 'Foto guardada.')) onClose();
      }}>
        <Field label="Foto" hint="JPG, PNG o WebP de hasta 8 MB."><PhotoInput onPick={(f, m) => { setFile(f); setErr(m); }} /></Field>
        <Field label="Nombre del corte"><input maxLength={80} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} /></Field>
        <Field label="Descripción para quien no puede verla"><input maxLength={200} value={v.alt} onChange={(e) => set({ ...v, alt: e.target.value })} /></Field>
        <div className="two">
          <Field label="Estilo"><select value={v.category} onChange={(e) => set({ ...v, category: e.target.value })}>{Object.entries(styleLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Servicio"><select value={v.serviceId} onChange={(e) => set({ ...v, serviceId: e.target.value })}><option value="">Ninguno</option>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        </div>
        <Check label="Es un trabajo de la barbería y el cliente aceptó publicarlo" checked={v.authentic} onChange={(authentic) => set({ ...v, authentic, published: authentic && v.published })} />
        <Check label="Publicar en la página" checked={v.published} onChange={(published) => set({ ...v, published })} />
        {v.id && <p className="ad-erase"><Confirm label="Borrar foto" sure="Se borra para siempre." onConfirm={() => act(() => store.removePhoto(v.id), 'Foto borrada.').then((ok) => ok && onClose())} /></p>}
      </form>
    </Sheet>
  );
}
