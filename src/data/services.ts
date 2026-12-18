import { DEMO } from '../config/features';
import { published } from './publicado';

export type ServiceCategory = 'cortes' | 'barba' | 'combinaciones' | 'adicionales';
/** Qué trabajos cubre un servicio. Dos servicios que cubren lo mismo no se suman. */
export type ServicePart = 'corte' | 'barba' | 'cejas';

export interface Service {
  id: string;
  name: string;
  /** Pesos dominicanos, sin decimales. */
  price: number;
  minutes: number;
  description: string;
  category: ServiceCategory;
  covers: ServicePart[];
  /** Nombre del archivo en src/assets/fotos, sin extensión. */
  image: string;
  /** Servicios que se pueden sugerir junto a este. Nunca se agregan solos. */
  suggests?: string[];
  /** false = dato de ejemplo; no se publica en producción. */
  confirmed: boolean;
}

export const categories: { id: ServiceCategory; label: string }[] = [
  { id: 'cortes', label: 'Cortes' },
  { id: 'barba', label: 'Barba' },
  { id: 'combinaciones', label: 'Combinaciones' },
  { id: 'adicionales', label: 'Adicionales' },
];

/** TODOS ESTOS PRECIOS Y DURACIONES SON DE EJEMPLO hasta que el propietario los valide. */
export const allServices: Service[] = published?.services ?? [
  {
    id: 'corte-clasico', name: 'Corte clásico', price: 500, minutes: 30, category: 'cortes',
    description: 'A tijera o máquina, con contornos limpios.',
    covers: ['corte'], image: 'ref-clasico', suggests: ['perfilado-barba', 'cejas'], confirmed: false,
  },
  {
    id: 'corte-degradado', name: 'Corte degradado', price: 600, minutes: 40, category: 'cortes',
    description: 'Low, mid o high fade. Tú eliges la altura.',
    covers: ['corte'], image: 'ref-taper-maquina', suggests: ['perfilado-barba', 'cejas'], confirmed: false,
  },
  {
    id: 'corte-infantil', name: 'Corte infantil', price: 400, minutes: 30, category: 'cortes',
    description: 'Para los más pequeños, sin apuro.',
    covers: ['corte'], image: 'local-silla', confirmed: false,
  },
  {
    id: 'perfilado-barba', name: 'Perfilado de barba', price: 350, minutes: 20, category: 'barba',
    description: 'Líneas definidas y volumen parejo.',
    covers: ['barba'], image: 'ref-barba-tijera', suggests: ['cejas'], confirmed: false,
  },
  {
    id: 'corte-barba', name: 'Corte y barba', price: 800, minutes: 50, category: 'combinaciones',
    description: 'Todo listo en una sola cita.',
    covers: ['corte', 'barba'], image: 'ref-barba-llena', suggests: ['cejas'], confirmed: false,
  },
  {
    id: 'experiencia-premium', name: 'Experiencia premium', price: 1000, minutes: 60, category: 'combinaciones',
    description: 'Corte, barba y cejas, con una hora completa para ti.',
    covers: ['corte', 'barba', 'cejas'], image: 'ref-navaja', confirmed: false,
  },
  {
    id: 'cejas', name: 'Cejas', price: 150, minutes: 10, category: 'adicionales',
    description: 'Un retoque que cierra el corte.',
    covers: ['cejas'], image: 'ref-perfilado', confirmed: false,
  },
];

export const services = allServices.filter((s) => DEMO || s.confirmed);
export const servicesAreDemo = services.some((s) => !s.confirmed);
