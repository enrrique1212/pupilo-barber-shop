/** Llamadas públicas a Supabase (versión profesional). Solo dos funciones, sin acceso a tablas privadas. */
const url = import.meta.env.PUBLIC_SUPABASE_URL;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

async function rpc<T>(fn: string, body: object): Promise<T> {
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key!, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.message ?? 'sin_conexion');
  return data as T;
}

export const availableSlots = (date: string, services: string[], barber: string | null) =>
  rpc<string[]>('get_available_slots', { p_date: date, p_services: services, p_barber: barber });

export interface NewRequest {
  p_name: string; p_phone: string; p_services: string[]; p_barber: string | null;
  p_date: string; p_time: string; p_comments: string; p_reference: string; p_website: string;
}
export const requestBooking = (r: NewRequest) => rpc<{ code: string }>('request_booking', r);

const messages: Record<string, string> = {
  hora_no_disponible: 'Esa hora se acaba de ocupar. Elige otra.',
  demasiadas_solicitudes: 'Ya tienes solicitudes pendientes. Escribe por WhatsApp para cambiarlas.',
  telefono_invalido: 'Revisa el teléfono: deben ser 10 dígitos.',
  nombre_invalido: 'Revisa el nombre.',
  servicio_invalido: 'Uno de los servicios ya no está disponible. Vuelve a elegirlo.',
};
export const explain = (e: unknown) =>
  messages[(e as Error)?.message] ?? 'No pudimos conectar con la agenda. Intenta de nuevo o escribe por WhatsApp.';
