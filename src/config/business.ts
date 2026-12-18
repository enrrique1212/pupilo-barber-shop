import { DEMO } from './features';

/**
 * INFORMACIÓN DEL NEGOCIO
 *
 * Cada dato lleva `confirmed`. En demostración se muestra todo; en producción
 * (PUBLIC_DEMO_MODE=false) solo aparece lo que tenga `confirmed: true`.
 * Cuando el propietario valide un dato, cámbialo a true.
 */
export interface Fact<T> {
  value: T;
  confirmed: boolean;
  /** De dónde salió el dato. No se muestra en la página. */
  source: string;
}

/** Devuelve el dato si se puede mostrar en el modo actual; si no, null. */
export const show = <T,>(fact: Fact<T>): T | null => (DEMO || fact.confirmed ? fact.value : null);

export interface Phone { display: string; e164: string; whatsapp: boolean }

export const business = {
  name: 'Pupilo Barber Shop',
  shortName: 'Pupilo',
  tagline: 'Precisión en cada detalle',
  description:
    'Cortes, barba y cuidado masculino con la atención que cada detalle merece.',
  locale: 'es-DO',
  timeZone: 'America/Santo_Domingo',
  currency: { code: 'DOP', symbol: 'RD$' },

  phones: [
    {
      value: { display: '829-355-5784', e164: '+18293555784', whatsapp: true },
      confirmed: true,
      source: 'Publicación de horario en Instagram (15-mar-2025) y ficha de Google Maps.',
    },
    {
      value: { display: '809-993-5177', e164: '+18099935177', whatsapp: true },
      confirmed: false,
      source: 'Solo aparece en la publicación de horario de Instagram (15-mar-2025).',
    },
  ] satisfies Fact<Phone>[] as Fact<Phone>[],

  /** Número que recibe las solicitudes de cita. Solo dígitos, con código de país. */
  whatsapp: {
    value: '18293555784',
    confirmed: true,
    source: 'Publicación de horario en Instagram, con ícono de WhatsApp.',
  } as Fact<string>,

  instagram: { handle: 'pupilo_barber_shop', url: 'https://www.instagram.com/pupilo_barber_shop/' },

  location: {
    value: {
      city: 'Cabrera',
      province: 'María Trinidad Sánchez',
      country: 'República Dominicana',
      countryCode: 'DO',
      postalCode: '33000',
      /** Calle y número: dejar vacío hasta que el propietario los confirme. */
      street: '',
      plusCode: 'J3VV+6JV',
      lat: 19.6431394,
      lng: -69.9059445,
    },
    confirmed: false,
    source:
      'Ficha de Google Maps enlazada desde el Instagram del negocio. La ficha se llama ' +
      '"0 TINTE BARBER SHOP", aunque tiene el mismo teléfono: confirmar con el propietario.',
  } as Fact<{
    city: string; province: string; country: string; countryCode: string; postalCode: string;
    street: string; plusCode: string; lat: number; lng: number;
  }>,

  maps: {
    value: 'https://maps.app.goo.gl/Q9HFDms3W9KUnyFt9',
    confirmed: false,
    source: 'Enlace del perfil de Instagram. Abre la ficha "0 TINTE BARBER SHOP".',
  } as Fact<string>,

  /** Enlace directo para dejar reseña (Google Business Profile → "Pedir reseñas"). */
  reviewUrl: null as Fact<string> | null,

  /** Firma opcional en el pie. null = no se muestra. Ej.: { label: 'Nombre', url: 'https://…' } */
  credit: null as { label: string; url: string } | null,

  booking: {
    /** Cada cuántos minutos se ofrece una hora. */
    slotMinutes: 30,
    /** Antelación mínima para pedir cita el mismo día. */
    leadMinutes: 30,
    /** Cuántos días hacia adelante se pueden pedir. */
    maxDaysAhead: 30,
  },
};

export const primaryPhone = show(business.phones[0]);
export const visiblePhones = business.phones.map(show).filter((p): p is Phone => p !== null);
export const whatsappNumber = show(business.whatsapp);
export const location = show(business.location);
export const mapsUrl = show(business.maps);

export const addressLine = location
  ? [location.street, location.city, location.province].filter(Boolean).join(', ')
  : null;
