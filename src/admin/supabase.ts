import { createClient } from '@supabase/supabase-js';
import type { DayHours, WeekHours } from '../data/hours';
import { addDays, localNow, toHHMM } from '../lib/time';
import type { Booking, Client, Role, Store } from './store';

/**
 * Panel conectado a Supabase. Usa solo la clave pública: lo que cada cuenta puede ver
 * o cambiar lo deciden las políticas de la base de datos, no este archivo.
 */
const db = createClient(import.meta.env.PUBLIC_SUPABASE_URL!, import.meta.env.PUBLIC_SUPABASE_ANON_KEY!);

async function ok<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
}
const done = async (q: PromiseLike<{ error: { message: string } | null }>) => {
  const { error } = await q;
  if (error) throw new Error(error.message);
};

// La República Dominicana usa UTC-4 todo el año.
const instant = (date: string, time: string) => `${date}T${time}:00-04:00`;
const local = (iso: string) => {
  const n = localNow(new Date(iso));
  return { date: n.date, time: toHHMM(n.minutes) };
};
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);
const day = (r: { opens: string | null; closes: string | null } | undefined): DayHours =>
  (r?.opens && r.closes ? { open: hhmm(r.opens)!, close: hhmm(r.closes)! } : null);
const week = (rows: any[]) => Array.from({ length: 7 }, (_, i) => day(rows.find((r) => r.weekday === i))) as WeekHours;

const SELECT = '*, clients(phone), booking_services(service_id, name, price), payments(amount, method, paid_at)';
function toBooking(r: any): Booking {
  const p = Array.isArray(r.payments) ? r.payments[0] : r.payments;
  return {
    id: r.id, code: r.code, clientId: r.client_id, name: r.customer_name, phone: r.clients?.phone ?? '', barberId: r.barber_id,
    ...local(r.starts_at), minutes: Math.round((+new Date(r.ends_at) - +new Date(r.starts_at)) / 60000),
    services: r.booking_services.map((s: any) => ({ id: s.service_id, name: s.name, price: s.price })),
    total: r.total, status: r.status, comments: r.comments, reference: r.reference, source: r.source,
    requestedOn: local(r.created_at).date,
    payment: p ? { amount: p.amount, method: p.method, date: local(p.paid_at).date } : null,
  };
}
/** Supabase entrega máximo 1000 filas por consulta. */
async function pages<T>(run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const all: T[] = [];
  for (let i = 0; ; i += 1000) {
    const part = await ok(run(i, i + 999));
    all.push(...part);
    if (part.length < 1000) return all;
  }
}

async function upload(file: File) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
  if (!ext) throw new Error('formato');
  const name = `${crypto.randomUUID()}.${ext}`;
  await done(db.storage.from('fotos').upload(name, file, { contentType: file.type }));
  return db.storage.from('fotos').getPublicUrl(name).data.publicUrl;
}

