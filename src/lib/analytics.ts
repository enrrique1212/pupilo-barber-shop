import { features } from '../config/features';

/**
 * Eventos de conversión. Cada etapa es distinta a propósito:
 * abrir WhatsApp NO es una cita confirmada.
 * Nunca se envían nombres, teléfonos ni comentarios.
 */
export type EventName =
  | 'reservar_clic' | 'servicio_seleccionado' | 'barbero_seleccionado' | 'reserva_iniciada'
  | 'formulario_completado' | 'whatsapp_abierto' | 'llamar_clic' | 'mapa_clic' | 'instagram_clic'
  | 'galeria_vista' | 'solicitud_registrada' | 'cita_confirmada';
type Params = Partial<Record<'servicio' | 'origen' | 'estilo' | 'valor' | 'barbero', string | number>>;

const KEY = 'pupilo:analitica';
const id = import.meta.env.PUBLIC_GA4_ID;
let loaded = false;

const optedOut = () =>
  navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export const consent = {
  get: (): 'si' | 'no' | null => {
    if (optedOut()) return 'no';
    try { return localStorage.getItem(KEY) as 'si' | 'no' | null; } catch { return 'no'; }
  },
  set: (v: 'si' | 'no') => {
    try { localStorage.setItem(KEY, v); } catch { /* navegación privada */ }
    if (v === 'si') load();
  },
};

export function load() {
  if (loaded || !features.analytics || !id || consent.get() !== 'si') return;
  loaded = true;
  const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  // gtag exige recibir el objeto `arguments`, no un arreglo.
  w.gtag = function () { w.dataLayer.push(arguments); };
  w.gtag('js', new Date());
  w.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.append(s);
}

export function track(name: EventName, params: Params = {}) {
  document.dispatchEvent(new CustomEvent('pupilo:evento', { detail: { name, params } }));
  const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (loaded && g) g('event', name, params);
}
