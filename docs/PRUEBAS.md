# Informe de pruebas

17 de diciembre de 2026. Todo se hizo en un equipo local, con Chromium. No se envió ningún mensaje ni se creó ninguna cita real: las pruebas cortan WhatsApp, Google y cualquier otro dominio.

## Resultados

| Prueba | Resultado |
|---|---|
| Reglas de reserva, fechas y base de datos (`npm test`) | 41 de 41 |
| Navegador (`npm run test:e2e`) | 54 de 54 |
| Tipos (`npm run check`) | 0 errores |

**Lighthouse** (mediana de tres mediciones sobre la versión compilada, en `localhost`):

| Versión | Rendimiento | Accesibilidad | Buenas prácticas | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Producción, móvil | 100 | 100 | 100 | 100 | 1.7 s | 0 |
| Producción, escritorio | 100 | 100 | 100 | 100 | 0.4 s | 0 |
| Demostración, móvil | 100 | 100 | 100 | 66 | 1.7 s | 0.039 |
| Demostración, escritorio | 100 | 100 | 100 | 66 | 0.4 s | 0 |
| Panel, móvil | 99 | 100 | 100 | 63 | 2.1 s | 0 |
| Panel, escritorio | 100 | 100 | 100 | 66 | 0.5 s | 0 |

El SEO baja a propósito en la demostración y el panel, porque no deben aparecer en buscadores. Con un alojamiento y una red reales los números cambiarán: hay que volver a medir.

## Qué se probó

- **Tamaños:** 320, 360, 375, 390, 430, 768, 1024, 1280, 1440 y 1920 px, en la página, la reserva y el panel. Sin desbordes.
- **Reserva:** recorrido completo, acentos y símbolos en el mensaje, errores, servicios que se cruzan, modificar, teclado y barbero. Nunca dice que la cita está confirmada.
- **Página:** menú, filtros, visor (flechas, deslizar, Escape), comparador, preguntas, mapa, copiar dirección, enlaces, sin JavaScript y con movimiento reducido.
- **Panel:** crear, reprogramar, cobrar, cancelar, no asistió, bloqueos, servicios, equipo, horario, fotos, clientes y choque de horas.
- **Base de datos:** disponibilidad, citas que se pisan, límite de solicitudes y permisos de visitante, barbero y propietario.
- **Variantes:** producción sin datos por confirmar, subcarpeta de GitHub Pages, analítica solo con permiso y sincronización del panel a la página.
- **Accesibilidad:** reglas automáticas WCAG 2.2 AA en la página, cada paso de la reserva y el panel.

## Errores encontrados y corregidos

- Las flechas del visor dejaban de responder después de la primera foto.
- La lista de servicios se salía 3 px y los horarios del panel 10 px a 320 px.
- En producción, dos enlaces de la portada llevaban a una sección oculta.
- Las barras de las gráficas eran muy finas para tocarlas en un teléfono.
- El logo de entrada pesaba 138 KB y retrasaba la portada: el LCP móvil bajó de 3.2 a 1.7 s.
- `SITE_URL` y `BASE_PATH` no se leían del archivo `.env`.
- Al confirmar solo el horario, seguía saliendo el aviso "por confirmar" en producción.

## Qué no se ha probado

- **Supabase real.** La base de datos se probó con un motor PostgreSQL local y respuestas simuladas. Faltan el inicio de sesión, la recuperación de contraseña y la subida de fotos en un proyecto real.
- **Teléfonos reales y Safari o Firefox.**
- **Lector de pantalla con una persona.** Las reglas automáticas no detectan todo.
- **Apertura de WhatsApp.** Se comprobó la dirección y el texto, no el envío.
- **Publicación** en un alojamiento, incluido el flujo de GitHub.
