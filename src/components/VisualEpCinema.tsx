import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';
import { ScrollMorphBlock } from './ScrollMorphStage';

// Dynamic 4-column Architectural Matrix slots (Lorenzi Live Sessions style):
// (col 3, row 0) = architectural void accent cell,
// first 3 clips populate row 0 (cols 0..2), remaining clips flow 4 per row across subsequent rows.
interface GridSlot {
  col: number;
  row: number;
  videoIndex: number;
}

type FilterTab = 'ALL' | 'MV CLIP' | 'LIVE PERFORMANCE';

export const VisualEpCinema: React.FC = () => {
  const { pauseForVideo, resumeFromVideo } = useAudioEngine();
  const { data } = usePortfolio();
  const videos = data.videos;

  const videoSlots = useMemo<GridSlot[]>(
    () =>
      videos.map((_, idx) =>
        idx < 3
          ? { col: idx, row: 0, videoIndex: idx }
          : {
              col: (idx - 3) % 4,
              row: 1 + Math.floor((idx - 3) / 4),
              videoIndex: idx,
            }
      ),
    [videos]
  );
  const rowCount = useMemo(
    () => Math.max(1, 1 + Math.ceil(Math.max(0, videos.length - 3) / 4)),
    [videos.length]
  );

  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [activeSlotIdx, setActiveSlotIdx] = useState(1); // Start with index 1 centered in row 0
  const [soundEnabled, setSoundEnabled] = useState(false); // Muted by default until tapped
  const [inView, setInView] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const mobileVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeVideoRefs = useRef<Record<number, HTMLVideoElement | null>>({});
  const pausedMusicForVideoRef = useRef(false);
  const soundEnabledRef = useRef(false);

  // Mount only desktop or mobile player to prevent hidden <video> elements from playing duplicate audio
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const muteAllAndResumeMusic = useCallback(() => {
    soundEnabledRef.current = false;
    setSoundEnabled(false);
    Object.values(activeVideoRefs.current).forEach((el) => {
      if (el) el.muted = true;
    });
    if (mobileVideoRef.current) {
      mobileVideoRef.current.muted = true;
    }
    if (pausedMusicForVideoRef.current) {
      pausedMusicForVideoRef.current = false;
      resumeFromVideo();
    }
  }, [resumeFromVideo]);

  const applyClipPlayback = useCallback(
    (targetIdx: number, withSound: boolean) => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (isDesktop) {
        Object.entries(activeVideoRefs.current).forEach(([idxStr, el]) => {
          if (!el) return;
          const slotIdx = Number(idxStr);
          if (slotIdx === targetIdx) {
            el.muted = !withSound;
            if (!reduce) {
              el.play().catch(() => {
                el.muted = true;
                el.play().catch(() => {});
              });
            }
          } else {
            el.muted = true;
            el.pause();
          }
        });
      } else {
        const mEl = mobileVideoRef.current;
        if (mEl) {
          mEl.muted = !withSound;
          if (!reduce) {
            mEl.play().catch(() => {
              mEl.muted = true;
              mEl.play().catch(() => {});
            });
          }
        }
      }
    },
    [isDesktop]
  );

  const handleCellHover = useCallback(
    (idx: number) => {
      setActiveSlotIdx(idx);
      applyClipPlayback(idx, soundEnabledRef.current);
    },
    [applyClipPlayback]
  );

  const handleToggleSound = useCallback(
    (targetIdx?: number) => {
      const idx = targetIdx ?? activeSlotIdx;
      if (targetIdx !== undefined) setActiveSlotIdx(targetIdx);

      if (soundEnabledRef.current) {
        muteAllAndResumeMusic();
        return;
      }

      soundEnabledRef.current = true;
      setSoundEnabled(true);

      if (pauseForVideo()) {
        pausedMusicForVideoRef.current = true;
      }

      applyClipPlayback(idx, true);
    },
    [activeSlotIdx, applyClipPlayback, muteAllAndResumeMusic, pauseForVideo]
  );

  const safeActiveIdx = Math.min(activeSlotIdx, Math.max(0, videoSlots.length - 1));

  const handleFilterChange = (tab: FilterTab) => {
    setFilter(tab);
    if (tab === 'ALL') return;
    const currentItem = videos[videoSlots[safeActiveIdx]?.videoIndex];
    if (!currentItem || currentItem.category !== tab) {
      const firstMatchIdx = videoSlots.findIndex(
        (slot) => videos[slot.videoIndex]?.category === tab
      );
      if (firstMatchIdx !== -1) setActiveSlotIdx(firstMatchIdx);
    }
  };

  const activeSlot = videoSlots[safeActiveIdx] ?? videoSlots[0];

  // Build dynamic 4-col CSS Grid tracks so the active cell expands to spotlight size
  const colTracks = [0, 1, 2, 3]
    .map((c) => (activeSlot && c === activeSlot.col ? '46%' : '18%'))
    .join(' ');

  const inactiveRowPct = rowCount > 1 ? `${(44 / (rowCount - 1)).toFixed(2).replace(/\.00$/, '')}%` : '100%';
  const rowTracks = Array.from({ length: rowCount }, (_, r) =>
    rowCount === 1 ? '100%' : activeSlot && r === activeSlot.row ? '56%' : inactiveRowPct
  ).join(' ');

  // Observe viewport proximity so off-screen videos pause and main music resumes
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

  useEffect(() => {
    if (!inView) {
      muteAllAndResumeMusic();
    }
  }, [inView, muteAllAndResumeMusic]);

  useEffect(() => {
    return () => {
      if (pausedMusicForVideoRef.current) {
        pausedMusicForVideoRef.current = false;
        resumeFromVideo();
      }
    };
  }, [resumeFromVideo]);

  // Autoplay only the active spotlight video while near/in view (strictly on the active viewport layout)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isDesktop) {
      Object.entries(activeVideoRefs.current).forEach(([idxStr, el]) => {
        if (!el) return;
        const slotIdx = Number(idxStr);
        const isActive = slotIdx === safeActiveIdx;
        el.muted = !(soundEnabled && isActive && inView);
        if (inView && isActive && !reduce) {
          el.play().catch(() => {
            el.muted = true;
            el.play().catch(() => {});
          });
        } else {
          el.pause();
        }
      });
    } else {
      const mEl = mobileVideoRef.current;
      if (mEl) {
        mEl.muted = !(soundEnabled && inView);
        if (inView && !reduce) {
          mEl.play().catch(() => {
            mEl.muted = true;
            mEl.play().catch(() => {});
          });
        } else {
          mEl.pause();
        }
      }
    }
  }, [safeActiveIdx, soundEnabled, inView, isDesktop]);

  const activeVideoItem = activeSlot ? videos[activeSlot.videoIndex] : videos[0];

  if (!activeVideoItem) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      id="visual-ep"
      aria-label="Performance and Music Videos"
      className="relative pt-10 sm:pt-12 pb-20 sm:pb-28 px-4 sm:px-8 bg-[#0B0C0E] text-[#F4F3EF]"
    >
      <ScrollMorphBlock variant="cinema">
      <div className="mx-auto max-w-7xl">
        {/* Section Header Title + Filter Pills */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            {data.site.visualsSection.sectionTitle}
          </h2>

          <div className="inline-flex flex-wrap items-center gap-1.5 self-start rounded-full bg-[#171B22] border border-white/10 p-1.5">
            {([
              { id: 'ALL', label: data.site.visualsSection.allTabLabel },
              { id: 'MV CLIP', label: data.site.visualsSection.mvTabLabel },
              { id: 'LIVE PERFORMANCE', label: data.site.visualsSection.liveTabLabel },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`rounded-full px-4 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* DESKTOP: lorenzi.world-style 4-Col Morphing Hairline Matrix (muted by default, tap to toggle sound) */}
        {isDesktop ? (
        <div
          onMouseLeave={muteAllAndResumeMusic}
          style={{
            gridTemplateColumns: colTracks,
            gridTemplateRows: rowTracks,
            transition:
              'grid-template-columns 620ms cubic-bezier(0.22, 1, 0.36, 1), grid-template-rows 620ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="grid h-[min(76vh,660px)] w-full gap-px bg-white/15 border border-white/15 overflow-hidden select-none"
        >
          {/* Architectural Void Cell: Top-Right (col 4, row 1) */}
          <div
            aria-hidden="true"
            onMouseEnter={muteAllAndResumeMusic}
            style={{ gridColumn: 4, gridRow: 1 }}
            className="flex flex-col justify-between bg-[#0B0C0E] p-4 select-none"
          >
            <span className="font-mono-tech text-[10px] tracking-[0.22em] text-white/35">
              {data.site.visualsSection.voidTag}
            </span>
            <span className="font-poster text-xl tracking-wider text-white/20">
              {videos.length} CUTS
            </span>
          </div>

          {/* Dynamic Video Cells */}
          {videoSlots.map((slot, idx) => {
            const item = videos[slot.videoIndex];
            const matchesFilter = filter === 'ALL' || item.category === filter;
            const isActive = idx === safeActiveIdx && matchesFilter;
            const isSoundOn = soundEnabled && isActive;

            return (
              <div
                key={item.id}
                style={{ gridColumn: slot.col + 1, gridRow: slot.row + 1 }}
                onMouseEnter={() => {
                  if (matchesFilter) {
                    handleCellHover(idx);
                  } else {
                    muteAllAndResumeMusic();
                  }
                }}
                className={`group relative bg-[#0B0C0E] overflow-hidden ${
                  matchesFilter ? '' : 'pointer-events-none'
                }`}
              >
                <button
                  type="button"
                  disabled={!matchesFilter}
                  onFocus={() => {
                    if (matchesFilter) handleCellHover(idx);
                  }}
                  onClick={() => handleToggleSound(idx)}
                  aria-label={
                    isSoundOn
                      ? `Mute ${item.title}`
                      : `Tap to sound on for ${item.title}`
                  }
                  aria-pressed={isSoundOn}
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
                        ? 'bg-gradient-to-t from-[#0B0C0E]/95 via-black/35 to-black/25 opacity-100'
                        : 'bg-gradient-to-t from-[#0B0C0E]/85 via-transparent to-transparent opacity-0 group-hover:opacity-100'
                    }`}
                  />

                  {/* Top-right subtle tap-to-sound prompt (unboxed text, muted by default) */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-4 right-5 inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold tracking-[0.18em] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] transition-colors duration-300 ${
                        isSoundOn ? 'text-[#FACC15]' : 'text-white/85'
                      }`}
                    >
                      {isSoundOn ? (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>SOUND ON · TAP TO MUTE</span>
                        </>
                      ) : (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-white/75" />
                          <span>TAP TO SOUND ON</span>
                        </>
                      )}
                    </span>
                  )}

                  {/* Active Spotlight Bottom-Left Title & Subtext */}
                  {isActive ? (
                    <div className="pointer-events-none absolute inset-x-5 bottom-5 flex items-end justify-between gap-4">
                      <div>
                        <h3 className="font-display text-2xl lg:text-3xl font-extrabold tracking-tight text-[#F4F3EF]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 max-w-lg text-xs lg:text-sm text-white/85 leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] line-clamp-2">
                          {item.note}
                        </p>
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
        ) : (
        /* MOBILE: Hairline Spotlight + Compact Selector Strip */
        <div className="border border-white/15 bg-[#0B0C0E]">
          <button
            type="button"
            onClick={() => handleToggleSound()}
            aria-label={
              soundEnabled
                ? `Mute ${activeVideoItem.title}`
                : `Tap to sound on for ${activeVideoItem.title}`
            }
            aria-pressed={soundEnabled}
            className="relative block w-full aspect-video bg-black text-left overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FACC15]"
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
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/95 via-black/25 to-black/20" />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-3 right-3.5 inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold tracking-[0.16em] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                soundEnabled ? 'text-[#FACC15]' : 'text-white/85'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>SOUND ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-white/75" />
                  <span>TAP TO SOUND ON</span>
                </>
              )}
            </span>
            <div className="absolute inset-x-4 bottom-4">
              <h3 className="font-display text-xl font-extrabold text-[#F4F3EF]">
                {activeVideoItem.title}
              </h3>
              <p className="mt-1 text-xs text-white/85 leading-snug line-clamp-2">
                {activeVideoItem.note}
              </p>
            </div>
          </button>

          <div className="grid grid-cols-2 gap-px bg-white/15 border-t border-white/15">
            {videoSlots
              .map((slot, idx) => ({ slot, idx, item: videos[slot.videoIndex] }))
              .filter(({ item }) => filter === 'ALL' || item.category === filter)
              .map(({ idx, item }) => {
                const isActive = idx === safeActiveIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSlotIdx(idx)}
                    className={`relative aspect-video overflow-hidden text-left bg-[#0B0C0E] last:odd:col-span-2 ${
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
        )}
      </div>
      </ScrollMorphBlock>
    </section>
  );
};
