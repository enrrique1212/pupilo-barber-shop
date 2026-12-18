import { DEMO, FIXTURES } from '../config/features';
import { published } from './publicado';

export interface Barber {
  id: string;
  name: string;
  specialty: string;
  /** Archivo en src/assets/fotos, sin extensión. */
  photo: string;
  instagram?: string;
  /** ids de src/data/gallery.ts con sus trabajos. */
  work?: string[];
  confirmed: boolean;
}

/**
 * Agrega aquí solo a personas confirmadas por el propietario y que acepten aparecer.
 * Con la lista vacía, la sección "Equipo" y el paso "Barbero" no se muestran.
 *
 *   {
 *     id: 'nombre', name: 'Nombre', specialty: 'Degradados y diseños',
 *     photo: 'barbero-nombre', instagram: 'usuario', confirmed: true,
 *   },
 */
const team: Barber[] = [];

const testTeam: Barber[] = [
  { id: 'prueba-a', name: 'Barbero A (prueba)', specialty: 'Degradados', photo: 'local-estaciones', work: ['mid-fade-navaja'], confirmed: true },
  { id: 'prueba-b', name: 'Barbero B (prueba)', specialty: 'Barbas', photo: 'local-silla', instagram: 'pupilo_barber_shop', confirmed: true },
];

// Un barbero sin confirmar no aparece ni siquiera en la demostración.
export const barbers = (DEMO && FIXTURES ? testTeam : published?.barbers ?? team).filter((b) => b.confirmed);
