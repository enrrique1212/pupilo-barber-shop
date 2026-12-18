import type { Fact } from '../config/business';
import { show } from '../config/business';
import { published } from './publicado';

/** Índice = día de la semana: 0 domingo … 6 sábado. null = cerrado. Horas en formato 24 h. */
export type DayHours = { open: string; close: string } | null;
export type WeekHours = [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours];

export interface SpecialDay {
  /** AAAA-MM-DD */
  date: string;
  label: string;
  /** null = cerrado ese día. */
  hours: DayHours;
}

const weekday = { open: '08:30', close: '20:30' };

export const weekHours: Fact<WeekHours> = published?.hours ? { value: published.hours, confirmed: true, source: 'Panel' } : {
  value: [{ open: '08:30', close: '13:30' }, weekday, weekday, weekday, weekday, weekday, weekday],
  confirmed: false,
  source:
    'Publicación de horario en Instagram del 15-mar-2025. Google Maps indica cierre a las 9 p. m. ' +
    'entre semana: confirmar cuál está vigente.',
};

/**
 * Feriados y horarios especiales. Tienen prioridad sobre el horario semanal.
 * Ejemplos:
 *   { date: '2026-12-25', label: 'Navidad', hours: null },
 *   { date: '2026-12-31', label: 'Fin de año', hours: { open: '08:30', close: '16:00' } },
 */
export const specialDays: SpecialDay[] = published?.specialDays ?? [];

/** null en producción mientras el horario no esté confirmado. */
export const publicHours = show(weekHours);
