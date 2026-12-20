import React, { useRef, useState } from 'react';
import { upload } from '@vercel/blob/client';
import { ArrowDown, ArrowUp, Loader2, Trash2, Upload } from 'lucide-react';
import {
  FILE_LIMITS,
  formatBytes,
  getFolderUploadPolicy,
} from '../../data/portalLimits';
import { optimizeImageToWebp, readAudioMetadata } from '../../utils/imageOptimizer';
import { VideoTrimmerModal } from './VideoTrimmerModal';

export type PortalMode = 'local-dev' | 'vercel';

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('Could not read selected file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Validates and uploads an image, audio, or trimmed video asset cleanly to local uploads
 * or Vercel Blob, enforcing per-folder byte & duration limits.
 */
export async function uploadPortalAsset(
  file: File,
  mode: PortalMode,
  options: { optimizeImage?: boolean; folder?: string } = {}
): Promise<{ url: string; detectedDuration?: string | null }> {
  const folder = options.folder || 'hrld';
  const policy = getFolderUploadPolicy(folder);
  let detectedDuration: string | null | undefined;

  if (file.type.startsWith('audio/')) {
    if (file.size > FILE_LIMITS.audioMaxBytes) {
      const isWav = file.name.toLowerCase().endsWith('.wav') || file.type === 'audio/wav';
      throw new Error(
        `Audio track (${formatBytes(file.size)}) exceeds the ${formatBytes(FILE_LIMITS.audioMaxBytes)} limit.${
          isWav ? ' Export as 320kbps MP3 or M4A to keep streams fast.' : ''
        }`
      );
    }
    const meta = await readAudioMetadata(file);
    if (meta) {
      if (meta.seconds < FILE_LIMITS.audioMinSeconds || meta.seconds > FILE_LIMITS.audioMaxSeconds) {
        throw new Error(
          `Audio length (${meta.formatted}) must be between 10s and 15:00.`
        );
      }
      detectedDuration = meta.formatted;
    }
  } else if (file.type.startsWith('image/')) {
    if (file.size > FILE_LIMITS.imageRawMaxBytes) {
      throw new Error(
        `Selected image (${formatBytes(file.size)}) exceeds ${formatBytes(FILE_LIMITS.imageRawMaxBytes)} raw input cap.`
      );
    }
    if (
      (file.type === 'image/svg+xml' || file.type === 'image/gif') &&
      file.size > FILE_LIMITS.vectorOrGifMaxBytes
    ) {
      throw new Error(
        `SVG/GIF file (${formatBytes(file.size)}) exceeds ${formatBytes(FILE_LIMITS.vectorOrGifMaxBytes)} limit.`
      );
    }
  }

  const maxDim = folder === 'stickers' ? 800 : 1440;
  const prepared =
    options.optimizeImage !== false && file.type.startsWith('image/')
      ? await optimizeImageToWebp(file, maxDim, 0.82)
      : file;

  if (prepared.size > policy.maxBytes) {
    throw new Error(
      `Prepared ${policy.categoryLabel} (${formatBytes(prepared.size)}) exceeds the ${formatBytes(policy.maxBytes)} limit.`
    );
  }

  if (mode === 'local-dev') {
    const base64 = await readFileAsBase64(prepared);
    const res = await fetch('/api/portal-local-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: prepared.name, folder, base64 }),
    });
    const json = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !json.url) throw new Error(json.error || 'Local upload failed');
    return { url: json.url, detectedDuration };
  }

  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
  const cleanName = prepared.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const blobPath = `${safeFolder}/${Date.now()}-${cleanName}`;

  const blob = await upload(blobPath, prepared, {
    access: 'public',
    handleUploadUrl: '/api/portal-blob',
  });
  return { url: blob.url, detectedDuration };
}

