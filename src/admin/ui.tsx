import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Role, Status, Store } from './store';
import { explain, statusLabel } from './store';

interface Ctx {
  store: Store;
  role: Role;
  /** Cambia con cada guardado: todas las vistas se recargan. */
  version: number;
  /** Ejecuta una acción, avisa el resultado y recarga. Devuelve true si funcionó. */
  act: (run: () => Promise<void>, success: string) => Promise<boolean>;
}
export const PanelContext = createContext<Ctx>(null!);
export const usePanel = () => useContext(PanelContext);

export function useLoad<T>(run: (s: Store) => Promise<T>, deps: unknown[] = []) {
  const { store, version } = usePanel();
  const [state, set] = useState<{ data: T | null; error: string }>({ data: null, error: '' });
  const [tries, retry] = useState(0);
  useEffect(() => {
    let live = true;
    run(store).then((data) => live && set({ data, error: '' }), (e) => live && set((s) => ({ ...s, error: explain(e) })));
    return () => { live = false; };
  }, [store, version, tries, ...deps]);
  return { ...state, retry: () => retry(tries + 1) };
}

export function Loading({ error, retry }: { error: string; retry: () => void }) {
  return error
    ? <div className="ad-empty"><p>{error}</p><button type="button" className="ad-link" onClick={retry}>Reintentar</button></div>
    : <div className="ad-skel" role="status"><span className="sr">Cargando…</span><i /><i /><i /></div>;
}

export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} className="ad-sheet" aria-labelledby="sheet-t" onClose={onClose} onMouseDown={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div>
        <header><h2 id="sheet-t">{title}</h2><button type="button" className="ad-ic" aria-label="Cerrar" onClick={() => ref.current!.close()}><Glyph d="M6 6l12 12M18 6L6 18" /></button></header>
        <div className="ad-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  );
}

export const Glyph = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const statusIcon: Record<Status, string> = {
  pending: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  confirmed: 'M5 12.5l4.5 4.5L19 7',
  completed: 'M3 12.5l4 4L14.500 8M11 15.500l1 1L20.500 8',
  cancelled: 'M6 6l12 12M18 6L6 18',
  no_show: 'M5 12h14',
};
export const Badge = ({ status }: { status: Status }) => (
  <span className={`ad-badge s-${status}`}><Glyph d={statusIcon[status]} size={15} />{statusLabel[status]}</span>
);

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="ad-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="ad-check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden="true">{checked && <Glyph d={statusIcon.confirmed} size={15} />}</i><span>{label}</span></label>
);

/** Botón que pide una segunda pulsación antes de una acción que no se puede deshacer. */
export function Confirm({ label, sure, onConfirm }: { label: string; sure: string; onConfirm: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask
    ? <span className="ad-sure"><span>{sure}</span><button type="button" className="ad-link danger" onClick={onConfirm}>Sí, seguir</button><button type="button" className="ad-link" onClick={() => setAsk(false)}>No</button></span>
    : <button type="button" className="ad-link danger" onClick={() => setAsk(true)}>{label}</button>;
}

export interface Datum { key: string; label: string; tick?: string; value: number }

/** 0, 1,000, 2,000… o 10K cuando el eje llega a diez mil. */
function ticks(max: number) {
  const raw = Math.max(max, 1) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw && (s >= 5 || Number.isInteger(s)))!);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Columnas de una sola serie: el título dice qué se mide, así que no lleva leyenda. */
export function Columns({ title, data, format, unit }: { title: string; data: Datum[]; format: (n: number) => string; unit: string }) {
  const [on, setOn] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const point = (e: React.PointerEvent) => {
    const r = plot.current!.querySelector('ol')!.getBoundingClientRect();
    setOn(Math.min(data.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * data.length))));
  };
  const max = Math.max(...data.map((d) => d.value), 0);
  const axis = ticks(max);
  const top = axis.at(-1) || 1;
  const short = (n: number) => (top >= 10000 && n ? `${n / 1000}K` : n.toLocaleString('en-US'));
  const peak = data.findIndex((d) => d.value === max);
  const every = Math.ceil(data.length / 8);
  return (
    <figure className="ad-chart">
      <figcaption>{title}</figcaption>
      {max === 0 ? <p className="ad-empty">Todavía no hay datos en este período.</p> : (
        <>
          {/* Un solo control para toda la gráfica: las barras son muy finas para tocarlas una a una. */}
          <div
            className="ad-plot" ref={plot} role="slider" tabIndex={0} aria-label={title} aria-valuemin={1} aria-valuemax={data.length}
            aria-valuenow={(on ?? peak) + 1} aria-valuetext={`${data[on ?? peak].label}: ${format(data[on ?? peak].value)}`}
            onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOn(null); }}
            onBlur={() => setOn(null)}
            onKeyDown={(e) => {
              const k = { ArrowRight: (on ?? peak - 1) + 1, ArrowLeft: (on ?? peak + 1) - 1, Home: 0, End: data.length - 1 }[e.key];
              if (k === undefined) return;
              e.preventDefault();
              setOn(Math.min(data.length - 1, Math.max(0, k)));
            }}
          >
            <div className="ad-axis" aria-hidden="true">{axis.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}><b>{short(t)}</b></span>)}</div>
            <ol aria-hidden="true">
              {data.map((d, i) => (
                <li key={d.key}>
                  <div>
                    <i style={{ height: `${(d.value / top) * 100}%` }} className={on === i ? 'on' : ''} />
                    {i === peak && on === null && <em style={{ bottom: `${(d.value / top) * 100}%` }}>{format(d.value)}</em>}
                  </div>
                  <small aria-hidden="true">{i % every === 0 ? d.tick ?? d.label : ''}</small>
                </li>
              ))}
            </ol>
            {on !== null && data[on] && (
              <p className="ad-tip" aria-hidden="true" style={{ left: `clamp(70px, ${((on + 0.5) / data.length) * 100}%, calc(100% - 70px))` }}><b>{format(data[on].value)}</b>{data[on].label}</p>
            )}
          </div>
          <Table title={title} data={data} format={format} unit={unit} />
        </>
      )}
    </figure>
  );
}

/** Barras horizontales ordenadas, para comparar nombres. */
export function Bars({ title, data, format }: { title: string; data: Datum[]; format: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <figure className="ad-chart">
      <figcaption>{title}</figcaption>
      {data.length ? (
        <ol className="ad-bars">
          {data.map((d) => <li key={d.key}><span>{d.label}</span><b>{format(d.value)}</b><i><i style={{ width: `${(d.value / max) * 100}%` }} /></i></li>)}
        </ol>
      ) : <p className="ad-empty">Todavía no hay datos en este período.</p>}
    </figure>
  );
}

const Table = ({ title, data, format, unit }: { title: string; data: Datum[]; format: (n: number) => string; unit: string }) => (
  <details className="ad-table"><summary>Ver como tabla</summary>
    <div><table><caption className="sr">{title}</caption><thead><tr><th scope="col">Período</th><th scope="col">{unit}</th></tr></thead>
      <tbody>{data.map((d) => <tr key={d.key}><th scope="row">{d.label}</th><td>{format(d.value)}</td></tr>)}</tbody></table></div>
  </details>
);
