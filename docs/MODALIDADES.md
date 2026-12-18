# Modalidades

| | Estándar | Profesional |
|---|---|---|
| Página completa, galería, mapa y posicionamiento local | Sí | Sí |
| Reserva guiada que termina en WhatsApp | Sí | Sí |
| Horas que se ofrecen | Las del horario; la barbería confirma | Solo las libres en la agenda |
| Solicitud guardada con código | No | Sí |
| Dos citas a la misma hora | Se controla a mano | La base de datos lo impide |
| Agenda por día, semana y mes | No | Sí |
| Clientes, historial y notas | No | Sí |
| Ingresos, ticket promedio y horas de más demanda | No | Sí, con los pagos registrados |
| Cambiar precios, horario, promociones y fotos | En los archivos | Desde el panel |
| Servicios externos | Alojamiento y dominio | Alojamiento, dominio y Supabase |

**Para entregar la estándar sin panel:** pon `admin: false` en `src/config/features.ts`.

**Para pasar a la profesional:** sigue [Base de datos](PUBLICAR.md#base-de-datos-versión-profesional). No hay que rehacer la página.

Ninguna modalidad envía mensajes automáticos. El cliente envía el suyo, y el personal avisa las confirmaciones con un botón que abre WhatsApp.
