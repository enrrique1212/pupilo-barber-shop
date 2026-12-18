import type { Barber } from './barbers';
import type { GalleryItem } from './gallery';
import type { SpecialDay, WeekHours } from './hours';
import type { Promotion } from './promotions';
import type { Service } from './services';

export interface Published {
  services: Service[]; barbers: Barber[]; hours: WeekHours | null;
  specialDays: SpecialDay[]; promotions: Promotion[]; gallery: GalleryItem[];
}
/**
 * Versión profesional: "npm run sincronizar" crea publicado.json con lo publicado en el panel.
 * Si ese archivo existe, manda sobre los datos escritos a mano en esta carpeta.
 */
const files = import.meta.glob<Published>('./publicado.json', { eager: true, import: 'default' });
export const published: Published | null = Object.values(files)[0] ?? null;
