import { DEMO, FIXTURES } from '../config/features';

/** Solo reseñas públicas y verificables, copiadas tal cual, con su enlace. */
export interface Review { author: string; rating: 1 | 2 | 3 | 4 | 5; text: string; date: string; source: string; url: string }

const real: Review[] = [];
const test: Review[] = [1, 2, 3].map((n) => ({
  author: `Cliente de prueba ${n}`, rating: 5, text: `Texto de prueba ${n} para revisar el carrusel.`,
  date: '2026-12-01', source: 'Prueba', url: 'https://example.com',
}));

export const reviews = DEMO && FIXTURES ? test : real;

/** Calificación global tal como aparece en Google. null = no se muestra. */
export const ratingSummary = null as { average: number; count: number; url: string } | null;
