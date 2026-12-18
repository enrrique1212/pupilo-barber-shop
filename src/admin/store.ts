import type { WeekHours } from '../data/hours';
import type { Service } from '../data/services';

/** Contrato del panel. Lo cumplen la demostración (demo.ts) y Supabase (supabase.ts). */

export type Status = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type Method = 'efectivo' | 'transferencia' | 'tarjeta';
export type Role = 'owner' | 'barber';

export const statusLabel: Record<Status, string> = {
  pending: 'Pendiente', confirmed: 'Confirmada', completed: 'Completada', cancelled: 'Cancelada', no_show: 'No asistió',
};
/** Ocupan la agenda: no pueden solaparse. */
export const isActive = (s: Status) => s === 'pending' || s === 'confirmed' || s === 'completed';

export interface Booking {
  id: string;
  code: string;
  clientId: string;
  name: string;
  /** Solo dígitos, con código de país. */
  phone: string;
  barberId: string;
  /** Fecha y hora locales de la barbería: "AAAA-MM-DD" y "HH:MM". */
  date: string;
  time: string;
  minutes: number;
  services: { id: string; name: string; price: number }[];
  total: number;
  status: Status;
  comments: string;
  reference: string;
  source: 'web' | 'panel';
  /** Día en que se pidió. */
  requestedOn: string;
  /** Solo pagos registrados por el personal. */
  payment: { amount: number; method: Method; date: string } | null;
}
export interface BookingInput {
  id: string | null;
  name: string; phone: string; services: string[]; barberId: string;
  date: string; time: string; status: Status; comments: string;
}
export interface Client {
  id: string; name: string; phone: string; notes: string;
  visits: number; lastVisit: string | null; spent: number;
}
export type AdminService = Omit<Service, 'confirmed'> & { active: boolean; sort: number };
export interface AdminBarber {
  id: string; name: string; specialty: string; instagram: string; photoUrl: string; active: boolean; sort: number;
  /** null = sigue el horario de la barbería. */
  hours: WeekHours | null;
}
/** Bloqueo de agenda o descanso. barberId null = toda la barbería. */
export interface Block { id: string; barberId: string | null; date: string; from: string; to: string; reason: string }
export interface SpecialDayRow { date: string; label: string; open: string | null; close: string | null }
export interface PromotionRow { id: string; title: string; detail: string; from: string; to: string; published: boolean }
export interface GalleryRow {
  id: string; title: string; category: string; url: string; alt: string; serviceId: string;
  authentic: boolean; published: boolean;
}

export interface Store {
  mode: 'demo' | 'supabase';
  session(): Promise<{ email: string; role: Role } | null>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;

  bookings(from: string, to: string): Promise<Booking[]>;
  saveBooking(b: BookingInput): Promise<void>;
  setStatus(id: string, status: Status): Promise<void>;
  complete(id: string, amount: number, method: Method): Promise<void>;
  blocks(from: string, to: string): Promise<Block[]>;
  addBlock(b: Omit<Block, 'id'>): Promise<void>;
  removeBlock(id: string): Promise<void>;

  clients(): Promise<Client[]>;
  clientBookings(id: string): Promise<Booking[]>;
  saveNotes(id: string, notes: string): Promise<void>;
  removeClient(id: string): Promise<void>;

  services(): Promise<AdminService[]>;
  saveService(s: AdminService): Promise<void>;
  barbers(): Promise<AdminBarber[]>;
  saveBarber(b: AdminBarber, photo: File | null): Promise<void>;

  hours(): Promise<WeekHours>;
  saveHours(h: WeekHours): Promise<void>;
  specialDays(): Promise<SpecialDayRow[]>;
  saveSpecialDay(d: SpecialDayRow): Promise<void>;
  removeSpecialDay(date: string): Promise<void>;
  promotions(): Promise<PromotionRow[]>;
  savePromotion(p: PromotionRow): Promise<void>;
  removePromotion(id: string): Promise<void>;
  gallery(): Promise<GalleryRow[]>;
  savePhoto(g: GalleryRow, file: File | null): Promise<void>;
  removePhoto(id: string): Promise<void>;
}

const messages: Record<string, string> = {
  hora_no_disponible: 'Ese barbero ya tiene una cita a esa hora.',
  telefono_invalido: 'Revisa el teléfono: deben ser 10 dígitos.',
  servicio_invalido: 'Elige al menos un servicio.',
  no_autorizado: 'Tu cuenta no tiene permiso para esto.',
  cita_no_encontrada: 'Esa cita ya no existe. Recarga la agenda.',
  'Invalid login credentials': 'El correo o la contraseña no coinciden.',
};
export const explain = (e: unknown) => {
  const m = (e as Error)?.message ?? '';
  return messages[m] ?? (/row-level security|permission denied/.test(m) ? messages.no_autorizado : 'No se pudo guardar. Revisa la conexión e intenta de nuevo.');
};

export const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** 18095550101 → 809-555-0101 */
export const phoneText = (p: string) => (/^1\d{10}$/.test(p) ? `${p.slice(1, 4)}-${p.slice(4, 7)}-${p.slice(7)}` : `+${p}`);
