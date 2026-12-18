# Editar la página

Después de cualquier cambio, ejecuta `npm run build` y vuelve a publicar la carpeta `dist/`.

## Información del negocio

Archivo: `src/config/business.ts`. Cada dato tiene tres partes:

```ts
{ value: '18293555784', confirmed: true, source: 'De dónde salió' }
```

Cambia `value` y pon `confirmed: true` solo cuando el propietario lo valide. En producción no se muestra nada con `confirmed: false`.

- **WhatsApp que recibe las citas:** `whatsapp.value`, solo dígitos y con el código de país (`1829…`).
- **Dirección:** `location.value`. `street` está vacío porque no hay una calle verificada.
- **Enlace para reseñas:** `reviewUrl`, con `confirmed: true`.

`npm run revisar` muestra lo que falta.

## Servicios y precios

Archivo: `src/data/services.ts`. Cambia `price` (en pesos) y `minutes`, y marca `confirmed: true`.

- `covers` dice qué incluye (corte, barba, cejas) y evita que alguien elija dos veces lo mismo.
- `suggests` son los extras que se ofrecen con ese servicio.

Si usas la base de datos, cambia los precios en el panel, en **Servicios**. Luego ejecuta `npm run sincronizar` y compila.

## Horario y feriados

Archivo: `src/data/hours.ts`. La semana empieza en domingo, la hora va en formato de 24 horas y `null` significa cerrado. Los feriados van en `specialDays`:

```ts
{ date: '2026-12-25', label: 'Navidad', hours: null }
```

## Fotos

1. Guarda las fotos originales en `src/assets/fotos/`, en JPG y de al menos 1600 px de ancho.
2. En `src/data/gallery.ts` agrega cada una con `source: 'propia'`:

```ts
{ id: 'low-fade-01', title: 'Low fade', styles: ['low-fade'], image: 'nombre-del-archivo',
  alt: 'Descripción de la foto', serviceId: 'corte-degradado', source: 'propia' },
```

3. Borra las que dicen `source: 'stock'`.

La compilación crea todos los tamaños. Publica solo trabajos de la barbería y con permiso del cliente.

- **Antes y después:** `src/data/beforeAfter.ts`. Las dos fotos deben ser de la misma persona y del mismo corte.
- **Equipo:** `src/data/barbers.ts`. Con un barbero confirmado aparecen la sección y el paso "¿Con quién?".
- **Reseñas:** `src/data/reviews.ts`. Copia el texto tal cual, con su enlace. Sin reseñas, la sección invita a dejar una.
- **Instagram:** `src/data/instagram.ts`. Es una selección manual, así que no depende de claves ni se rompe cuando Instagram cambia.

## Interruptores

En `src/config/features.ts` puedes apagar la galería, el panel, las promociones, Instagram y otras secciones.

## Adaptarla a otra barbería

1. Copia la carpeta del proyecto.
2. Cambia `src/config/business.ts` completo.
3. Cambia los colores y las tipografías en `src/config/theme.ts`.
4. Reemplaza el logo en `public/marca/` y `src/assets/marca/`. Son versiones del mismo logo: normal, pequeño, ícono y vista previa para compartir.
5. Reemplaza las fotos del local y las de portada (`hero-vertical.jpg` y `hero-horizontal.jpg`).
6. **Luces de la portada:** `src/components/Hero.astro` tiene trazados los tubos LED de este techo (`rows`). Deja esa lista vacía si el local nuevo no los tiene.
7. Genera el mapa de la ubicación nueva con `scripts/mapa.py` o reemplaza `public/marca/mapa.svg`.
8. Actualiza `src/data/` y los textos de `src/components/Experiencia.astro`.
9. Crea un proyecto de Supabase separado para cada cliente.
