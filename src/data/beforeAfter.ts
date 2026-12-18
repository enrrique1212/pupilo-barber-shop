import { DEMO, FIXTURES } from '../config/features';

/**
 * Solo pares de la MISMA transformación real, con permiso del cliente.
 * Con la lista vacía la sección no se muestra.
 *   { id: 'juan', title: 'Degradado medio', before: 'antes-01', after: 'despues-01', alt: '…' }
 */
export interface Transformation { id: string; title: string; before: string; after: string; alt: string }

const real: Transformation[] = [];
const test: Transformation[] = [
  { id: 'prueba', title: 'Par de prueba', before: 'ref-linea-maquina', after: 'ref-maquina', alt: 'Par de fotos de prueba' },
];
export const transformations = DEMO && FIXTURES ? test : real;
