# Publicar

Antes de publicar:

1. Revisa con el propietario la lista de [datos pendientes](PENDIENTES.md).
2. Copia `.env.example` como `.env` y completa:

```
PUBLIC_DEMO_MODE=false
SITE_URL=https://tudominio.com
```

3. Ejecuta `npm run revisar` y `npm run build`. La página queda en `dist/`.

## Netlify o Vercel

Conecta el repositorio. El comando es `npm run build` y la carpeta es `dist`. Agrega las variables de `.env` en la configuración del sitio. En Netlify, `public/_headers` añade las cabeceras de seguridad. En Vercel ese archivo no se aplica.

## GitHub Pages

El archivo `.github/workflows/publicar.yml` ya está preparado y solo se ejecuta cuando tú lo inicias.

1. En el repositorio, abre **Settings → Pages** y elige **GitHub Actions**.
2. En **Settings → Secrets and variables → Actions → Variables**, crea `PUBLIC_DEMO_MODE` (`false` para la versión final; si no existe, se publica la muestra), `SITE_URL` (`https://usuario.github.io`) y `BASE_PATH` (`/nombre-del-repositorio`). Con dominio propio, deja `BASE_PATH` sin crear.
3. En **Actions → Publicar**, pulsa **Run workflow**.

## Base de datos (versión profesional)

Sin este paso, el panel funciona como demostración con datos ficticios.

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En **SQL Editor**, ejecuta en orden los archivos de `supabase/migrations/`: `0001`, `0002` y `0003`. Después ejecuta `supabase/seed.sql`, que carga precios y horario **de ejemplo**.
3. En **Authentication**, desactiva el registro de usuarios nuevos. Crea la cuenta del propietario con **Add user**. La contraseña la elige esa persona.
4. Dale acceso con el ID que aparece en la lista de usuarios:

```sql
insert into public.staff_users (user_id, role) values ('ID-DEL-USUARIO', 'owner');
```

Para un barbero usa `'barber'`: puede manejar la agenda, pero no ve ingresos ni cambia precios.

5. En **Authentication → URL Configuration**, agrega la dirección de tu panel (`https://tudominio.com/admin/`).
6. Copia en `.env` la URL del proyecto y la clave pública (`anon`):

```
PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
PUBLIC_SUPABASE_ANON_KEY=…
PUBLIC_BACKEND_BOOKING=true
```

   **Nunca uses aquí la clave `service_role`:** todo lo que empieza por `PUBLIC_` lo puede leer cualquier visitante.

7. Entra al panel, ajusta precios y horario, y agrega al menos un barbero activo. Sin barberos no hay horas disponibles.
8. Haz una solicitud de prueba desde la página y cancélala en el panel.

### Llevar los cambios del panel a la página

La agenda usa al instante los precios y horarios del panel. La página los muestra después de ejecutar:

```
npm run sincronizar
npm run build
```

Solo se traen las fotos marcadas como propias y con permiso, y los barberos que tengan foto.

## Analítica

Pon tu ID en `PUBLIC_GA4_ID`. No se carga nada hasta que el visitante acepta. Nunca se envían nombres, teléfonos ni comentarios.

## Después de publicar

- Mide la página en [PageSpeed Insights](https://pagespeed.web.dev) con la dirección final.
- Registra el dominio en Google Search Console y envía el mapa del sitio.
- Haz una reserva real desde un teléfono iPhone y otro Android.
