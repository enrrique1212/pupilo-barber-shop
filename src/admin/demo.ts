import { weekHours, type WeekHours } from '../data/hours';
import { allServices } from '../data/services';
import { phoneDigits } from '../lib/booking';
import { addDays, hoursFor, localNow, toHHMM, toMinutes } from '../lib/time';
import {
  isActive, type AdminBarber, type AdminService, type Block, type Booking, type Client, type GalleryRow,
  type Method, type PromotionRow, type SpecialDayRow, type Status, type Store,
} from './store';

/**
 * DEMOSTRACIÓN: datos inventados que solo viven en este navegador.
 * Sirven para enseñar el panel; nunca se mezclan con la página ni con datos reales.
 */
const KEY = 'pupilo:panel-demo';

interface Data {
  created: string; seq: number;
  bookings: Booking[]; blocks: Block[]; clients: Pick<Client, 'id' | 'name' | 'phone' | 'notes'>[];
  services: AdminService[]; barbers: AdminBarber[]; hours: WeekHours;
  special: SpecialDayRow[]; promotions: PromotionRow[]; gallery: GalleryRow[];
}

// Azar con semilla: la demostración siempre luce igual.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seed(): Data {
  const r = random(20);
  const now = localNow();
  const hours = weekHours.value;
  const services: AdminService[] = allServices.map(({ confirmed: _, ...s }, i) => ({ ...s, active: true, sort: i }));
  const barbers: AdminBarber[] = ['Uno', 'Dos'].map((n, i) => ({
    id: `demo-${i + 1}`, name: `Barbero ${n}`, specialty: ['Degradados', 'Barbas'][i], instagram: '', photoUrl: '', active: true, sort: i, hours: null,
  }));
  const clients = Array.from({ length: 340 }, (_, i) => ({
    id: `c${i + 1}`, name: `Cliente ${String(i + 1).padStart(3, '0')}`, phone: `1809555${String(100 + i).padStart(4, '0')}`,
    notes: i === 2 ? 'Nota de ejemplo: prefiere low fade.' : '',
  }));
  const weights = [3, 7, 2, 2, 5, 2, 1];
  const pickService = () => {
    let n = r() * weights.reduce((a, b) => a + b, 0);
    return services[weights.findIndex((w) => (n -= w) < 0)] ?? services[0];
  };
  const bookings: Booking[] = [];
  let seq = 1;
  for (let i = -92; i <= 9; i++) {
    const date = addDays(now.date, i);
    const h = hoursFor(date, hours);
    if (!h) continue;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const fill = [0.5, 0.2, 0.24, 0.28, 0.36, 0.6, 0.66][dow] * (i > 0 ? Math.max(0.12, 0.7 - i * 0.09) : 1);
    for (const b of barbers) {
      for (let t = toMinutes(h.open); t < toMinutes(h.close) - 30;) {
        const peak = t >= 960 && t < 1140 ? 1.5 : t >= 780 && t < 900 ? 0.55 : 1;
        if (r() > fill * peak) { t += 30; continue; }
        const s = pickService();
        if (t + s.minutes > toMinutes(h.close)) break;
        // Los primeros clientes vuelven más: así hay recurrentes que mostrar.
        const c = clients[Math.floor(r() ** 1.7 * clients.length)];
        const past = i < 0 || (i === 0 && t + s.minutes < now.minutes);
        const x = r();
        const status: Status = past ? (x < 0.88 ? 'completed' : x < 0.95 ? 'cancelled' : 'no_show') : x < 0.3 ? 'pending' : x < 0.96 ? 'confirmed' : 'cancelled';
        bookings.push({
          id: `b${seq}`, code: `P-DEMO${String(seq).padStart(3, '0')}`, clientId: c.id, name: c.name, phone: c.phone, barberId: b.id,
          date, time: toHHMM(t), minutes: s.minutes, services: [{ id: s.id, name: s.name, price: s.price }], total: s.price,
          status, comments: '', reference: '', source: r() < 0.7 ? 'web' : 'panel', requestedOn: addDays(date, -Math.ceil(r() * 3)),
          payment: status === 'completed' && r() < 0.96
            ? { amount: s.price, method: (['efectivo', 'transferencia', 'tarjeta'] as Method[])[r() < 0.6 ? 0 : r() < 0.7 ? 1 : 2], date } : null,
        });
        seq++;
        t += Math.ceil(s.minutes / 30) * 30;
      }
    }
  }
  return {
    created: now.date, seq, bookings, clients, services, barbers, hours, blocks: [], special: [], gallery: [],
    promotions: [{ id: 'p1', title: 'Promoción de ejemplo', detail: 'Así se ve una promoción antes de publicarla.', from: now.date, to: addDays(now.date, 14), published: false }],
  };
}

let data: Data | null = null;
function load(): Data {
  if (data) return data;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Data | null;
    // Se renueva a la semana para que siempre haya citas alrededor de hoy.
    if (saved && saved.created > addDays(localNow().date, -7)) return (data = saved);
  } catch { /* navegación privada */ }
  return (data = seed());
}
const commit = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* sin espacio */ } };
export function resetDemo() {
  data = seed();
  commit();
}

const copy = <T,>(v: T): T => structuredClone(v);
const upsert = <T,>(list: T[], item: T, same: (x: T) => boolean) => {
  const i = list.findIndex(same);
  if (i < 0) list.push(item); else list[i] = item;
};
const clash = (b: Pick<Booking, 'id' | 'barberId' | 'date' | 'time' | 'minutes'>) => load().bookings.some((x) =>
  x.id !== b.id && x.barberId === b.barberId && x.date === b.date && isActive(x.status) &&
  toMinutes(x.time) < toMinutes(b.time) + b.minutes && toMinutes(b.time) < toMinutes(x.time) + x.minutes);