export const supabaseStore: Store = {
  mode: 'supabase',
  async session() {
    const { data } = await db.auth.getSession();
    if (!data.session) return null;
    const rows = await ok(db.from('staff_users').select('role').eq('user_id', data.session.user.id));
    if (!rows.length) {
      await db.auth.signOut();
      throw new Error('no_autorizado');
    }
    return { email: data.session.user.email ?? '', role: rows[0].role as Role };
  },
  signIn: (email, password) => done(db.auth.signInWithPassword({ email, password })),
  signOut: () => done(db.auth.signOut()),
  resetPassword: (email) => done(db.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] })),

  bookings: async (from, to) => (await pages((a, b) => db.from('bookings').select(SELECT)
    .gte('starts_at', instant(from, '00:00')).lt('starts_at', instant(addDays(to, 1), '00:00')).order('starts_at').order('id').range(a, b))).map(toBooking),
  saveBooking: (i) => done(db.rpc('save_booking', {
    p_id: i.id, p_name: i.name, p_phone: i.phone, p_services: i.services, p_barber: i.barberId,
    p_date: i.date, p_time: i.time, p_status: i.status, p_comments: i.comments,
  })),
  async setStatus(id, status) {
    const { error } = await db.from('bookings').update({ status }).eq('id', id);
    if (error) throw new Error(error.code === '23P01' ? 'hora_no_disponible' : error.message);
  },
  complete: (id, amount, method) => done(db.rpc('complete_booking', { p_id: id, p_amount: amount, p_method: method })),
  blocks: async (from, to) => (await ok(db.from('time_off').select('*').lt('starts_at', instant(addDays(to, 1), '00:00')).gt('ends_at', instant(from, '00:00'))))
    .map((r) => ({ id: r.id, barberId: r.barber_id, date: local(r.starts_at).date, from: local(r.starts_at).time, to: local(r.ends_at).time, reason: r.reason })),
  addBlock: (b) => done(db.from('time_off').insert({ barber_id: b.barberId, starts_at: instant(b.date, b.from), ends_at: instant(b.date, b.to), reason: b.reason })),
  removeBlock: (id) => done(db.from('time_off').delete().eq('id', id)),

  clients: async () => (await pages((a, b) => db.from('client_summary').select('*').order('name').order('id').range(a, b)))
    .map((c: any): Client => ({ id: c.id, name: c.name, phone: c.phone, notes: c.notes, visits: c.visits, spent: c.spent, lastVisit: c.last_visit ? local(c.last_visit).date : null })),
  clientBookings: async (id) => (await ok(db.from('bookings').select(SELECT).eq('client_id', id).order('starts_at', { ascending: false }).limit(50))).map(toBooking),
  saveNotes: (id, notes) => done(db.from('clients').update({ notes }).eq('id', id)),
  removeClient: (id) => done(db.from('clients').delete().eq('id', id)),

  services: async () => (await ok(db.from('services').select('*').order('sort'))) as any,
  saveService: (s) => done(db.from('services').upsert(s)),
  barbers: async () => {
    const [list, hours] = await Promise.all([ok(db.from('barbers').select('*').order('sort')), ok(db.from('barber_hours').select('*'))]);
    return list.map((b) => {
      const mine = hours.filter((h) => h.barber_id === b.id);
      return { id: b.id, name: b.name, specialty: b.specialty, instagram: b.instagram ?? '', photoUrl: b.photo_url ?? '', active: b.active, sort: b.sort, hours: mine.length ? week(mine) : null };
    });
  },
  async saveBarber({ hours, photoUrl, ...b }, photo) {
    await done(db.from('barbers').upsert({ ...b, photo_url: photo ? await upload(photo) : photoUrl || null }));
    if (hours) await done(db.from('barber_hours').upsert(hours.map((h, i) => ({ barber_id: b.id, weekday: i, opens: h?.open ?? null, closes: h?.close ?? null }))));
    else await done(db.from('barber_hours').delete().eq('barber_id', b.id));
  },

  hours: async () => week(await ok(db.from('business_hours').select('*'))),
  saveHours: (h) => done(db.from('business_hours').upsert(h.map((d, i) => ({ weekday: i, opens: d?.open ?? null, closes: d?.close ?? null })))),
  specialDays: async () => (await ok(db.from('special_days').select('*').order('day'))).map((d) => ({ date: d.day, label: d.label, open: hhmm(d.opens), close: hhmm(d.closes) })),
  saveSpecialDay: (d) => done(db.from('special_days').upsert({ day: d.date, label: d.label, opens: d.open, closes: d.close })),
  removeSpecialDay: (date) => done(db.from('special_days').delete().eq('day', date)),
  promotions: async () => (await ok(db.from('promotions').select('*').order('starts_on'))).map((p) => ({ id: p.id, title: p.title, detail: p.detail, from: p.starts_on ?? '', to: p.ends_on ?? '', published: p.published })),
  savePromotion: (p) => done(db.from('promotions').upsert({ ...(p.id ? { id: p.id } : {}), title: p.title, detail: p.detail, starts_on: p.from || null, ends_on: p.to || null, published: p.published })),
  removePromotion: (id) => done(db.from('promotions').delete().eq('id', id)),

  gallery: async () => (await ok(db.from('gallery_items').select('*').order('sort'))).map((g) => ({
    id: g.id, title: g.title, category: g.category, url: g.image_url, alt: g.alt, serviceId: g.service_id ?? '', authentic: g.authentic, published: g.published,
  })),
  async savePhoto(g, file) {
    const url = file ? await upload(file) : g.url;
    await done(db.from('gallery_items').upsert({
      ...(g.id ? { id: g.id } : {}), title: g.title, category: g.category, image_url: url, alt: g.alt,
      service_id: g.serviceId || null, authentic: g.authentic, published: g.published,
    }));
  },
  async removePhoto(id) {
    const [g] = await ok(db.from('gallery_items').select('image_url').eq('id', id));
    await done(db.from('gallery_items').delete().eq('id', id));
    const file = g?.image_url.split('/fotos/')[1];
    if (file) await db.storage.from('fotos').remove([file]);
  },
};
