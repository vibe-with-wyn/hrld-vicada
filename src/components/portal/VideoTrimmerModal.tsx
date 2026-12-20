import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Scissors, Upload, X } from 'lucide-react';
import { FILE_LIMITS, formatBytes } from '../../data/portalLimits';

export const MIN_CLIP_SECONDS = FILE_LIMITS.videoTrimMinSeconds;
export const MAX_CLIP_SECONDS = FILE_LIMITS.videoTrimMaxSeconds;
export const LIGHTWEIGHT_VIDEO_BYTES = 12 * 1024 * 1024;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function pickRecorderMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mime)) {
      return { mimeType: item.mime, ext: item.ext };
    }
  }
  return { mimeType: '', ext: 'webm' };
}

async function captureWebpPoster(video: HTMLVideoElement, seekTo: number): Promise<File | null> {
  try {
    await new Promise<void>((resolve) => {
      video.addEventListener('seeked', () => resolve(), { once: true });
      video.currentTime = seekTo;
      window.setTimeout(resolve, 1200);
    });

    const scale = Math.min(1, 1280 / Math.max(video.videoWidth || 1280, video.videoHeight || 720));
    const width = Math.max(2, Math.round((video.videoWidth || 1280) * scale) & ~1);
    const height = Math.max(2, Math.round((video.videoHeight || 720) * scale) & ~1);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.8)
    );
    if (!blob || blob.size > FILE_LIMITS.posterMaxBytes) return null;
    return new File([blob], `clip-poster-${Date.now()}.webp`, { type: 'image/webp' });
  } catch {
    return null;
  }
}

