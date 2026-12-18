import { useCallback, useEffect, useState } from 'react';
import { business } from '../config/business';
import { supabaseConfigured } from '../config/features';
import { path } from '../lib/url';
import { Agenda } from './Agenda';
import { Clientes, Contenido, Equipo, Servicios } from './Catalogo';
import { CitaDetalle, CitaForm, type Draft } from './Cita';
import { demoStore, resetDemo } from './demo';
import { Resumen } from './Resumen';
import { explain, type Booking, type Role, type Store } from './store';
import { Field, Glyph, PanelContext, Sheet } from './ui';
import './admin.css';

const views = [
  { id: 'resumen', label: 'Resumen', d: 'M4 20V10M10 20V4M16 20v-7M21 20H3' },
  { id: 'agenda', label: 'Agenda', d: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' },
  { id: 'clientes', label: 'Clientes', d: 'M16 20c0-3-2-5-5-5s-5 2-5 5M11 12a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM17 14c2 .5 3.500 2.200 3.500 4.500M16 5.500a3 3 0 0 1 0 6' },
  { id: 'servicios', label: 'Servicios', d: 'M8 8L20 18M8 16L20 6M6 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM6 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', owner: true },
  { id: 'equipo', label: 'Equipo', d: 'M12 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM5 20c0-3.500 3-6 7-6s7 2.500 7 6', owner: true },
  { id: 'contenido', label: 'Contenido', d: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5', owner: true },
];
const route = () => views.find((v) => `#${v.id}` === location.hash)?.id ?? 'resumen';

export default function Panel() {
  const [store, setStore] = useState<Store | null>(supabaseConfigured ? null : demoStore);
  const [user, setUser] = useState<{ email: string; role: Role } | null | undefined>(undefined);
  const [fault, setFault] = useState('');
  // La librería de Supabase solo se descarga cuando el panel la necesita.
  useEffect(() => { if (supabaseConfigured) import('./supabase').then((m) => setStore(m.supabaseStore)); }, []);
  const check = useCallback(() => {
    store?.session().then(setUser, (e) => { setFault(explain(e)); setUser(null); });
  }, [store]);
  useEffect(check, [check]);

  if (!store || user === undefined) return <main className="ad-login" aria-busy="true"><span className="sr">Cargando…</span></main>;
  if (!user) return <Login store={store} fault={fault} onDone={() => { setFault(''); check(); }} />;
  return <Shell store={store} user={user} onOut={() => store.signOut().then(() => setUser(null))} />;
}

function Login({ store, fault, onDone }: { store: Store; fault: string; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="ad-login">
      <form onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setMsg('');
        try { await store.signIn(email, pass); onDone(); } catch (x) { setMsg(explain(x)); }
        setBusy(false);
      }}>
        <img src={path('marca/logo-mini.webp')} alt={business.name} width="84" height="96" />
        <h1>Panel</h1>
        <Field label="Correo"><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Contraseña"><input type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
        <p className="ad-err" role="alert">{msg || fault}</p>
        <button type="submit" className="btn wide" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <button type="button" className="ad-link" onClick={() => (email ? store.resetPassword(email).then(() => setMsg('Si la cuenta existe, te llegará un correo.'), (x) => setMsg(explain(x))) : setMsg('Escribe tu correo primero.'))}>Olvidé mi contraseña</button>
      </form>
    </main>
  );
}

function Shell({ store, user, onOut }: { store: Store; user: { email: string; role: Role }; onOut: () => void }) {
  const [view, setView] = useState(route);
  const [version, bump] = useState(0);
  const [toast, setToast] = useState({ text: '', bad: false });
  const [detail, setDetail] = useState<Booking | null>(null);
  const [form, setForm] = useState<{ booking?: Booking; draft?: Draft } | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const go = () => { setView(route()); setMore(false); scrollTo(0, 0); };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  useEffect(() => {
    if (!toast.text) return;
    const t = setTimeout(() => setToast({ text: '', bad: false }), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  // Otro teléfono pudo cambiar la agenda: se actualiza al volver a esta pestaña.
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') bump((v) => v + 1); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  const act = async (run: () => Promise<void>, text: string) => {
    try {
      await run();
      setToast({ text, bad: false });
      bump((v) => v + 1);
      return true;
    } catch (e) {
      setToast({ text: explain(e), bad: true });
      return false;
    }
  };
  const allowed = views.filter((v) => !v.owner || user.role === 'owner');
  const now = allowed.find((v) => v.id === view) ?? allowed[0];
  const link = (v: (typeof views)[number]) => <a key={v.id} href={`#${v.id}`} aria-current={v.id === now.id ? 'page' : undefined}><Glyph d={v.d} /><span>{v.label}</span></a>;
  const foot = (
    <>
      <a href={path()}>Ver la página</a>
      {store.mode === 'demo' ? <button type="button" onClick={() => { resetDemo(); bump((v) => v + 1); setMore(false); setToast({ text: 'Demostración restablecida.', bad: false }); }}>Restablecer demo</button> : <button type="button" onClick={onOut}>Salir</button>}
    </>
  );
  return (
    <PanelContext.Provider value={{ store, role: user.role, version, act }}>
      {store.mode === 'demo' && <p className="ad-demo"><b>Demostración.</b> Clientes, citas e ingresos inventados.</p>}
      <div className="ad-shell">
        <aside>
          <a href={path()} className="ad-logo"><img src={path('marca/logo-mini.webp')} alt={business.name} width="60" height="69" /></a>
          <nav aria-label="Panel">{allowed.map(link)}</nav>
          <div className="ad-foot">{foot}</div>
        </aside>
        <main id="contenido">
          {now.id === 'resumen' && <Resumen open={setDetail} />}
          {now.id === 'agenda' && <Agenda open={setDetail} create={(draft) => setForm({ draft })} />}
          {now.id === 'clientes' && <Clientes open={setDetail} />}
          {now.id === 'servicios' && <Servicios />}
          {now.id === 'equipo' && <Equipo />}
          {now.id === 'contenido' && <Contenido />}
        </main>
      </div>
      <nav className="ad-tabs" aria-label="Panel, móvil">
        {allowed.slice(0, 3).map(link)}
        <button type="button" onClick={() => setMore(true)} aria-current={allowed.indexOf(now) > 2 ? 'page' : undefined}><Glyph d="M5 7h14M5 12h14M5 17h14" /><span>Más</span></button>
      </nav>
      {more && <Sheet title="Más" onClose={() => setMore(false)}><div className="ad-more">{allowed.slice(3).map(link)}{foot}</div></Sheet>}
      {detail && <CitaDetalle key={detail.id} booking={detail} onClose={() => setDetail(null)} onEdit={() => { setForm({ booking: detail }); setDetail(null); }} />}
      {form && <CitaForm {...form} onClose={() => setForm(null)} />}
      <p className={`ad-toast ${toast.text ? 'on' : ''} ${toast.bad ? 'bad' : ''}`} role="status" popover="manual" ref={(el) => {
        // popover: el aviso queda por encima de un diálogo abierto.
        if (!el) return;
        if (el.matches(':popover-open')) el.hidePopover();
        if (toast.text) el.showPopover();
      }}>{toast.text}</p>
    </PanelContext.Provider>
  );
}
