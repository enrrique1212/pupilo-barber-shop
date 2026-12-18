import type { SpecialDay, WeekHours, DayHours } from '../data/hours';

/** Todo se calcula con la hora de Santo Domingo, sin importar dónde esté el visitante. */
export const TZ = 'America/Santo_Domingo';

export const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export interface LocalNow { date: string; weekday: number; minutes: number }

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function localNow(now: Date = new Date()): LocalNow {
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, weekday: weekdayOf(date), minutes: Number(p.hour) * 60 + Number(p.minute) };
}

// Las fechas "AAAA-MM-DD" se manejan en UTC para que sumar días nunca cambie de día.
const utc = (date: string) => new Date(`${date}T00:00:00Z`);
export const weekdayOf = (date: string) => utc(date).getUTCDay();
export const addDays = (date: string, n: number) => {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const toHHMM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** 990 o "16:30" → "4:30 p. m." (con espacio duro para que no se parta la línea) */
export function clock(t: number | string): string {
  const min = typeof t === 'string' ? toMinutes(t) : t;
  const h = Math.floor(min / 60) % 24;
  return `${h % 12 || 12}:${String(min % 60).padStart(2, '0')}\u00a0${h < 12 ? 'a.' : 'p.'}\u00a0m.`;
}

/** "2026-12-18" → "Viernes 18 de diciembre" */
export function longDate(date: string): string {
  const d = utc(date);
  const day = DAYS[d.getUTCDay()];
  return `${day[0].toUpperCase()}${day.slice(1)} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

export function hoursFor(date: string, week: WeekHours, specials: SpecialDay[] = []): DayHours {
  const special = specials.find((s) => s.date === date);
  return special ? special.hours : week[weekdayOf(date)];
}

export interface OpenStatus { open: boolean; label: string; detail: string }

export function openStatus(now: LocalNow, week: WeekHours, specials: SpecialDay[] = []): OpenStatus {
  const today = hoursFor(now.date, week, specials);
  if (today && now.minutes >= toMinutes(today.open) && now.minutes < toMinutes(today.close)) {
    return { open: true, label: 'Abierto ahora', detail: `Cerramos a las ${clock(today.close)}` };
  }
  if (today && now.minutes < toMinutes(today.open)) {
    return { open: false, label: 'Cerrado', detail: `Abrimos hoy a las ${clock(today.open)}` };
  }
  for (let i = 1; i <= 14; i++) {
    const date = addDays(now.date, i);
    const h = hoursFor(date, week, specials);
    if (!h) continue;
    const when = i === 1 ? 'mañana' : i < 7 ? `el ${DAYS[weekdayOf(date)]}` : `el ${longDate(date).toLowerCase()}`;
    return { open: false, label: 'Cerrado', detail: `Abrimos ${when} a las ${clock(h.open)}` };
  }
  return { open: false, label: 'Cerrado', detail: '' };
}

/** Agrupa días seguidos con el mismo horario: "Lunes a sábado". Empieza en lunes. */
export function groupedHours(week: WeekHours): { days: number[]; label: string; hours: DayHours }[] {
  const out: { days: number[]; label: string; hours: DayHours }[] = [];
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = week[d];
    const last = out.at(-1);
    if (last && JSON.stringify(last.hours) === JSON.stringify(h)) last.days.push(d);
    else out.push({ days: [d], label: '', hours: h });
  }
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const plural = (d: number) => (/o$/.test(DAYS[d]) ? `${DAYS[d]}s` : DAYS[d]);
  for (const g of out) {
    g.label = g.days.length === 1 ? cap(plural(g.days[0])) : `${cap(DAYS[g.days[0]])} a ${DAYS[g.days.at(-1)!]}`;
  }
  return out;
}

export const hoursText = (h: DayHours) => (h ? `${clock(h.open)} — ${clock(h.close)}` : 'Cerrado');
