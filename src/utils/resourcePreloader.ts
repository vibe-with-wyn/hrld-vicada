import { PORTFOLIO_DATA, PortfolioData, flattenTracks } from '../data/catalog';

export type ResourceCategory = 'core' | 'images' | 'music' | 'clips';
export type ResourceStage = 'essential' | 'background';

export interface ResourceEntry {
  url: string;
  category: ResourceCategory;
  stage: ResourceStage;
}

export interface PreloadProgress {
  loaded: number;
  total: number;
  cachedHits: number;
  percent: number;
  coreLoaded: number;
  coreTotal: number;
  corePercent: number;
  activeCategory: ResourceCategory;
  coreReady: boolean;
  done: boolean;
}

declare const __APP_BUILD_ID__: string | undefined;

export const ACTIVE_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';
export const MEDIA_CACHE = `hrld-media-${ACTIVE_BUILD_ID}`;
export const SHELL_CACHE = `hrld-shell-${ACTIVE_BUILD_ID}`;

const CORE_ASSETS = [
  '/hrld-statue-bust.bin?v=5',
  '/hrld-statue-detail.webp?v=5',
  '/hrld-type-left.webp?v=7',
  '/hrld-type-right.webp?v=7',
  '/favicon-eye.svg?v=2',
];

const BACKGROUND_IMAGES = [
  '/Typography%20Art/hrld-bubble-gate.png',
  '/Typography%20Art/hrld-gothic-yellow.png',
  '/Typography%20Art/hrld-painter-persona.webp',
  '/Typography%20Art/DBC%20Grind.PNG',
];

const CTA_FONT_SPECS = [
  '800 48px "Syne"',
  '400 48px "Pirata One"',
  '400 48px "Anton"',
  '900 48px "Unbounded"',
  'italic 900 48px "Playfair Display"',
  '400 48px "Black Ops One"',
  '400 48px "Archivo Black"',
  'italic 700 48px "Space Grotesk"',
  '700 48px "Space Mono"',
];

const CTA_SAMPLE_TEXT = 'HRLD VICADA DBC Grind CGY9K';

async function warmCtaFontsAndCache(signal: AbortSignal): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;

  // Trigger browser font downloads + Service Worker font caching for every CTA typeface
  const fontLoads = Promise.allSettled(
    CTA_FONT_SPECS.map((spec) => document.fonts.load(spec, CTA_SAMPLE_TEXT))
  );
  const timeoutPromise = new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 3500);
    signal.addEventListener('abort', () => {
      window.clearTimeout(timer);
      resolve();
    }, { once: true });
  });

  await Promise.race([fontLoads.then(() => undefined), timeoutPromise]);
}

export function buildPortfolioManifest(
  skipHeavyMedia: boolean,
  portfolio: PortfolioData = PORTFOLIO_DATA
): ResourceEntry[] {
  const seen = new Set<string>();
  const entries: ResourceEntry[] = [];
  const allTracks = flattenTracks(portfolio);
  const defaultTrack = allTracks[0];

  const push = (
    url: string | undefined,
    category: ResourceCategory,
    stage: ResourceStage
  ) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    entries.push({ url, category, stage });
  };

  // Stage 1: Gate-blocking essentials (3D statue, landing visuals, album covers, default track & sfx)
  for (const url of CORE_ASSETS) {
    push(url, 'core', 'essential');
  }
  const essentialHeroImages = [
    portfolio.site.hero.logoSrc,
    portfolio.site.footer.logoSrc,
    portfolio.site.hero.backdropPoster,
    portfolio.site.hero.featuredImage,
    ...portfolio.releases.map((r) => r.coverSrc),
    ...portfolio.tracks.singles.map((s) => s.coverSrc),
  ];
  for (const url of essentialHeroImages) {
    push(url, 'images', 'essential');
  }
  push(defaultTrack?.src, 'music', 'essential');
  push('/sfx/spraying.mp3', 'music', 'essential');

  // Stage 2: Background warmup while the user explores (remaining artwork, audio & video clips)
  const extraImages = [
    ...BACKGROUND_IMAGES,
    portfolio.site.nav.logoSrc,
    portfolio.marquee.dividerIconSrc,
    portfolio.story.heroImage,
  ];
  for (const url of extraImages) {
    push(url, 'images', 'background');
  }
  for (const sticker of portfolio.stickers) {
    push(sticker.src, 'images', 'background');
  }
  for (const video of portfolio.videos) {
    push(video.poster, 'images', 'background');
  }
  for (const photo of portfolio.gallery) {
    push(photo.src, 'images', 'background');
  }

  if (!skipHeavyMedia) {
    for (const track of allTracks) {
      push(track.src, 'music', 'background');
    }
    push(portfolio.site.hero.backdropVideo, 'clips', 'background');
    for (const video of portfolio.videos) {
      push(video.src, 'clips', 'background');
    }
  }

  return entries;
}

function warmDecodeImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve();
      return;
    }
    const img = new Image();
    if (url.startsWith('http')) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

/**
 * Removes older Service Worker shell & media caches from previous deployments.
 * Returns true if any stale cache bucket was removed so callers can bypass stale SW responses.
 */
export async function purgeStaleCaches(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const existingKeys = await caches.keys();
    const staleKeys = existingKeys.filter(
      (key) =>
        (key.startsWith('hrld-media-') && key !== MEDIA_CACHE) ||
        (key.startsWith('hrld-shell-') && key !== SHELL_CACHE)
    );
    if (staleKeys.length === 0) return false;
    await Promise.all(staleKeys.map((key) => caches.delete(key)));
    return true;
  } catch {
    return false;
  }
}

