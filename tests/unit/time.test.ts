import { describe, expect, it } from 'vitest';
import { addDays, clock, groupedHours, localNow, longDate, openStatus } from '../../src/lib/time';
import { weekHours, type WeekHours } from '../../src/data/hours';

const W = weekHours.value;
const at = (iso: string) => localNow(new Date(iso));
const plain = (s: string) => s.replace(/\u00a0/g, ' ');
const say = (iso: string, w: WeekHours = W, sp: Parameters<typeof openStatus>[2] = []) => {
  const s = openStatus(at(iso), w, sp);
  return plain(`${s.label} · ${s.detail}`);
};

describe('hora de Santo Domingo', () => {
  it('no depende de la zona del visitante', () => {
    expect(at('2026-12-18T02:30:00Z')).toEqual({ date: '2026-12-17', weekday: 4, minutes: 22 * 60 + 30 });
    expect(at('2026-12-18T04:00:00Z')).toEqual({ date: '2026-12-18', weekday: 5, minutes: 0 });
  });
});

describe('estado de apertura', () => {
  it('abierto entre semana', () => expect(say('2026-12-17T16:00:00Z')).toBe('Abierto ahora · Cerramos a las 8:30 p. m.'));
  it('antes de abrir', () => expect(say('2026-12-17T11:00:00Z')).toBe('Cerrado · Abrimos hoy a las 8:30 a. m.'));
  it('abre justo a las 8:30 y cierra justo a las 8:30 p. m.', () => {
    expect(say('2026-12-17T12:30:00Z')).toContain('Abierto ahora');
    expect(say('2026-12-18T00:30:00Z')).toBe('Cerrado · Abrimos mañana a las 8:30 a. m.');
  });
  it('domingo por la tarde', () => expect(say('2026-12-20T18:00:00Z')).toBe('Cerrado · Abrimos mañana a las 8:30 a. m.'));
  it('salta días cerrados y feriados', () => {
    const closedSun = [null, ...W.slice(1)] as WeekHours;
    expect(say('2026-12-20T01:00:00Z', closedSun)).toBe('Cerrado · Abrimos el lunes a las 8:30 a. m.');
    expect(say('2026-12-25T15:00:00Z', W, [{ date: '2026-12-25', label: 'Navidad', hours: null }])).toBe('Cerrado · Abrimos mañana a las 8:30 a. m.');
  });
});

describe('formato', () => {
  it('relojes', () => {
    expect([clock('00:00'), clock('12:05'), clock(810)].map(plain)).toEqual(['12:00 a. m.', '12:05 p. m.', '1:30 p. m.']);
  });
  it('fechas', () => {
    expect(longDate('2026-12-18')).toBe('Viernes 18 de diciembre');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('agrupa días iguales', () => {
    expect(groupedHours(W).map((g) => g.label)).toEqual(['Lunes a sábado', 'Domingos']);
  });
});
