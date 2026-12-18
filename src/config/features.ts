/** Interruptores de la página. Cambia true/false y vuelve a compilar. */
const env = import.meta.env;

/** Demostración mientras no se diga expresamente lo contrario. */
export const DEMO = env.PUBLIC_DEMO_MODE !== 'false';

/** Solo lo usan las pruebas automáticas para mostrar secciones sin datos reales. */
export const FIXTURES = env.PUBLIC_FIXTURES === '1';

export const supabaseConfigured = Boolean(env.PUBLIC_SUPABASE_URL && env.PUBLIC_SUPABASE_ANON_KEY);

export const features = {
  /** Solicitud de citas por WhatsApp (versión estándar). */
  whatsappBooking: true,
  /** Reservas con disponibilidad real (versión profesional; requiere Supabase). */
  backendBooking: supabaseConfigured && env.PUBLIC_BACKEND_BOOKING === 'true',
  /** Panel en /admin. Sin Supabase abre una demostración con datos ficticios. */
  admin: true,
  gallery: true,
  /** Se oculta sola si no hay barberos confirmados. */
  team: true,
  reviews: true,
  /** Se oculta sola si no hay pares de fotos reales. */
  beforeAfter: true,
  /** Comparador "luces apagadas / encendidas" con la foto del local. */
  lightReveal: true,
  instagram: true,
  /** Se oculta sola si no hay promociones vigentes. */
  promotions: true,
  /** Requiere PUBLIC_GA4_ID. Pide consentimiento antes de cargar nada. */
  analytics: Boolean(env.PUBLIC_GA4_ID),
};