async function fetchAndCacheEntry(
  entry: ResourceEntry,
  cache: Cache | null,
  signal: AbortSignal,
  bypassOldSw: boolean
): Promise<'cached' | 'fetched' | 'skipped'> {
  if (signal.aborted) return 'skipped';

  const timeoutCtrl = new AbortController();
  const onParentAbort = () => timeoutCtrl.abort();
  signal.addEventListener('abort', onParentAbort, { once: true });
  const timeoutId = window.setTimeout(
    () => timeoutCtrl.abort(),
    entry.stage === 'essential' ? 12000 : 25000
  );

  try {
    if (cache) {
      const existing = await cache.match(entry.url, { ignoreVary: true });
      if (existing) {
        if (entry.category === 'images' && /\.(webp|png|jpg|jpeg)$/i.test(entry.url)) {
          await warmDecodeImage(entry.url);
        }
        return 'cached';
      }
    }

    const isSameOrigin = entry.url.startsWith('/');
    const fetchUrl =
      bypassOldSw && isSameOrigin
        ? `${entry.url}${entry.url.includes('?') ? '&' : '?'}cb=${encodeURIComponent(ACTIVE_BUILD_ID)}`
        : entry.url;

    const res = await fetch(fetchUrl, {
      signal: timeoutCtrl.signal,
      cache: 'no-cache',
    });
    if (!res.ok) return 'skipped';

    const cloneForCache = res.clone();
    // Drain full body so audio/video/image bytes finish streaming into browser & CacheStorage
    await res.arrayBuffer();

    if (cache && res.status === 200) {
      await cache.put(entry.url, cloneForCache);
    }
    if (entry.category === 'images' && /\.(webp|png|jpg|jpeg)$/i.test(entry.url)) {
      await warmDecodeImage(entry.url);
    }
    return 'fetched';
  } catch {
    return 'skipped';
  } finally {
    window.clearTimeout(timeoutId);
    signal.removeEventListener('abort', onParentAbort);
  }
}

export async function preloadAndCacheAllResources(
  onProgress: (progress: PreloadProgress) => void,
  signal: AbortSignal,
  portfolio: PortfolioData = PORTFOLIO_DATA
): Promise<void> {
  const navConn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;

  const saveData = Boolean(navConn?.saveData);
  const slowNet = navConn?.effectiveType === '2g' || navConn?.effectiveType === 'slow-2g';
  const manifest = buildPortfolioManifest(saveData, portfolio);
  const essentialQueue = manifest.filter((entry) => entry.stage === 'essential');
  const backgroundQueue = manifest.filter((entry) => entry.stage === 'background');

  const total = manifest.length;
  const coreTotal = essentialQueue.length;

  let loaded = 0;
  let coreLoaded = 0;
  let cachedHits = 0;

  let cache: Cache | null = null;
  let purgedStale = false;
  if (typeof caches !== 'undefined') {
    try {
      purgedStale = await purgeStaleCaches();
      cache = await caches.open(MEDIA_CACHE);
    } catch {
      cache = null;
    }
  }

  if (typeof document !== 'undefined' && 'fonts' in document) {
    document.fonts.ready.catch(() => {});
  }

  const emit = (
    activeCategory: ResourceCategory,
    coreReady = false,
    done = false
  ) => {
    const percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
    const corePercent =
      coreTotal > 0 ? Math.min(100, Math.round((coreLoaded / coreTotal) * 100)) : 100;

    onProgress({
      loaded,
      total,
      cachedHits,
      percent: done ? 100 : percent,
      coreLoaded: coreReady ? coreTotal : coreLoaded,
      coreTotal,
      corePercent: coreReady ? 100 : corePercent,
      activeCategory,
      coreReady,
      done,
    });
  };

  const runQueue = async (
    queue: ResourceEntry[],
    concurrency: number,
    isEssential: boolean,
    coreReadyFlag: boolean
  ) => {
    let cursor = 0;
    const worker = async () => {
      while (!signal.aborted) {
        const idx = cursor++;
        if (idx >= queue.length) break;
        const entry = queue[idx];
        const outcome = await fetchAndCacheEntry(entry, cache, signal, purgedStale);
        if (signal.aborted) break;
        loaded += 1;
        if (isEssential) {
          coreLoaded += 1;
        }
        if (outcome === 'cached') {
          cachedHits += 1;
        }
        emit(entry.category, coreReadyFlag, false);
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  };

  emit('core', false, false);

  // Stage 1: Finish essential entrance assets + CTA typography fonts quickly to unlock the Sound Gate
  await Promise.all([
    runQueue(essentialQueue, slowNet ? 2 : 4, true, false),
    warmCtaFontsAndCache(signal),
  ]);
  if (signal.aborted) return;

  coreLoaded = coreTotal;
  emit('music', true, backgroundQueue.length === 0);

  // Warm lazy route bundles silently after Stage 1 unlocks the entrance
  import('../components/ArtistStoryPage').catch(() => {});
  import('../components/InquiryModal').catch(() => {});

  // Stage 2: Cache remaining songs, gallery imagery & MV clips at gentle background concurrency
  if (backgroundQueue.length > 0) {
    await runQueue(backgroundQueue, slowNet ? 1 : 2, false, true);
  }

  if (!signal.aborted) {
    loaded = total;
    emit('clips', true, true);
  }
}