const edit = async (fn: (d: Data) => void) => { fn(load()); commit(); };
const find = (id: string) => {
  const b = load().bookings.find((x) => x.id === id);
  if (!b) throw new Error('cita_no_encontrada');
  return b;
};

/** En la demostración la foto se reduce y se queda en el navegador. */
async function shrink(file: File) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 480 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = bmp.width * k;
  c.height = bmp.height * k;
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

export const demoStore: Store = {
  mode: 'demo',
  session: async () => ({ email: 'demostracion', role: 'owner' }),
  signIn: async () => {}, signOut: async () => {}, resetPassword: async () => {},

  bookings: async (from, to) => copy(load().bookings.filter((b) => b.date >= from && b.date <= to)),
  saveBooking: (i) => edit((d) => {
    const list = d.services.filter((s) => i.services.includes(s.id));
    if (!list.length) throw new Error('servicio_invalido');
    const digits = phoneDigits(i.phone);
    const phone = digits.length === 10 ? `1${digits}` : digits;
    const old = d.bookings.find((b) => b.id === i.id);
    const b: Booking = {
      id: i.id ?? `b${d.seq}`, code: old?.code ?? `P-DEMO${String(d.seq).padStart(3, '0')}`, clientId: '', name: i.name.trim(), phone,
      barberId: i.barberId, date: i.date, time: i.time, minutes: list.reduce((n, s) => n + s.minutes, 0),
      services: list.map(({ id, name, price }) => ({ id, name, price })), total: list.reduce((n, s) => n + s.price, 0),
      status: i.status, comments: i.comments, reference: old?.reference ?? '', source: old?.source ?? 'panel',
      requestedOn: old?.requestedOn ?? localNow().date, payment: old?.payment ?? null,
    };
    if (isActive(b.status) && clash(b)) throw new Error('hora_no_disponible');
    let c = d.clients.find((x) => x.phone === phone);
    if (!c) d.clients.push((c = { id: `c${Date.now()}`, name: b.name, phone, notes: '' }));
    c.name = b.name;
    b.clientId = c.id;
    d.seq++;
    upsert(d.bookings, b, (x) => x.id === b.id);
  }),
  setStatus: (id, status) => edit(() => {
    const b = find(id);
    if (isActive(status) && !isActive(b.status) && clash(b)) throw new Error('hora_no_disponible');
    b.status = status;
  }),
  complete: (id, amount, method) => edit(() => {
    const b = find(id);
    b.status = 'completed';
    if (amount > 0) b.payment = { amount, method, date: localNow().date };
  }),
  blocks: async (from, to) => copy(load().blocks.filter((b) => b.date >= from && b.date <= to)),
  addBlock: (b) => edit((d) => { d.blocks.push({ ...b, id: `x${Date.now()}` }); }),
  removeBlock: (id) => edit((d) => { d.blocks = d.blocks.filter((b) => b.id !== id); }),

  clients: async () => {
    const d = load();
    return d.clients.map((c) => {
      const mine = d.bookings.filter((b) => b.clientId === c.id);
      const done = mine.filter((b) => b.status === 'completed');
      return {
        ...c, visits: done.length, lastVisit: done.map((b) => b.date).sort().at(-1) ?? null,
        spent: mine.reduce((n, b) => n + (b.payment?.amount ?? 0), 0),
      };
    });
  },
  clientBookings: async (id) => copy(load().bookings.filter((b) => b.clientId === id).sort((a, b) => b.date.localeCompare(a.date))),
  saveNotes: (id, notes) => edit((d) => { d.clients.find((c) => c.id === id)!.notes = notes; }),
  removeClient: (id) => edit((d) => {
    d.clients = d.clients.filter((c) => c.id !== id);
    d.bookings = d.bookings.filter((b) => b.clientId !== id);
  }),

  services: async () => copy(load().services),
  saveService: (s) => edit((d) => upsert(d.services, s, (x) => x.id === s.id)),
  barbers: async () => copy(load().barbers),
  saveBarber: async (b, photo) => {
    const photoUrl = photo ? await shrink(photo) : b.photoUrl;
    await edit((d) => upsert(d.barbers, { ...b, photoUrl }, (x) => x.id === b.id));
  },
  hours: async () => copy(load().hours),
  saveHours: (h) => edit((d) => { d.hours = h; }),
  specialDays: async () => copy(load().special).sort((a, b) => a.date.localeCompare(b.date)),
  saveSpecialDay: (s) => edit((d) => upsert(d.special, s, (x) => x.date === s.date)),
  removeSpecialDay: (date) => edit((d) => { d.special = d.special.filter((s) => s.date !== date); }),
  promotions: async () => copy(load().promotions),
  savePromotion: (p) => edit((d) => upsert(d.promotions, { ...p, id: p.id || `p${Date.now()}` }, (x) => x.id === p.id)),
  removePromotion: (id) => edit((d) => { d.promotions = d.promotions.filter((p) => p.id !== id); }),
  gallery: async () => copy(load().gallery),
  savePhoto: async (g, file) => {
    const url = file ? await shrink(file) : g.url;
    await edit((d) => upsert(d.gallery, { ...g, url, id: g.id || `g${Date.now()}` }, (x) => x.id === g.id));
  },
  removePhoto: (id) => edit((d) => { d.gallery = d.gallery.filter((g) => g.id !== id); }),
};
