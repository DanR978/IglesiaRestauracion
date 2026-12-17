/* ============================================================================
 * web/src/lib/components/admin/shell/page-title.svelte.ts — the open page's title (S37, S37b)
 * ----------------------------------------------------------------------------
 * PageHeader writes its title here; the topbar shows it on a phone. Fixes the
 * legacy panel's missing titles — its topbar showed the church name on every
 * tab (PORT-DEBT S37).
 *
 * S37b (D-045): the large-title pattern. On a phone the page's own h1 is the
 * large title; the compact title in the top bar appears only once that h1
 * has scrolled under the bar, and goes again when the page is back at the
 * top (HIG toolbars: "a large title transitions to a standard title as
 * people begin scrolling"). PageHeader reports whether its h1 is in view.
 *
 * Usage:
 *   $effect(() => setPageTitle(title));   // PageHeader: set, cleared on unmount
 *   {pageTitle.current} · {pageTitle.collapsed}   // Topbar
 * ========================================================================== */

let current = $state('');
/** The large title has scrolled out of view. */
let collapsed = $state(false);
/** Which setter wrote last: a page leaving clears the title only if it is still its own. */
let owner = 0;

export const pageTitle = {
  /** The open page's title; '' while no PageHeader is mounted. */
  get current(): string {
    return current;
  },
  /** True while the page's large title is scrolled away: the compact title shows. */
  get collapsed(): boolean {
    return collapsed;
  },
};

/** Show `title` as the open page's; the returned function takes it back. */
export function setPageTitle(title: string): () => void {
  const mine = ++owner;
  current = title.trim();
  return () => {
    if (owner === mine) current = '';
  };
}

/** PageHeader: whether its large title is out of view. */
export function setTitleCollapsed(value: boolean): void {
  collapsed = value;
}
