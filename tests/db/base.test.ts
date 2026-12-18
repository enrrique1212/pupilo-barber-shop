import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** Las migraciones reales, en un Postgres local. Se imitan solo las piezas que Supabase ya trae. */
const OWNER = '00000000-0000-0000-0000-000000000001';
const BARBER = '00000000-0000-0000-0000-000000000002';
const STRANGER = '00000000-0000-0000-0000-000000000003';
let db: PGlite;
let DAY = '';
let SUNDAY = '';

const as = async (role: 'anon' | 'authenticated', user?: string, headers?: object) => {
  await db.exec(`reset role; select set_config('test.uid', '${user ?? ''}', false);
    select set_config('request.headers', '${headers ? JSON.stringify(headers) : ''}', false); set role ${role}`);
};
const admin = () => db.exec('reset role');
const rows = async <T = any>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const slots = async (date: string, services = ['corte-clasico'], barber: string | null = null) =>
  (await rows<{ s: string[] }>('select public.get_available_slots($1, $2, $3) s', [date, services, barber]))[0].s;
const book = async (o: Record<string, unknown> = {}) => {
  const v = { name: 'Cliente Prueba', phone: '8095550101', services: ['corte-clasico'], barber: null, date: DAY, time: '10:00', comments: '', website: '', ...o };
  return (await rows<{ r: { code: string } }>("select public.request_booking($1,$2,$3,$4,$5,$6,$7,'',$8) r",
    [v.name, v.phone, v.services, v.barber, v.date, v.time, v.comments, v.website]))[0].r;
};
const fails = async (p: () => Promise<unknown>, msg: RegExp) => {
  await db.exec('savepoint x');
  await expect(p()).rejects.toThrow(msg);
  await db.exec('rollback to savepoint x');
};

