/* ============================================================================
 * web/src/lib/stores/query.svelte.ts — reads that outlive the page (S37b, D-045)
 * ----------------------------------------------------------------------------
 * What makes a tab switch feel instant: a page's reads are kept by key after
 * the page unmounts, so coming back shows the last answer at once and checks
 * for news behind it (stale-while-revalidate) instead of a spinner every time.
 * Grew out of S41's CardRead (Inicio's per-card state), whose rules it keeps:
 *
 *   · `result` is null until the first answer (→ StateLoading), then the last
 *     answer that applies (→ content, StateEmpty or StateError + Retry).
 *   · The newest load wins: an older one still in flight is ignored.
 *   · A background refresh that fails keeps the last good answer on screen —
 *     waking a phone is not a reason to swap real figures for an error. One
 *     already showing an error takes whatever the refresh brings.
 *   · A load that throws is a bug (repos never throw): logged, and shown as
 *     the generic error with Retry rather than stuck loading.
 *
 * And adds:
 *
 *   · ensure() — what a page calls when it shows: nothing while the answer is
 *     fresh (FRESH_MS), a background refresh when it is stale, a first load
 *     when there is none. Loads of one key share the request in flight.
 *   · Per account, as the ministries store is: an answer belongs to the user
 *     who read it and shows to no one else (a different user reads as null).
 *   · set() / update() — an optimistic save shows at once and hands back
 *     the undo for when the write fails.
 *   · invalidate(prefix) — after a write, every answer it may have changed is
 *     marked stale, so the next ensure() refreshes it.
 *
 * Usage:
 *   const events = new Query('events:next', () => fetchNextCalendarEvents(6));
 *   $effect(() => { void events.ensure(); });       // on show
 *   events.result;                                   // null | ReadResult<T>
 *   <StateError onRetry={() => events.load()} />     // foreground: shows its failure
 *   const undo = events.update((list) => [...list, draft]);  // optimistic
 *   if (!(await saveEvent(draft)).ok) undo();
 *   invalidate('events:');                           // after a write elsewhere
 * ========================================================================== */

import { REPO_ERROR_MESSAGES } from '#lib/repos/errors.js';
import type { ReadResult } from '#lib/repos/types.js';
import { session } from '#lib/stores/session.svelte.js';

/** How long an answer counts as fresh: showing the page again within it reads nothing. */
export const FRESH_MS = 30_000;

/** Answers kept at most; the least recently used goes first. */
export const MAX_ENTRIES = 64;

/** One key's shared state: every Query of that key reads it. */
class Entry {
  result = $state.raw<ReadResult<unknown> | null>(null);
  /** Who read `result`; it shows to no one else. */
  owner = $state<string | null>(null);
  /** When `result` arrived (ms since epoch); 0 marks it stale. */
  at = 0;
  generation = 0;
  inflight: Promise<void> | null = null;
}

// A plain Map on purpose: it is only looked up when a Query is made, never
// read in a template or effect — each Entry's own fields are the state.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const entries = new Map<string, Entry>();

function entryFor(key: string): Entry {
  const found = entries.get(key);
  if (found) {
    // Re-insert: the Map's order is then least recently used first.
    entries.delete(key);
    entries.set(key, found);
    return found;
  }
  const entry = new Entry();
  entries.set(key, entry);
  // A page still holding an evicted entry keeps working on it; it is just
  // no longer shared — and the page that made it was the least recent one.
  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value as string);
  return entry;
}

const currentUser = (): string | null => session.user?.id ?? null;

const BUG: ReadResult<never> = {
  ok: false,
  error: { kind: 'unknown', message: REPO_ERROR_MESSAGES.unknown },
};

/** Mark every answer whose key starts with `prefix` stale (all of them for ''). */
export function invalidate(prefix: string): void {
  for (const [key, entry] of entries) if (key.startsWith(prefix)) entry.at = 0;
}

/** Forget every answer; handles made before keep theirs. For tests, which share one module. */
export function clearQueries(): void {
  entries.clear();
}

export class Query<T> {
  readonly key: string;
  readonly #run: () => Promise<ReadResult<T>>;
  readonly #freshMs: number;
  readonly #entry: Entry;
  #started = false;

  constructor(
    key: string,
    run: () => Promise<ReadResult<T>>,
    { freshMs = FRESH_MS }: { freshMs?: number } = {},
  ) {
    this.key = key;
    this.#run = run;
    this.#freshMs = freshMs;
    this.#entry = entryFor(key);
  }

  /** null until the first answer for this account; then the latest that applies. */
  get result(): ReadResult<T> | null {
    const entry = this.#entry;
    return entry.owner !== null && entry.owner === currentUser()
      ? (entry.result as ReadResult<T> | null)
      : null;
  }

  /** Whether this handle ever asked for a load (not reactive). */
  get started(): boolean {
    return this.#started;
  }

  /** What a page calls when it shows: read only what is missing or stale. */
  ensure(): Promise<void> {
    this.#started = true;
    const entry = this.#entry;
    const uid = currentUser();
    if (!uid) return Promise.resolve();
    const held = entry.owner === uid && entry.result !== null;
    if (held && entry.at > 0 && Date.now() - entry.at < this.#freshMs) return Promise.resolve();
    if (entry.inflight) return entry.inflight;
    return this.load({ background: held });
  }

  /**
   * Read now. Foreground (Retry): its answer lands, failure included. A
   * background refresh that fails keeps the last good answer.
   */
  load({ background = false }: { background?: boolean } = {}): Promise<void> {
    this.#started = true;
    const entry = this.#entry;
    const uid = currentUser();
    if (!uid) return Promise.resolve();
    const generation = ++entry.generation;
    const pending: Promise<void> = (async () => {
      let next: ReadResult<T>;
      try {
        next = await this.#run();
      } catch (error) {
        console.error(`[query] ${this.key}:`, error);
        next = BUG;
      }
      if (generation !== entry.generation || currentUser() !== uid) return;
      const showingGood = entry.owner === uid && entry.result?.ok === true;
      if (background && !next.ok && showingGood) return;
      entry.owner = uid;
      entry.result = next;
      entry.at = next.ok ? Date.now() : 0;
    })().finally(() => {
      if (entry.inflight === pending) entry.inflight = null;
    });
    entry.inflight = pending;
    return pending;
  }

  /**
   * Show `data` now (an optimistic save). A read in flight is dropped, so it
   * cannot put the old answer back. Returns the undo for a failed write: it
   * restores what was shown, unless something newer has landed since.
   */
  set(data: T): () => void {
    const entry = this.#entry;
    const uid = currentUser();
    if (!uid) return () => {};
    const before = { result: entry.result, owner: entry.owner, at: entry.at };
    const shown: ReadResult<T> = { ok: true, data };
    entry.generation += 1;
    entry.inflight = null;
    entry.owner = uid;
    entry.result = shown;
    entry.at = Date.now();
    return () => {
      if (entry.result !== shown) return;
      entry.owner = before.owner;
      entry.result = before.result;
      entry.at = before.at;
    };
  }

  /** set() from the answer shown; nothing happens (and the undo is a no-op) without one. */
  update(change: (data: T) => T): () => void {
    const current = this.result;
    return current?.ok ? this.set(change(current.data)) : () => {};
  }
}
