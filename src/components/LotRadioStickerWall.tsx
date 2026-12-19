import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion,
  MotionValue,
} from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { StickerItem } from '../data/catalog';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';

const MASK_SIZE = 96;

interface ScrollStickerProps {
  sticker: StickerItem;
  index: number;
  total: number;
  scrollYProgress: MotionValue<number>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  zIndex: number;
  reduceMotion: boolean;
  registerDragRef: (id: string, el: HTMLDivElement | null) => void;
  onBringToFront: (id: string) => void;
  onDoubleAction: (sticker: StickerItem) => void;
}

const ScrollSticker: React.FC<ScrollStickerProps> = ({
  sticker,
  index,
  total,
  scrollYProgress,
  containerRef,
  zIndex,
  reduceMotion,
  registerDragRef,
  onBringToFront,
  onDoubleAction,
}) => {
  const centerOffset = sticker.x + (sticker.width / 1200) * 50;
  const fromLeft = centerOffset < 50;
  const offscreenX = fromLeft ? '-54vw' : '54vw';

  const distFromEdge = fromLeft ? centerOffset / 50 : (100 - centerOffset) / 50;
  const rank = distFromEdge * 0.65 + (index / Math.max(1, total - 1)) * 0.35;
  const enterStart = 0.02 + rank * 0.32;
  const enterEnd = Math.min(0.95, enterStart + 0.48);

  const slideX = useTransform(
    scrollYProgress,
    [0, enterStart, enterEnd, 1],
    [offscreenX, offscreenX, '0vw', '0vw']
  );

  const opacity = useTransform(
    scrollYProgress,
    [0, enterStart, Math.min(0.95, enterStart + 0.14), 1],
    [0, 0, 1, 1]
  );

  const scale = useTransform(
    scrollYProgress,
    [0, enterStart, enterEnd, 1],
    [0.84, 0.84, 1, 1]
  );

  const enterRotate = useTransform(
    scrollYProgress,
    [0, enterStart, enterEnd, 1],
    [fromLeft ? -16 : 16, fromLeft ? -16 : 16, 0, 0]
  );

  return (
    <motion.div
      style={{
        left: `${sticker.x}%`,
        top: `${sticker.y}%`,
        width: `clamp(124px, ${Math.round(sticker.width * 0.22)}vw, ${sticker.width}px)`,
        zIndex,
        x: reduceMotion ? '0vw' : slideX,
        opacity: reduceMotion ? 1 : opacity,
        scale: reduceMotion ? 1 : scale,
        rotate: reduceMotion ? 0 : enterRotate,
        willChange: reduceMotion ? undefined : 'transform, opacity',
      }}
      className="pointer-events-none absolute"
    >
      <motion.div
        ref={(el) => registerDragRef(sticker.id, el)}
        drag
        dragConstraints={containerRef}
        dragElastic={0.08}
        dragMomentum={false}
        onPointerDown={() => onBringToFront(sticker.id)}
        onDoubleClick={() => onDoubleAction(sticker)}
        initial={{ rotate: sticker.rotate }}
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 1.11 }}
        title={sticker.trackId ? `${sticker.label}, double-click to spin track` : sticker.label}
        className="pointer-events-auto w-full cursor-grab active:cursor-grabbing touch-none"
      >
        <img
          src={sticker.src}
          alt={sticker.label}
          crossOrigin={sticker.src.startsWith('http') ? 'anonymous' : undefined}
          decoding="async"
          draggable={false}
          className="w-full h-auto pointer-events-none"
        />
      </motion.div>
    </motion.div>
  );
};