beforeAll(async () => {
  db = new PGlite({ extensions: { btree_gist } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid, bucket_id text); alter table storage.objects enable row level security;`);
  for (const f of ['migrations/0001_esquema', 'migrations/0002_reservas', 'migrations/0003_fotos', 'seed']) {
    await db.exec(readFileSync(`supabase/${f}.sql`, 'utf8'));
  }
  await db.exec(`set search_path = public, extensions;
    insert into auth.users values ('${OWNER}'), ('${BARBER}'), ('${STRANGER}');
    insert into staff_users values ('${OWNER}', 'owner'), ('${BARBER}', 'barber');
    insert into barbers (id, name) values ('uno', 'Barbero Uno'), ('dos', 'Barbero Dos');`);
  const [d] = await rows<{ d: string; s: string }>(`with x as (select (now() at time zone 'America/Santo_Domingo')::date t)
    select (t + ((8 - extract(dow from t)::int) % 7) + 7)::text d, (t + ((7 - extract(dow from t)::int) % 7) + 7)::text s from x`);
  DAY = d.d;
  SUNDAY = d.s;
}, 60000);
beforeEach(async () => { await db.exec('reset role; begin'); });
afterEach(async () => { await db.exec('rollback; reset role'); });

describe('disponibilidad', () => {
  it('respeta el horario, la duración y los días cerrados', async () => {
    await as('anon');
    const s = await slots(DAY);
    expect(s[0]).toBe('08:30');
    expect(s.at(-1)).toBe('20:00');
    expect((await slots(SUNDAY, ['experiencia-premium'])).at(-1)).toBe('12:30');
    await admin();
    await db.query("insert into special_days values ($1, 'Feriado', null, null)", [DAY]);
    await as('anon');
    expect(await slots(DAY)).toEqual([]);
  });

  it('no ofrece fechas pasadas ni demasiado lejanas', async () => {
    await as('anon');
    expect(await slots('2020-01-06')).toEqual([]);
    expect(await slots('2099-01-05')).toEqual([]);
  });

  it('quita la hora solo cuando no queda ningún barbero', async () => {
    await as('anon');
    await book({ barber: 'uno' });
    expect(await slots(DAY)).toContain('10:00');
    expect(await slots(DAY, ['corte-clasico'], 'uno')).not.toContain('10:00');
    await book({ barber: 'dos', phone: '8095550102' });
    expect(await slots(DAY)).not.toContain('10:00');
  });

  it('considera descansos, bloqueos y horario propio', async () => {
    await db.query(`insert into time_off (barber_id, starts_at, ends_at)
      values (null, ($1::date + time '12:00') at time zone 'America/Santo_Domingo', ($1::date + time '13:00') at time zone 'America/Santo_Domingo')`, [DAY]);
    await db.exec("insert into barber_hours values ('uno', 1, '14:00', '18:00')");
    await as('anon');
    const all = await slots(DAY);
    expect(all).not.toContain('12:00');
    expect(all).not.toContain('12:30');
    expect(all).toContain('13:00');
    const uno = await slots(DAY, ['corte-clasico'], 'uno');
    expect([uno[0], uno.at(-1)]).toEqual(['14:00', '17:30']);
  });
});

describe('solicitud pública', () => {
  it('registra la cita como pendiente con el precio del servidor', async () => {
    await as('anon');
    const r = await book({ services: ['corte-degradado', 'cejas'], name: '  Ana Prueba ' });
    expect(r.code).toMatch(/^P-[A-Z2-9]{6}$/);
    await admin();
    const [b] = await rows('select * from bookings');
    expect(b).toMatchObject({ status: 'pending', total: 750, customer_name: 'Ana Prueba', source: 'web' });
    expect((await rows('select * from booking_services')).length).toBe(2);
  });

  it('reparte "cualquiera" entre barberos y no permite doble reserva', async () => {
    await as('anon');
    await book();
    await book({ phone: '8095550102' });
    await fails(() => book({ phone: '8095550103' }), /hora_no_disponible/);
    await admin();
    expect((await rows('select distinct barber_id from bookings')).length).toBe(2);
  });

  it('detecta solapes parciales', async () => {
    await as('anon');
    await book({ barber: 'uno', services: ['experiencia-premium'] });
    await fails(() => book({ barber: 'uno', time: '10:30', phone: '8095550102' }), /hora_no_disponible/);
    await book({ barber: 'uno', time: '11:00', phone: '8095550102' });
  });

  it('la tabla impide el solape aunque alguien se salte la función', async () => {
    await as('anon');
    await book({ barber: 'uno' });
    await admin();
    await fails(() => db.exec(`insert into bookings (code, client_id, customer_name, barber_id, starts_at, ends_at, total)
      select 'X', client_id, customer_name, barber_id, starts_at + interval '10 min', ends_at, 0 from bookings`), /bookings_sin_solape/);
  });

  it('rechaza datos inválidos, robots, horas inventadas y servicios inactivos', async () => {
    await db.exec("update services set active = false where id = 'cejas'");
    await as('anon');
    await fails(() => book({ name: 'A' }), /nombre_invalido/);
    await fails(() => book({ phone: '123' }), /telefono_invalido/);
    await fails(() => book({ website: 'http://spam' }), /solicitud_rechazada/);
    await fails(() => book({ time: '10:07' }), /hora_no_disponible/);
    await fails(() => book({ time: '23:00' }), /hora_no_disponible/);
    await fails(() => book({ services: ['cejas'] }), /servicio_invalido/);
    await fails(() => book({ services: [] }), /servicio_invalido/);
    await fails(() => book({ services: ['corte-clasico', 'corte-clasico'] }), /servicio_invalido/);
  });

  it('limita solicitudes por teléfono aunque se escriba distinto', async () => {
    await as('anon');
    await book({ time: '09:00' });
    await book({ time: '11:00', phone: '+1 (809) 555-0101' });
    await fails(() => book({ time: '13:00', phone: '809-555-0101' }), /demasiadas_solicitudes/);
  });

  it('limita por conexión y no guarda la IP', async () => {
    await as('anon', undefined, { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' });
    for (let i = 0; i < 5; i++) await book({ phone: `809555020${i}`, time: `1${i}:00` });
    await fails(() => book({ phone: '8095550209', time: '16:00' }), /demasiadas_solicitudes/);
    await admin();
    expect(JSON.stringify(await rows('select ip_hash from booking_log'))).not.toContain('203.0.113.9');
  });

  it('no deja que un desconocido cambie el nombre de un cliente', async () => {
    await as('anon');
    await book();
    await book({ name: 'Otra Persona', time: '12:00' });
    await admin();
    expect(await rows('select name from clients')).toEqual([{ name: 'Cliente Prueba' }]);
  });
});

describe('permisos', () => {
  it('el público no lee ni escribe datos privados', async () => {
    await as('anon');
    await book();
    for (const t of ['clients', 'bookings', 'booking_services', 'payments', 'booking_log', 'staff_users', 'time_off', 'settings', 'client_summary']) {
      await fails(() => rows(`select * from public.${t}`), /permission denied/);
    }
    await fails(() => db.exec("insert into public.bookings (code) values ('x')"), /permission denied/);
    await fails(() => db.exec('update public.services set price = 1'), /permission denied/);
    await fails(() => rows(`select public.save_booking(null,'Ana','8095550101','{cejas}','uno','${DAY}','10:00')`), /permission denied/);
    await fails(() => rows(`select public.free_barbers('${DAY}','10:00',30,null)`), /permission denied/);
    expect((await rows('select * from public.services')).length).toBe(7);
  });

  it('una cuenta que no es del personal no ve nada', async () => {
    await as('anon');
    await book();
    await as('authenticated', STRANGER);
    for (const t of ['clients', 'bookings', 'payments', 'staff_users', 'client_summary', 'services']) {
      expect(await rows(`select * from public.${t}`)).toEqual([]);
    }
    await fails(() => rows(`select public.save_booking(null,'Ana','8095550101','{cejas}','uno','${DAY}','10:00')`), /no_autorizado/);
    await fails(() => db.exec(`insert into public.staff_users values ('${STRANGER}', 'owner')`), /permission denied/);
  });

  it('un barbero maneja citas pero no ve ingresos ni cambia precios', async () => {
    await as('anon');
    await book();
    await as('authenticated', BARBER);
    const [b] = await rows('select id from public.bookings');
    await rows('select public.complete_booking($1, 500, $2)', [b.id, 'efectivo']);
    expect(await rows('select * from public.payments')).toEqual([]);
    expect((await rows('update public.services set price = 1 returning id')).length).toBe(0);
    await as('authenticated', OWNER);
    expect(await rows('select amount from public.payments')).toEqual([{ amount: 500 }]);
    expect(await rows('select visits, spent from public.client_summary')).toEqual([{ visits: 1, spent: 500 }]);
    expect((await rows('update public.services set price = 1 returning id')).length).toBe(7);
  });
});

describe('panel', () => {
  it('crea, reprograma y libera la hora al cancelar', async () => {
    await as('authenticated', OWNER);
    const save = (id: string | null, time: string) => rows<{ id: string }>(
      "select public.save_booking($1,'Ana Prueba','8095550101','{corte-clasico}','uno',$2,$3) id", [id, DAY, time]);
    const [{ id }] = await save(null, '10:00');
    await fails(() => save(null, '10:15'), /hora_no_disponible/);
    await save(id, '15:00');
    await save(null, '10:15');
    await db.query("update public.bookings set status = 'cancelled' where id = $1", [id]);
    await save(null, '15:00');
    expect((await rows('select * from public.bookings')).length).toBe(3);
  });

  it('no publica una foto sin declarar que es propia', async () => {
    await as('authenticated', OWNER);
    await fails(() => db.exec("insert into public.gallery_items (title, category, image_url, published) values ('Foto', 'barbas', 'x', true)"), /galeria_propia/);
  });
});
