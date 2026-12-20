interface LimitedPortfolioShape {
  gallery?: unknown[];
  marquee?: { items?: unknown[] };
  story?: { pillars?: unknown[] };
  streamingLinks?: unknown[];
  videos?: unknown[];
  stickers?: unknown[];
}

export const GALLERY_PAGE_SIZE = 14;
export const GALLERY_MAX_PAGES = 3;
export const GALLERY_MAX_FRAMES = GALLERY_PAGE_SIZE * GALLERY_MAX_PAGES; // 42 frames max

export const COLLECTION_CAPS = {
  craftPillars: 6,
  streamingLinks: 8,
  marqueeItems: 16,
} as const;

export const SOFT_WARN_COUNTS = {
  videos: 24,
  stickers: 36,
} as const;

export const TEXT_LIMITS = {
  short: 120,
  note: 300,
  paragraph: 2000,
  url: 1000,
} as const;

export const FILE_LIMITS = {
  imageRawMaxBytes: 25 * 1024 * 1024,
  imageUploadMaxBytes: 5 * 1024 * 1024,
  vectorOrGifMaxBytes: 2 * 1024 * 1024,
  stickerMaxBytes: 1 * 1024 * 1024,
  posterMaxBytes: 500 * 1024,
  audioMaxBytes: 25 * 1024 * 1024,
  audioMinSeconds: 10,
  audioMaxSeconds: 15 * 60,
  videoSourceMaxBytes: 300 * 1024 * 1024,
  videoSourceMaxSeconds: 20 * 60,
  videoTrimMinSeconds: 16,
  videoTrimMaxSeconds: 30,
  videoUploadMaxBytes: 15 * 1024 * 1024,
  portfolioJsonMaxBytes: 512 * 1024,
} as const;

const IMAGE_MIMES = ['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml', 'image/gif'];
const RASTER_POSTER_MIMES = ['image/webp', 'image/jpeg', 'image/png'];
const AUDIO_MIMES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/x-m4a',
];
const VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];

export interface UploadPolicy {
  categoryLabel: string;
  maxBytes: number;
  allowedMimeTypes: string[];
}

/**
 * Resolves strict upload size and MIME limits from a target folder or Vercel Blob pathname.
 */
export function getFolderUploadPolicy(folderOrPathname: string): UploadPolicy {
  const clean = folderOrPathname.replace(/^\/+/, '').toLowerCase();
  const folder = clean.split('/')[0] || '';

  if (folder === 'audio') {
    return {
      categoryLabel: 'audio track',
      maxBytes: FILE_LIMITS.audioMaxBytes,
      allowedMimeTypes: AUDIO_MIMES,
    };
  }
  if (folder === 'videos' || folder === 'hero-video') {
    return {
      categoryLabel: 'trimmed video clip',
      maxBytes: FILE_LIMITS.videoUploadMaxBytes,
      allowedMimeTypes: VIDEO_MIMES,
    };
  }
  if (folder === 'stickers') {
    return {
      categoryLabel: 'sticker artwork',
      maxBytes: FILE_LIMITS.stickerMaxBytes,
      allowedMimeTypes: IMAGE_MIMES,
    };
  }
  if (folder === 'video-posters') {
    return {
      categoryLabel: 'video poster',
      maxBytes: FILE_LIMITS.posterMaxBytes,
      allowedMimeTypes: RASTER_POSTER_MIMES,
    };
  }
  if (
    folder === 'covers' ||
    folder === 'gallery' ||
    folder === 'hero' ||
    folder === 'story' ||
    folder === 'branding' ||
    folder === 'placeholders'
  ) {
    return {
      categoryLabel: 'image asset',
      maxBytes: FILE_LIMITS.imageUploadMaxBytes,
      allowedMimeTypes: IMAGE_MIMES,
    };
  }

  return {
    categoryLabel: 'media file',
    maxBytes: FILE_LIMITS.videoUploadMaxBytes,
    allowedMimeTypes: [...IMAGE_MIMES, ...AUDIO_MIMES, ...VIDEO_MIMES],
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function findDataUriViolation(value: unknown, path = 'portfolio'): string | null {
  if (typeof value === 'string') {
    if (/^\s*data:/i.test(value)) {
      return `Inline base64 data URI detected at "${path}". Upload the file instead of pasting data URLs.`;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findDataUriViolation(value[i], `${path}[${i}]`);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      const hit = findDataUriViolation(v, `${path}.${k}`);
      if (hit) return hit;
    }
  }
  return null;
}

export interface PortfolioLimitReport {
  errors: string[];
  warnings: string[];
}

/**
 * Validates portfolio structure, section count caps, payload size, and inline data URI restrictions.
 */
export function validatePortfolioLimits(
  payload: unknown,
  serializedBytes?: number
): PortfolioLimitReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!payload || typeof payload !== 'object') {
    return { errors: ['Portfolio payload must be a valid JSON object.'], warnings };
  }

  const data = payload as LimitedPortfolioShape;
  const jsonBytes =
    serializedBytes ?? new TextEncoder().encode(JSON.stringify(payload, null, 2) + '\n').length;

  if (jsonBytes > FILE_LIMITS.portfolioJsonMaxBytes) {
    errors.push(
      `Portfolio JSON size (${formatBytes(jsonBytes)}) exceeds the ${formatBytes(FILE_LIMITS.portfolioJsonMaxBytes)} limit.`
    );
  }

  const dataUriError = findDataUriViolation(payload);
  if (dataUriError) errors.push(dataUriError);

  if (Array.isArray(data.gallery) && data.gallery.length > GALLERY_MAX_FRAMES) {
    errors.push(
      `Press & Street Frames cannot exceed ${GALLERY_MAX_FRAMES} frames (${GALLERY_MAX_PAGES} pages max).`
    );
  }

  if (data.marquee && Array.isArray(data.marquee.items) && data.marquee.items.length > COLLECTION_CAPS.marqueeItems) {
    errors.push(`Marquee strip cannot exceed ${COLLECTION_CAPS.marqueeItems} phrases.`);
  }

  if (data.story && Array.isArray(data.story.pillars) && data.story.pillars.length > COLLECTION_CAPS.craftPillars) {
    errors.push(`Story Craft Pillars cannot exceed ${COLLECTION_CAPS.craftPillars} items.`);
  }

  if (Array.isArray(data.streamingLinks) && data.streamingLinks.length > COLLECTION_CAPS.streamingLinks) {
    errors.push(`Streaming Links cannot exceed ${COLLECTION_CAPS.streamingLinks} platforms.`);
  }

  if (Array.isArray(data.videos) && data.videos.length > SOFT_WARN_COUNTS.videos) {
    warnings.push(
      `${data.videos.length} video clips exceeds recommended ${SOFT_WARN_COUNTS.videos} clips for lighter initial preloading.`
    );
  }

  if (Array.isArray(data.stickers) && data.stickers.length > SOFT_WARN_COUNTS.stickers) {
    warnings.push(
      `${data.stickers.length} stickers exceeds recommended ${SOFT_WARN_COUNTS.stickers} stickers on the draggable board.`
    );
  }

  return { errors, warnings };
}
