-- Pupilo Barber Shop · esquema de la versión profesional.
-- Se ejecuta una sola vez en el SQL Editor de Supabase (o con "supabase db push").
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

-- ── Personal autorizado ─────────────────────────────────────
create table public.staff_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'barber' check (role in ('owner', 'barber')),
  created_at timestamptz not null default now()
);

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.staff_users where user_id = auth.uid()) $$;

create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.staff_users where user_id = auth.uid() and role = 'owner') $$;

-- ── Configuración y catálogo ────────────────────────────────
create table public.settings (
  id boolean primary key default true check (id),
  timezone text not null default 'America/Santo_Domingo',
  slot_minutes int not null default 30 check (slot_minutes between 5 and 120),
  lead_minutes int not null default 45 check (lead_minutes between 0 and 2880),
  max_days_ahead int not null default 30 check (max_days_ahead between 1 and 180),
  max_open_per_phone int not null default 2 check (max_open_per_phone between 1 and 20),
  max_per_ip_hour int not null default 5 check (max_per_ip_hour between 1 and 100),
  max_total_hour int not null default 40 check (max_total_hour between 1 and 1000)
);
insert into public.settings default values;

create table public.services (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (length(name) between 2 and 80),
  description text not null default '' check (length(description) <= 240),
  price int not null check (price between 0 and 1000000),
  minutes int not null check (minutes between 5 and 480),
  category text not null check (category in ('cortes', 'barba', 'combinaciones', 'adicionales')),
  covers text[] not null default '{}',
  suggests text[] not null default '{}',
  image text not null default 'ref-herramientas',
  active boolean not null default true,
  sort int not null default 0
);

create table public.barbers (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (length(name) between 2 and 80),
  specialty text not null default '' check (length(specialty) <= 120),
  photo_url text,
  instagram text,
  active boolean not null default true,
  sort int not null default 0
);

-- opens y closes vacíos = cerrado.
create table public.business_hours (
  weekday int primary key check (weekday between 0 and 6),
  opens time, closes time,
  check ((opens is null and closes is null) or (opens is not null and closes is not null and opens < closes))
);
-- Si un barbero no tiene filas aquí, trabaja el horario completo del negocio.
create table public.barber_hours (
  barber_id text references public.barbers (id) on delete cascade,
  weekday int check (weekday between 0 and 6),
  opens time, closes time,
  primary key (barber_id, weekday),
  check ((opens is null and closes is null) or (opens is not null and closes is not null and opens < closes))
);
create table public.special_days (
  day date primary key,
  label text not null default '',
  opens time, closes time,
  check ((opens is null and closes is null) or (opens is not null and closes is not null and opens < closes))
);
-- barber_id vacío = bloquea toda la barbería.
create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  barber_id text references public.barbers (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '' check (length(reason) <= 160),
  check (starts_at < ends_at)
);

-- ── Clientes, citas y pagos (datos privados) ────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 80),
  phone text not null unique check (phone ~ '^[0-9]{8,15}$'),
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  client_id uuid not null references public.clients (id) on delete cascade,
  customer_name text not null check (length(customer_name) between 2 and 80),
  barber_id text not null references public.barbers (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  comments text not null default '' check (length(comments) <= 300),
  reference text not null default '' check (length(reference) <= 300),
  total int not null check (total >= 0),
  source text not null default 'web' check (source in ('web', 'panel')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at < ends_at),
  -- Garantía final: dos citas activas del mismo barbero nunca se solapan.
  constraint bookings_sin_solape exclude using gist (
    barber_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pending', 'confirmed', 'completed'))
);
create index bookings_inicio on public.bookings (starts_at);
create index bookings_cliente on public.bookings (client_id);

-- Nombre y precio se copian: cambiar el catálogo no altera citas anteriores.
create table public.booking_services (
  booking_id uuid references public.bookings (id) on delete cascade,
  service_id text,
  name text not null,
  price int not null,
  minutes int not null,
  primary key (booking_id, service_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  amount int not null check (amount > 0),
  method text not null check (method in ('efectivo', 'transferencia', 'tarjeta')),
  paid_at timestamptz not null default now()
);

-- Control de abuso: guarda una huella de la IP, nunca la IP.
create table public.booking_log (
  id bigint generated always as identity primary key,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index booking_log_fecha on public.booking_log (created_at);

-- ── Contenido de la página ──────────────────────────────────
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 2 and 80),
  detail text not null default '' check (length(detail) <= 240),
  starts_on date, ends_on date,
  published boolean not null default false
);
create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 2 and 80),
  category text not null,
  image_url text not null,
  alt text not null default '',
  service_id text references public.services (id) on delete set null,
  -- El personal declara que es un trabajo propio y que hay permiso para publicarlo.
  authentic boolean not null default false,
  published boolean not null default false,
  sort int not null default 0,
  constraint galeria_propia check (not published or authentic)
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
create trigger bookings_updated before update on public.bookings
for each row execute function public.touch_updated_at();

-- ── Seguridad por filas ─────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['staff_users','settings','services','barbers','business_hours','barber_hours','special_days',
    'time_off','clients','bookings','booking_services','payments','booking_log','promotions','gallery_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Lo único que un visitante puede leer directamente.
grant select on public.services, public.barbers, public.business_hours, public.special_days,
  public.promotions, public.gallery_items to anon;
create policy publico on public.services for select to anon using (active);
create policy publico on public.barbers for select to anon using (active);
create policy publico on public.business_hours for select to anon using (true);
create policy publico on public.special_days for select to anon using (true);
create policy publico on public.promotions for select to anon using (published);
create policy publico on public.gallery_items for select to anon using (published);

-- Personal: agenda y clientes. booking_log no se expone a nadie.
grant select on public.staff_users to authenticated;
create policy propio on public.staff_users for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));
do $$
declare t text;
begin
  foreach t in array array['settings','services','barbers','business_hours','barber_hours','special_days','promotions','gallery_items'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy personal_lee on public.%I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy dueno_edita on public.%I for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()))', t);
  end loop;
  foreach t in array array['time_off','clients','bookings','booking_services'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy personal on public.%I for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
  end loop;
end $$;
-- Los ingresos solo los ve el propietario.
grant select, insert, update, delete on public.payments to authenticated;
create policy dueno on public.payments for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
