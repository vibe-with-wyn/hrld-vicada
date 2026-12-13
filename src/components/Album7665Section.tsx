import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Play, Pause, SkipBack, SkipForward, Disc3 } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { AudioReactive3DVinyl } from './AudioReactive3DVinyl';

export type ReleaseTab = 'ALBUM' | 'SINGLE';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const Album7665Section: React.FC<{
  releaseTab: ReleaseTab;
  onChangeReleaseTab: (tab: ReleaseTab) => void;
}> = ({ releaseTab, onChangeReleaseTab }) => {
  const {
    tracks,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    readFrequencyData,
  } = useAudioEngine();

  const reduceMotion = Boolean(useReducedMotion());
  const visibleTracks = tracks.filter((track) => track.releaseType === releaseTab);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <section id="album-7665" className="relative py-20 sm:py-28 px-4 sm:px-8 bg-[#0B0C0E]">
      <div className="mx-auto max-w-7xl">
        {/* Section Header + Release Type Toggle */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            ALBUM &amp; SINGLES
          </h2>

          <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#171B22] border border-white/10 p-1.5">
            {(['ALBUM', 'SINGLE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onChangeReleaseTab(tab)}
                className={`rounded-full px-5 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  releaseTab === tab
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Google Antigravity-inspired Large Rounded Cinema/Studio Container (30% Emerald + Obsidian) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-[32px] border border-white/12 bg-gradient-to-br from-[#0D4F2B]/55 via-[#111519] to-[#0B0C0E] p-5 sm:p-8 lg:p-10 shadow-2xl">
          {/* Left 5 Cols: Interactive 3D WebGL Vinyl + Active Deck Controls */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl bg-[#0B0C0E]/80 border border-white/10 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-xs tracking-widest text-[#22C55E]">
                NOW SPINNING
              </span>
              <span className="font-mono-tech text-xs text-white/60">
                {currentTrack.bpm}
              </span>
            </div>

            {/* Interactive Three.js 3D Vinyl & Frequency Pillars */}
            <AudioReactive3DVinyl isPlaying={isPlaying} readFrequencyData={readFrequencyData} />

            {/* Current Track Readout + Scrubbable Pill Progress Bar */}
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-xs text-[#FACC15]">
                    TRACK {currentTrack.number} / {String(tracks.length).padStart(2, '0')}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F4F3EF]">
                    {currentTrack.title}
                  </h3>
                  <p className="text-xs text-white/55 mt-0.5">{currentTrack.vibe}</p>
                </div>
                <span className="font-mono-tech text-xs text-white/65 shrink-0">
                  {formatSeconds(currentTime)} / {formatSeconds(duration)}
                </span>
              </div>

              {/* Scrub Bar */}
              <div className="mt-4">
                <label htmlFor="album-scrub" className="sr-only">
                  Seek position in {currentTrack.title}
                </label>
                <input
                  id="album-scrub"
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => seek(Number(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #FACC15 ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
                  }}
                  className="h-2 w-full appearance-none rounded-full cursor-pointer accent-[#FACC15]"
                />
              </div>

              {/* Google Pill Transport Controls */}
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Previous track"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
                >
                  <SkipBack className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause track' : 'Play track'}
                  className="flex h-14 px-8 items-center justify-center gap-2 rounded-full bg-[#FACC15] text-[#0B0C0E] font-bold text-sm tracking-wide transition-transform duration-200 hover:scale-105 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      <span>PAUSE</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>PLAY</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Next track"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Clean Tonal Tracklist (Google One tonal surface clarity + Hip-Hop attitude) */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={releaseTab}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
              >
                {visibleTracks.length > 0 ? (
                  <ul className="space-y-2.5" aria-label={`${releaseTab} tracklist`}>
                    {visibleTracks.map((track) => {
                      const active = track.id === currentTrack.id;
                      return (
                        <li key={track.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (active) {
                                togglePlay();
                              } else {
                                playTrack(track);
                              }
                            }}
                            className={`group w-full flex items-center justify-between gap-4 rounded-2xl px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0D4F2B] border border-[#FACC15]/60 text-[#F4F3EF]'
                                : 'bg-[#15191F]/85 border border-white/8 text-white/85 hover:bg-[#1B2129] hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-mono-tech text-xs font-bold transition-colors ${
                                  active
                                    ? 'bg-[#FACC15] text-[#0B0C0E]'
                                    : 'bg-white/6 text-white/70 group-hover:bg-[#22C55E] group-hover:text-[#0B0C0E]'
                                }`}
                              >
                                {active && isPlaying ? <Pause className="h-4 w-4 fill-current" /> : track.number}
                              </span>

                              <div className="min-w-0">
                                <p
                                  className={`font-display text-lg sm:text-xl font-bold truncate ${
                                    active ? 'text-[#FACC15]' : 'text-[#F4F3EF]'
                                  }`}
                                >
                                  {track.title}
                                </p>
                                <p className="text-xs text-white/55 truncate">{track.vibe}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono-tech text-[11px] text-white/55">
                                {track.bpm}
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#15191F]/85 p-8 text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0D4F2B]/70 border border-[#22C55E]/30 text-[#FACC15]">
                      <Disc3 className="h-6 w-6" />
                    </span>
                    <h3 className="mt-5 font-poster text-3xl sm:text-4xl tracking-wide text-[#F4F3EF]">
                      SINGLES ON THE WAY
                    </h3>
                    <p className="mt-2 max-w-md text-sm text-white/65 leading-relaxed">
                      Standalone singles will land right here as they drop. Spin the album cuts while new tracks load into the vault.
                    </p>
                    <button
                      type="button"
                      onClick={() => onChangeReleaseTab('ALBUM')}
                      className="mt-6 rounded-full bg-[#FACC15] px-6 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#0B0C0E] hover:brightness-105 transition-all cursor-pointer"
                    >
                      BACK TO ALBUM
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};
