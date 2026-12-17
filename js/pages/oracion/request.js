/* ============================================================================
 * /js/pages/oracion/request.js — «Escribe tu petición» (D-042)
 * ----------------------------------------------------------------------------
 * The prayer request on /oracion/, one step at a time: topics (optional
 * toggle buttons), the request itself (10–2000 characters), contact (none, or
 * a phone and/or an email) with an optional name, then a review. «La veta»
 * above the slip fills as each step is done; when the request is sent the
 * slip rises into the line and the line closes. Errors are inline
 * (role="alert", the js/lib/forms.js contract), focus moves to each step's
 * heading, and Enter in a field moves on.
 *
 * Sends { kind: 'oracion', … } to the contact-submit Edge Function, which
 * emails it to the church; nothing is stored. The human check
 * (js/lib/captcha.js) runs first. Supabase is imported only when sending, so
 * the steps work even if its CDN is down, and every failure keeps the
 * visitor's text and offers their own email app or the phone instead.
 *
 * Usage: import { initRequest } from './request.js'; initRequest(form);
 * ========================================================================== */
import { html } from '/js/utils/escape.js';
import { render } from '/js/utils/render.js';
import { runCodeCaptchaModal, preloadCodeCaptcha } from '/js/lib/captcha.js';
import { isValidEmail, isValidUSPhone, formatUSPhoneNational } from '/js/lib/validators.js';

const STEPS = 4;
const MIN_CHARS = 10;
const MAX_CHARS = 2000;
// How much of «la veta» shows on each step; the last stretch closes on send.
const PROGRESS = [4, 25, 50, 75];
const RISE_MS = 1000;
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_IN_OUT = 'cubic-bezier(.65, 0, .35, 1)';
const CHURCH_EMAIL = 'contactanos@irdlex.org';
const CHURCH_PHONE = '(859) 270-8521';
const CHURCH_TEL = '+18592708521';

// The hint above the request follows the topics chosen in step 1.
const PROMPTS = {
  none: 'Escríbelo con tus palabras, como se lo contarías a alguien de confianza. Si es por otra persona, dinos quién es.',
  many: 'Un poco de cada cosa, con tus palabras. Si es por otra persona, dinos quién es.',
  Salud: 'Dinos por quién oramos y qué está pasando: un diagnóstico, una operación, una recuperación.',
  Familia: '¿Por quién de tu familia oramos, y qué está pasando en casa?',
  'Trabajo y finanzas': '¿Qué necesitas? Un empleo, una decisión, salir de una deuda.',
  'Fe y vida espiritual': '¿Cómo estás con Dios? No hace falta tener las palabras correctas.',
  Duelo: 'Si quieres, dinos el nombre de quien partió y cómo estás tú.',
  Gratitud: '¿Qué hizo Dios? Daremos gracias contigo.',
  'Otra cosa': 'Escríbelo con tus palabras, como lo dirías en voz alta.',
};

const FAILED = 'No pudimos enviar tu petición desde aquí. Tu texto sigue en el formulario: puedes intentarlo de nuevo, enviarla desde tu correo o llamarnos, y oraremos por ti.';
const OFFLINE = 'No hay conexión en este momento. Tu texto sigue en el formulario: revisa tu conexión e inténtalo de nuevo, o envíala desde tu correo.';

const motionOk = () => document.documentElement.classList.contains('motion');

/** Inline error under a field (or a group of fields), announced on insert. */
function setFieldError(fields, message, host) {
  const list = [].concat(fields);
  const err = document.createElement('p');
  err.className = 'ora-error';
  err.id = `${list[0].id}-error`;
  err.setAttribute('role', 'alert');
  err.textContent = message;
  (host ?? list[0].closest('.ora-field')).append(err);
  for (const el of list) {
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', `${el.getAttribute('aria-describedby') ?? ''} ${err.id}`.trim());
  }
}

function clearErrors(scope) {
  if (!scope) return;
  scope.querySelectorAll('.ora-error').forEach((p) => p.remove());
  scope.querySelectorAll('[aria-invalid]').forEach((el) => {
    el.removeAttribute('aria-invalid');
    const rest = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && !id.endsWith('-error'));
    if (rest.length) el.setAttribute('aria-describedby', rest.join(' '));
    else el.removeAttribute('aria-describedby');
  });
}

