import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PORTFOLIO_DATA } from '../../data/catalog';
import {
  ACTIVE_BUILD_ID,
  MEDIA_CACHE,
  SHELL_CACHE,
  preloadAndCacheAllResources,
  purgeStaleCaches,
} from '../resourcePreloader';

function createMemoryCacheStorage(initial: Record<string, Record<string, Response>> = {}) {
  const buckets = new Map<string, Map<string, Response>>();
  for (const [bucketName, entries] of Object.entries(initial)) {
    const map = new Map<string, Response>();
    for (const [url, res] of Object.entries(entries)) {
      map.set(url, res);
    }
    buckets.set(bucketName, map);
  }

  const getKey = (req: RequestInfo | URL) =>
    typeof req === 'string' ? req : req instanceof URL ? req.toString() : req.url;

  return {
    buckets,
    storage: {
      keys: vi.fn(async () => Array.from(buckets.keys())),
      delete: vi.fn(async (name: string) => buckets.delete(name)),
      open: vi.fn(async (name: string) => {
        if (!buckets.has(name)) buckets.set(name, new Map());
        const map = buckets.get(name)!;
        return {
          match: vi.fn(async (req: RequestInfo | URL) => {
            const rawUrl = getKey(req);
            return map.get(rawUrl)?.clone();
          }),
          put: vi.fn(async (req: RequestInfo | URL, res: Response) => {
            map.set(getKey(req), res.clone());
          }),
        };
      }),
      match: vi.fn(async () => undefined),
      has: vi.fn(async (name: string) => buckets.has(name)),
    } as unknown as CacheStorage,
  };
}

