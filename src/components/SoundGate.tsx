import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { VolumeX } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';
import { PreloadProgress, ResourceCategory } from '../utils/resourcePreloader';
import { SoundGateStatue3D } from './SoundGateStatue3D';

interface SoundGateProps {
  isOpen: boolean;
  preloadProgress: PreloadProgress;
  onEnter: (withSound: boolean) => void;
}

const BUST_SRC = '/Typography%20Art/soundgate-hrld-bust.webp?v=4';

export const SoundGate: React.FC<SoundGateProps> = ({
  isOpen,
  preloadProgress,
  onEnter,
}) => {
  const { playTrack } = useAudioEngine();
  const { data, defaultTrack } = usePortfolio();
  const [useFallback, setUseFallback] = useState(false);

  const stageSubtext: Record<ResourceCategory, string> = {
    core: data.site.preloader.coreText,
    images: data.site.preloader.imagesText,
    music: data.site.preloader.musicText,
    clips: data.site.preloader.clipsText,
  };

  const handleChoice = useCallback(
    (withSound: boolean) => {
      if (!preloadProgress.coreReady) return;
      if (withSound && defaultTrack) {
        playTrack(defaultTrack);
      }
      onEnter(withSound);
    },
    [defaultTrack, onEnter, playTrack, preloadProgress.coreReady]
  );

  // Lock document scroll cleanly while the Sound Gate is visible
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="falsesaint-soundgate"
          role="dialog"
          aria-modal="true"
          aria-label="Enter Hrld Vicada portfolio"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            scale: 1.035,
            transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
          }}
          className="fixed inset-0 z-50 overflow-hidden bg-[#050607] text-[#F4F3EF] select-none"
        >
          {/* Two-Pass Three.js 3D Sculpture & Post-FX Engine */}
          {!useFallback ? (
            <div className="absolute inset-0 z-10">
              <SoundGateStatue3D
                meshUrl="/hrld-statue-bust.bin?v=5"
                detailUrl="/hrld-statue-detail.webp?v=5"
                leftTypeUrl="/hrld-type-left.webp?v=7"
                rightTypeUrl="/hrld-type-right.webp?v=7"
                onFallback={() => setUseFallback(true)}
              />
            </div>
          ) : (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(50% 62% at 68% 34%, rgba(22, 163, 74, 0.28) 0%, rgba(13, 79, 43, 0.14) 45%, rgba(5, 6, 7, 0) 76%)',
                }}
              />

              <div className="absolute inset-0 flex items-center justify-center px-3 sm:px-8 lg:px-14">
                <div className="flex w-full max-w-[1620px] items-center justify-center gap-[32vw]">
                  <img
                    src="/hrld-type-left.webp?v=7"
                    alt="HRLD"
                    className="h-[clamp(6rem,30vw,28rem)] w-auto object-contain"
                  />
                  <img
                    src="/hrld-type-right.webp?v=7"
                    alt="VICADA"
                    className="h-[clamp(6rem,30vw,28rem)] w-auto object-contain"
                  />
                </div>
              </div>

              <div className="absolute inset-0 flex items-center justify-center pb-8 sm:pb-6">
                <img
                  src={BUST_SRC}
                  alt="Hrld Vicada carved statue bust"
                  width={1024}
                  height={1024}
                  className="w-[min(86vw,470px)] sm:w-[min(66vw,550px)] lg:w-[min(74vh,610px)] aspect-square object-contain drop-shadow-[0_28px_64px_rgba(0,0,0,0.95)]"
                />
              </div>
            </div>
          )}

          {/* Bottom-Center Slot: Gothic Typography Loader while opening essentials load, then Sound On / Enter Muted */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 sm:bottom-8 z-40 flex items-center justify-center px-4">
            <AnimatePresence mode="wait">
              {!preloadProgress.coreReady ? (
                <motion.div
                  key="gothic-preloader"
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, transition: { duration: 0.25 } }}
                  className="inline-flex flex-col items-center gap-2 text-center"
                >
                  {/* Gothic display typography matching the carved HRLD VICADA wordmark */}
                  <div className="flex items-baseline gap-2.5 drop-shadow-[0_12px_28px_rgba(0,0,0,0.95)]">
                    <span className="font-gothic text-[28px] sm:text-[34px] leading-none tracking-[0.06em] bg-gradient-to-b from-[#FAF9F5] via-[#E5E7EB] to-[#A1A1AA] bg-clip-text text-transparent">
                      Loading
                    </span>
                    <span className="font-gothic text-[24px] sm:text-[30px] leading-none tracking-[0.05em] text-[#FACC15] tabular-nums">
                      {preloadProgress.corePercent}%
                    </span>
                  </div>

                  {/* Minimal emerald-to-gold hairline track */}
                  <div className="h-[2px] w-40 sm:w-48 overflow-hidden bg-white/15">
                    <div
                      className="h-full bg-gradient-to-r from-[#16A34A] via-[#22C55E] to-[#FACC15] transition-[width] duration-200 ease-out"
                      style={{ width: `${Math.max(6, preloadProgress.corePercent)}%` }}
                    />
                  </div>

                  {/* Calm stage context subtext */}
                  <p className="text-[11px] sm:text-xs font-medium tracking-wide text-[#D6D3CD]/75 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                    {stageSubtext[preloadProgress.activeCategory]}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="soundgate-buttons"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
                  className="pointer-events-auto inline-flex items-center gap-3"
                >
                  <button
                    type="button"
                    onClick={() => handleChoice(true)}
                    autoFocus
                    className="group inline-flex items-center gap-2.5 bg-[#FACC15] hover:bg-[#16A34A] px-6 py-3 text-xs sm:text-sm font-bold tracking-wide text-[#050607] transition-colors cursor-pointer shadow-[0_14px_34px_rgba(250,204,21,0.28)] hover:shadow-[0_14px_34px_rgba(22,163,74,0.34)]"
                  >
                    <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                      <span className="w-[2px] h-2 bg-[#050607] animate-pulse" />
                      <span className="w-[2px] h-3.5 bg-[#050607]" />
                      <span className="w-[2px] h-2.5 bg-[#050607] animate-pulse" />
                    </span>
                    <span>{data.site.preloader.soundOnLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChoice(false)}
                    className="inline-flex items-center gap-2 bg-[#050607]/75 hover:bg-[#111513] border border-white/15 hover:border-white/35 px-5 py-3 text-xs sm:text-sm font-medium tracking-wide text-[#F4F3EF]/80 hover:text-[#F4F3EF] backdrop-blur-md transition-colors cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5 text-[#F4F3EF]/70" />
                    <span>{data.site.preloader.enterMutedLabel}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