async function loadClient() {
  try {
    return (await import('/js/lib/supabase.js')).sb;
  } catch (e) {
    console.warn('[oracion] supabase unavailable:', e?.message ?? e);
    return null;
  }
}

export function initRequest(form) {
  const card = form.closest('[data-request]');
  const stage = card?.querySelector('[data-stage]');
  const done = card?.querySelector('[data-done]');
  if (!card || !stage || !done) return;

  const progress = card.querySelector('.ora-progress');
  const veta = card.querySelector('.ora-veta');
  const stepCount = card.querySelector('[data-step-count]');
  const stepNow = card.querySelector('[data-step-now]');
  const steps = [...form.querySelectorAll('[data-step]')];
  const topics = [...form.querySelectorAll('[data-topic]')];
  const prompt = form.querySelector('[data-prompt]');
  const message = form.querySelector('#ora-message');
  const counter = form.querySelector('[data-counter]');
  const reach = form.querySelector('[data-reach]');
  const phone = form.querySelector('#ora-phone');
  const email = form.querySelector('#ora-email');
  const nameInput = form.querySelector('#ora-name');
  const honey = form.querySelector('input[name="_honey"]');
  const review = form.querySelector('[data-review]');
  const back = form.querySelector('[data-back]');
  const next = form.querySelector('[data-next]');
  const sendError = form.querySelector('[data-send-error]');
  const doneTitle = done.querySelector('[data-done-title]');
  const doneContact = done.querySelector('[data-done-contact]');

  let current = 1;
  let editing = false;   // came back from the review to change one step
  let busy = false;

  const selectedTopics = () => topics.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.topic);
  const wantsContact = () => form.querySelector('input[name="contact"]:checked')?.value === 'si';

  function updatePrompt() {
    const chosen = selectedTopics();
    prompt.textContent = chosen.length === 0 ? PROMPTS.none
      : chosen.length === 1 ? (PROMPTS[chosen[0]] ?? PROMPTS.none)
        : PROMPTS.many;
  }

  const updateCount = () => { counter.textContent = `${message.value.length} de ${MAX_CHARS}`; };
  const setProgress = (percent) => veta.style.setProperty('--progress', `${percent}%`);

  // The step heading takes focus; keep the line and the heading in view.
  function bringIntoView() {
    const top = progress.getBoundingClientRect().top;
    const margin = parseFloat(getComputedStyle(progress).scrollMarginTop) || 0;
    if (top < margin || top > window.innerHeight * 0.6) {
      progress.scrollIntoView({ block: 'start', behavior: motionOk() ? 'smooth' : 'auto' });
    }
  }

  function renderReview() {
    const chosen = selectedTopics();
    const name = nameInput.value.trim();
    const p = phone.value.trim();
    const e = email.value.trim();
    const how = [p && `teléfono ${formatUSPhoneNational(p)}`, e && `correo ${e}`].filter(Boolean).join(' y ');
    const edit = (to, what) => html`<button type="button" class="ird-btn ird-btn--link ora-review__edit" data-goto="${to}">Cambiar<span class="sr-only"> ${what}</span></button>`;
    render(review, html`
      <div class="ora-review__row"><dt>Temas</dt><dd><span>${chosen.length ? chosen.join(', ') : 'Ninguno elegido'}</span>${edit(1, 'los temas')}</dd></div>
      <div class="ora-review__row"><dt>Tu petición</dt><dd><span class="ora-review__text">${message.value.trim()}</span>${edit(2, 'tu petición')}</dd></div>
      <div class="ora-review__row"><dt>Contacto</dt><dd><span>${wantsContact() ? `Sí, por ${how}.` : 'No hace falta contactarte.'}</span>${edit(3, 'el contacto')}</dd></div>
      <div class="ora-review__row"><dt>Nombre</dt><dd><span>${name || 'Sin nombre'}</span>${edit(3, 'tu nombre')}</dd></div>`);
  }

  function clearSendError() {
    sendError.innerHTML = '';
  }

  function mailtoHref() {
    const chosen = selectedTopics();
    const lines = [];
    if (chosen.length) lines.push(`Temas: ${chosen.join(', ')}`, '');
    lines.push(message.value.trim());
    const name = nameInput.value.trim();
    if (name) lines.push('', name);
    if (wantsContact() && phone.value.trim()) lines.push(`Teléfono: ${phone.value.trim()}`);
    return `mailto:${CHURCH_EMAIL}?subject=${encodeURIComponent('Petición de oración')}&body=${encodeURIComponent(lines.join('\r\n'))}`;
  }

  function showSendError(text, { offer = true } = {}) {
    sendError.innerHTML = html`
      <p class="ora-send-error__text">${text}</p>
      ${offer ? html`<p class="ora-send-error__ways"><a href="${mailtoHref()}">Enviarla desde mi correo</a><a href="tel:${CHURCH_TEL}">Llamar al ${CHURCH_PHONE}</a></p>` : ''}`;
  }

  function validate(n) {
    clearErrors(steps[n - 1]);
    if (n === 2 && message.value.trim().length < MIN_CHARS) {
      setFieldError(message, `Escribe al menos ${MIN_CHARS} caracteres, para que sepamos cómo orar.`);
      message.focus();
      return false;
    }
    if (n === 3 && wantsContact()) {
      const p = phone.value.trim();
      const e = email.value.trim();
      if (!p && !e) {
        setFieldError([phone, email], 'Escribe un teléfono o un correo para que podamos contactarte.', reach);
        phone.focus();
        return false;
      }
      const errors = [];
      if (p && !isValidUSPhone(p)) errors.push([phone, 'Revisa el teléfono: escribe un número de EE. UU. de 10 dígitos, o déjanos tu correo.']);
      if (e && !isValidEmail(e)) errors.push([email, 'Revisa el correo: parece incompleto.']);
      if (errors.length) {
        errors.forEach(([el, text]) => setFieldError(el, text));
        errors[0][0].focus();
        return false;
      }
    }
    return true;
  }

  function go(n, { focus = true } = {}) {
    const dir = Math.sign(n - current);
    current = n;
    steps.forEach((el) => { el.hidden = Number(el.dataset.step) !== n; });
    const step = steps[n - 1];
    const last = n === STEPS;

    stepNow.textContent = String(n);
    setProgress(PROGRESS[n - 1]);
    back.hidden = n === 1;
    next.textContent = last ? 'Enviar petición' : editing ? 'Volver a revisar' : 'Siguiente';
    next.classList.toggle('ird-btn--primary', last);
    next.classList.toggle('ird-btn--ink', !last);
    if (last) renderReview();
    clearSendError();

    if (dir && motionOk()) {
      step.animate(
        [{ opacity: 0, transform: `translateX(${dir * 0.75}rem)` }, { opacity: 1, transform: 'none' }],
        { duration: 420, easing: EASE },
      );
    }
    if (focus) {
      step.querySelector('.ora-step__title').focus({ preventScroll: true });
      bringIntoView();
    }
  }

  // The slip (the form) lifts, folds into «la veta» and turns gold as the
  // line closes.
  async function rise() {
    const line = veta.getBoundingClientRect();
    const lift = form.getBoundingClientRect().top - (line.top + line.height / 2);
    const gold = getComputedStyle(veta).getPropertyValue('--seam').trim();
    for (const child of form.children) {
      child.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
    }
    setTimeout(() => setProgress(100), RISE_MS * 0.45);
    await form.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translateY(-0.5rem)', opacity: 1, offset: 0.3 },
      { transform: `translateY(${-lift}px) scaleY(0.006)`, opacity: 0.25, backgroundColor: gold, boxShadow: 'none', borderColor: 'transparent' },
    ], { duration: RISE_MS, easing: EASE_IN_OUT, fill: 'forwards' }).finished.catch(() => {});
  }

  // Swap the slip for the confirmation (or back), easing the height between.
  function swap(showDone, animate) {
    const from = stage.getBoundingClientRect().height;
    form.hidden = showDone;
    done.hidden = !showDone;
    if (!animate) return;
    const to = stage.getBoundingClientRect().height;
    stage.style.overflow = 'clip';
    stage.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 520, easing: EASE })
      .finished.catch(() => {}).finally(() => { stage.style.overflow = ''; });
    (showDone ? done : form).animate(
      [{ opacity: 0, transform: 'translateY(0.75rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 700, delay: 120, easing: EASE, fill: 'backwards' },
    );
  }

  function resetFields() {
    form.reset();
    topics.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    reach.hidden = true;
    steps.forEach(clearErrors);
    updatePrompt();
    updateCount();
  }

  async function celebrate() {
    doneContact.hidden = !wantsContact();
    const animate = motionOk();
    if (animate) await rise();
    else setProgress(100);
    stepCount.style.visibility = 'hidden';
    swap(true, animate);
    resetFields();
    doneTitle.focus({ preventScroll: true });
    bringIntoView();
  }

  function restart() {
    form.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    editing = false;
    stepCount.style.visibility = '';
    swap(false, motionOk());
    go(1);
  }

  function payload() {
    const contact = wantsContact();
    const p = contact ? phone.value.trim() : '';
    return {
      kind: 'oracion',
      name: nameInput.value.trim(),
      email: contact ? email.value.trim() : '',
      phone: p ? formatUSPhoneNational(p) : '',
      message: message.value.trim(),
      topics: selectedTopics(),
      contact,
      _honey: honey?.value ?? '',
    };
  }

  async function failureText(error) {
    if (error.name === 'FunctionsFetchError') return OFFLINE;
    let data = null;
    try { data = await error.context.json(); } catch { /* no JSON body */ }
    console.warn('[oracion] contact-submit:', error.message, data?.error ?? '');
    // The contact form's validator answers 400 without our marker: the deployed
    // function predates kind 'oracion' (it rejects a request with no name).
    if (error.context?.status === 400 && data?.kind !== 'oracion') return FAILED;
    return data?.error ? `${data.error} Tu texto sigue en el formulario.` : FAILED;
  }

  // aria-disabled, not disabled: the captcha hands focus back to this button.
  function setBusy(on) {
    busy = on;
    for (const el of [form, next, back]) {
      if (on) el.setAttribute(el === form ? 'aria-busy' : 'aria-disabled', 'true');
      else el.removeAttribute(el === form ? 'aria-busy' : 'aria-disabled');
    }
  }

  async function send() {
    setBusy(true);
    clearSendError();
    try {
      if (!(await runCodeCaptchaModal())) {
        showSendError('La verificación se cerró y tu petición no se envió. Puedes enviarla cuando quieras.', { offer: false });
        return;
      }
      next.textContent = 'Enviando…';
      const client = await loadClient();
      if (!client) {
        showSendError(FAILED);
        return;
      }
      const { error } = await client.functions.invoke('contact-submit', { body: payload() });
      if (error) {
        showSendError(await failureText(error));
        return;
      }
      await celebrate();
    } catch (e) {
      console.warn('[oracion] send:', e?.message ?? e);
      showSendError(FAILED);
    } finally {
      setBusy(false);
      if (current === STEPS) next.textContent = 'Enviar petición';
    }
  }

  // ── Wiring ────────────────────────────────────────────────────────────────
  form.querySelector('.ora-topics').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-topic]');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(btn.getAttribute('aria-pressed') !== 'true'));
    updatePrompt();
  });

  form.addEventListener('input', (e) => {
    if (e.target === message) updateCount();
    if (e.target.getAttribute?.('aria-invalid') === 'true') {
      clearErrors(e.target.closest('[data-reach]') ?? e.target.closest('.ora-field'));
    }
  });

  form.addEventListener('change', (e) => {
    if (e.target.name !== 'contact') return;
    reach.hidden = !wantsContact();
    if (reach.hidden) clearErrors(reach);
  });

  review.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-goto]');
    if (!btn || busy) return;
    editing = true;
    go(Number(btn.dataset.goto));
  });

  back.addEventListener('click', () => {
    if (!busy && current > 1) go(current - 1);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy || !validate(current)) return;
    if (current === STEPS) {
      send();
      return;
    }
    const target = editing ? STEPS : current + 1;
    if (target === STEPS) editing = false;
    go(target);
  });

  done.querySelector('[data-restart]')?.addEventListener('click', restart);

  // Fetch the verification dialog's library while the visitor is still writing.
  form.addEventListener('focusin', () => preloadCodeCaptcha().catch(() => {}), { once: true });

  updatePrompt();
  updateCount();
  go(1, { focus: false });
}
