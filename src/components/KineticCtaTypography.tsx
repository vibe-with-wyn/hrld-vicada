import React, { useEffect, useRef } from 'react';

interface TypoVariation {
  fonts: [string, string, string];
  weights: [string, string, string];
  styles: [string, string, string];
  rowScaleX?: [number, number, number];
}

// 8 distinct typography pairings cycling HRLD VICADA, DBC Grind, and CGY9K
const TYPO_VARIATIONS: TypoVariation[] = [
  {
    fonts: ['"Syne", sans-serif', '"Pirata One", Georgia, serif', '"Anton", Impact, sans-serif'],
    weights: ['800', '400', '400'],
    styles: ['normal', 'normal', 'normal'],
    rowScaleX: [1.0, 1.08, 1.15],
  },
  {
    fonts: [
      '"Unbounded", sans-serif',
      '"Playfair Display", Georgia, serif',
      '"Black Ops One", Impact, sans-serif',
    ],
    weights: ['900', '900', '400'],
    styles: ['normal', 'italic', 'normal'],
    rowScaleX: [0.94, 1.06, 1.1],
  },
  {
    fonts: [
      '"Anton", Impact, sans-serif',
      '"Space Grotesk", sans-serif',
      '"Space Mono", monospace',
    ],
    weights: ['400', '700', '700'],
    styles: ['normal', 'italic', 'normal'],
    rowScaleX: [1.18, 1.0, 1.04],
  },
  {
    fonts: [
      '"Archivo Black", Impact, sans-serif',
      '"Unbounded", sans-serif',
      '"Pirata One", Georgia, serif',
    ],
    weights: ['400', '900', '400'],
    styles: ['normal', 'normal', 'normal'],
    rowScaleX: [1.0, 0.92, 1.16],
  },
  {
    fonts: [
      '"Playfair Display", Georgia, serif',
      '"Black Ops One", Impact, sans-serif',
      '"Syne", sans-serif',
    ],
    weights: ['900', '400', '800'],
    styles: ['italic', 'normal', 'normal'],
    rowScaleX: [1.04, 1.08, 0.96],
  },
  {
    fonts: [
      '"Space Mono", monospace',
      '"Archivo Black", sans-serif',
      '"Playfair Display", Georgia, serif',
    ],
    weights: ['700', '400', '900'],
    styles: ['normal', 'normal', 'italic'],
    rowScaleX: [1.0, 1.05, 1.1],
  },
  {
    fonts: [
      '"Black Ops One", Impact, sans-serif',
      '"Syne", sans-serif',
      '"Unbounded", sans-serif',
    ],
    weights: ['400', '800', '900'],
    styles: ['normal', 'normal', 'normal'],
    rowScaleX: [1.05, 0.98, 0.96],
  },
  {
    fonts: [
      '"Pirata One", Georgia, serif',
      '"Anton", Impact, sans-serif',
      '"Space Grotesk", sans-serif',
    ],
    weights: ['400', '400', '700'],
    styles: ['normal', 'normal', 'italic'],
    rowScaleX: [1.12, 1.18, 1.0],
  },
];

const PHRASES: [string, string, string] = ['HRLD VICADA', 'DBC Grind', 'CGY9K'];

function easeInOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function createDotMatrixPattern(): HTMLCanvasElement {
  // Fine 3x3 dotted halftone pattern matching reference_for_CTA.mp4 wireframe grain
  const tile = document.createElement('canvas');
  tile.width = 3;
  tile.height = 3;
  const ctx = tile.getContext('2d')!;
  ctx.clearRect(0, 0, 3, 3);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0.5, 0.5, 1.75, 1.75);
  return tile;
}

/**
 * Full-bleed dotted-wireframe kinetic typography backdrop mirroring reference_for_CTA.mp4.
 * Repeats HRLD VICADA, DBC Grind, CGY9K across 8 distinct typography pairings with elastic
 * skyscraper stretch, macro glyph zoom, wireframe echo trails, and anamorphic ribbon squash.
 */
