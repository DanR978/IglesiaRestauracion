import { sb } from './supabase.js';
import { showToast } from './toast.js';
import { trackEvent } from './track.js';
import { runCodeCaptchaModal, preloadCodeCaptcha } from './captcha.js';
import { isValidEmail, isValidUSPhone, isValidName, normalizeUSPhone, formatUSPhoneNational } from './validators.js';

const FORM_SELECTOR = 'form[data-contact-form]';

// ── Accessible field errors ──────────────────────────────────────────────────
// Validation used to surface only a toast (and the toast live region was broken,
// so screen-reader users got nothing). Now each invalid field also gets
// aria-invalid + an inline role="alert" message wired via aria-describedby, and
// focus moves to the first offender. The toast stays as the visible summary.
function setFieldError(input, message) {
  if (!input) return;
  const group = input.closest('.form-group') || input.parentElement;
  let err = group.querySelector('.form-error');
  if (!err) {
    err = document.createElement('p');
    err.className = 'form-error';
    err.setAttribute('role', 'alert');
    err.id = `${input.id || input.name || 'field'}-error`;
    group.appendChild(err);
  }
  err.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  // Keep any hint the field already points to; add the error after it.
  const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  ids.add(err.id);
  input.setAttribute('aria-describedby', [...ids].join(' '));
}

function clearFieldError(input) {
  if (!input) return;
  input.removeAttribute('aria-invalid');
  const errId = `${input.id || input.name || 'field'}-error`;
  document.getElementById(errId)?.remove();
  const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errId);
  if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
  else input.removeAttribute('aria-describedby');
}

// A visual count under the message («0 de 1000»). Screen readers get the
// field's own maxlength, so the count is hidden from them rather than read
// out on every keystroke. Styles: .form-count (sections/contact-form.css).
export function setupMessageCounter(form, { minChars = 20, defaultMax = 1000 } = {}) {
  const field = form.querySelector("#message");
  if (!field) return { minChars };
  if (!field.maxLength || field.maxLength < 1) field.maxLength = defaultMax;

  const counter = document.createElement("p");
  counter.className = "form-count";
  counter.setAttribute("aria-hidden", "true");
  field.parentNode.appendChild(counter);

  const update = () => { counter.textContent = `${field.value.length} de ${field.maxLength}`; };
  field.addEventListener("input", update); update();
  return { minChars };
}

export function attachAjaxToForm(form) {
  if (!form || form.__wiredAjax) return;
  form.__wiredAjax = true;
  form.setAttribute("novalidate", "");

  if (!form.querySelector('input[name="_honey"]')) {
    const honey = document.createElement("input");
    honey.type = "text"; honey.name = "_honey"; honey.className = "form-hp"; honey.tabIndex = -1;
    honey.autocomplete = "off"; honey.setAttribute("aria-hidden", "true");
    form.appendChild(honey);
  }

  const { minChars: MIN_MSG_CHARS = 20 } = setupMessageCounter(form) || {};
  let busy = false;

  // Fetch the verification dialog's library while the visitor is still typing.
  form.addEventListener("focusin", () => preloadCodeCaptcha().catch(() => {}), { once: true });

  // Clear a field's error as soon as the user starts correcting it.
  form.addEventListener("input", (e) => {
    if (e.target.getAttribute?.("aria-invalid") === "true") clearFieldError(e.target);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault(); if (busy) return;
    busy = true;

    const emailEl = form.querySelector('input[type="email"]');
    const phoneEl = form.querySelector('input[type="tel"]');
    const nameEl  = form.querySelector("#first-name");
    const msgEl   = form.querySelector("#message");
    const consentEl = form.querySelector('input[name="consent"]');

    const email = emailEl?.value || "";
    const phone = phoneEl?.value || "";
    const name  = nameEl?.value || "";
    const msg   = msgEl?.value || "";

    // Validate everything, surface every error inline, focus the first offender.
    [nameEl, phoneEl, emailEl, msgEl, consentEl].forEach(clearFieldError);
    const errors = [];
    if (!isValidName(name))                  errors.push([nameEl,  "Escribe tu nombre (al menos 3 letras)."]);
    if (!isValidUSPhone(phone))              errors.push([phoneEl, "Escribe un teléfono de 10 dígitos."]);
    if (!isValidEmail(email))                errors.push([emailEl, "Escribe un correo válido, como nombre@ejemplo.com."]);
    if (msg.trim().length < MIN_MSG_CHARS)   errors.push([msgEl,   `El mensaje debe tener al menos ${MIN_MSG_CHARS} caracteres.`]);
    if (consentEl && !consentEl.checked)     errors.push([consentEl, "Marca la casilla para que podamos responderte."]);
    if (errors.length) {
      errors.forEach(([el, m]) => setFieldError(el, m));
      errors[0][0]?.focus();
      showToast(errors[0][1], { ok:false });
      busy = false; return;
    }

    const normalizedPhone = normalizeUSPhone(phone);
    if (!normalizedPhone) { setFieldError(phoneEl, "El teléfono no es válido."); phoneEl?.focus(); showToast("El teléfono no es válido.", { ok:false }); busy=false; return; }
    if (phoneEl) phoneEl.value = normalizedPhone;

    const human = await runCodeCaptchaModal();
    if (!human) { showToast("Verificación cancelada.", { ok:false }); busy=false; return; }

    if (!sb) { showToast("No se pudo enviar. Inténtalo más tarde.", { ok: false }); busy = false; return; }

    // The contact-submit Edge Function emails the church inbox via Resend.
    try {
      const { error } = await sb.functions.invoke("contact-submit", {
        body: {
          name, email, message: msg,
          phone: formatUSPhoneNational(phone),
          _honey: form.querySelector('input[name="_honey"]')?.value || "",
        },
      });
      if (error) {
        let text = error.name === "FunctionsFetchError"
          ? "Error de red. Revisa tu conexión."
          : "No se pudo enviar. Inténtalo de nuevo.";
        try {
          const data = await error.context.json();
          if (data?.error) text = data.error;
        } catch { /* no JSON body — keep the generic text */ }
        console.warn("[forms] contact-submit:", error.message);
        showToast(text, { ok: false });
        return;
      }
      showToast("¡Mensaje enviado! Gracias por contactarnos.", { ok: true });
      trackEvent("contact_form");
      form.reset();
    } catch {
      showToast("Error de red. Revisa tu conexión.", { ok: false });
    } finally {
      busy = false;
    }
  });
}

export function observeContainer(root) {
  const immediate = root.querySelector(FORM_SELECTOR);
  if (immediate) attachAjaxToForm(immediate);
  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1) return;
        if (n.matches?.(FORM_SELECTOR)) attachAjaxToForm(n);
        n.querySelectorAll?.(FORM_SELECTOR).forEach(attachAjaxToForm);
      });
    }
  });
  mo.observe(root, { childList: true, subtree: true });
  return mo;
}

export function initContactFormWiring() {
  const host = document.getElementById("contact-form") || document.body;
  observeContainer(host);
}

export default { setupMessageCounter, attachAjaxToForm, observeContainer, initContactFormWiring };
