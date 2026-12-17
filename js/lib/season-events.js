/* ============================================================================
 * /js/lib/season-events.js — events inside a holiday window (D-044)
 * ----------------------------------------------------------------------------
 * Repository for the holiday pages' «Celebra con nosotros» list. Reads the
 * one-off calendar events (`events`) and the registration events
 * (`special_events`) whose start falls on a CHURCH day (America/New_York)
 * between `start` and `end`, inclusive, merged and sorted by start.
 *
 * Never throws: returns { data: [], error: null } on success or an empty
 * list plus the error text, so the page can show its error state.
 *
 * Usage:
 *   import { fetchSeasonEvents } from '/js/lib/season-events.js';
 *   const { data, error } = await fetchSeasonEvents({ start: '2026-11-29', end: '2027-01-06' });
 *   // data: [{ kind: 'event'|'special', id, title, slug?, startsAt: Date, location, imageUrl, row }]
 * ========================================================================== */
import { sb } from '/js/lib/supabase.js';
import { isPubliclyVisible } from '/js/lib/special-events.js';

const TZ = 'America/New_York';
const DAY_MS = 86_400_000;
const NO_DB = 'No hay conexión con la base de datos.';

const nyDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** 'YYYY-MM-DD' of an instant, in church time. */
const churchDay = (d) => nyDay.format(d);

/**
 * Events starting on a church day in [start, end] ('YYYY-MM-DD', inclusive).
 * The query pads a day each side (UTC vs New York) and the exact church-day
 * test runs here.
 */
export async function fetchSeasonEvents({ start, end } = {}) {
  if (!sb) return { data: [], error: NO_DB };
  if (!start || !end) return { data: [], error: null };

  const from = new Date(Date.parse(`${start}T00:00:00Z`) - DAY_MS).toISOString();
  const to = new Date(Date.parse(`${end}T00:00:00Z`) + 2 * DAY_MS).toISOString();

  const [evt, reg] = await Promise.all([
    sb.from('events')
      .select('id,title,starts_at,location,image_url')
      .gte('starts_at', from).lt('starts_at', to)
      .order('starts_at', { ascending: true }),
    sb.from('special_events')
      .select('id,title,slug,event_at,ends_at,location,image_url,registration_open')
      .gte('event_at', from).lt('event_at', to)
      .order('event_at', { ascending: true }),
  ]);

  const error = evt.error || reg.error;
  if (evt.error) console.warn('[season-events] events:', evt.error.message);
  if (reg.error) console.warn('[season-events] special_events:', reg.error.message);

  const inWindow = (d) => {
    if (!d || Number.isNaN(d.getTime())) return false;
    const day = churchDay(d);
    return day >= start && day <= end;
  };

  const events = (evt.data ?? []).map((r) => ({
    kind: 'event',
    id: r.id,
    title: r.title || 'Evento',
    startsAt: r.starts_at ? new Date(r.starts_at) : null,
    location: r.location || '',
    imageUrl: r.image_url || '',
    row: r,
  }));

  const special = (reg.data ?? [])
    .filter((r) => isPubliclyVisible(r))
    .map((r) => ({
      kind: 'special',
      id: r.id,
      slug: r.slug,
      title: r.title || 'Evento',
      startsAt: r.event_at ? new Date(r.event_at) : null,
      location: r.location || '',
      imageUrl: r.image_url || '',
      row: r,
    }));

  const data = [...events, ...special]
    .filter((e) => inWindow(e.startsAt))
    .sort((a, b) => a.startsAt - b.startsAt);

  return { data, error: error && !data.length ? error.message : null };
}
