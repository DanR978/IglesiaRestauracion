// supabase/functions/contact-submit/index.ts
// ─────────────────────────────────────────────────────────────────────────────
// Public "Contáctanos" form and "Pide oración" requests → email to the church
// inbox.
//
// Flow: js/lib/forms.js posts { name, phone, email, message, _honey } here
// (anon). This function drops foreign origins and honeypot hits, validates,
// and emails the message through Resend from noreply@irdlex.org with Reply-To
// set to the visitor, so "Responder" in Outlook answers them directly.
// Nothing is stored.
//
// Prayer requests (/oracion/, js/pages/oracion/request.js) post
// { kind: "oracion", name, phone, email, message, topics, contact, _honey }.
// Only the request itself is required: no name becomes "Anónimo", and a phone
// or an email is kept only when the visitor asked to be contacted (Reply-To
// only with an email). Topics outside TOPICS are dropped. Every prayer answer,
// error or ok, carries kind: "oracion" — that is how the page tells this
// version from an older deployment, which rejects an anonymous request.
//
// Replaces FormSubmit: its hashed key delivered to serve@irdlex.org rather
// than the inbox the site advertises, and Microsoft 365 can quarantine its
// mail. Resend mail is DKIM-signed for irdlex.org, so it passes the domain's
// DMARC p=reject policy.
//
// Deploy:  supabase functions deploy contact-submit --no-verify-jwt
//          (no-verify-jwt: anonymous visitors call it without a user session)
// Secrets: RESEND_API_KEY (already set for the newsletter functions)
//          optional CONTACT_TO=<address> — defaults to contactanos@irdlex.org
//          optional PRAYER_TO=<address> — prayer requests only; defaults to
//          the CONTACT_TO inbox
// ─────────────────────────────────────────────────────────────────────────────

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { EMAIL_RE, emailShell, esc, sendEmail } from "../_shared/email.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const ORIGINS = new Set(["https://www.irdlex.org", "https://irdlex.org"]);
// The Vite dev server. A spoofed Origin is trivial outside a browser, so this
// check only stops other websites from posting through a visitor's browser.
const DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const DEFAULT_TO = "contactanos@irdlex.org";
const MAX_BODY = 8192;
const MIN_MESSAGE = 20;      // same floor the form enforces
const MIN_PRAYER = 10;       // same floor the prayer page enforces
const MAX_MESSAGE = 2000;
const PHONE_RE = /^[0-9()+\-.\s]{7,25}$/;
// The topic buttons on /oracion/, verbatim.
const TOPICS = new Set([
  "Salud", "Familia", "Trabajo y finanzas", "Fe y vida espiritual", "Duelo", "Gratitud", "Otra cosa",
]);

// Per-isolate flood guard. Isolates are reused across requests, so this caps a
// scripted burst from one IP without a table; a sustained attack would spread
// across isolates, but the Resend daily quota is what it protects.
const MAX_PER_HOUR = 5;
const recent = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  const limited = hits.length >= MAX_PER_HOUR;
  if (!limited) hits.push(now);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, hits);
  return limited;
}

// deno-lint-ignore no-explicit-any
const json = (body: any, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: CORS });

// Single-line fields lose every control character (no header or layout tricks);
// the message keeps its line breaks.
const line = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
const text = (v: unknown) =>
  typeof v === "string"
    ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim()
    : "";

const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim()
    || req.headers.get("cf-connecting-ip") || "unknown";

// One label/value row of the summary table. `value` MUST already be escaped.
const row = (label: string, value: string) => `
    <tr>
      <td style="padding:6px 14px 6px 0;font-size:13px;color:#736960;white-space:nowrap;vertical-align:top;">${label}</td>
      <td style="padding:6px 0;font-size:15px;color:#1a2d32;">${value}</td>
    </tr>`;

function messageEmail(name: string, phone: string, email: string, message: string) {
  const tel = phone.replace(/[^\d+]/g, "");
  const content = `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      ${row("Nombre", esc(name))}
      ${row("Teléfono", `<a href="tel:${esc(tel)}" style="color:#345a65;">${esc(phone)}</a>`)}
      ${row("Correo", `<a href="mailto:${esc(email)}" style="color:#345a65;">${esc(email)}</a>`)}
    </table>
    <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;color:#345a65;text-transform:uppercase;letter-spacing:.1em;">Mensaje</h2>
    <div style="padding:14px 16px;background-color:#f6f8f8;border:1px solid #e6e9ec;border-left:3px solid #c89858;border-radius:10px;font-size:15px;line-height:1.6;color:#1a2d32;">
      ${esc(message).replace(/\n/g, "<br>")}
    </div>`;
  return emailShell({
    kicker: "Formulario de contacto",
    heading: "Nuevo mensaje del sitio web",
    intro: `${esc(name)} escribió desde www.irdlex.org. Responde a este correo para contestarle directamente.`,
    contentHtml: content,
  });
}

interface Prayer {
  name: string;      // "" when the visitor left it blank
  topics: string[];
  contact: boolean;
  phone: string;     // only when contact
  email: string;     // only when contact
  message: string;
}

