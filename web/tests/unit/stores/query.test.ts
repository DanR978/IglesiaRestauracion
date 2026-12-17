// S37b — Query, the read cache behind instant tab switches (grew out of S41's
// CardRead, whose rules come first here): null until the first answer, the
// newest load wins, a background refresh that fails keeps the last good
// answer (an error takes whatever comes), and a throw — a bug, since repos
// never throw — becomes the generic error instead of a stuck spinner. Then
// what the cache adds: answers shared by key across page mounts, fresh ones
// not re-read, stale ones refreshed behind the content, one request in flight
// per key, answers kept per account, optimistic set/update with undo, and
// invalidate() by key prefix.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPO_ERROR_MESSAGES } from '#lib/repos/errors.js';
import type { ReadResult } from '#lib/repos/types.js';

const who = vi.hoisted(() => ({ id: 'u-1' as string | null }));

vi.mock('#lib/stores/session.svelte.js', () => ({
  session: {
    get user() {
      return who.id ? { id: who.id } : null;
    },
  },
}));

const { FRESH_MS, MAX_ENTRIES, Query, clearQueries, invalidate } =
  await import('#lib/stores/query.svelte.js');

const ok = <T>(data: T): ReadResult<T> => ({ ok: true, data });
const failed = (message = 'No pudimos conectar con el servidor.'): ReadResult<never> => ({
  ok: false,
  error: { kind: 'network', message },
});

function deferred<T>() {
  let settle!: (value: T) => void;
  const promise = new Promise<T>((resolve) => (settle = resolve));
  return { promise, settle };
}

beforeEach(() => {
  who.id = 'u-1';
  clearQueries();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Query — the CardRead rules', () => {
  it('is null and not started until asked, then holds the answer', async () => {
    const read = new Query('albums', async () => ok(3));
    expect(read.result).toBeNull();
    expect(read.started).toBe(false);
    const loading = read.load();
    expect(read.started).toBe(true);
    await loading;
    expect(read.result).toEqual(ok(3));
  });

  it('keeps an error as an error — never an empty success', async () => {
    const read = new Query('albums', async () => failed());
    await read.load();
    expect(read.result).toEqual(failed());
  });

  it('lets the newest load win over an older one still in flight', async () => {
    const first = deferred<ReadResult<number>>();
    const second = deferred<ReadResult<number>>();
    const run = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const read = new Query<number>('albums', run);
    const a = read.load();
    const b = read.load();
    second.settle(ok(2));
    await b;
    first.settle(ok(1));
    await a;
    expect(read.result).toEqual(ok(2));
  });

  it('a failed background refresh keeps the last good answer', async () => {
    const run = vi.fn().mockResolvedValueOnce(ok(5)).mockResolvedValueOnce(failed());
    const read = new Query<number>('albums', run);
    await read.load();
    await read.load({ background: true });
    expect(read.result).toEqual(ok(5));
  });

  it('a background refresh replaces an error, and good news always lands', async () => {
    const run = vi
      .fn()
      .mockResolvedValueOnce(failed('primero'))
      .mockResolvedValueOnce(failed('segundo'))
      .mockResolvedValueOnce(ok(8));
    const read = new Query<number>('albums', run);
    await read.load();
    await read.load({ background: true });
    expect(read.result).toEqual(failed('segundo'));
    await read.load({ background: true });
    expect(read.result).toEqual(ok(8));
  });

  it('a foreground load (Retry) shows its failure even over good data', async () => {
    const run = vi.fn().mockResolvedValueOnce(ok(5)).mockResolvedValueOnce(failed());
    const read = new Query<number>('albums', run);
    await read.load();
    await read.load();
    expect(read.result).toEqual(failed());
  });

  it('turns a throw into the generic error and logs it under [query] with its key', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const read = new Query('inicio:albums', async () => {
      throw new Error('boom');
    });
    await read.load();
    expect(read.result).toEqual({
      ok: false,
      error: { kind: 'unknown', message: REPO_ERROR_MESSAGES.unknown },
    });
    expect(log).toHaveBeenCalledWith('[query] inicio:albums:', expect.any(Error));
  });
});