export const KineticCtaTypography: React.FC = () => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    const oCtx = offscreen.getContext('2d');
    if (!oCtx) return;

    const dotTile = createDotMatrixPattern();
    let dotPattern: CanvasPattern | null = oCtx.createPattern(dotTile, 'repeat');

    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let inView = true;
    let rafId = 0;
    let w = 1200;
    let h = 560;
    let dpr = 1;

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      w = Math.max(320, Math.floor(rect.width));
      h = Math.max(260, Math.floor(rect.height));
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      offscreen.width = canvas.width;
      offscreen.height = canvas.height;
      dotPattern = oCtx.createPattern(dotTile, 'repeat');
    };
    syncSize();

    const drawStackedOutlines = (
      targetCtx: CanvasRenderingContext2D,
      variation: TypoVariation,
      baseSize: number,
      cx: number,
      cy: number,
      sx: number,
      sy: number,
      panX: number,
      panY: number,
      lineW: number,
      strokeColor: string,
      phaseShift: number,
      rowMorph: number
    ) => {
      targetCtx.save();
      targetCtx.translate(cx + panX, cy + panY);
      targetCtx.scale(sx, sy);
      targetCtx.textAlign = 'center';
      targetCtx.textBaseline = 'middle';
      targetCtx.lineJoin = 'round';
      targetCtx.lineCap = 'round';
      targetCtx.strokeStyle = strokeColor;
      targetCtx.lineWidth = lineW;

      const rowGap = baseSize * 0.94;
      const offsetsY = [-rowGap, 0, rowGap];

      for (let i = 0; i < 3; i++) {
        const fontSize =
          i === 0 ? baseSize * 0.92 : i === 1 ? baseSize * 1.04 : baseSize * 1.14;
        const rScaleX = (variation.rowScaleX?.[i] ?? 1) * (1 + Math.sin(phaseShift + i * 2.1) * 0.08 * rowMorph);
        const letterSlideX = Math.sin(phaseShift + i * 1.65) * (baseSize * 0.22 * rowMorph);

        targetCtx.save();
        targetCtx.translate(letterSlideX, offsetsY[i]);
        targetCtx.scale(rScaleX, 1);
        targetCtx.font = `${variation.styles[i]} ${variation.weights[i]} ${fontSize}px ${variation.fonts[i]}`;
        targetCtx.strokeText(PHRASES[i], 0, 0);
        targetCtx.restore();
      }
      targetCtx.restore();
    };

    const LOOP_MS = 5800;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      const reduced = mqReduce.matches;
      const elapsed = reduced ? 0 : now - startTime;
      const cycleIdx = Math.floor(elapsed / LOOP_MS) % TYPO_VARIATIONS.length;
      const nextIdx = (cycleIdx + 1) % TYPO_VARIATIONS.length;
      const t = (elapsed % LOOP_MS) / LOOP_MS; // 0 -> 1 inside 5.8s cycle

      oCtx.setTransform(1, 0, 0, 1, 0, 0);
      oCtx.clearRect(0, 0, offscreen.width, offscreen.height);
      oCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const baseSize = Math.min(w * 0.125, h * 0.22);
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Keyframe choreography mirroring reference_for_CTA.mp4:
      // 0.00-0.16: Compact stacked dotted trio
      // 0.16-0.36: Tall skyscraper vertical stretch + typography shift
      // 0.36-0.64: Monumental macro glyph pan + concentric multi-echo outlines
      // 0.64-0.82: Anamorphic flat horizontal ribbon squash
      // 0.82-1.00: Monumental O/curve snap-back into next typography trio
      let sx = 1;
      let sy = 1;
      let panX = 0;
      let panY = 0;
      let lineW = 2.4;
      let echoCount = 1;
      let rowMorph = 0.25;
      let variation = TYPO_VARIATIONS[cycleIdx];

      if (t < 0.16) {
        const k = easeInOutCubic(t / 0.16);
        sx = 1 + k * 0.08;
        sy = 1 + k * 0.22;
        lineW = 2.4;
        rowMorph = 0.2 + k * 0.25;
      } else if (t < 0.36) {
        const k = easeInOutExpo((t - 0.16) / 0.2);
        sx = 1.08 + k * 0.56;
        sy = 1.22 + k * 2.15;
        panX = -w * 0.06 * k;
        lineW = 2.6 + k * 1.2;
        echoCount = 3;
        rowMorph = 0.5 + k * 0.5;
      } else if (t < 0.64) {
        const k = easeInOutCubic((t - 0.36) / 0.28);
        const arc = Math.sin(k * Math.PI);
        sx = 1.64 + k * 1.76;
        sy = 3.37 + arc * 0.95 - k * 0.72;
        panX = -w * 0.13 * Math.sin(k * Math.PI * 1.35);
        panY = h * 0.13 * Math.cos(k * Math.PI * 1.15);
        lineW = 3.6 - k * 0.8;
        echoCount = 5;
        rowMorph = 1.0;
        if (k > 0.55) variation = TYPO_VARIATIONS[nextIdx];
      } else if (t < 0.82) {
        const k = easeInOutExpo((t - 0.64) / 0.18);
        variation = TYPO_VARIATIONS[nextIdx];
        sx = 3.4 - k * 1.65;
        sy = 2.65 - k * 2.25; // wide horizontal ribbon kept safely inside CTA bounds
        panX = w * 0.09 * Math.sin(k * Math.PI);
        panY = -h * 0.14 * k;
        lineW = 2.2;
        echoCount = 3;
        rowMorph = 0.8 - k * 0.4;
      } else {
        const k = easeInOutCubic(clamp01((t - 0.82) / 0.18));
        variation = TYPO_VARIATIONS[nextIdx];
        sx = 1.75 - k * 0.75;
        sy = 0.4 + k * 0.6;
        panY = -h * 0.14 * (1 - k);
        lineW = 2.4;
        echoCount = 2;
        rowMorph = 0.4 * (1 - k);
      }

      if (reduced) {
        sx = 1.12;
        sy = 1.12;
        echoCount = 2;
        rowMorph = 0;
      }

      // Render multi-echo wireframe outlines onto offscreen buffer
      for (let e = echoCount - 1; e >= 0; e--) {
        const spread = e * 0.085;
        const echoAlpha = e === 0 ? 0.96 : 0.44 / e;
        // Subtle gold/emerald whisper on outer echoes while keeping primary crisp off-white
        const strokeColor =
          e === 0
            ? `rgba(244, 243, 239, ${echoAlpha.toFixed(3)})`
            : e % 2 === 1
              ? `rgba(250, 204, 21, ${echoAlpha.toFixed(3)})`
              : `rgba(34, 197, 94, ${echoAlpha.toFixed(3)})`;
        drawStackedOutlines(
          oCtx,
          variation,
          baseSize,
          cx,
          cy,
          sx * (1 + spread),
          sy * (1 + spread * 0.72),
          panX + e * 16,
          panY - e * 11,
          lineW,
          strokeColor,
          t * Math.PI * 2 + e * 0.6,
          rowMorph
        );
      }

      // Apply crisp 3x3 halftone dot-matrix mask so strokes match reference_for_CTA.mp4
      if (!dotPattern) {
        dotPattern = oCtx.createPattern(dotTile, 'repeat');
      }
      if (dotPattern) {
        oCtx.save();
        oCtx.setTransform(1, 0, 0, 1, 0, 0);
        oCtx.globalCompositeOperation = 'destination-in';
        oCtx.fillStyle = dotPattern;
        oCtx.fillRect(0, 0, offscreen.width, offscreen.height);
        oCtx.restore();
      }

      // Composite crisp dotted wireframe artwork onto visible canvas
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 0.82;
      ctx.drawImage(offscreen, 0, 0);
      ctx.globalAlpha = 1;

      if (inView && !reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startOrRedraw = () => {
      cancelAnimationFrame(rafId);
      if (inView && !mqReduce.matches) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        renderFrame(performance.now());
      }
    };

    const checkInViewFromRect = () => {
      const rect = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const visible = rect.bottom >= -250 && rect.top <= vh + 250;
      if (visible && !inView) {
        inView = true;
        startOrRedraw();
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = Boolean(entries[0]?.isIntersecting);
              if (visible === inView) return;
              inView = visible;
              if (inView) {
                startOrRedraw();
              } else {
                cancelAnimationFrame(rafId);
              }
            },
            { rootMargin: '250px 0px' }
          )
        : null;
    observer?.observe(wrap);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSize();
            startOrRedraw();
          })
        : null;
    resizeObserver?.observe(wrap);

    const onResize = () => {
      syncSize();
      checkInViewFromRect();
      startOrRedraw();
    };
    const onFontsLoaded = () => {
      syncSize();
      startOrRedraw();
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', checkInViewFromRect, { passive: true });
    window.addEventListener('hashchange', checkInViewFromRect);
    document.fonts?.ready?.then(onFontsLoaded).catch(() => {});
    document.fonts?.addEventListener?.('loadingdone', onFontsLoaded);

    // Draw first visible frame immediately so there is zero blank flash on first paint
    renderFrame(performance.now());

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', checkInViewFromRect);
      window.removeEventListener('hashchange', checkInViewFromRect);
      document.fonts?.removeEventListener?.('loadingdone', onFontsLoaded);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#08090B]/35 via-transparent to-[#08090B]/40" />
    </div>
  );
};
