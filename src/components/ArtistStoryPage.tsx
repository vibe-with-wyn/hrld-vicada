import React from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import { ArrowLeft, Play, Pause, Disc3 } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';
import { ScrollMorphBlock } from './ScrollMorphStage';

const EASE_CURVE = [0.22, 1, 0.36, 1] as const;

interface ArtistStoryPageProps {
  onBackHome: (targetHash?: string) => void;
}

export const ArtistStoryPage: React.FC<ArtistStoryPageProps> = ({ onBackHome }) => {
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudioEngine();
  const { data, allTracks } = usePortfolio();
  const story = data.story;
  const reduceMotion = Boolean(useReducedMotion());

  const { scrollYProgress } = useScroll();
  const readingProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  const featuredTrack =
    allTracks.find((t) => t.id === story.featuredTrackId) ?? allTracks[0];

  const handleTrackToggle = (trackId: string) => {
    const found = allTracks.find((t) => t.id === trackId);
    if (!found) return;
    if (currentTrack.id === found.id) {
      togglePlay();
    } else {
      playTrack(found);
    }
  };

  return (
    <main className="relative min-h-svh bg-[#0B0C0E] text-[#F4F3EF] pt-24 sm:pt-28 pb-20">
      {/* Scroll reading progress indicator (compositor transform scaleX) */}
      {!reduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: readingProgress }}
          className="fixed top-0 inset-x-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[#22C55E] via-[#FACC15] to-[#22C55E]"
        />
      )}

      {/* Ambient emerald top wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_70%_70%_at_75%_15%,rgba(13,79,43,0.4),transparent_70%)]"
      />

      {/* Story Hero */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8">
        <div className="pb-6 border-b border-white/10">
          <button
            type="button"
            onClick={() => onBackHome()}
            className="group inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#13161A] px-4 py-2 text-xs font-semibold tracking-wide text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
            <span>{story.backLabel}</span>
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <motion.img
              src={data.site.footer.logoSrc}
              alt="Hrld Vicada"
              width={240}
              height={132}
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_CURVE }}
              className="h-16 sm:h-20 w-auto object-contain"
            />

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_CURVE }}
              className="mt-5 font-display text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[0.98] text-[#F4F3EF]"
            >
              {story.headline}
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.16, ease: EASE_CURVE }}
              className="mt-5 max-w-xl text-sm sm:text-base text-white/80 leading-relaxed"
            >
              {story.introPrefix}
              <span className="text-[#FACC15] font-semibold">{story.introHighlight}</span>
              {story.introSuffix}
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24, ease: EASE_CURVE }}
              className="mt-7 flex flex-wrap items-center gap-3.5"
            >
              {featuredTrack && (
                <button
                  type="button"
                  onClick={() => handleTrackToggle(featuredTrack.id)}
                  className="inline-flex items-center gap-2.5 rounded-full bg-[#FACC15] px-6 py-3 text-sm font-bold tracking-wide text-[#0B0C0E] hover:scale-[1.03] transition-transform cursor-pointer"
                >
                  {isPlaying && currentTrack.id === featuredTrack.id ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  <span>
                    {isPlaying && currentTrack.id === featuredTrack.id
                      ? `Playing ${featuredTrack.title}`
                      : `Play ${featuredTrack.title}`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onBackHome('#album-7665')}
                className="group inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#13161A] px-6 py-3 text-sm font-semibold text-[#F4F3EF] hover:border-[#22C55E] hover:bg-[#0D4F2B]/70 transition-colors cursor-pointer"
              >
                <Disc3 className="h-4 w-4 text-[#FACC15] transition-transform duration-300 group-hover:rotate-90" />
                <span>{story.catalogCtaLabel}</span>
              </button>
            </motion.div>
          </div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: EASE_CURVE }}
            className="lg:col-span-5"
          >
            <div className="group relative overflow-hidden rounded-[32px] border border-white/15 bg-[#13161A] aspect-[4/5] shadow-2xl">
              <img
                src={story.heroImage}
                alt={story.heroImageAlt}
                width={720}
                height={900}
                className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${
                  story.heroImagePos ?? 'object-[50%_72%]'
                }`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/60 via-transparent to-transparent" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Journey Chapters */}
      <section aria-label="Artist journey" className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 mt-20 sm:mt-28">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.5, ease: EASE_CURVE }}
          className="mb-10"
        >
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            {story.journeyHeading}
          </h2>
        </motion.div>

        <div className="space-y-6">
          {story.chapters.map((chapter, idx) => {
            const linkedTrack = chapter.trackId
              ? allTracks.find((t) => t.id === chapter.trackId)
              : undefined;
            const isChapterPlaying = Boolean(linkedTrack && isPlaying && currentTrack.id === linkedTrack.id);

            return (
              <ScrollMorphBlock
                key={chapter.title}
                variant={idx % 2 === 0 ? 'deck' : 'bento'}
              >
                <article
                  className={`group grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-[28px] border bg-gradient-to-br from-[#0D4F2B]/30 via-[#111519] to-[#0B0C0E] p-5 sm:p-8 transition-colors duration-300 ${
                    isChapterPlaying ? 'border-[#FACC15]/55' : 'border-white/12 hover:border-white/25'
                  }`}
                >
                <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0B0C0E] aspect-[16/11]">
                  <img
                    src={chapter.image}
                    alt={chapter.imageAlt}
                    width={720}
                    height={495}
                    loading="lazy"
                    className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                      chapter.imagePosition ?? 'object-center'
                    }`}
                  />
                </div>

                <div className="lg:col-span-7 flex flex-col justify-between gap-4 lg:pl-4">
                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F3EF]">
                      {chapter.title}
                    </h3>

                    <p className="mt-3 text-sm sm:text-base text-white/75 leading-relaxed max-w-2xl">
                      {chapter.body}
                    </p>
                  </div>

                  {linkedTrack && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleTrackToggle(linkedTrack.id)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                          isChapterPlaying
                            ? 'border-[#FACC15] bg-[#0D4F2B] text-[#FACC15]'
                            : 'border-white/15 bg-[#0B0C0E]/85 text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15]'
                        }`}
                      >
                        {isChapterPlaying ? (
                          <Pause className="h-3.5 w-3.5 text-[#FACC15] fill-current" />
                        ) : (
                          <Play className="h-3.5 w-3.5 text-[#22C55E] fill-current" />
                        )}
                        <span>
                          {isChapterPlaying ? `Playing ${linkedTrack.title}` : `Spin ${linkedTrack.title}`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
                </article>
              </ScrollMorphBlock>
            );
          })}
        </div>
      </section>

      {/* Craft Pillars */}
      <section aria-label="Artistic craft" className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 mt-20">
        <ScrollMorphBlock variant="cinema">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {story.pillars.map((pillar, idx) => (
            <motion.div
              key={pillar.title}
              initial={reduceMotion ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              whileHover={reduceMotion ? undefined : { y: -4 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: idx * 0.08, ease: EASE_CURVE }}
              className="rounded-3xl border border-white/12 bg-[#12161C] p-6 sm:p-7 hover:border-[#22C55E]/40 transition-colors"
            >
              <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F4F3EF]">
                {pillar.title}
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-white/75 leading-relaxed">
                {pillar.description}
              </p>
            </motion.div>
          ))}
        </div>
        </ScrollMorphBlock>
      </section>
    </main>
  );
};
