# Pupilo Barber Shop

Página web con reserva de citas por WhatsApp y panel de administración opcional. Está en modo demostración y no se ha publicado.

## Empezar

Necesitas [Node.js](https://nodejs.org) 22 o posterior.

```
npm install
npm run dev
```

Abre la dirección que aparece en la terminal. El panel está en `/admin/`.

| Comando | Para qué sirve |
|---|---|
| `npm run dev` | Trabajar en la página viendo los cambios al momento |
| `npm run build` | Crear la versión final en `dist/` |
| `npm run servir` | Ver la versión final en http://localhost:4330 |
| `npm run revisar` | Lista de datos que faltan por confirmar |
| `npm run imagenes` | Preparar las fotos nuevas |
| `npm run sincronizar` | Traer a la página lo publicado en el panel (versión profesional) |
| `npm run check` y `npm test` | Revisar tipos, reglas de reserva y base de datos |
| `npm run test:e2e` | Probar la página en el navegador, en diez tamaños |
| `node scripts/medir.mjs` | Medir con Lighthouse |

La primera vez que uses las pruebas de navegador, instala Chromium con `npx playwright install chromium`.

## Dos modos

- **Demostración** (`PUBLIC_DEMO_MODE=true`, el valor por defecto): muestra los precios de ejemplo, el horario y la ubicación sin confirmar y fotos de referencia, todo señalado. Los buscadores no la indexan.
- **Producción** (`PUBLIC_DEMO_MODE=false`): solo muestra datos con `confirmed: true`. Lo que falte desaparece sin dejar huecos ni enlaces rotos.

## Documentación

- [Editar la página](docs/EDITAR.md): negocio, precios, horario, fotos y cómo adaptarla a otra barbería
- [Publicar](docs/PUBLICAR.md): GitHub Pages, Netlify, Vercel y base de datos
- [Datos pendientes](docs/PENDIENTES.md): lo que debe confirmar el propietario
- [Modalidades](docs/MODALIDADES.md): qué incluye la versión estándar y la profesional
- [Informe de pruebas](docs/PRUEBAS.md): qué se probó, resultados y límites

## Cómo está organizado

```
src/config/      negocio, colores y tipografías, interruptores
src/data/        servicios, horario, galería, equipo, preguntas, reseñas
src/components/  secciones de la página
src/booking/     ventana de reserva
src/admin/       panel (datos ficticios sin Supabase, reales con Supabase)
src/lib/         reglas de citas, fechas y mensajes
supabase/        estructura de la base de datos y datos iniciales
tests/           pruebas
```

Hecho con Astro, React y TypeScript. Las fotos de cortes son de [Unsplash](https://unsplash.com/license); cada autor aparece en la galería y en `src/data/gallery.ts`. El mapa usa datos de © OpenStreetMap.
