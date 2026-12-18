import { describe, expect, it } from 'vitest';
import { bookingMessage, cheaperCombo, isValidPhone, money, slotsFor, suggestions, toggleService, totals, whatsappUrl } from '../../src/lib/booking';
import { allServices as S } from '../../src/data/services';
import { weekHours } from '../../src/data/hours';

const W = weekHours.value;
const rules = { slotMinutes: 30, leadMinutes: 30, maxDaysAhead: 30 };
const early = { date: '2026-12-17', weekday: 4, minutes: 0 };

describe('servicios', () => {
  it('suma precio y duración', () => {
    expect(totals(['corte-degradado', 'cejas'], S)).toEqual({ price: 750, minutes: 50 });
  });
  it('un corte reemplaza a otro en vez de cobrarse dos veces', () => {
    const r = toggleService(['corte-clasico', 'cejas'], 'corte-barba', S);
    expect(r.selected).toEqual(['cejas', 'corte-barba']);
    expect(r.replaced.map((s) => s.id)).toEqual(['corte-clasico']);
  });
  it('vuelve a tocar para quitar', () => {
    expect(toggleService(['cejas'], 'cejas', S).selected).toEqual([]);
  });
  it('sugiere barba y cejas con un corte, y nada repetido con el combo', () => {
    expect(suggestions(['corte-clasico'], S).map((s) => s.id)).toEqual(['perfilado-barba', 'cejas']);
    expect(suggestions(['corte-barba'], S).map((s) => s.id)).toEqual(['cejas']);
    expect(suggestions(['experiencia-premium'], S)).toEqual([]);
  });
  it('avisa cuando un combo cuesta menos', () => {
    expect(cheaperCombo(['corte-degradado', 'perfilado-barba'], S)).toMatchObject({ service: { id: 'corte-barba' }, saves: 150 });
    expect(cheaperCombo(['corte-degradado', 'cejas'], S)).toBeNull();
    expect(cheaperCombo(['corte-barba'], S)).toBeNull();
  });
  it('formatea miles', () => expect(money(1000)).toBe('RD$1,000'));
});

describe('horas disponibles', () => {
  it('el servicio completo cabe antes del cierre', () => {
    const s = slotsFor('2026-12-18', 60, early, W, [], rules);
    expect(s[0]).toBe('08:30');
    expect(s.at(-1)).toBe('19:30');
  });
  it('domingo cierra temprano', () => {
    expect(slotsFor('2026-12-20', 40, early, W, [], rules).at(-1)).toBe('12:30');
  });
  it('hoy no ofrece horas pasadas ni inmediatas', () => {
    expect(slotsFor('2026-12-17', 30, { ...early, minutes: 16 * 60 + 5 }, W, [], rules)[0]).toBe('17:00');
    expect(slotsFor('2026-12-17', 30, { ...early, minutes: 20 * 60 }, W, [], rules)).toEqual([]);
  });
  it('bloquea fechas pasadas y demasiado lejanas', () => {
    expect(slotsFor('2026-12-16', 30, early, W, [], rules)).toEqual([]);
    expect(slotsFor('2027-01-17', 30, early, W, [], rules)).toEqual([]);
  });
  it('respeta feriados y horarios especiales', () => {
    const sp = [
      { date: '2026-12-25', label: 'Navidad', hours: null },
      { date: '2026-12-31', label: 'Fin de año', hours: { open: '08:30', close: '12:00' } },
    ];
    expect(slotsFor('2026-12-25', 30, early, W, sp, rules)).toEqual([]);
    expect(slotsFor('2026-12-31', 60, early, W, sp, rules).at(-1)).toBe('11:00');
  });
});

describe('mensaje de WhatsApp', () => {
  const base = {
    business: 'Pupilo Barber Shop', name: ' Miguel ', services: ['Corte degradado', 'Cejas'],
    barber: null, date: '2026-12-18', time: '16:30', price: 750,
  };
  it('usa los valores elegidos', () => {
    expect(bookingMessage(base)).toBe([
      'Hola, Pupilo Barber Shop. Me gustaría solicitar una cita.', '',
      'Nombre: Miguel', 'Servicio: Corte degradado + Cejas', 'Barbero: Cualquiera disponible',
      'Fecha: Viernes 18 de diciembre', 'Hora solicitada: 4:30 p. m.', 'Total estimado: RD$750', '',
      '¿Me pueden confirmar si tienen disponibilidad?', 'Muchas gracias.',
    ].join('\n'));
  });
  it('omite el barbero cuando no hay equipo y agrega referencia y comentario', () => {
    const m = bookingMessage({ ...base, barber: undefined, comments: 'Bajito & parejo', reference: { title: 'Mid fade', url: 'https://x.do/a.jpg' } });
    expect(m).not.toContain('Barbero');
    expect(m).toContain('Estilo de referencia: Mid fade https://x.do/a.jpg');
    expect(m).toContain('Comentario: Bajito & parejo');
  });
  it('codifica acentos, saltos y símbolos', () => {
    const msg = bookingMessage({ ...base, name: 'Ñoño & Co. #1 +50%' });
    const url = whatsappUrl('1 829-355-5784', msg);
    expect(url.startsWith('https://wa.me/18293555784?text=')).toBe(true);
    expect(new URL(url).searchParams.get('text')).toBe(msg);
    expect(url.split('?text=')[1]).not.toMatch(/[&#+\s]/);
  });
});

it('valida teléfonos dominicanos y extranjeros', () => {
  for (const ok of ['829-355-5784', '(809) 993-5177', '1 829 355 5784', '+34 612 345 678']) expect(isValidPhone(ok), ok).toBe(true);
  for (const bad of ['', '123', '829-355-578', '829355578411']) expect(isValidPhone(bad), bad).toBe(false);
});
