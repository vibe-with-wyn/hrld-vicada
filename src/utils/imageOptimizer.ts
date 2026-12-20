/**
 * Optimizes uploaded raster images to lightweight WebP in the browser while preserving
 * vector SVGs (needed for crisp Sticker Wall artwork) and animated GIFs untouched.
 */
export async function optimizeImageToWebp(
  file: File,
  maxDimension = 1440,
  quality = 0.82
): Promise<File> {
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif'
  ) {
    return file;
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality)
    );
    if (!webpBlob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'asset';
    return new File([webpBlob], `${baseName}.webp`, { type: 'image/webp' });
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export interface AudioMetadataResult {
  formatted: string;
  seconds: number;
}

/**
 * Extracts duration (`m:ss` and raw seconds) from an uploaded audio file via browser Audio metadata.
 */
export async function readAudioMetadata(file: File): Promise<AudioMetadataResult | null> {
  if (!file.type.startsWith('audio/')) return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const seconds = await new Promise<number>((resolve, reject) => {
      const audio = new Audio();
      const timeout = window.setTimeout(() => reject(new Error('Timeout')), 4000);
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve(audio.duration);
      };
      audio.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Could not read audio metadata'));
      };
      audio.src = objectUrl;
    });

    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return {
      formatted: `${mins}:${secs.toString().padStart(2, '0')}`,
      seconds,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function readAudioDuration(file: File): Promise<string | null> {
  const meta = await readAudioMetadata(file);
  return meta ? meta.formatted : null;
}
