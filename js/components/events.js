import { esc } from '/js/utils/escape.js';
import { richToPlain } from '/js/lib/sanitize-html.js';
// /js/events.js — dual-mode renderer (simple grid OR month accordion)
// Usage: window.Rail.setEvents([{ id, title, date:'YYYY-MM-DD', time?, location?, image?, url?, description?, starts_at? }])
(() => {
  'use strict';

  const $all = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const el = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  const pad = (n) => String(n).padStart(2, '0');

  const TZ = 'America/New_York';

  const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  // Events at the church don't repeat its address on every row.
  const AT_CHURCH = /2601\s+clays\s+mill/i;

  /* ========== date helpers ========== */
  const todayKey = () => {
    // YYYY-MM-DD in Lexington timezone, stable for all viewers
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const get = (t) => parts.find(p => p.type === t)?.value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  };

  const isUpcoming = (ev) => (ev?.date || '') >= todayKey();
  const byDateAsc = (a, b) => (a.date > b.date) - (a.date < b.date);
  const monthKey = (dateStr = '') => { const [y, m] = dateStr.split('-'); return (y && m) ? `${y}-${m}` : ''; };
  const monthLabel = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString('es', { month: 'long' }).toUpperCase();
  };

  // MM/DD/YYYY
  const fmtDate = (dateStr) => {
    const [y, m, d] = (dateStr || '').split('-').map(Number);
    if (!(y && m && d)) return dateStr || '';
    // "jueves, 18 de diciembre" — a calendar date, so no timezone conversion.
    const s = new Date(y, m - 1, d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  /* ========== time parsing & calendar link (Google) ========== */
  const fmtUTC = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  const fmtDateCompact = (d) => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());

  function zonedLocalToDate(dateStr, timeStr, timeZone = TZ) {
    const [Y, M, D] = (dateStr || '').split('-').map(Number);
    if (!Y || !M || !D) return new Date(NaN);

    let hh = 9, mm = 0; // default 09:00 if missing
    if (timeStr) {
      const clean = String(timeStr).replace(/\s+/g, ' ').trim().toUpperCase();
      // Accept: "7pm", "7:00 PM", "19:00", "07:00PM"
      const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
      const m24 = clean.match(/^(\d{1,2})(?::(\d{2}))$/);

      if (m12) {
        hh = Number(m12[1]); mm = Number(m12[2] || '0');
        const ap = m12[3];
        if (ap === 'PM' && hh !== 12) hh += 12;
        if (ap === 'AM' && hh === 12) hh = 0;
      } else if (m24) {
        hh = Number(m24[1]); mm = Number(m24[2] || '0');
      }
    }

    let guess = new Date(Date.UTC(Y, M - 1, D, hh, mm, 0));

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(guess);

    const get = (t) => Number(parts.find(p => p.type === t)?.value);
    const y2 = get('year'), mo2 = get('month'), d2 = get('day'), h2 = get('hour'), mi2 = get('minute');

    const desiredMinutes = (((Y * 13 + M) * 32 + D) * 24 + hh) * 60 + mm;
    const gotMinutes = (((y2 * 13 + mo2) * 32 + d2) * 24 + h2) * 60 + mi2;
    const diffMin = desiredMinutes - gotMinutes;

    guess = new Date(guess.getTime() + diffMin * 60000);
    return guess;
  }

  function parseCardTimes(ev) {
    if (ev?.starts_at) {
      const start = new Date(ev.starts_at);
      if (!isFinite(start)) return { allDay: true, start: null, end: null };

      if (!ev.time) {
        const base = ev.date || '';
        if (base) {
          const s = zonedLocalToDate(base, '12:00 AM', TZ);
          const e = new Date(s.getTime() + 86400000);
          return { allDay: true, start: s, end: e };
        }
        const end = new Date(start.getTime() + 86400000);
        return { allDay: true, start, end };
      }

      const [t1, t2] = ev.time.split(/–|—|-|to/i).map(s => s.trim());
      const base = ev.date || '';
      const start2 = base ? zonedLocalToDate(base, t1, TZ) : start;
      const end2 = (base && t2) ? zonedLocalToDate(base, t2, TZ) : new Date(start2.getTime() + 3600000);
      return { allDay: false, start: start2, end: end2 };
    }

    const base = ev.date || '';
    if (!base) return { allDay: true, start: null, end: null };

    if (!ev.time) {
      const start = zonedLocalToDate(base, '12:00 AM', TZ);
      const end = new Date(start.getTime() + 86400000);
      return { allDay: true, start, end };
    }

    const [t1, t2] = ev.time.split(/–|—|-|to/i).map(s => s.trim());
    const start = zonedLocalToDate(base, t1, TZ);
    const end = t2 ? zonedLocalToDate(base, t2, TZ) : new Date(start.getTime() + 3600000);
    return { allDay: false, start, end };
  }

  function buildGoogleCalUrl(ev) {
    const { allDay, start, end } = parseCardTimes(ev);
    if (!start || !end) return '#';
    const dates = allDay ? `${fmtDateCompact(start)}/${fmtDateCompact(end)}` : `${fmtUTC(start)}/${fmtUTC(end)}`;
    const qs = new URLSearchParams({
      action: 'TEMPLATE',
      text: ev.title || 'Evento',
      dates,
      details: richToPlain(ev.description),
      location: ev.location || ''
    });
    return `https://calendar.google.com/calendar/render?${qs.toString()}`;
  }

  // One compact row: the date (a serif numeral over the month), the title with
  // the weekday and time (and where, if not at the church), and the flyer as a
  // thumbnail. The whole row opens the event. Screen readers get the full date.
  // rail = a swipeable card led by the flyer (data-events-style="rail").
  // thumb = false drops the flyer thumbnail (the spotlight shows it large).
  function makeCard(ev, rail = false, thumb = true) {
    const title = ev.title || 'Evento';
    const article = el('article', rail ? 'event event--rail' : 'event');
    article.setAttribute('role', 'listitem');

    const hasLink = !!ev.id;
    const tag = hasLink ? 'a' : 'div';
    const hrefAttr = hasLink ? `href="/eventos/evento.html?id=${encodeURIComponent(ev.id)}"` : '';
    const [y, m, d] = (ev.date || '').split('-').map(Number);
    // "7:00 PM" never breaks before the PM.
    const time = ev.time ? String(ev.time).replace(/\s+(?=(AM|PM|a\.\s?m\.|p\.\s?m\.)$)/i, ' ') : '';
    const weekday = d ? new Date(y, m - 1, d).toLocaleDateString('es', { weekday: 'long' }) : '';
    const short = [weekday && weekday[0].toUpperCase() + weekday.slice(1), time].filter(Boolean).join(', ');
    const full = [fmtDate(ev.date), time].filter(Boolean).join(', ');
    const place = ev.location && !AT_CHURCH.test(ev.location) ? ev.location : '';

    const date = d ? `<span class="event__date" aria-hidden="true"><span class="event__day">${d}</span><span class="event__month">${MONTHS_SHORT[(m || 1) - 1]}</span></span>` : '';
    const body = `<div class="event__body">
          <h3 class="event__title">${esc(title)}</h3>
          <span class="event__when"><span aria-hidden="true">${esc(d ? short : full)}</span><span class="sr-only">${esc(full)}</span></span>
          ${place ? `<span class="event__place">${esc(place)}</span>` : ''}
        </div>`;

    if (rail) {
      article.innerHTML = `
      <${tag} class="event__linkwrap" ${hrefAttr}>
        <span class="event__poster">${ev.image ? `<img src="${esc(ev.image)}" alt="" loading="lazy" decoding="async" width="480" height="480">` : ''}</span>
        <div class="event__meta">${date}${body}</div>
      </${tag}>`;
      return article;
    }

    article.innerHTML = `
      <${tag} class="event__linkwrap" ${hrefAttr}>
        ${date}
        ${body}
        ${ev.image && thumb ? `<span class="event__thumb"><img src="${esc(ev.image)}" alt="" loading="lazy" decoding="async" width="96" height="96"></span>` : ''}
      </${tag}>
    `;
    return article;
  }

  // Spotlight (data-events-style="spotlight"): the next event as a large flyer,
  // the following ones as rows beside it. Hovering a row (fine pointers) or
  // focusing it previews that event in the large slot; leaving the rows brings
  // the next event back. A tap or click on a row opens it, as everywhere.
  const SPOT_ROWS = 5;
  const spotHover = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  const spotReduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  // "Hoy" / "Mañana" / "En 3 días", counted in church days.
  function relativeDay(dateStr) {
    const [y, m, d] = (dateStr || '').split('-').map(Number);
    const [ty, tm, td] = todayKey().split('-').map(Number);
    if (!(y && m && d)) return '';
    const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
    if (days <= 0) return 'Hoy';
    if (days === 1) return 'Mañana';
    if (days < 14) return `En ${days} días`;
    const weeks = Math.round(days / 7);
    return weeks <= 8 ? `En ${weeks} semanas` : '';
  }

  function spotInner(ev) {
    const href = ev.id ? `/eventos/evento.html?id=${encodeURIComponent(ev.id)}` : '';
    const tag = href ? 'a' : 'div';
    const [, m, d] = (ev.date || '').split('-').map(Number);
    const time = ev.time ? String(ev.time).replace(/\s+(?=(AM|PM|a\.\s?m\.|p\.\s?m\.)$)/i, ' ') : '';
    const when = [fmtDate(ev.date), time].filter(Boolean).join(', ');
    const place = ev.location && !AT_CHURCH.test(ev.location) ? ev.location : '';
    const rel = relativeDay(ev.date);
    const media = ev.image
      ? `<img class="event-spot__img" src="${esc(ev.image)}" alt="" width="1200" height="1000" decoding="async">`
      : (d ? `<span class="event-spot__date" aria-hidden="true"><span class="event-spot__day">${d}</span><span class="event-spot__month">${MONTHS_SHORT[(m || 1) - 1]}</span></span>` : '');
    return `
      <${tag} class="event-spot__link"${href ? ` href="${esc(href)}"` : ''}>
        <span class="event-spot__media">${media}${rel ? `<span class="event-spot__rel">${esc(rel)}</span>` : ''}</span>
        <span class="event-spot__body">
          <h3 class="event-spot__title">${esc(ev.title || 'Evento')}</h3>
          <span class="event-spot__when">${esc(when)}</span>
          ${place ? `<span class="event-spot__place">${esc(place)}</span>` : ''}
          ${href ? '<span class="event-spot__more">Ver detalles</span>' : ''}
        </span>
      </${tag}>`;
  }

  function showSpot(grid, i) {
    const items = grid._spotItems;
    const feature = grid.querySelector('.event-spot');
    if (!items?.[i] || !feature || grid._spotShown === i) return;
    grid._spotShown = i;
    grid.querySelectorAll('.event[data-spot]').forEach(row => row.classList.toggle('is-previewed', Number(row.dataset.spot) === i));
    const swap = () => {
      feature.innerHTML = spotInner(items[grid._spotShown]);
      feature.classList.remove('is-swapping');
    };
    clearTimeout(grid._spotTimer);
    if (spotReduce?.matches) { swap(); return; }
    feature.classList.add('is-swapping');
    grid._spotTimer = setTimeout(swap, 120);
  }

  function wireSpotlight(grid) {
    if (grid._spotWired) return;
    grid._spotWired = true;
    const rowOf = (node) => node?.closest?.('.event[data-spot]');
    const preload = () => {
      if (grid._spotPreloaded) return;
      grid._spotPreloaded = true;
      (grid._spotItems || []).forEach(ev => { if (ev.image) new Image().src = ev.image; });
    };
    grid.addEventListener('pointerover', (e) => {
      if (!spotHover?.matches) return;
      const row = rowOf(e.target);
      if (!row) return;
      preload();
      showSpot(grid, Number(row.dataset.spot));
    });
    grid.addEventListener('pointerleave', () => {
      if (!rowOf(document.activeElement) || !grid.contains(document.activeElement)) showSpot(grid, 0);
    });
    grid.addEventListener('focusin', (e) => {
      const row = rowOf(e.target);
      if (row) showSpot(grid, Number(row.dataset.spot));
    });
    grid.addEventListener('focusout', (e) => {
      if (!grid.contains(e.relatedTarget)) showSpot(grid, 0);
    });
  }

  function renderSpotlight(container, list) {
    if (!container) return;
    const items = list.slice(0, SPOT_ROWS + 1);
    container.classList.add('events__grid--spotlight');
    container.hidden = false;

    const feature = el('article', 'event-spot');
    feature.setAttribute('role', 'listitem');
    feature.innerHTML = spotInner(items[0]);

    const frag = document.createDocumentFragment();
    frag.appendChild(feature);
    items.slice(1).forEach((ev, i) => {
      const row = makeCard(ev, false, false);
      row.dataset.spot = String(i + 1);
      frag.appendChild(row);
    });
    container.replaceChildren(frag);

    container._spotItems = items;
    container._spotShown = 0;
    container._spotPreloaded = false;
    wireSpotlight(container);
  }

  function makeMonthAccordionItem(ymKey, events, startOpen = false) {
    const item = el('div', 'accordion-faq__item');

    const btn = el('button', 'accordion-faq__question');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', String(!!startOpen));
    btn.innerHTML = `
      <span>${monthLabel(ymKey)}</span>
      <span class="accordion-faq__icon" aria-hidden="true">
        <svg class="accordion-faq__chevron" viewBox="0 0 24 24" fill="none">
          <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <svg class="accordion-faq__x" viewBox="0 0 24 24" fill="none">
          <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    `;

    const panel = el('div', 'accordion-faq__answer');
    if (startOpen) panel.classList.add('open');

    const grid = el('div', 'events__grid events__grid--accordion');
    grid.setAttribute('role', 'list');
    grid.style.justifyContent = 'start';
    grid.style.alignContent = 'start';

    const frag = document.createDocumentFragment();
    events.forEach(ev => frag.appendChild(makeCard(ev)));
    grid.appendChild(frag);
    panel.appendChild(grid);

    if (window.initAnimations) requestAnimationFrame(() => window.initAnimations());

    // Claim this button so the shared setupFAQAccordion() in app/ui.js never
    // also binds it (that double-binding is the intermittent "dropdown doesn't
    // open" bug — both handlers toggled .open and cancelled each other out).
    btn.dataset.faqWired = '1';
    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      panel.classList.toggle('open', !expanded);
      if (!expanded && window.initAnimations) requestAnimationFrame(() => window.initAnimations());
    });

    item.appendChild(btn);
    item.appendChild(panel);
    return item;
  }

  function renderSimpleGrid(container, list, rail = false) {
    if (!container) return;
    container.classList.toggle('events__grid--rail', rail);
    container.hidden = false;
    container.innerHTML = '';

    container.style.justifyContent = 'start';
    container.style.alignContent = 'start';

    const frag = document.createDocumentFragment();
    list.forEach(ev => frag.appendChild(makeCard(ev, rail)));
    container.appendChild(frag);

    if (window.initAnimations) requestAnimationFrame(() => window.initAnimations());
  }

  function renderMonthAccordion(section, list) {
    const placeholder = section.querySelector('.events__grid, #events-grid');
    if (placeholder) placeholder.hidden = true;


    let hostWrapper = section.querySelector('[data-months] .accordion-faq__wrapper');
    if (!hostWrapper) {
      const shell = el('section', 'section--accordion-faq');
      shell.setAttribute('data-months', '');
      hostWrapper = el('div', 'accordion-faq__wrapper');
      shell.appendChild(hostWrapper);

      const header = section.querySelector('.events__header');
      if (header && header.nextSibling) section.insertBefore(shell, header.nextSibling);
      else section.appendChild(shell);
    }

    hostWrapper.style.display = 'flex';
    hostWrapper.style.flexDirection = 'column';
    hostWrapper.style.alignItems = 'center';
    if (!hostWrapper.style.gap) hostWrapper.style.gap = '1.25rem';

    hostWrapper.innerHTML = '';

    const buckets = new Map();
    for (const ev of list) {
      const k = monthKey(ev.date || '');
      if (!k) continue;
      (buckets.get(k) || buckets.set(k, []).get(k)).push(ev);
    }

    const frag = document.createDocumentFragment();
    [...buckets.keys()].sort().forEach(k => {
      frag.appendChild(makeMonthAccordionItem(k, buckets.get(k), false));
    });
    hostWrapper.appendChild(frag);
  }

  function renderInto(section, allEvents) {
    const monthMode = section.hasAttribute('data-month-accordion');
    const grid = section.querySelector('.events__grid, #events-grid');
    const empty = section.querySelector('.events__empty');

    const limitAttr = section.getAttribute('data-limit');
    const limit = limitAttr ? Math.max(0, parseInt(limitAttr, 10) || 0) : 0;

    let list = (allEvents || []).filter(isUpcoming).sort(byDateAsc);
    if (limit > 0) list = list.slice(0, limit);

    if (!list.length) {
      if (empty) empty.hidden = false;
      if (grid) { grid.hidden = false; grid.innerHTML = ''; }
      const hostWrapper = section.querySelector('[data-months] .accordion-faq__wrapper');
      if (hostWrapper) hostWrapper.innerHTML = '';
      return;
    }

    if (empty) empty.hidden = true;

    if (monthMode) renderMonthAccordion(section, list);
    else if (section.dataset.eventsStyle === 'spotlight') renderSpotlight(grid, list);
    else renderSimpleGrid(grid, list, section.dataset.eventsStyle === 'rail');
  }

  const getSections = () => $all('[data-events]');

  window.Rail = Object.assign(window.Rail || {}, {
    setEvents(allEvents = []) {
      getSections().forEach(sec => renderInto(sec, allEvents));
    },
    init(section) {
      // Loading until main.js hands over the rows (an empty array then shows
      // the empty message; a failed fetch does the same).
      if (!section) return;
      const grid = section.querySelector('.events__grid, #events-grid');
      const empty = section.querySelector('.events__empty');
      if (empty) empty.hidden = true;
      if (grid) grid.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Cargando...</div>';
    },
    buildGoogleCalUrl
  });
})();