function prayerEmail(p: Prayer) {
  const tel = p.phone.replace(/[^\d+]/g, "");
  const reach = p.email
    ? " Pidió que la iglesia se comunique: responde a este correo para escribirle directamente."
    : " Pidió que la iglesia se comunique por teléfono.";
  const content = `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      ${row("Nombre", p.name ? esc(p.name) : "Anónimo")}
      ${row("Temas", p.topics.length ? esc(p.topics.join(", ")) : "Ninguno elegido")}
      ${row("Contacto", p.contact ? "Sí, pidió que la iglesia se comunique" : "No, solo pidió oración")}
      ${p.phone ? row("Teléfono", `<a href="tel:${esc(tel)}" style="color:#345a65;">${esc(p.phone)}</a>`) : ""}
      ${p.email ? row("Correo", `<a href="mailto:${esc(p.email)}" style="color:#345a65;">${esc(p.email)}</a>`) : ""}
    </table>
    <h2 style="margin:0 0 10px;font-size:13px;font-weight:700;color:#345a65;text-transform:uppercase;letter-spacing:.1em;">Petición</h2>
    <div style="padding:14px 16px;background-color:#f6f8f8;border:1px solid #e6e9ec;border-left:3px solid #c89858;border-radius:10px;font-size:15px;line-height:1.6;color:#1a2d32;">
      ${esc(p.message).replace(/\n/g, "<br>")}
    </div>`;
  return emailShell({
    kicker: "Petición de oración",
    heading: "Nueva petición de oración",
    intro: (p.name
      ? `${esc(p.name)} pidió oración desde www.irdlex.org.`
      : "Alguien pidió oración desde www.irdlex.org sin dejar su nombre.")
      + (p.contact ? reach : " No pidió contacto, solo oración."),
    contentHtml: content,
  });
}

// The /oracion/ path. Same guards as the contact form (origin, honeypot and
// body size were checked by the caller), its own rules, kind on every answer.
// deno-lint-ignore no-explicit-any
async function prayerRequest(b: any, ip: string, apiKey: string) {
  const fail = (error: string, status: number) => json({ error, kind: "oracion" }, status);

  const name = line(b.name, 80);
  const contact = b.contact === true;
  const phone = contact ? line(b.phone, 25) : "";
  const email = contact ? line(b.email, 254) : "";
  const message = text(b.message);
  const topics: string[] = Array.isArray(b.topics)
    ? [...new Set<string>(b.topics.filter((t: unknown) => typeof t === "string" && TOPICS.has(t)))]
    : [];

  if (phone && !PHONE_RE.test(phone)) return fail("Teléfono inválido.", 400);
  if (email && !EMAIL_RE.test(email)) return fail("Correo electrónico inválido.", 400);
  if (contact && !phone && !email) {
    return fail("Escribe un teléfono o un correo para que podamos contactarte.", 400);
  }
  if (message.length < MIN_PRAYER) {
    return fail(`La petición debe tener al menos ${MIN_PRAYER} caracteres.`, 400);
  }
  if (message.length > MAX_MESSAGE) return fail("La petición es demasiado larga.", 400);

  if (rateLimited(ip)) return fail("Has enviado varias peticiones seguidas. Inténtalo más tarde.", 429);

  const sent = await sendEmail(apiKey, {
    to: Deno.env.get("PRAYER_TO")?.trim() || Deno.env.get("CONTACT_TO")?.trim() || DEFAULT_TO,
    subject: `Petición de oración — ${name || "Anónimo"}`,
    html: prayerEmail({ name, topics, contact, phone, email, message }),
    ...(email ? { replyTo: email } : {}),
  });
  if (!sent) return fail("No se pudo enviar tu petición. Inténtalo de nuevo.", 502);

  return json({ ok: true, kind: "oracion" });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  const origin = req.headers.get("origin") ?? "";
  if (!ORIGINS.has(origin) && !DEV_ORIGIN.test(origin)) {
    return json({ error: "Origen no permitido." }, 403);
  }

  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) {
    console.error("[contact] RESEND_API_KEY not set");
    return json({ error: "La función no está configurada correctamente." }, 500);
  }

  // deno-lint-ignore no-explicit-any
  let b: any;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: "El mensaje es demasiado largo." }, 413);
    b = JSON.parse(raw);
  } catch {
    return json({ error: "Solicitud inválida." }, 400);
  }
  if (!b || typeof b !== "object") return json({ error: "Solicitud inválida." }, 400);

  // Honeypot — a bot filled the hidden field. Pretend it worked.
  if (line(b._honey, 200)) return json({ ok: true });

  if (b.kind === "oracion") return prayerRequest(b, clientIp(req), RESEND_API_KEY);

  const name = line(b.name, 80);
  const phone = line(b.phone, 25);
  const email = line(b.email, 254);
  const message = text(b.message);

  if (name.length < 2) return json({ error: "Nombre inválido." }, 400);
  if (!PHONE_RE.test(phone)) return json({ error: "Teléfono inválido." }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "Correo electrónico inválido." }, 400);
  if (message.length < MIN_MESSAGE) {
    return json({ error: `El mensaje debe tener al menos ${MIN_MESSAGE} caracteres.` }, 400);
  }
  if (message.length > MAX_MESSAGE) return json({ error: "El mensaje es demasiado largo." }, 400);

  const ip = clientIp(req);
  if (rateLimited(ip)) {
    return json({ error: "Has enviado varios mensajes seguidos. Inténtalo más tarde." }, 429);
  }

  const sent = await sendEmail(RESEND_API_KEY, {
    to: Deno.env.get("CONTACT_TO")?.trim() || DEFAULT_TO,
    subject: `Nuevo mensaje de ${name} — Formulario de contacto`,
    html: messageEmail(name, phone, email, message),
    replyTo: email,
  });
  if (!sent) return json({ error: "No se pudo enviar el mensaje. Inténtalo de nuevo." }, 502);

  return json({ ok: true });
});
