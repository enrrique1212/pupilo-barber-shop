-- Punto de partida. PRECIOS, DURACIONES Y HORARIO SON DE EJEMPLO: ajústalos antes de abrir las reservas.
insert into public.services (id, name, description, price, minutes, category, covers, suggests, image, sort) values
  ('corte-clasico', 'Corte clásico', 'A tijera o máquina, con contornos limpios.', 500, 30, 'cortes', '{corte}', '{perfilado-barba,cejas}', 'ref-clasico', 1),
  ('corte-degradado', 'Corte degradado', 'Low, mid o high fade. Tú eliges la altura.', 600, 40, 'cortes', '{corte}', '{perfilado-barba,cejas}', 'ref-taper-maquina', 2),
  ('corte-infantil', 'Corte infantil', 'Para los más pequeños, sin apuro.', 400, 30, 'cortes', '{corte}', '{}', 'local-silla', 3),
  ('perfilado-barba', 'Perfilado de barba', 'Líneas definidas y volumen parejo.', 350, 20, 'barba', '{barba}', '{cejas}', 'ref-barba-tijera', 4),
  ('corte-barba', 'Corte y barba', 'Todo listo en una sola cita.', 800, 50, 'combinaciones', '{corte,barba}', '{cejas}', 'ref-barba-llena', 5),
  ('experiencia-premium', 'Experiencia premium', 'Corte, barba y cejas, con una hora completa para ti.', 1000, 60, 'combinaciones', '{corte,barba,cejas}', '{}', 'ref-navaja', 6),
  ('cejas', 'Cejas', 'Un retoque que cierra el corte.', 150, 10, 'adicionales', '{cejas}', '{}', 'ref-perfilado', 7)
on conflict (id) do nothing;

insert into public.business_hours (weekday, opens, closes) values
  (0, '08:30', '13:30'), (1, '08:30', '20:30'), (2, '08:30', '20:30'), (3, '08:30', '20:30'),
  (4, '08:30', '20:30'), (5, '08:30', '20:30'), (6, '08:30', '20:30')
on conflict (weekday) do nothing;

-- Sin al menos un barbero activo no hay horas disponibles. Agrégalos desde el panel.
