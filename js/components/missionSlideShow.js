/* ============================================================================
 * /js/components/missionSlideShow.js — «Nuestra misión» on the homepage
 * Fades the five steps of the mission in and out of #drawText, one at a
 * time, starting when the section first scrolls into view. #drawText is
 * aria-hidden: the whole sentence sits beside it for screen readers. With
 * reduced motion it shows the whole mission once (.is-static), no loop.
 * Usage: <script type="module" src="/js/components/missionSlideShow.js">
 * ========================================================================== */
(function () {
  const PHRASES = [
    "Cree en Jesús",
    "Arrepiéntete de tu pecado",
    "Recibe nueva vida",
    "Toma tu cruz",
    "Síguelo"
  ];

  function getFadeMs(el) {
    const cs = getComputedStyle(el);
    const props = cs.transitionProperty.split(",").map(s => s.trim());
    const durs  = cs.transitionDuration.split(",").map(s => s.trim());
    const idx   = props.findIndex(p => p === "opacity" || p === "all");
    const dur   = (durs[idx >= 0 ? idx : 0] || "1s").trim();
    return dur.endsWith("ms") ? parseFloat(dur) : parseFloat(dur) * 1000;
  }

  const span = document.getElementById("drawText");
  if (!span) return;

  const title = span.closest(".home-mission__title");

  // Respect reduced-motion: show the full mission statement once, no looping.
  // (The CSS motion guard can't stop this JS timer loop, so we opt out here.)
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    span.textContent = PHRASES.join(". ") + ".";
    title?.classList.add("is-static");
    return;
  }

  let FADE = 0;
  const HOLD = 2000
  const GAP  = 50; 

  let i = 0, started = false;

  function cycle() {
    span.textContent = PHRASES[i];

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        span.classList.add("visible");

        setTimeout(() => {
          span.classList.remove("visible");
          setTimeout(() => {
            i = (i + 1) % PHRASES.length;
            setTimeout(cycle, GAP);
          }, FADE);
        }, FADE + HOLD);
      });
    });
  }

  function start() {
    if (started) return;
    started = true;
    span.classList.add("animate-fade-in");
    FADE = Math.max(getFadeMs(span), 16);
    cycle();
  }

  // Start the first time the mission scrolls into view.
  if (!title || !("IntersectionObserver" in window)) {
    start();
  } else {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect(); start();
      }
    }, { threshold: 0.4 });
    io.observe(title);
  }
})();
