/* ============================================================================
 * /js/lib/church.js — church facts in one place (D-042)
 * ----------------------------------------------------------------------------
 * Name, address, contact, socials and the weekly rhythm. No DOM, no imports,
 * so the SvelteKit port can lift it as-is (it mirrors web/src/lib/site/church.ts
 * minus the affiliation, which the owner retired: the church is
 * non-denominational).
 *
 * Usage:
 *   import { CHURCH, SERVICES, directionsUrl } from '/js/lib/church.js';
 * ========================================================================== */

export const CHURCH = Object.freeze({
  name: 'Iglesia Restauración Divina',
  shortName: 'Restauración Divina',
  tagline: 'Amar hasta restaurar',
  street: '2601 Clays Mill Rd',
  city: 'Lexington',
  region: 'KY',
  postalCode: '40503',
  phone: '(859) 270-8521',
  phoneE164: '+18592708521',
  email: 'contactanos@irdlex.org',
  lat: 38.014455,
  lng: -84.538253,
  timeZone: 'America/New_York',
});

export const ADDRESS_LINE = `${CHURCH.street}, ${CHURCH.city}, ${CHURCH.region} ${CHURCH.postalCode}`;

export const SOCIALS = Object.freeze({
  facebook: 'https://www.facebook.com/iglesiarestauracionlex1/',
  instagram: 'https://www.instagram.com/iglesiarestauracion.divina',
  youtube: 'https://www.youtube.com/@Lex.IglesiaRestauracionDivina',
  tiktok: 'https://www.tiktok.com/@iglesia.restaurac91',
});

export const WHATSAPP_URL =
  'https://wa.me/18592708521?text=Hola%2C%20me%20interesa%20conocer%20m%C3%A1s%20de%20Iglesia%20Restauraci%C3%B3n%20Divina.';

/** The weekly rhythm, in church time. dow: 0 = domingo. */
export const SERVICES = Object.freeze([
  { dow: 0, day: 'Domingo', start: '14:00', end: '16:00', time: '2:00 PM', name: 'Servicio de adoración' },
  { dow: 2, day: 'Martes', start: '19:00', end: '20:30', time: '7:00 PM', name: 'Estudio bíblico' },
  { dow: 5, day: 'Viernes', start: '19:00', end: '20:30', time: '7:00 PM', name: 'Servicio de oración' },
]);

/** Apple Maps on Apple devices, Google Maps everywhere else. */
export function directionsUrl(ua = globalThis.navigator?.userAgent ?? '') {
  const q = encodeURIComponent(ADDRESS_LINE);
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua) && 'ontouchend' in (globalThis.document ?? {});
  return apple
    ? `https://maps.apple.com/?daddr=${q}`
    : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
}
