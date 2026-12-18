-- Carpeta pública para las fotos de la galería y del equipo. Solo el propietario sube o borra.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "fotos: propietario sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (select public.is_owner()));
create policy "fotos: propietario borra" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (select public.is_owner()));
