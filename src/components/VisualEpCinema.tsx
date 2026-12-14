import React, { useEffect, useRef, useState } from 'react';
import { Play, X, ArrowUpRight } from 'lucide-react';
import { EP_AND_REEL_VIDEOS, VideoItem } from '../data/artistData';
import { useAudioEngine } from '../context/AudioEngineContext';
import { ScrollMorphBlock } from './ScrollMorphStage';

// 3x3 Architectural Matrix slots (Lorenzi Live Sessions style):
// (col 2, row 0) = "VISUAL" word cell, (col 0, row 2) = "EP & REELS" word cell,
// and the remaining 7 slots hold Hrld's 7 real video cuts.
interface GridSlot {
  col: number;
  row: number;
  videoIndex: number;
}

const VIDEO_SLOTS: GridSlot[] = [
  { col: 0, row: 0, videoIndex: 0 }, // DI NA IKAW
  { col: 1, row: 0, videoIndex: 1 }, // FERVER (default spotlight)
  { col: 0, row: 1, videoIndex: 2 }, // LOST FOREVER
  { col: 1, row: 1, videoIndex: 3 }, // MIDNYTD
  { col: 2, row: 1, videoIndex: 4 }, // STREET & STUDIO I
  { col: 1, row: 2, videoIndex: 5 }, // STUDIO & STREET SESSION II
  { col: 2, row: 2, videoIndex: 6 }, // LIVE ENERGY III
];

type FilterTab = 'ALL' | 'EP VISUAL' | 'ARTIST REEL';