describe('Automatic cache purging and replacement', () => {
  const origCaches = globalThis.caches;
  const origImage = globalThis.Image;

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'caches', { writable: true, value: origCaches });
    Object.defineProperty(globalThis, 'Image', { writable: true, value: origImage });
  });

  it('purgeStaleCaches deletes old build caches while keeping current and unrelated caches', async () => {
    const mem = createMemoryCacheStorage({
      'hrld-media-v1': { '/Artist/13.jpg': new Response('old') },
      'hrld-shell-old': { '/assets/old.js': new Response('old') },
      [MEDIA_CACHE]: { '/Artist/13.jpg': new Response('current') },
      [SHELL_CACHE]: { '/assets/new.js': new Response('current') },
      'other-unrelated': { '/foo': new Response('keep') },
    });

    Object.defineProperty(globalThis, 'caches', { writable: true, value: mem.storage });

    const purged = await purgeStaleCaches();
    expect(purged).toBe(true);
    expect(mem.buckets.has('hrld-media-v1')).toBe(false);
    expect(mem.buckets.has('hrld-shell-old')).toBe(false);
    expect(mem.buckets.has(MEDIA_CACHE)).toBe(true);
    expect(mem.buckets.has(SHELL_CACHE)).toBe(true);
    expect(mem.buckets.has('other-unrelated')).toBe(true);
  });

  it('preloadAndCacheAllResources deletes stale caches, fetches fresh media with no-cache, and hits cache cleanly on repeat load', async () => {
    const mem = createMemoryCacheStorage({
      'hrld-media-v1': { '/hrld-statue-bust.bin?v=5': new Response('stale-bin') },
    });
    Object.defineProperty(globalThis, 'caches', { writable: true, value: mem.storage });

    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      decoding = '';
      set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
      decode() {
        return Promise.resolve();
      }
    }
    Object.defineProperty(globalThis, 'Image', { writable: true, value: MockImage });

    const fetchCalls: Array<{ url: string; cacheMode?: RequestCache }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      fetchCalls.push({ url, cacheMode: init?.cache });
      return new Response('fresh-bytes', { status: 200 });
    });

    const miniPortfolio = {
      ...PORTFOLIO_DATA,
      releases: [],
      tracks: {
        album7665: [PORTFOLIO_DATA.tracks.album7665[0]],
        switchAlbum: [],
        ep: [],
        singles: [],
        collections: {},
      },
      videos: [],
      stickers: [],
      gallery: [],
    };

    const ctrl1 = new AbortController();
    const events1: Array<{ done: boolean; cachedHits: number }> = [];
    await preloadAndCacheAllResources(
      (p) => events1.push({ done: p.done, cachedHits: p.cachedHits }),
      ctrl1.signal,
      miniPortfolio
    );

    expect(mem.buckets.has('hrld-media-v1')).toBe(false);
    expect(mem.buckets.has(MEDIA_CACHE)).toBe(true);
    expect(events1[events1.length - 1]?.done).toBe(true);
    expect(events1[events1.length - 1]?.cachedHits).toBe(0);

    // Every same-origin re-fetch bypassed stale SW with ?cb=<ACTIVE_BUILD_ID> and cache: 'no-cache'
    const statueFetch = fetchCalls.find((c) => c.url.includes('hrld-statue-bust.bin'));
    expect(statueFetch?.cacheMode).toBe('no-cache');
    expect(statueFetch?.url).toContain(`cb=${encodeURIComponent(ACTIVE_BUILD_ID)}`);

    // Stored cleanly under the canonical URL key without ?cb=
    const stored = mem.buckets.get(MEDIA_CACHE)?.get('/hrld-statue-bust.bin?v=5');
    expect(stored).toBeDefined();

    // Second run uses current MEDIA_CACHE without re-fetching any entries
    fetchCalls.length = 0;
    const ctrl2 = new AbortController();
    const events2: Array<{ done: boolean; cachedHits: number; total: number }> = [];
    await preloadAndCacheAllResources(
      (p) => events2.push({ done: p.done, cachedHits: p.cachedHits, total: p.total }),
      ctrl2.signal,
      miniPortfolio
    );

    expect(fetchCalls.length).toBe(0);
    const last2 = events2[events2.length - 1];
    expect(last2?.done).toBe(true);
    expect(last2?.cachedHits).toBe(last2?.total);
  });

  it('Service Worker sw.js activates cleanly, deletes old caches, notifies open tabs, and bypasses API & ?cb= fetches', async () => {
    const swSource = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    const listeners = new Map<string, (ev: unknown) => void>();
    const postedMessages: unknown[] = [];

    const mem = createMemoryCacheStorage({
      'hrld-shell-old': { '/assets/old.js': new Response('old') },
      'hrld-media-old': { '/Artist/15.jpg': new Response('old') },
    });

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      return new Response(`net:${url}`, { status: 200 });
    });

    const sandbox = {
      URL,
      Request,
      Response,
      Headers,
      Set,
      Promise,
      caches: mem.storage,
      fetch: mockFetch,
      location: { origin: 'https://hrldvicada.vercel.app' },
      self: {
        location: { origin: 'https://hrldvicada.vercel.app' },
        skipWaiting: vi.fn(async () => {}),
        clients: {
          claim: vi.fn(async () => {}),
          matchAll: vi.fn(async () => [
            { postMessage: (msg: unknown) => postedMessages.push(msg) },
          ]),
        },
        addEventListener: (type: string, fn: (ev: unknown) => void) => {
          listeners.set(type, fn);
        },
      },
    };

    vm.runInNewContext(swSource, sandbox);

    const activatePromises: Promise<unknown>[] = [];
    listeners.get('activate')?.({
      waitUntil: (p: Promise<unknown>) => activatePromises.push(p),
    });
    await Promise.all(activatePromises);

    expect(mem.buckets.has('hrld-shell-old')).toBe(false);
    expect(mem.buckets.has('hrld-media-old')).toBe(false);
    expect(postedMessages).toEqual([{ type: 'HRLD_SW_UPDATED', buildId: '__HRLD_BUILD_ID__' }]);

    // /api/ requests are never intercepted
    let apiResponded = false;
    listeners.get('fetch')?.({
      request: new Request('https://hrldvicada.vercel.app/api/portal-publish'),
      respondWith: () => {
        apiResponded = true;
      },
    });
    expect(apiResponded).toBe(false);

    // ?cb= media requests always fetch fresh from network
    const cbResponses: Promise<Response>[] = [];
    listeners.get('fetch')?.({
      request: new Request('https://hrldvicada.vercel.app/Artist/15.jpg?cb=next'),
      respondWith: (p: Promise<Response>) => cbResponses.push(p),
    });
    expect(cbResponses.length).toBe(1);
    const cbText = await (await cbResponses[0]).text();
    expect(cbText).toContain('cb=next');
  });
});