describe('Query — the cache', () => {
  it('a page shown again starts from the last answer, without a read while it is fresh', async () => {
    const run = vi.fn().mockResolvedValue(ok(['culto']));
    await new Query('events', run).ensure();
    const again = new Query('events', run);
    expect(again.result).toEqual(ok(['culto']));
    await again.ensure();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('a stale answer stays on screen while the refresh runs behind it', async () => {
    vi.useFakeTimers();
    const later = deferred<ReadResult<number>>();
    const run = vi.fn().mockResolvedValueOnce(ok(1)).mockReturnValueOnce(later.promise);
    await new Query<number>('count', run).ensure();
    vi.advanceTimersByTime(FRESH_MS + 1);
    const again = new Query<number>('count', run);
    const refreshing = again.ensure();
    expect(run).toHaveBeenCalledTimes(2);
    expect(again.result).toEqual(ok(1));
    later.settle(ok(2));
    await refreshing;
    expect(again.result).toEqual(ok(2));
  });

  it('a failed refresh of a stale answer is a background one: the answer stays', async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValueOnce(ok(1)).mockResolvedValueOnce(failed());
    await new Query<number>('count', run).ensure();
    vi.advanceTimersByTime(FRESH_MS + 1);
    const again = new Query<number>('count', run);
    await again.ensure();
    expect(again.result).toEqual(ok(1));
  });

  it('an error is never fresh: showing the page again reads again', async () => {
    const run = vi.fn().mockResolvedValueOnce(failed()).mockResolvedValueOnce(ok(4));
    await new Query<number>('count', run).ensure();
    const again = new Query<number>('count', run);
    await again.ensure();
    expect(run).toHaveBeenCalledTimes(2);
    expect(again.result).toEqual(ok(4));
  });

  it('two pages showing one key share the request in flight', async () => {
    const answer = deferred<ReadResult<number>>();
    const run = vi.fn().mockReturnValue(answer.promise);
    const a = new Query<number>('count', run);
    const b = new Query<number>('count', run);
    const both = Promise.all([a.ensure(), b.ensure()]);
    answer.settle(ok(9));
    await both;
    expect(run).toHaveBeenCalledTimes(1);
    expect(a.result).toEqual(ok(9));
    expect(b.result).toEqual(ok(9));
  });

  it('honours a key’s own freshness', async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValue(ok(1));
    await new Query('feed', run, { freshMs: 1_000 }).ensure();
    vi.advanceTimersByTime(1_001);
    await new Query('feed', run, { freshMs: 1_000 }).ensure();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('reads nothing without a signed-in account', async () => {
    who.id = null;
    const run = vi.fn().mockResolvedValue(ok(1));
    const read = new Query('count', run);
    await read.ensure();
    await read.load();
    expect(run).not.toHaveBeenCalled();
    expect(read.result).toBeNull();
  });
});

describe('Query — per account', () => {
  it('an answer read for one account shows to no other', async () => {
    const run = vi.fn().mockResolvedValueOnce(ok('de Ana')).mockResolvedValueOnce(ok('de Luis'));
    const read = new Query<string>('mine', run);
    await read.ensure();
    who.id = 'u-2';
    expect(read.result).toBeNull();
    await read.ensure();
    expect(run).toHaveBeenCalledTimes(2);
    expect(read.result).toEqual(ok('de Luis'));
  });

  it('drops an answer that arrives after the account changed', async () => {
    const answer = deferred<ReadResult<string>>();
    const read = new Query<string>('mine', () => answer.promise);
    const loading = read.load();
    who.id = 'u-2';
    answer.settle(ok('de Ana'));
    await loading;
    who.id = 'u-1';
    expect(read.result).toBeNull();
  });
});

describe('Query — optimistic saves', () => {
  it('set() shows at once; its undo puts the previous answer back', async () => {
    const read = new Query<string[]>('list', async () => ok(['a']));
    await read.ensure();
    const undo = read.set(['a', 'b']);
    expect(read.result).toEqual(ok(['a', 'b']));
    undo();
    expect(read.result).toEqual(ok(['a']));
  });

  it('update() changes the answer shown; with none it does nothing', async () => {
    const read = new Query<number>('count', async () => ok(2));
    const noop = read.update((n) => n + 1);
    expect(read.result).toBeNull();
    noop();
    await read.ensure();
    read.update((n) => n + 1);
    expect(read.result).toEqual(ok(3));
  });

  it('a read in flight cannot put the old answer back over an optimistic one', async () => {
    const answer = deferred<ReadResult<number>>();
    const read = new Query<number>('count', () => answer.promise);
    const loading = read.load();
    read.set(7);
    answer.settle(ok(1));
    await loading;
    expect(read.result).toEqual(ok(7));
  });

  it('an undo after something newer landed leaves the newer answer', async () => {
    const run = vi.fn().mockResolvedValueOnce(ok(1)).mockResolvedValueOnce(ok(5));
    const read = new Query<number>('count', run);
    await read.ensure();
    const undo = read.set(2);
    await read.load();
    undo();
    expect(read.result).toEqual(ok(5));
  });
});

describe('invalidate() and the bounds', () => {
  it('marks every key under a prefix stale, and only those', async () => {
    const events = vi.fn().mockResolvedValue(ok(1));
    const albums = vi.fn().mockResolvedValue(ok(1));
    await new Query('events:next', events).ensure();
    await new Query('gallery:albums', albums).ensure();
    invalidate('events:');
    await new Query('events:next', events).ensure();
    await new Query('gallery:albums', albums).ensure();
    expect(events).toHaveBeenCalledTimes(2);
    expect(albums).toHaveBeenCalledTimes(1);
  });

  it('keeps at most MAX_ENTRIES answers, forgetting the least recently used', async () => {
    const run = vi.fn().mockResolvedValue(ok(1));
    await new Query('first', run).ensure();
    for (let i = 0; i < MAX_ENTRIES; i++) await new Query(`k${i}`, run).ensure();
    run.mockClear();
    await new Query('first', run).ensure();
    expect(run).toHaveBeenCalledTimes(1);
  });
});
