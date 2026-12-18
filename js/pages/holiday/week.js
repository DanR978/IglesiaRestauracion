/* ============================================================================
 * /js/pages/holiday/week.js — «La semana» stepper on /semana-santa/
 * ----------------------------------------------------------------------------
 * Eight days, Domingo de Ramos to Domingo de Resurrección. Wide screens get a
 * tablist (tabs.js) and the band takes the chosen day's light, from night to
 * dawn (--p on the section, .is-dawn on the last day). ≤768 it becomes an
 * accordion and each day keeps its own step of that light. Without JS the
 * eight days simply read in order.
 * During Holy Week the current day opens first.
 *
 * Usage:
 *   import { mountWeek } from './week.js';
 *   mountWeek(document.querySelector('[data-week]'));
 * ========================================================================== */
import { createTabs } from './tabs.js';
import { easterSunday, addDays, cmpYmd } from '/js/lib/seasons.js';
import { getSeason } from '/js/app/season-ui.js';

const PHONE = '(max-width: 768px)';

function todayIndex(count) {
  const today = getSeason().today;
  const palm = addDays(easterSunday(today.y), -7);
  const i = cmpYmd(today, palm) / 86_400_000;
  return i >= 0 && i < count ? i : 0;
}

export function mountWeek(root) {
  if (!root) return;
  const strip = root.querySelector('[data-tablist]');
  const days = [...root.querySelectorAll('.hol-week__day')];
  if (!strip || !days.length) return;

  const light = (i) => {
    root.style.setProperty('--p', days[i].style.getPropertyValue('--p') || '0');
    root.classList.toggle('is-dawn', days[i].classList.contains('hol-week__day--dawn'));
  };
  const tabs = createTabs(strip, { initial: todayIndex(days.length), onChange: light });

  // Accordion: the day's heading text moves into a toggle button and back.
  const toggles = days.map((day) => {
    const heading = day.querySelector('.hol-week__heading');
    const body = day.querySelector('.hol-week__body');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hol-week__toggle';
    button.setAttribute('aria-controls', body.id);
    const icon = document.createElement('span');
    icon.className = 'hol-week__chevron';
    icon.setAttribute('aria-hidden', 'true');
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(open));
      body.hidden = !open;
    });
    return { heading, body, button, icon };
  });

  function accordion(on) {
    toggles.forEach(({ heading, body, button, icon }, i) => {
      if (on) {
        const open = i === tabs.current;
        button.append(...heading.childNodes, icon);
        heading.append(button);
        button.setAttribute('aria-expanded', String(open));
        body.hidden = !open;
      } else if (button.isConnected) {
        icon.remove();
        heading.append(...button.childNodes);
        button.remove();
        body.hidden = false;
      }
    });
  }

  const mq = window.matchMedia(PHONE);
  function apply() {
    if (mq.matches) {
      tabs.disable();
      accordion(true);
      root.classList.remove('is-dawn');
      root.style.removeProperty('--p');
    } else {
      accordion(false);
      tabs.enable();
    }
    root.classList.add('is-ready');
  }
  mq.addEventListener('change', apply);
  apply();
}