export const FieldInput: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'number' | 'url' | 'email';
  hint?: string;
  maxLength?: number;
}> = ({ label, value, onChange, placeholder, type = 'text', hint, maxLength }) => {
  const showCounter = Boolean(maxLength && value.length >= Math.floor(maxLength * 0.8));
  const hasDataUri = /^\s*data:/i.test(value);

  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tech text-[10px] font-bold tracking-[0.16em] text-white/65 uppercase">
          {label}
        </span>
        <span className="font-mono-tech text-[10px] text-white/40">
          {showCounter && maxLength ? `${value.length}/${maxLength}` : hint ?? ''}
        </span>
      </div>
      <input
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/30 focus:outline-none transition-colors ${
          hasDataUri ? 'border-red-400 focus:border-red-400' : 'border-white/15 focus:border-[#FACC15]'
        }`}
      />
      {hasDataUri && (
        <span className="block font-mono-tech text-[10px] text-red-300">
          Base64 data URLs are blocked — use Upload instead.
        </span>
      )}
    </label>
  );
};

export const FieldTextarea: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  maxLength?: number;
}> = ({ label, value, onChange, rows = 3, placeholder, maxLength }) => {
  const showCounter = Boolean(maxLength && value.length >= Math.floor(maxLength * 0.8));

  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="block font-mono-tech text-[10px] font-bold tracking-[0.16em] text-white/65 uppercase">
          {label}
        </span>
        {showCounter && maxLength && (
          <span className="font-mono-tech text-[10px] text-white/45">
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      <textarea
        rows={rows}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-white/15 bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/30 focus:border-[#FACC15] focus:outline-none transition-colors resize-y"
      />
    </label>
  );
};

export const FieldSelect: React.FC<{
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <label className="block space-y-1.5">
    <span className="block font-mono-tech text-[10px] font-bold tracking-[0.16em] text-white/65 uppercase">
      {label}
    </span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-white/15 bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#F4F3EF] focus:border-[#FACC15] focus:outline-none transition-colors cursor-pointer"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value} className="bg-[#0B0C0E] text-[#F4F3EF]">
          {opt.label}
        </option>
      ))}
    </select>
  </label>
);

export const UploadAssetButton: React.FC<{
  label: string;
  accept: string;
  mode: PortalMode;
  folder: string;
  posterFolder?: string;
  optimizeImage?: boolean;
  onUploaded: (url: string, detectedDuration?: string | null, posterUrl?: string | null) => void;
  onError: (msg: string) => void;
}> = ({
  label,
  accept,
  mode,
  folder,
  posterFolder,
  optimizeImage = true,
  onUploaded,
  onError,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);

  const runDirectUpload = async (file: File, posterFile?: File | null) => {
    setBusy(true);
    try {
      const result = await uploadPortalAsset(file, mode, { optimizeImage, folder });
      let uploadedPosterUrl: string | null = null;
      if (posterFile && posterFolder) {
        const posterRes = await uploadPortalAsset(posterFile, mode, {
          optimizeImage: false,
          folder: posterFolder,
        });
        uploadedPosterUrl = posterRes.url;
      }
      onUploaded(result.url, result.detectedDuration, uploadedPosterUrl);
    } catch (err) {
      onError((err as Error).message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('video/')) {
      if (file.size > FILE_LIMITS.videoSourceMaxBytes) {
        onError(
          `Source video (${formatBytes(file.size)}) exceeds the ${formatBytes(FILE_LIMITS.videoSourceMaxBytes)} limit.`
        );
        return;
      }
      setPendingVideoFile(file);
      return;
    }

    await runDirectUpload(file);
  };

  return (
    <>
      <input ref={inputRef} type="file" accept={accept} onChange={handleFile} className="hidden" />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#22C55E]/40 bg-[#0D4F2B]/55 px-3.5 py-2 font-mono-tech text-[11px] font-bold tracking-wider text-[#FACC15] hover:bg-[#0D4F2B] hover:border-[#FACC15] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
        <span>{busy ? 'UPLOADING...' : label}</span>
      </button>

      {pendingVideoFile && (
        <VideoTrimmerModal
          file={pendingVideoFile}
          onCancel={() => setPendingVideoFile(null)}
          onConfirm={(videoFile, posterFile) => {
            setPendingVideoFile(null);
            void runDirectUpload(videoFile, posterFile);
          }}
        />
      )}
    </>
  );
};

export const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, action, children }) => (
  <div className="rounded-3xl border border-white/12 bg-[#12161C]/86 backdrop-blur-md p-5 sm:p-7 space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
      <div>
        <h2 className="font-poster text-2xl sm:text-3xl tracking-wide text-[#FACC15]">{title}</h2>
        {subtitle && <p className="mt-1 text-xs sm:text-sm text-white/65">{subtitle}</p>}
      </div>
      {action}
    </div>
    {children}
  </div>
);

export const ReorderControls: React.FC<{
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}> = ({ index, total, onMove, onDelete }) => (
  <div className="flex items-center gap-1.5">
    <button
      type="button"
      disabled={index === 0}
      onClick={() => onMove(-1)}
      aria-label="Move up"
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0B0C0E] text-white/75 hover:border-[#FACC15] hover:text-[#FACC15] disabled:opacity-30 cursor-pointer"
    >
      <ArrowUp className="h-3.5 w-3.5" />
    </button>
    <button
      type="button"
      disabled={index >= total - 1}
      onClick={() => onMove(1)}
      aria-label="Move down"
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0B0C0E] text-white/75 hover:border-[#FACC15] hover:text-[#FACC15] disabled:opacity-30 cursor-pointer"
    >
      <ArrowDown className="h-3.5 w-3.5" />
    </button>
    <button
      type="button"
      onClick={onDelete}
      aria-label="Delete item"
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-red-950/35 text-red-300 hover:bg-red-500/20 cursor-pointer"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  </div>
);
