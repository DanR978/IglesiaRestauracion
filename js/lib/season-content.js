/* ============================================================================
 * /js/lib/season-content.js — what each season and holiday says (D-042)
 * ----------------------------------------------------------------------------
 * Pure data, keyed like js/lib/seasons.js. Scripture is Reina-Valera 1960,
 * quoted verbatim — scripts/check-verses.mjs checks every `verse` against
 * resources/verses/all-verses.json. Copy points to Jesus; dates and times of
 * special services come from the events calendar, never from here.
 *
 * Usage:
 *   import { SEASON_CONTENT } from '/js/lib/season-content.js';
 *   const c = SEASON_CONTENT[key];  // { name, greeting, glyph, verse, message, cta }
 * ========================================================================== */

const VISIT = { label: 'Planea tu visita', href: '/visitanos/' };
const STEPS = { label: 'Da un próximo paso', href: '/proximos-pasos/' };

export const SEASON_CONTENT = Object.freeze({
  adviento: {
    name: 'Adviento',
    greeting: 'Preparamos el camino para Jesús',
    glyph: 'candle',
    verse: { ref: 'Isaías 9:2', text: 'El pueblo que andaba en tinieblas vio gran luz; los que moraban en tierra de sombra de muerte, luz resplandeció sobre ellos.' },
    message: 'Estas semanas antes de la Navidad recordamos que la luz llegó al mundo en Jesús, y que hay lugar para ti en su mesa.',
    cta: { label: 'El significado de la Navidad', href: '/navidad/' },
  },
  navidad: {
    name: 'Navidad',
    greeting: 'Emanuel, Dios con nosotros',
    glyph: 'star',
    verse: { ref: 'Lucas 2:10–11', text: 'Pero el ángel les dijo: No temáis; porque he aquí os doy nuevas de gran gozo, que será para todo el pueblo: que os ha nacido hoy, en la ciudad de David, un Salvador, que es CRISTO el Señor.' },
    message: 'Celebramos que Dios se hizo hombre para salvarnos. Esa es la noticia que da sentido a todo lo demás.',
    cta: { label: 'Conoce la historia', href: '/navidad/' },
  },
  'ano-nuevo': {
    name: 'Año Nuevo',
    greeting: 'Nuevas son cada mañana',
    glyph: 'sunrise',
    verse: { ref: 'Lamentaciones 3:22–23', text: 'Por la misericordia de Jehová no hemos sido consumidos, porque nunca decayeron sus misericordias. Nuevas son cada mañana; grande es tu fidelidad.' },
    message: 'Empieza el año cerca de Dios y de una familia que ora contigo.',
    cta: VISIT,
  },
  reyes: {
    name: 'Día de Reyes',
    greeting: 'Vinieron a adorarle',
    glyph: 'star',
    verse: { ref: 'Mateo 2:10–11', text: 'Y al ver la estrella, se regocijaron con muy grande gozo. Y al entrar en la casa, vieron al niño con su madre María, y postrándose, lo adoraron; y abriendo sus tesoros, le ofrecieron presentes: oro, incienso y mirra.' },
    message: 'Los sabios siguieron la estrella hasta Jesús. Él sigue recibiendo a todo el que lo busca.',
    cta: { label: 'El significado de la Navidad', href: '/navidad/' },
  },
  'semana-santa': {
    name: 'Semana Santa',
    greeting: 'El camino a la cruz',
    glyph: 'cross',
    verse: { ref: 'Isaías 53:5', text: 'Mas él herido fue por nuestras rebeliones, molido por nuestros pecados; el castigo de nuestra paz fue sobre él, y por su llaga fuimos nosotros curados.' },
    message: 'Recorremos los días de la entrega de Jesús, de la entrada en Jerusalén a la cruz, sabiendo cómo termina la historia.',
    cta: { label: 'Vive la Semana Santa', href: '/semana-santa/' },
  },
  resurreccion: {
    name: 'Resurrección',
    greeting: '¡Cristo ha resucitado!',
    glyph: 'dawn',
    verse: { ref: 'Mateo 28:6', text: 'No está aquí, pues ha resucitado, como dijo. Venid, ved el lugar donde fue puesto el Señor.' },
    message: 'La tumba está vacía. La muerte no tiene la última palabra, y esa esperanza es para ti.',
    cta: { label: 'De la cruz a la tumba vacía', href: '/semana-santa/' },
  },
  pentecostes: {
    name: 'Pentecostés',
    greeting: 'El Espíritu prometido',
    glyph: 'flame',
    verse: { ref: 'Hechos 2:1–2', text: 'Cuando llegó el día de Pentecostés, estaban todos unánimes juntos. Y de repente vino del cielo un estruendo como de un viento recio que soplaba, el cual llenó toda la casa donde estaban sentados;' },
    message: 'Recordamos el día en que el Espíritu Santo llenó a la iglesia y la envió a anunciar a Jesús.',
    cta: VISIT,
  },
  'dia-madres': {
    name: 'Día de las Madres',
    greeting: 'Feliz Día de las Madres',
    glyph: 'heart',
    verse: { ref: 'Proverbios 31:28–29', text: 'Se levantan sus hijos y la llaman bienaventurada; Y su marido también la alaba: Muchas mujeres hicieron el bien; Mas tú sobrepasas a todas.' },
    message: 'Damos gracias a Dios por cada mamá de nuestra familia. Tráela el domingo; queremos celebrarla.',
    cta: VISIT,
  },
  'dia-padre': {
    name: 'Día del Padre',
    greeting: 'Feliz Día del Padre',
    glyph: 'shield',
    verse: { ref: 'Salmos 103:13', text: 'Como el padre se compadece de los hijos, Se compadece Jehová de los que le temen.' },
    message: 'Honramos a los papás de nuestra iglesia y al Padre que nos ama a todos.',
    cta: VISIT,
  },
  'accion-de-gracias': {
    name: 'Acción de Gracias',
    greeting: 'Dad gracias en todo',
    glyph: 'wheat',
    verse: { ref: 'Salmos 107:1', text: 'Alabad a Jehová, porque él es bueno; Porque para siempre es su misericordia.' },
    message: 'Hacemos memoria de lo que Dios ha hecho y se lo agradecemos juntos. Ven a dar gracias con nosotros.',
    cta: { label: 'Razones para dar gracias', href: '/accion-de-gracias/' },
  },
  invierno: {
    name: 'Invierno',
    greeting: 'Más blanco que la nieve',
    glyph: 'flake',
    verse: { ref: 'Isaías 1:18', text: 'Venid luego, dice Jehová, y estemos a cuenta: si vuestros pecados fueren como la grana, como la nieve serán emblanquecidos; si fueren rojos como el carmesí, vendrán a ser como blanca lana.' },
    message: 'Dios ofrece un comienzo limpio a quien se acerca a Él.',
    cta: STEPS,
  },
  primavera: {
    name: 'Primavera',
    greeting: 'Todas son hechas nuevas',
    glyph: 'sprout',
    verse: { ref: '2 Corintios 5:17', text: 'De modo que si alguno está en Cristo, nueva criatura es; las cosas viejas pasaron; he aquí todas son hechas nuevas.' },
    message: 'En Cristo, lo viejo pasó. Dios sigue restaurando vidas en Lexington.',
    cta: STEPS,
  },
  verano: {
    name: 'Verano',
    greeting: 'Él conforta el alma',
    glyph: 'sun',
    verse: { ref: 'Salmos 23:3', text: 'Confortará mi alma; Me guiará por sendas de justicia por amor de su nombre.' },
    message: 'Descansa en Dios este verano. Te esperamos el domingo a las 2:00 PM.',
    cta: VISIT,
  },
  otono: {
    name: 'Otoño',
    greeting: 'Su palabra permanece',
    glyph: 'leaf',
    verse: { ref: 'Isaías 40:8', text: 'Sécase la hierba, marchítase la flor; mas la palabra del Dios nuestro permanece para siempre.' },
    message: 'Las estaciones cambian; la Palabra de Dios no. Ven a escucharla con nosotros.',
    cta: VISIT,
  },
});