export const LotRadioStickerWall: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const alphaMasksRef = useRef<Record<string, Uint8Array>>({});
  const activeDraggingIdRef = useRef<string | null>(null);

  const { playTrack } = useAudioEngine();
  const { data, allTracks } = usePortfolio();
  const stickers = data.stickers;
  const reduceMotion = Boolean(useReducedMotion());

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    // Slap stickers smoothly across both sides until the center of the board settles into view
    offset: ['start 0.96', 'center 0.48'],
  });

  // Spring-damped progress keeps all sticker entrances silky without freezing scroll
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 22,
    restDelta: 0.001,
  });

  const [wallKey, setWallKey] = useState(0);
  const [zMap, setZMap] = useState<Record<string, number>>(() =>
    Object.fromEntries(stickers.map((s) => [s.id, s.zIndex]))
  );
  const [topZ, setTopZ] = useState(30);

  // Keep zMap populated for newly added stickers edited in the portal
  useEffect(() => {
    setZMap((prev) => {
      const next = { ...prev };
      stickers.forEach((s) => {
        if (next[s.id] === undefined) next[s.id] = s.zIndex;
      });
      return next;
    });
  }, [stickers]);

  // Build 96x96 pixel alpha masks once per sticker so transparent corners pass clicks through
  // without using clip-path (which avoids any clipped shadow box artifact)
  useEffect(() => {
    let cancelled = false;
    const offscreen = document.createElement('canvas');
    offscreen.width = MASK_SIZE;
    offscreen.height = MASK_SIZE;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    stickers.forEach((sticker) => {
      const img = new Image();
      if (sticker.src.startsWith('http')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (cancelled) return;
        try {
          ctx.clearRect(0, 0, MASK_SIZE, MASK_SIZE);
          ctx.drawImage(img, 0, 0, MASK_SIZE, MASK_SIZE);
          const data = ctx.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
          const mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
          for (let i = 0; i < mask.length; i++) {
            mask[i] = data[i * 4 + 3] > 20 ? 1 : 0;
          }
          alphaMasksRef.current[sticker.id] = mask;
        } catch {
          // Cross-origin fallback: allow bounding box dragging
        }
      };
      img.src = sticker.src;
    });

    return () => {
      cancelled = true;
    };
  }, [stickers]);

  const updateStickerHitMaskAtPoint = (clientX: number, clientY: number) => {
    // Keep all stickers interactive while an active drag is in progress
    if (activeDraggingIdRef.current) return;

    for (const sticker of stickers) {
      const el = dragElsRef.current[sticker.id];
      const mask = alphaMasksRef.current[sticker.id];
      if (!el || !mask) continue;

      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        if (el.style.pointerEvents !== 'auto') el.style.pointerEvents = 'auto';
        continue;
      }

      // Inverse-rotate pointer relative to element center so rotated stickers map 1:1 to their image
      const cx = (rect.left + rect.right) / 2;
      const cy = (rect.top + rect.bottom) / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const rad = (-sticker.rotate * Math.PI) / 180;
      const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

      const unrotatedW = el.offsetWidth || rect.width;
      const unrotatedH = el.offsetHeight || rect.height;
      const u = (rx + unrotatedW / 2) / unrotatedW;
      const v = (ry + unrotatedH / 2) / unrotatedH;

      if (u < 0 || u >= 1 || v < 0 || v >= 1) {
        el.style.pointerEvents = 'none';
        continue;
      }

      const px = Math.min(MASK_SIZE - 1, Math.max(0, Math.floor(u * MASK_SIZE)));
      const py = Math.min(MASK_SIZE - 1, Math.max(0, Math.floor(v * MASK_SIZE)));
      const isOpaque = mask[py * MASK_SIZE + px] === 1;
      el.style.pointerEvents = isOpaque ? 'auto' : 'none';
    }
  };

  const registerDragRef = (id: string, el: HTMLDivElement | null) => {
    dragElsRef.current[id] = el;
  };

  const bringToFront = (id: string) => {
    activeDraggingIdRef.current = id;
    setTopZ((prev) => {
      const next = prev + 1;
      setZMap((m) => ({ ...m, [id]: next }));
      return next;
    });
  };

  const handleDoubleAction = (sticker: StickerItem) => {
    if (!sticker.trackId) return;
    const found = allTracks.find((t) => t.id === sticker.trackId);
    if (found) {
      playTrack(found);
    }
  };

  const resetWall = () => {
    activeDraggingIdRef.current = null;
    setZMap(Object.fromEntries(stickers.map((s) => [s.id, s.zIndex])));
    setTopZ(30);
    setWallKey((k) => k + 1);
  };

  return (
    <section
      ref={sectionRef}
      id="sticker-wall"
      className="relative py-16 sm:py-24 px-4 sm:px-8 bg-[#F3F2EE] text-[#0B0C0E] concrete-grain"
    >
      <div className="mx-auto max-w-7xl">
        {/* Top Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4">
          <h2 className="font-poster text-4xl sm:text-5xl tracking-wide text-[#0B0C0E]">
            {data.site.stickerWallSection.sectionTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs sm:text-sm font-medium text-[#0B0C0E]/75">
              {data.site.stickerWallSection.helperText}
            </p>
            <button
              type="button"
              onClick={resetWall}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-4 py-2 font-mono-tech text-xs font-bold text-[#F4F3EF] hover:bg-[#0D4F2B] hover:text-[#FACC15] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{data.site.stickerWallSection.resetButtonLabel}</span>
            </button>
          </div>
        </div>

        {/* The Lot Radio-Inspired Board */}
        <div
          key={wallKey}
          ref={containerRef}
          onPointerMove={(e) => updateStickerHitMaskAtPoint(e.clientX, e.clientY)}
          onPointerDownCapture={(e) => updateStickerHitMaskAtPoint(e.clientX, e.clientY)}
          onPointerUp={() => {
            activeDraggingIdRef.current = null;
          }}
          onPointerCancel={() => {
            activeDraggingIdRef.current = null;
          }}
          className="relative h-[500px] sm:h-[min(68vh,620px)] w-full rounded-[32px] border-2 border-[#0B0C0E]/15 bg-[#EAE8E1] overflow-hidden shadow-inner select-none"
        >
          {/* Background yellow & emerald spray aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_35%_42%,rgba(250,204,21,0.34),transparent_42%),radial-gradient(circle_at_68%_55%,rgba(22,163,74,0.26),transparent_46%)]"
          />

          {/* Centered Statement Behind Stickers */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6"
          >
            <p className="font-poster text-5xl sm:text-7xl md:text-8xl leading-[0.9] tracking-tight text-[#0B0C0E]">
              {data.site.stickerWallSection.bgHeadlineLine1}
              <br />
              {data.site.stickerWallSection.bgHeadlineLine2}
            </p>
            <p className="mt-3 font-mono-tech text-xs sm:text-sm tracking-[0.22em] text-[#0B0C0E]/65">
              {data.site.stickerWallSection.bgTagline}
            </p>
          </div>

          {stickers.map((sticker, index) => (
            <ScrollSticker
              key={sticker.id}
              sticker={sticker}
              index={index}
              total={stickers.length}
              scrollYProgress={smoothScrollProgress}
              containerRef={containerRef}
              zIndex={zMap[sticker.id] ?? sticker.zIndex}
              reduceMotion={reduceMotion}
              registerDragRef={registerDragRef}
              onBringToFront={bringToFront}
              onDoubleAction={handleDoubleAction}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
