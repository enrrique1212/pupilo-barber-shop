import { business, location, mapsUrl, primaryPhone } from '../config/business';
import { publicHours } from '../data/hours';
import { ratingSummary } from '../data/reviews';
import { services } from '../data/services';
import { faq } from '../data/faq';
import { money } from './booking';
import { path } from './url';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Datos estructurados. Solo incluyen lo que la página puede mostrar en el modo actual. */
export function localBusiness(site: URL | undefined, image: string) {
  const abs = (p: string) => (site ? new URL(p, site).href : undefined);
  const prices = services.map((s) => s.price);
  return {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    '@id': abs(path('#negocio')),
    name: business.name,
    description: business.description,
    url: abs(path()),
    image: abs(image),
    logo: abs(path('marca/icon-512.png')),
    telephone: primaryPhone?.e164,
    currenciesAccepted: business.currency.code,
    priceRange: prices.length ? `${money(Math.min(...prices))}–${money(Math.max(...prices))}` : undefined,
    address: location
      ? {
          '@type': 'PostalAddress',
          streetAddress: location.street || undefined,
          addressLocality: location.city,
          addressRegion: location.province,
          postalCode: location.postalCode,
          addressCountry: location.countryCode,
        }
      : undefined,
    geo: location ? { '@type': 'GeoCoordinates', latitude: location.lat, longitude: location.lng } : undefined,
    hasMap: mapsUrl ?? undefined,
    sameAs: [business.instagram.url],
    openingHoursSpecification: publicHours?.flatMap((h, i) =>
      h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${DAY[i]}`, opens: h.open, closes: h.close }] : []),
    aggregateRating: ratingSummary
      ? { '@type': 'AggregateRating', ratingValue: ratingSummary.average, reviewCount: ratingSummary.count }
      : undefined,
    hasOfferCatalog: services.length
      ? {
          '@type': 'OfferCatalog',
          name: 'Servicios',
          itemListElement: services.map((s) => ({
            '@type': 'Offer', price: s.price, priceCurrency: business.currency.code,
            itemOffered: { '@type': 'Service', name: s.name, description: s.description },
          })),
        }
      : undefined,
  };
}

export const faqSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