export const VisualEpCinema: React.FC = () => {
  const { pauseForVideo } = useAudioEngine();

  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [activeSlotIdx, setActiveSlotIdx] = useState(1); // Start with FERVER centered in row 0
  const [modalVideo, setModalVideo] = useState<VideoItem | null>(null);
  const [inView, setInView] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const mobileVideoRef = useRef<HTMLVideoElement | null>(null);

  const handleFilterChange = (tab: FilterTab) => {
    setFilter(tab);
    if (tab === 'ALL') return;
    const currentItem = EP_AND_REEL_VIDEOS[VIDEO_SLOTS[activeSlotIdx]?.videoIndex];
    if (!currentItem || currentItem.category !== tab) {
      const firstMatchIdx = VIDEO_SLOTS.findIndex(
        (slot) => EP_AND_REEL_VIDEOS[slot.videoIndex]?.category === tab
      );
      if (firstMatchIdx !== -1) setActiveSlotIdx(firstMatchIdx);
    }
  };

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeVideoRefs = useRef<Record<number, HTMLVideoElement | null>>({});

  const activeSlot = VIDEO_SLOTS[activeSlotIdx] ?? VIDEO_SLOTS[1];

  // Build dynamic CSS Grid tracks so the active cell expands to spotlight size (56% x 58%)
  // Symmetric inactive tracks (22% cols, 21% rows) guarantee an inactive cell stays strictly
  // inside its expanded bounds so hovering never causes boundary oscillation.
  const colTracks = [0, 1, 2]
    .map((c) => (c === activeSlot.col ? '56%' : '22%'))
    .join(' ');

  const rowTracks = [0, 1, 2]
    .map((r) => (r === activeSlot.row ? '58%' : '21%'))
    .join(' ');

  // Observe viewport proximity so off-screen 40MB+ EP videos don't fetch on initial load
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Autoplay only the active spotlight video while near/in view (respecting reduced motion); pause inactive ones
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Object.entries(activeVideoRefs.current).forEach(([idxStr, el]) => {
      if (!el) return;
      if (inView && Number(idxStr) === activeSlotIdx && !reduce) {
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    });
    const mEl = mobileVideoRef.current;
    if (mEl) {
      if (inView && !reduce) {
        mEl.play().catch(() => {});
      } else {
        mEl.pause();
      }
    }
  }, [activeSlotIdx, inView]);

  // Safari fallback for <dialog closedby="any"> + pause modal video on close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onClose = () => {
      modalVideoRef.current?.pause();
      setModalVideo(null);
    };
    dialog.addEventListener('close', onClose);

    let onClick: ((e: MouseEvent) => void) | null = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      onClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      };
      dialog.addEventListener('click', onClick);
    }

    return () => {
      dialog.removeEventListener('close', onClose);
      if (onClick) dialog.removeEventListener('click', onClick);
    };
  }, []);

  const openVideoModal = (item: VideoItem) => {
    pauseForVideo();
    setModalVideo(item);
    requestAnimationFrame(() => {
      dialogRef.current?.showModal();
      modalVideoRef.current?.play().catch(() => {});
    });
  };

  const activeVideoItem = EP_AND_REEL_VIDEOS[activeSlot.videoIndex];

  return (
    <section
      ref={sectionRef}
      id="visual-ep"
      aria-label="Visual EP and Reels"
      className="relative py-20 sm:py-28 px-4 sm:px-8 bg-[#0B0C0E] text-[#F4F3EF]"
    >
      <ScrollMorphBlock variant="cinema" className="py-2">
      <div className="mx-auto max-w-7xl">
        {/* Original Section Header Title + Filter Pills */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            VISUAL EP &amp; REELS
          </h2>

          <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#171B22] border border-white/10 p-1.5">
            {(['ALL', 'EP VISUAL', 'ARTIST REEL'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => handleFilterChange(tab)}
                className={`rounded-full px-4 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* DESKTOP: lorenzi.world-style 3x3 Morphing Hairline Matrix (hover to expand, click to play) */}
        <div
          style={{
            gridTemplateColumns: colTracks,
            gridTemplateRows: rowTracks,
            transition:
              'grid-template-columns 620ms cubic-bezier(0.22, 1, 0.36, 1), grid-template-rows 620ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="hidden md:grid h-[min(76vh,660px)] w-full gap-px bg-white/15 border border-white/15 overflow-hidden"
        >
          {/* Architectural Void Cell 1: Top-Right (col 3, row 1) */}
          <div
            aria-hidden="true"
            style={{ gridColumn: 3, gridRow: 1 }}
            className="bg-[#0B0C0E]"
          />

          {/* Architectural Void Cell 2: Bottom-Left (col 1, row 3) */}
          <div
            aria-hidden="true"
            style={{ gridColumn: 1, gridRow: 3 }}
            className="bg-[#0B0C0E]"
          />

          {/* 7 Interactive Video Cells */}
          {VIDEO_SLOTS.map((slot, idx) => {
            const item = EP_AND_REEL_VIDEOS[slot.videoIndex];
            const matchesFilter = filter === 'ALL' || item.category === filter;
            const isActive = idx === activeSlotIdx && matchesFilter;

            return (
              <div
                key={item.id}
                style={{ gridColumn: slot.col + 1, gridRow: slot.row + 1 }}
                onMouseEnter={() => {
                  if (matchesFilter) setActiveSlotIdx(idx);
                }}
                className={`group relative bg-[#0B0C0E] overflow-hidden ${
                  matchesFilter ? '' : 'pointer-events-none'
                }`}
              >
                <button
                  type="button"
                  disabled={!matchesFilter}
                  onFocus={() => {
                    if (matchesFilter) setActiveSlotIdx(idx);
                  }}
                  onClick={() => openVideoModal(item)}
                  aria-label={`Watch ${item.title}`}
                  className="relative block h-full w-full text-left cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FACC15]"
                >
                  <video
                    ref={(el) => {
                      activeVideoRefs.current[idx] = el;
                    }}
                    {...({ loading: 'lazy' } as React.VideoHTMLAttributes<HTMLVideoElement>)}
                    muted
                    loop
                    playsInline
                    width={960}
                    height={540}
                    poster={item.poster}
                    preload="none"
                    className={`h-full w-full object-cover transition-[filter,transform,opacity] duration-700 ${
                      !matchesFilter
                        ? 'grayscale contrast-125 brightness-[0.25] opacity-25'
                        : isActive
                          ? 'grayscale-0 contrast-105 brightness-90 scale-[1.02]'
                          : 'grayscale contrast-125 brightness-[0.55] opacity-80 group-hover:opacity-100 group-hover:brightness-75 group-hover:scale-105'
                    }`}
                  >
                    <source src={item.src} type="video/mp4" />
                  </video>

                  {/* Gradient overlay for crisp caption contrast */}
                  <div
                    className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                      isActive
                        ? 'bg-gradient-to-t from-[#0B0C0E]/90 via-black/20 to-transparent opacity-100'
                        : 'bg-gradient-to-t from-[#0B0C0E]/85 via-transparent to-transparent opacity-0 group-hover:opacity-100'
                    }`}
                  />

                  {/* Top-right subtle active beacon */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-4 right-4 h-2.5 w-2.5 rounded-full bg-[#FACC15] shadow-[0_0_12px_rgba(250,204,21,0.9)]"
                    />
                  )}

                  {/* Active Spotlight Bottom-Left Caption & Watch CTA (Lorenzi style) */}
                  {isActive ? (
                    <div className="pointer-events-none absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
                      <div>
                        <h3 className="font-display text-2xl lg:text-3xl font-extrabold tracking-tight text-[#F4F3EF]">
                          {item.title}
                        </h3>
                        <p className="mt-1 max-w-md text-xs lg:text-sm text-white/75 line-clamp-1">
                          {item.note}
                        </p>
                        <span className="mt-3 inline-flex items-center gap-1.5 font-mono-tech text-xs font-bold tracking-wider text-[#FACC15]">
                          <span>WATCH FULL CUT</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Inactive cell compact hover title */
                    <div className="pointer-events-none absolute inset-x-3 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <p className="truncate font-mono-tech text-[11px] font-bold tracking-wider text-[#F4F3EF]">
                        {item.title}
                      </p>
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* MOBILE: Hairline Spotlight + Compact Selector Strip */}
        <div className="md:hidden border border-white/15 bg-[#0B0C0E]">

          <button
            type="button"
            onClick={() => openVideoModal(activeVideoItem)}
            className="relative block w-full aspect-video bg-black text-left overflow-hidden"
          >
            <video
              ref={mobileVideoRef}
              key={activeVideoItem.src}
              muted
              loop
              playsInline
              preload="none"
              width={800}
              height={450}
              poster={activeVideoItem.poster}
              className="h-full w-full object-cover brightness-90"
            >
              <source src={activeVideoItem.src} type="video/mp4" />
            </video>
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/90 via-transparent to-transparent" />
            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-extrabold text-[#F4F3EF]">
                  {activeVideoItem.title}
                </h3>
                <span className="mt-1 inline-flex items-center gap-1 font-mono-tech text-[11px] text-[#FACC15]">
                  <span>WATCH FULL CUT</span>
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FACC15] text-[#0B0C0E]">
                <Play className="h-4 w-4 fill-current ml-0.5" />
              </span>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-px bg-white/15 border-t border-white/15">
            {VIDEO_SLOTS.map((slot, idx) => ({ slot, idx, item: EP_AND_REEL_VIDEOS[slot.videoIndex] }))
              .filter(({ item }) => filter === 'ALL' || item.category === filter)
              .map(({ idx, item }) => {
                const isActive = idx === activeSlotIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSlotIdx(idx)}
                    className={`relative aspect-video overflow-hidden text-left bg-[#0B0C0E] ${
                      isActive ? 'ring-2 ring-inset ring-[#FACC15]' : ''
                    }`}
                  >
                    <img
                      src={item.poster}
                      alt={item.title}
                      loading="lazy"
                      className={`h-full w-full object-cover ${
                        isActive ? 'brightness-90' : 'grayscale brightness-50'
                      }`}
                    />
                    <span className="absolute inset-x-2 bottom-1.5 truncate font-mono-tech text-[10px] font-bold text-[#F4F3EF]">
                      {item.title}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
      </ScrollMorphBlock>

      {/* Native Top-Layer Cinema Modal (<dialog closedby="any">) */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        aria-labelledby="cinema-modal-title"
        className="m-auto w-[min(94vw,1040px)] rounded-[28px] border border-white/15 bg-[#0B0C0E] p-4 sm:p-6 text-[#F4F3EF] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 pb-4">
          <h1 id="cinema-modal-title" className="font-poster text-2xl sm:text-4xl tracking-wide text-[#FACC15]">
            {modalVideo?.title || 'VISUAL PLAYER'}
          </h1>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            autoFocus
            aria-label="Close video player"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/8 text-white hover:bg-[#FACC15] hover:text-[#0B0C0E] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {modalVideo && (
          <div className="overflow-hidden rounded-2xl bg-black border border-white/10">
            <video
              ref={modalVideoRef}
              key={modalVideo.src}
              controls
              playsInline
              width={1280}
              height={720}
              poster={modalVideo.poster}
              className="w-full max-h-[74vh] object-contain bg-black"
            >
              <source src={modalVideo.src} type="video/mp4" />
            </video>
          </div>
        )}
      </dialog>
    </section>
  );
};
