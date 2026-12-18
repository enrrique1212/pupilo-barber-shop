-- Funciones de reserva. El público solo puede ejecutar get_available_slots y request_booking.
set search_path = public, extensions;

-- 809 555 0123 → 18095550123. Devuelve null si no es válido.
create function public.normalize_phone(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if btrim(coalesce(p, '')) like '+%' and d !~ '^1' then
    return case when length(d) between 8 and 15 then d end;
  end if;
  if length(d) = 10 then d := '1' || d; end if;
  return case when d ~ '^1[2-9][0-9]{9}$' then d end;
end $$;

-- Barberos que pueden atender ese rango completo.
create function public.free_barbers(p_date date, p_time time, p_minutes int, p_barber text)
returns setof text language plpgsql stable security definer set search_path = '' as $$
declare
  tz text := (select timezone from public.settings);
  t_end time := p_time + make_interval(mins => p_minutes);
  s timestamptz := (p_date + p_time) at time zone tz;
  e timestamptz := s + make_interval(mins => p_minutes);
  o time; c time;
begin
  if t_end <= p_time then return; end if;
  select d.opens, d.closes into o, c from public.special_days d where d.day = p_date;
  if not found then
    select h.opens, h.closes into o, c from public.business_hours h where h.weekday = extract(dow from p_date);
  end if;
  if o is null or p_time < o or t_end > c then return; end if;

  return query
  select b.id from public.barbers b
  where b.active and (p_barber is null or b.id = p_barber)
    and (
      not exists (select 1 from public.barber_hours x where x.barber_id = b.id)
      or exists (select 1 from public.barber_hours x where x.barber_id = b.id
                 and x.weekday = extract(dow from p_date) and x.opens <= p_time and x.closes >= t_end)
    )
    and not exists (select 1 from public.time_off f where (f.barber_id is null or f.barber_id = b.id)
                    and f.starts_at < e and f.ends_at > s)
    and not exists (select 1 from public.bookings k where k.barber_id = b.id
                    and k.status in ('pending', 'confirmed', 'completed') and k.starts_at < e and k.ends_at > s);
end $$;

-- Duración total, o null si algún servicio no existe, está inactivo o se repite.
create function public.services_minutes(p_services text[]) returns int
language sql stable security definer set search_path = '' as $$
  select case when cardinality(p_services) between 1 and 6 and count(*) = cardinality(p_services) then sum(minutes)::int end
  from public.services where id = any (p_services) and active
$$;

create function public.get_available_slots(p_date date, p_services text[], p_barber text default null)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  cfg public.settings;
  mins int := public.services_minutes(p_services);
  here timestamp;
  o time; c time; m int; last int; t time; out_slots text[] := '{}';
begin
  select * into cfg from public.settings;
  here := now() at time zone cfg.timezone;
  if mins is null then raise exception 'servicio_invalido'; end if;
  if p_date is null or p_date < here::date or p_date > here::date + cfg.max_days_ahead then return out_slots; end if;
  select d.opens, d.closes into o, c from public.special_days d where d.day = p_date;
  if not found then
    select h.opens, h.closes into o, c from public.business_hours h where h.weekday = extract(dow from p_date);
  end if;
  if o is null then return out_slots; end if;
  m := extract(epoch from o)::int / 60;
  last := extract(epoch from c)::int / 60 - mins;
  while m <= last loop
    t := time '00:00' + make_interval(mins => m);
    if p_date + t >= here + make_interval(mins => cfg.lead_minutes)
       and exists (select 1 from public.free_barbers(p_date, t, mins, p_barber)) then
      out_slots := out_slots || to_char(p_date + t, 'HH24:MI');
    end if;
    m := m + cfg.slot_minutes;
  end loop;
  return out_slots;
end $$;

create function public.new_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; r text;
begin
  loop
    r := 'P-';
    for i in 1..6 loop r := r || substr(abc, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.bookings where code = r);
  end loop;
  return r;
end $$;

create function public.request_booking(
  p_name text, p_phone text, p_services text[], p_barber text, p_date date, p_time time,
  p_comments text default '', p_reference text default '', p_website text default ''
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  cfg public.settings;
  phone_n text := public.normalize_phone(p_phone);
  mins int; who text; cid uuid; bid uuid; new_c text; s timestamptz;
  ip text := split_part(coalesce(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-forwarded-for', ''), ',', 1);
  iph text := case when ip <> '' then encode(sha256(convert_to('pupilo:' || ip, 'UTF8')), 'hex') end;
begin
  select * into cfg from public.settings;
  if coalesce(p_website, '') <> '' then raise exception 'solicitud_rechazada'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'nombre_invalido'; end if;
  if phone_n is null then raise exception 'telefono_invalido'; end if;
  mins := public.services_minutes(p_services);
  if mins is null then raise exception 'servicio_invalido'; end if;

  -- Una reserva a la vez: dos personas no pueden tomar la última hora libre.
  perform pg_advisory_xact_lock(hashtext('pupilo-reservas'));

  if (select count(*) from public.booking_log l where l.created_at > now() - interval '1 hour') >= cfg.max_total_hour
     or (iph is not null and (select count(*) from public.booking_log l
         where l.ip_hash = iph and l.created_at > now() - interval '1 hour') >= cfg.max_per_ip_hour)
     or (select count(*) from public.bookings b join public.clients c on c.id = b.client_id
         where c.phone = phone_n and b.status in ('pending', 'confirmed') and b.starts_at > now()) >= cfg.max_open_per_phone
  then raise exception 'demasiadas_solicitudes'; end if;

  if p_date is null or p_time is null
     or not (to_char(p_date + p_time, 'HH24:MI') = any (public.get_available_slots(p_date, p_services, p_barber)))
  then raise exception 'hora_no_disponible'; end if;

  -- "Cualquiera": quien tenga menos citas ese día.
  select f into who from public.free_barbers(p_date, p_time, mins, p_barber) f
  order by (select count(*) from public.bookings b where b.barber_id = f
            and (b.starts_at at time zone cfg.timezone)::date = p_date and b.status in ('pending', 'confirmed')), f
  limit 1;
  if who is null then raise exception 'hora_no_disponible'; end if;

  insert into public.clients (name, phone) values (btrim(p_name), phone_n) on conflict (phone) do nothing;
  select id into cid from public.clients where phone = phone_n;
  s := (p_date + p_time) at time zone cfg.timezone;
  new_c := public.new_code();
  insert into public.bookings (code, client_id, customer_name, barber_id, starts_at, ends_at, comments, reference, total)
  values (new_c, cid, btrim(p_name), who, s, s + make_interval(mins => mins),
          left(btrim(coalesce(p_comments, '')), 300), left(btrim(coalesce(p_reference, '')), 300),
          (select sum(price) from public.services where id = any (p_services)))
  returning id into bid;
  insert into public.booking_services select bid, v.id, v.name, v.price, v.minutes from public.services v where v.id = any (p_services);
  insert into public.booking_log (ip_hash) values (iph);
  delete from public.booking_log where created_at < now() - interval '2 days';
  return jsonb_build_object('code', new_c);
exception when exclusion_violation then raise exception 'hora_no_disponible';
end $$;

-- ── Panel ───────────────────────────────────────────────────
-- Crear (p_id vacío) o editar/reprogramar. El personal puede salirse del horario, nunca solapar.
create function public.save_booking(
  p_id uuid, p_name text, p_phone text, p_services text[], p_barber text, p_date date, p_time time,
  p_status text default 'confirmed', p_comments text default ''
) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  tz text := (select timezone from public.settings);
  phone_n text := public.normalize_phone(p_phone);
  mins int; amount int; cid uuid; bid uuid := p_id; s timestamptz := (p_date + p_time) at time zone tz;
begin
  if not public.is_staff() then raise exception 'no_autorizado' using errcode = '42501'; end if;
  if phone_n is null then raise exception 'telefono_invalido'; end if;
  select sum(minutes)::int, sum(price)::int into mins, amount from public.services where id = any (p_services);
  if mins is null or s is null then raise exception 'servicio_invalido'; end if;
  insert into public.clients (name, phone) values (btrim(p_name), phone_n)
  on conflict (phone) do update set name = excluded.name returning id into cid;
  if bid is null then
    insert into public.bookings (code, client_id, customer_name, barber_id, starts_at, ends_at, status, comments, total, source)
    values (public.new_code(), cid, btrim(p_name), p_barber, s, s + make_interval(mins => mins), p_status, coalesce(p_comments, ''), amount, 'panel')
    returning id into bid;
  else
    update public.bookings set client_id = cid, customer_name = btrim(p_name), barber_id = p_barber, starts_at = s,
      ends_at = s + make_interval(mins => mins), status = p_status, comments = coalesce(p_comments, ''), total = amount where id = bid;
    if not found then raise exception 'cita_no_encontrada'; end if;
    delete from public.booking_services where booking_id = bid;
  end if;
  insert into public.booking_services select bid, v.id, v.name, v.price, v.minutes from public.services v where v.id = any (p_services);
  return bid;
exception when exclusion_violation then raise exception 'hora_no_disponible';
end $$;

-- Marca la cita como completada y registra el pago en la misma operación.
create function public.complete_booking(p_id uuid, p_amount int, p_method text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_staff() then raise exception 'no_autorizado' using errcode = '42501'; end if;
  update public.bookings set status = 'completed' where id = p_id;
  if not found then raise exception 'cita_no_encontrada'; end if;
  if coalesce(p_amount, 0) > 0 then
    insert into public.payments (booking_id, amount, method) values (p_id, p_amount, p_method)
    on conflict (booking_id) do update set amount = excluded.amount, method = excluded.method;
  end if;
exception when exclusion_violation then raise exception 'hora_no_disponible';
end $$;

-- Resumen por cliente; respeta los permisos de quien consulta.
create view public.client_summary with (security_invoker = true) as
select c.id, c.name, c.phone, c.notes, c.created_at,
  count(b.id) filter (where b.status = 'completed')::int as visits,
  max(b.starts_at) filter (where b.status = 'completed') as last_visit,
  coalesce(sum(p.amount), 0)::int as spent
from public.clients c
left join public.bookings b on b.client_id = c.id
left join public.payments p on p.booking_id = b.id
group by c.id;

revoke all on public.client_summary from anon, authenticated;
grant select on public.client_summary to authenticated;

-- Nadie ejecuta nada por defecto; se concede función por función.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('is_staff','is_owner','touch_updated_at','normalize_phone','free_barbers','services_minutes',
      'get_available_slots','new_code','request_booking','save_booking','complete_booking') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.get_available_slots(date, text[], text) to anon, authenticated;
grant execute on function public.request_booking(text, text, text[], text, date, time, text, text, text) to anon, authenticated;
grant execute on function public.is_staff(), public.is_owner() to authenticated;
grant execute on function public.save_booking(uuid, text, text, text[], text, date, time, text, text) to authenticated;
grant execute on function public.complete_booking(uuid, int, text) to authenticated;
