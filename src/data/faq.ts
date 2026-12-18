import { location, whatsappNumber } from '../config/business';
import { features } from '../config/features';
import { barbers } from './barbers';
import { publicHours } from './hours';
import { services } from './services';
import { money } from '../lib/booking';
import { groupedHours, clock } from '../lib/time';

export interface Faq {
  q: string;
  a: string;
  /** Sin dato confirmado: se ofrece preguntar por WhatsApp con este texto. */
  ask?: string;
}

const cheapest = services.filter((s) => s.category === 'cortes').sort((a, b) => a.price - b.price)[0];
const durations = services.map((s) => s.minutes);
const sunday = publicHours?.[0];
const kids = services.find((s) => s.id === 'corte-infantil');
const restOfWeek = publicHours
  ? groupedHours(publicHours)
      .filter((g) => g.hours && !g.days.includes(0))
      .map((g) => `${g.label}, de ${clock(g.hours!.open)} a ${clock(g.hours!.close)}`)
      .join('; ')
  : '';

/** Las respuestas salen de la configuración: si cambias un precio u horario, cambian solas. */
const all: Faq[] = [
  {
    q: '¿Cómo puedo reservar una cita?',
    a: features.backendBooking
      ? 'Toca “Reservar cita”, elige el servicio, el día y una hora disponible. Tu solicitud queda registrada y la barbería te la confirma.'
      : 'Toca “Reservar cita”, elige el servicio, el día y la hora que prefieres. Se prepara un mensaje de WhatsApp con todo escrito: lo envías y la barbería te responde si hay disponibilidad.',
  },
  cheapest
    ? { q: '¿Cuánto cuesta un corte?', a: `Los cortes empiezan en ${money(cheapest.price)}. En la sección de servicios está el precio de cada uno, y al reservar ves el total antes de enviar nada.` }
    : { q: '¿Cuánto cuesta un corte?', a: 'Los precios actualizados te los da la barbería directamente.', ask: 'Hola, quisiera saber los precios de los cortes.' },
  durations.length
    ? { q: '¿Cuánto tiempo dura el servicio?', a: `Entre ${Math.min(...durations)} y ${Math.max(...durations)} minutos, según lo que elijas. La duración aparece junto a cada servicio.` }
    : { q: '¿Cuánto tiempo dura el servicio?', a: 'Depende del servicio. Pregúntale a la barbería.', ask: 'Hola, quisiera saber cuánto dura el servicio.' },
  location
    ? { q: '¿Dónde están ubicados?', a: `En ${location.city}, ${location.province}. En la sección de ubicación tienes el mapa y el botón para abrir la ruta.` }
    : { q: '¿Dónde están ubicados?', a: 'Pide la ubicación por WhatsApp y te la envían.', ask: 'Hola, ¿me pueden enviar la ubicación?' },
  publicHours
    ? {
        q: '¿Abren los domingos?',
        a: sunday
          ? `Sí, los domingos de ${clock(sunday.open)} a ${clock(sunday.close)}. ${restOfWeek}`
          : 'No, los domingos la barbería está cerrada.',
      }
    : { q: '¿Abren los domingos?', a: 'Confirma el horario de esta semana con la barbería.', ask: 'Hola, ¿abren los domingos?' },
  {
    q: '¿Puedo elegir mi barbero?',
    a: barbers.length
      ? 'Sí. Al reservar puedes elegir a tu barbero o dejarlo en “Cualquiera disponible”.'
      : 'Escribe el nombre de tu barbero en los comentarios de la solicitud y la barbería te confirma si está disponible.',
  },
  { q: '¿Puedo asistir sin reservar?', a: 'Pregunta antes de salir: así sabes si hay turno libre en ese momento.', ask: 'Hola, ¿tienen turno disponible ahora mismo?' },
  { q: '¿Qué métodos de pago aceptan?', a: 'Consulta con la barbería las formas de pago disponibles.', ask: 'Hola, ¿qué métodos de pago aceptan?' },
  { q: '¿Puedo cambiar mi cita?', a: 'Escribe por el mismo chat de WhatsApp donde la solicitaste e indica el nuevo día y la nueva hora.', ask: 'Hola, necesito cambiar mi cita.' },
  kids
    ? { q: '¿Realizan cortes para niños?', a: `Sí, hay corte infantil: ${money(kids.price)}, unos ${kids.minutes} minutos.` }
    : { q: '¿Realizan cortes para niños?', a: 'Consulta con la barbería.', ask: 'Hola, ¿hacen cortes para niños?' },
];

export const faq: Faq[] = whatsappNumber ? all : all.map(({ q, a }) => ({ q, a }));
