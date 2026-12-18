import { DEMO } from '../config/features';
import { published } from './publicado';

export type Style =
  | 'low-fade' | 'mid-fade' | 'high-fade' | 'taper-fade' | 'clasicos' | 'barbas' | 'disenos';

export const styleLabels: Record<Style, string> = {
  'low-fade': 'Low Fade',
  'mid-fade': 'Mid Fade',
  'high-fade': 'High Fade',
  'taper-fade': 'Taper Fade',
  clasicos: 'Cortes clásicos',
  barbas: 'Barbas',
  disenos: 'Diseños',
};

export interface GalleryItem {
  id: string;
  title: string;
  styles: Style[];
  /** Archivo en src/assets/fotos, sin extensión. */
  image: string;
  alt: string;
  /** Servicio que se preselecciona con "Quiero este corte". */
  serviceId: string;
  /** 'propia' = trabajo real de Pupilo. 'stock' = referencia, solo en demostración. */
  source: 'propia' | 'stock';
  credit?: { author: string; url: string };
  size?: 'alta' | 'ancha' | 'normal';
}

const u = (author: string, id: string) => ({ author, url: `https://unsplash.com/photos/${id}` });

const own = published?.gallery ?? [];

export const allGallery: GalleryItem[] = own.length ? own : [
  {
    id: 'mid-fade-navaja', title: 'Mid fade a navaja', styles: ['mid-fade'], image: 'ref-navaja', size: 'alta',
    alt: 'Degradado medio terminado con navaja, visto de perfil, con barba conectada.',
    serviceId: 'corte-degradado', source: 'stock', credit: u('Agustin Fernandez', '1Pmp9uxK8X8'),
  },
  {
    id: 'taper-rizado', title: 'Taper con rizos', styles: ['taper-fade'], image: 'ref-taper-rizado', size: 'ancha',
    alt: 'Cabello rizado arriba con taper en la nuca y las patillas.',
    serviceId: 'corte-degradado', source: 'stock', credit: u('Langanis Studio', 'HR7nwBGqc84'),
  },
  {
    id: 'barba-completa', title: 'Barba completa', styles: ['barbas', 'clasicos'], image: 'ref-barba-llena', size: 'alta',
    alt: 'Hombre con barba llena de líneas definidas y peinado hacia atrás.',
    serviceId: 'corte-barba', source: 'stock', credit: u('Ahmad Ebadi', 'zAsMbiVW5-M'),
  },
  {
    id: 'high-fade-corto', title: 'High fade corto', styles: ['high-fade'], image: 'ref-high-fade', size: 'normal',
    alt: 'Degradado alto con el cabello muy corto arriba, de perfil.',
    serviceId: 'corte-degradado', source: 'stock', credit: u('Mitchell Orr', 'xO8OpsasyZA'),
  },
  {
    id: 'diseno-linea', title: 'Diseño en línea', styles: ['disenos', 'mid-fade'], image: 'ref-diseno', size: 'normal',
    alt: 'Degradado con dos líneas curvas marcadas sobre la sien.',
    serviceId: 'corte-degradado', source: 'stock', credit: u('Amritpal Singh', 'wE-GAKR9WaY'),
  },
  {
    id: 'ondas-low-fade', title: 'Ondas con low fade', styles: ['low-fade', 'barbas'], image: 'ref-ondas', size: 'normal',
    alt: 'Ondas marcadas con degradado bajo y barba perfilada, de perfil.',
    serviceId: 'corte-barba', source: 'stock', credit: u('Kingsley Osei-Abrah', '9KmzY22Tz-4'),
  },
  {
    id: 'clasico-lado', title: 'Clásico peinado', styles: ['clasicos'], image: 'ref-clasico', size: 'alta',
    alt: 'Corte clásico con volumen arriba y lados cortos.',
    serviceId: 'corte-clasico', source: 'stock', credit: u('Hannah Skelly', 'g5A9gO59ERU'),
  },
  {
    id: 'skin-fade-nuca', title: 'Skin fade', styles: ['high-fade'], image: 'ref-skin-fade', size: 'alta',
    alt: 'Degradado a piel visto desde atrás.',
    serviceId: 'corte-degradado', source: 'stock', credit: u('José Pinto', 'yG0Z9OwXWks'),
  },
  {
    id: 'barba-tijera', title: 'Barba a tijera', styles: ['barbas'], image: 'ref-barba-tijera', size: 'normal',
    alt: 'Barbero recortando el contorno de una barba con tijera.',
    serviceId: 'perfilado-barba', source: 'stock', credit: u('Mr Shave', '4k60yfGy7fU'),
  },
];

export const gallery = allGallery.filter((g) => DEMO || g.source === 'propia');
export const galleryIsReference = gallery.some((g) => g.source === 'stock');

/** Otras fotos de stock que usa la demostración (servicios). Para los créditos. */
export const stockCredits = [
  u('Agustin Fernandez', '6AhYcZMcKZI'),
  u('William Argueta', '1Wxm71sR51s'),
  ...allGallery.flatMap((g) => (g.credit ? [g.credit] : [])),
];
