import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';

export const HeroSection: React.FC<{
  isGateOpen?: boolean;
  onOpenStory: () => void;
  onPreloadStory?: () => void;
}> = ({ isGateOpen = false, onOpenStory, onPreloadStory }) => {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudioEngine();
  const { data, defaultTrack } = usePortfolio();
  const hero = data.site.hero;
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Respect prefers-reduced-motion and defer hero video playback until SoundGate exits
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      const v = videoRef.current;
      if (!v) return;
      if (mq.matches || isGateOpen) {
        v.pause();
      } else {
        v.play().catch(() => {});
      }
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [isGateOpen]);

  return (
    <section
      id="top"
      className="relative min-h-svh w-full overflow-hidden bg-[#0B0C0E] flex flex-col justify-between pt-20 pb-6 px-4 sm:px-8"
    >
      {/* Full-bleed monochrome high-contrast artist video backdrop (alexandracapitanescu.com nod) */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <video
          ref={videoRef}
          loop
          muted
          playsInline
          width={1920}
          height={1080}
          poster={hero.backdropPoster}
          preload="none"
          className="h-full w-full object-cover grayscale contrast-125 brightness-[0.46] scale-[1.02]"
        >
          <source src={hero.backdropVideo} />
        </video>

        {/* Subtle emerald & obsidian vignette so foreground type stays razor-sharp */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/35 to-[#0B0C0E]/75" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_24%,rgba(13,79,43,0.42),transparent_55%)]" />
      </div>

      {/* Center-Left Monumental Hip-Hop Headline + Graffiti Sticker Lockup */}
      <div className="relative z-10 mx-auto w-full max-w-7xl my-auto pt-8 pb-4">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-3xl"
        >
          <img
            src={hero.logoSrc}
            alt="Hrld Vicada Graffiti Logo"
            width={340}
            height={185}
            {...({ fetchpriority: 'high' } as React.ImgHTMLAttributes<HTMLImageElement>)}
            className="w-52 sm:w-64 md:w-[290px] h-auto object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.85)]"
          />

          <h1 className="mt-3 font-display text-3xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[0.98] text-[#F4F3EF]">
            {hero.headlineLine1}
            <br />
            {hero.headlineLine2}
          </h1>

          <p className="mt-3 max-w-xl text-sm sm:text-base text-white/80 leading-relaxed">
            {hero.subtitlePrefix}
            <strong className="text-[#FACC15] font-semibold">{hero.subtitleHighlight}</strong>
            {hero.subtitleSuffix}
          </p>

          {/* Google Antigravity-inspired Dual Pill CTAs adapted to 60/30/10 Hip-Hop Palette */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (isPlaying) {
                  togglePlay();
                } else {
                  playTrack(currentTrack || defaultTrack);
                }
              }}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#0D4F2B] border border-[#22C55E]/40 px-6 py-3 text-sm font-bold tracking-wide text-[#F4F3EF] hover:bg-[#16A34A] hover:text-[#0B0C0E] transition-all duration-200 hover:scale-[1.03] cursor-pointer shadow-lg"
            >
              {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
              <span>{isPlaying ? `Playing ${currentTrack.title}` : `Spin ${currentTrack?.title || defaultTrack?.title || ''}`}</span>
            </button>

            <a
              href="#/story"
              onMouseEnter={onPreloadStory}
              onFocus={onPreloadStory}
              onClick={(e) => {
                e.preventDefault();
                onOpenStory();
              }}
              className="group inline-flex items-center gap-2 rounded-full bg-[#13161A]/90 border border-white/20 px-6 py-3 text-sm font-semibold text-[#F4F3EF] backdrop-blur-md hover:border-[#22C55E] hover:bg-[#0D4F2B]/80 transition-colors"
            >
              <span>{hero.storyCtaLabel}</span>
              <ArrowUpRight className="h-4 w-4 text-[#FACC15] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </motion.div>
      </div>

      {/* Bottom Bar: Split-Letter Streaming Stack (Left) + Floating Featured Release Card (Right) */}
      <div className="relative z-10 mx-auto w-full max-w-7xl flex flex-col md:flex-row md:items-end justify-between gap-6">
        {/* alexandracapitanescu.com Split-Word Streaming Links */}
        <ul className="flex flex-col gap-0.5" aria-label="Streaming platforms">
          {data.streamingLinks.map((item) => (
            <li key={item.label}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-baseline gap-2 font-display text-xl sm:text-2xl font-bold tracking-wider text-[#F4F3EF]/90 hover:text-[#FACC15] transition-colors"
              >
                <span className="inline-flex items-baseline">
                  <span>{item.split[0]}</span>
                  <span className="inline-block w-4 sm:w-6 transition-[width] duration-300 group-hover:w-0" />
                  <span>{item.split[1]}</span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#22C55E] group-hover:text-[#FACC15] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </li>
          ))}
        </ul>

        {/* Floating Featured Album Card (alexandracapitanescu.com bottom-right card + Google rounded polish) */}
        <a
          href="#album-7665"
          className="group w-full md:w-[320px] rounded-3xl border border-white/15 bg-[#121519]/90 backdrop-blur-xl overflow-hidden transition-transform duration-300 hover:-translate-y-1 shadow-2xl"
        >
          <div className="relative h-32 sm:h-36 w-full overflow-hidden bg-[#0B0C0E]">
            <img
              src={hero.featuredImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-md"
            />
            <img
              src={hero.featuredImage}
              alt={hero.featuredImageAlt}
              width={400}
              height={240}
              className="relative z-10 h-full w-full object-contain object-center p-2 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#121519] via-transparent to-transparent" />
          </div>

          <div className="p-4 flex items-end justify-between gap-3">
            <div>
              <p className="font-poster text-2xl tracking-wide text-[#F4F3EF] group-hover:text-[#FACC15] transition-colors">
                {hero.featuredTitle}
              </p>
              <p className="font-mono-tech text-xs text-white/60 mt-0.5">
                {hero.featuredSubtitle}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0D4F2B] text-[#FACC15] group-hover:bg-[#FACC15] group-hover:text-[#0B0C0E] transition-colors">
              <ArrowDownRight className="h-4 w-4" />
            </span>
          </div>
        </a>
      </div>
    </section>
  );
};