export const VideoTrimmerModal: React.FC<{
  file: File;
  onCancel: () => void;
  onConfirm: (videoFile: File, posterFile: File | null) => void;
}> = ({ file, onCancel, onConfirm }) => {
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const cancelExportRef = useRef(false);

  const [videoUrl, setVideoUrl] = useState('');
  const [srcDuration, setSrcDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [clipLen, setClipLen] = useState(20);
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [trimming, setTrimming] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusLabel, setStatusLabel] = useState('Trimming & compressing clip...');
  const [trimError, setTrimError] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    return () => {
      cancelExportRef.current = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const effectiveMin = srcDuration > 0 ? Math.min(MIN_CLIP_SECONDS, srcDuration) : MIN_CLIP_SECONDS;
  const effectiveMax = srcDuration > 0 ? Math.min(MAX_CLIP_SECONDS, srcDuration) : MAX_CLIP_SECONDS;
  const safeClipLen = Math.max(effectiveMin, Math.min(effectiveMax, clipLen));
  const maxStart = Math.max(0, srcDuration - safeClipLen);
  const safeStart = Math.min(startSec, maxStart);
  const safeEnd = Math.min(srcDuration, safeStart + safeClipLen);

  const exceedsSourceLimit =
    file.size > FILE_LIMITS.videoSourceMaxBytes ||
    srcDuration > FILE_LIMITS.videoSourceMaxSeconds;

  const alreadyLightweight =
    !exceedsSourceLimit &&
    srcDuration > 0 &&
    srcDuration <= MAX_CLIP_SECONDS &&
    file.size <= LIGHTWEIGHT_VIDEO_BYTES;

  const handleLoadedMetadata = () => {
    const el = previewRef.current;
    if (!el || !Number.isFinite(el.duration)) return;
    const dur = el.duration;
    setSrcDuration(dur);
    if (dur > FILE_LIMITS.videoSourceMaxSeconds) {
      setTrimError('Source video exceeds the 20-minute maximum input length.');
      el.pause();
      setPreviewPlaying(false);
      return;
    }
    const defaultLen = Math.min(
      Math.max(Math.min(MIN_CLIP_SECONDS, dur), 20),
      Math.min(MAX_CLIP_SECONDS, dur)
    );
    setClipLen(defaultLen);
    setStartSec(0);
    el.currentTime = 0;
    el.play().catch(() => setPreviewPlaying(false));
  };

  const handleTimeUpdate = () => {
    const el = previewRef.current;
    if (!el || trimming || srcDuration <= 0) return;
    if (el.currentTime >= safeEnd || el.currentTime < safeStart) {
      el.currentTime = safeStart;
    }
  };

  const togglePreview = () => {
    const el = previewRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPreviewPlaying(true);
    } else {
      el.pause();
      setPreviewPlaying(false);
    }
  };

  const handleStartChange = (nextStart: number) => {
    const clamped = Math.max(0, Math.min(maxStart, nextStart));
    setStartSec(clamped);
    if (previewRef.current) {
      previewRef.current.currentTime = clamped;
    }
  };

  const handleUseOriginal = async () => {
    if (exceedsSourceLimit) return;
    const el = previewRef.current;
    const posterFile = el ? await captureWebpPoster(el, safeStart) : null;
    onConfirm(file, posterFile);
  };

  const encodeSegmentPass = async (
    maxDim: number,
    videoBitsPerSecond: number
  ): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; posterFile: File | null }> => {
    const exportVideo = document.createElement('video');
    exportVideo.playsInline = true;
    exportVideo.preload = 'auto';
    exportVideo.src = videoUrl;

    let audioCtx: AudioContext | null = null;
    let combinedStream: MediaStream | null = null;
    let rafId = 0;

    try {
      await new Promise<void>((resolve, reject) => {
        exportVideo.onloadedmetadata = () => resolve();
        exportVideo.onerror = () => reject(new Error('Could not decode video for trimming'));
      });

      const posterFile = await captureWebpPoster(exportVideo, safeStart);

      await new Promise<void>((resolve) => {
        exportVideo.addEventListener('seeked', () => resolve(), { once: true });
        exportVideo.currentTime = safeStart;
        window.setTimeout(resolve, 1500);
      });

      const srcW = exportVideo.videoWidth || 1280;
      const srcH = exportVideo.videoHeight || 720;
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const width = Math.max(2, Math.round(srcW * scale) & ~1);
      const height = Math.max(2, Math.round(srcH * scale) & ~1);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');

      const tracks: MediaStreamTrack[] = [...canvas.captureStream(30).getVideoTracks()];

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          const source = audioCtx.createMediaElementSource(exportVideo);
          const dest = audioCtx.createMediaStreamDestination();
          source.connect(dest);
          dest.stream.getAudioTracks().forEach((t) => tracks.push(t));
          if (audioCtx.state === 'suspended') await audioCtx.resume();
        }
      } catch {
        // Fallback to video-only when audio track capture is blocked
      }

      combinedStream = new MediaStream(tracks);
      const { mimeType, ext } = pickRecorderMimeType();
      const recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond,
        audioBitsPerSecond: 128_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const stopPromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          if (cancelExportRef.current) {
            reject(new Error('Trim cancelled'));
            return;
          }
          resolve(new Blob(chunks, { type: mimeType || `video/${ext}` }));
        };
        recorder.onerror = () => reject(new Error('Video encoder failed'));
      });

      recorder.start(250);
      await exportVideo.play();

      const drawLoop = () => {
        if (cancelExportRef.current) {
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        ctx.drawImage(exportVideo, 0, 0, width, height);
        const elapsed = Math.max(0, exportVideo.currentTime - safeStart);
        setProgressPct(Math.min(99, Math.round((elapsed / Math.max(0.5, safeClipLen)) * 100)));

        if (exportVideo.currentTime >= safeEnd || exportVideo.ended) {
          exportVideo.pause();
          setProgressPct(100);
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        rafId = requestAnimationFrame(drawLoop);
      };
      rafId = requestAnimationFrame(drawLoop);

      const blob = await stopPromise;
      return { blob, ext, posterFile };
    } finally {
      cancelAnimationFrame(rafId);
      exportVideo.pause();
      exportVideo.removeAttribute('src');
      combinedStream?.getTracks().forEach((t) => t.stop());
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    }
  };

  const handleTrimAndCompress = async () => {
    if (trimming || !videoUrl || srcDuration <= 0 || exceedsSourceLimit) return;
    setTrimming(true);
    setTrimError(null);
    setProgressPct(0);
    setStatusLabel('Trimming & compressing clip...');
    cancelExportRef.current = false;

    previewRef.current?.pause();
    setPreviewPlaying(false);

    try {
      let result = await encodeSegmentPass(960, 1_800_000);
      if (result.blob.size > FILE_LIMITS.videoUploadMaxBytes) {
        setProgressPct(0);
        setStatusLabel('Clip exceeded 15 MB — optimizing at 720p lightweight bitrate...');
        result = await encodeSegmentPass(720, 1_100_000);
      }

      if (result.blob.size > FILE_LIMITS.videoUploadMaxBytes) {
        throw new Error(
          `Trimmed clip (${formatBytes(result.blob.size)}) still exceeds the ${formatBytes(FILE_LIMITS.videoUploadMaxBytes)} upload limit. Shorten the clip length.`
        );
      }

      const baseName = file.name.replace(/\.[^.]+$/, '') || 'clip';
      const trimmedFile = new File([result.blob], `${baseName}-clip.${result.ext}`, {
        type: result.blob.type || `video/${result.ext}`,
      });
      onConfirm(trimmedFile, result.posterFile);
    } catch (err) {
      if (!cancelExportRef.current) {
        setTrimError((err as Error).message || 'Could not trim video');
      }
    } finally {
      setTrimming(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trim video clip"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#12161C] p-6 text-[#F4F3EF] shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-poster text-2xl tracking-wide text-[#FACC15]">
              TRIM &amp; OPTIMIZE CLIP
            </h3>
            <p className="mt-1 text-xs text-white/65">
              Select a lightweight 16s–30s highlight clip (auto-compressed &lt;= 15 MB + WebP poster).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              cancelExportRef.current = true;
              onCancel();
            }}
            aria-label="Close video trimmer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B0C0E] text-white/75 hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/12 bg-black">
          {videoUrl && (
            <video
              ref={previewRef}
              src={videoUrl}
              playsInline
              onLoadedMetadata={handleLoadedMetadata}
              onTimeUpdate={handleTimeUpdate}
              className="h-full w-full object-contain"
            />
          )}
          <button
            type="button"
            onClick={togglePreview}
            aria-label={previewPlaying ? 'Pause preview' : 'Play preview'}
            className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3.5 py-1.5 font-mono-tech text-[11px] font-bold text-[#FACC15] backdrop-blur-sm cursor-pointer"
          >
            {previewPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{previewPlaying ? 'PAUSE PREVIEW' : 'PREVIEW SEGMENT'}</span>
          </button>
          <span className="absolute bottom-3 right-3 rounded-full bg-black/75 px-3 py-1 font-mono-tech text-[11px] text-white/80">
            Source: {formatTime(srcDuration)} · {formatBytes(file.size)}
          </span>
        </div>

        {srcDuration > 0 && !exceedsSourceLimit && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4">
            <label className="space-y-1.5">
              <div className="flex justify-between font-mono-tech text-[10px] font-bold tracking-wider text-white/70 uppercase">
                <span>Start At</span>
                <span className="text-[#FACC15]">{formatTime(safeStart)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={maxStart}
                step={0.5}
                disabled={trimming || maxStart <= 0}
                value={safeStart}
                onChange={(e) => handleStartChange(Number(e.target.value))}
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between font-mono-tech text-[10px] font-bold tracking-wider text-white/70 uppercase">
                <span>Clip Length (16s–30s)</span>
                <span className="text-[#FACC15]">{Math.round(safeClipLen)}s</span>
              </div>
              <input
                type="range"
                min={effectiveMin}
                max={effectiveMax}
                step={1}
                disabled={trimming || effectiveMax <= effectiveMin}
                value={safeClipLen}
                onChange={(e) => setClipLen(Number(e.target.value))}
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            </label>

            <div className="sm:col-span-2 flex items-center justify-between font-mono-tech text-[11px] text-white/60">
              <span>
                Selected Window: <strong className="text-[#F4F3EF]">{formatTime(safeStart)}</strong> –{' '}
                <strong className="text-[#F4F3EF]">{formatTime(safeEnd)}</strong> ({Math.round(safeEnd - safeStart)}s)
              </span>
              {!alreadyLightweight && (
                <span className="text-[#FACC15]">Trim required (&gt;30s or &gt;12 MB)</span>
              )}
            </div>
          </div>
        )}

        {trimming && (
          <div className="space-y-2">
            <div className="flex justify-between font-mono-tech text-xs text-[#FACC15]">
              <span>{statusLabel}</span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[#FACC15] transition-[width] duration-150"
              />
            </div>
          </div>
        )}

        {trimError && (
          <p className="rounded-xl border border-red-400/35 bg-red-950/35 px-3.5 py-2 text-xs text-red-200">
            {trimError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {alreadyLightweight && !trimming && (
            <button
              type="button"
              onClick={() => void handleUseOriginal()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2.5 font-mono-tech text-xs font-bold text-white/85 hover:border-[#22C55E] hover:text-[#FACC15] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Original ({Math.round(srcDuration)}s)</span>
            </button>
          )}

          <button
            type="button"
            disabled={trimming || srcDuration <= 0 || exceedsSourceLimit}
            onClick={() => void handleTrimAndCompress()}
            className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#0B0C0E] uppercase hover:bg-[#fde047] disabled:opacity-50 cursor-pointer"
          >
            {trimming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Scissors className="h-3.5 w-3.5" />}
            <span>{trimming ? `Processing ${progressPct}%` : `Trim to ${Math.round(safeClipLen)}s & Upload`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
