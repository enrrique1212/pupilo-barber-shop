import type { Service } from '../data/services';
import type { SpecialDay, WeekHours } from '../data/hours';
import { addDays, clock, hoursFor, longDate, toHHMM, toMinutes, type LocalNow } from './time';

/** Reglas de reserva, sin interfaz ni efectos: se prueban en tests/unit. */

export const money = (n: number, symbol = 'RD$') =>
  `${symbol}${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

export const overlaps = (a: Service, b: Service) =>
  a.id !== b.id && a.covers.some((c) => b.covers.includes(c));

/**
 * Agrega o quita un servicio. Si choca con otro ya elegido (p. ej. "Corte clásico"
 * y "Corte y barba"), el nuevo reemplaza al anterior.
 */
export function toggleService(selected: string[], id: string, all: Service[]) {
  if (selected.includes(id)) return { selected: selected.filter((s) => s !== id), replaced: [] as Service[] };
  const next = all.find((s) => s.id === id);
  if (!next) return { selected, replaced: [] as Service[] };
  const replaced = all.filter((s) => selected.includes(s.id) && overlaps(s, next));
  return {
    selected: [...selected.filter((s) => !replaced.some((r) => r.id === s)), id],
    replaced,
  };
}

export const pick = (ids: string[], all: Service[]) =>
  ids.map((id) => all.find((s) => s.id === id)).filter((s): s is Service => Boolean(s));

export function totals(ids: string[], all: Service[]) {
  const list = pick(ids, all);
  return {
    price: list.reduce((n, s) => n + s.price, 0),
    minutes: list.reduce((n, s) => n + s.minutes, 0),
  };
}

/** Complementos que no repiten nada de lo ya elegido. Solo se ofrecen; nunca se agregan solos. */
export function suggestions(ids: string[], all: Service[]): Service[] {
  const chosen = pick(ids, all);
  const wanted = new Set(chosen.flatMap((s) => s.suggests ?? []));
  return all.filter((s) => wanted.has(s.id) && !ids.includes(s.id) && !chosen.some((c) => overlaps(c, s)));
}

/** Un solo servicio que cubre lo mismo por menos dinero, si existe. */
export function cheaperCombo(ids: string[], all: Service[]): { service: Service; saves: number } | null {
  if (ids.length < 2) return null;
  const parts = new Set(pick(ids, all).flatMap((s) => s.covers));
  const { price } = totals(ids, all);
  const best = all
    .filter((s) => s.covers.length === parts.size && s.covers.every((c) => parts.has(c)) && s.price < price)
    .sort((a, b) => a.price - b.price)[0];
  return best ? { service: best, saves: price - best.price } : null;
}

export interface SlotRules { slotMinutes: number; leadMinutes: number; maxDaysAhead: number }

/** Horas de inicio ("HH:MM") en las que el servicio completo cabe antes del cierre. */
export function slotsFor(
  date: string, minutes: number, now: LocalNow, week: WeekHours, specials: SpecialDay[], rules: SlotRules,
): string[] {
  if (date < now.date || date > addDays(now.date, rules.maxDaysAhead)) return [];
  const h = hoursFor(date, week, specials);
  if (!h) return [];
  const earliest = date === now.date ? now.minutes + rules.leadMinutes : 0;
  const out: string[] = [];
  for (let t = toMinutes(h.open); t + Math.max(minutes, 1) <= toMinutes(h.close); t += rules.slotMinutes) {
    if (t >= earliest) out.push(toHHMM(t));
  }
  return out;
}

export const isValidName = (v: string) => v.trim().length >= 2 && v.trim().length <= 80;
export const phoneDigits = (v: string) => v.replace(/\D/g, '');
/** 10 dígitos, con o sin el 1 de país. También acepta números de otros países con +. */
export function isValidPhone(v: string) {
  const d = phoneDigits(v);
  if (v.trim().startsWith('+') && !d.startsWith('1')) return d.length >= 8 && d.length <= 15;
  return /^1?[2-9]\d{9}$/.test(d);
}

export interface BookingRequest {
  business: string;
  name: string;
  phone?: string;
  services: string[];
  /** undefined = la barbería no tiene equipo publicado; null = cualquiera. */
  barber?: string | null;
  date: string;
  time: string;
  price: number;
  comments?: string;
  reference?: { title: string; url?: string } | null;
  code?: string;
}

export function bookingMessage(b: BookingRequest): string {
  const ref = b.reference;
  const lines: (string | null)[] = [
    `Hola, ${b.business}. Me gustaría solicitar una cita.`,
    '',
    b.code ? `Solicitud: ${b.code}` : null,
    `Nombre: ${b.name.trim()}`,
    b.phone ? `Teléfono: ${b.phone.trim()}` : null,
    `Servicio: ${b.services.join(' + ')}`,
    b.barber === undefined ? null : `Barbero: ${b.barber ?? 'Cualquiera disponible'}`,
    `Fecha: ${longDate(b.date)}`,
    `Hora solicitada: ${clock(b.time).replace(/\u00a0/g, ' ')}`,
    `Total estimado: ${money(b.price)}`,
    ref ? `Estilo de referencia: ${ref.title}${ref.url ? ` ${ref.url}` : ''}` : null,
    b.comments?.trim() ? `Comentario: ${b.comments.trim()}` : null,
    '',
    '¿Me pueden confirmar si tienen disponibilidad?',
    'Muchas gracias.',
  ];
  return lines.filter((l) => l !== null).join('\n');
}

export const whatsappUrl = (number: string, message: string) =>
  `https://wa.me/${phoneDigits(number)}?text=${encodeURIComponent(message)}`;
