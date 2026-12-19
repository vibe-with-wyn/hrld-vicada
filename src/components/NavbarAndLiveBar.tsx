import React, { useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, Volume2, VolumeX, ArrowUpRight } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { usePortfolio } from '../context/PortfolioContext';
import type { ReleaseTab } from './Album7665Section';

interface NavItem {
  label: string;
  href: string;
  releaseTab?: ReleaseTab;
}

export const NavbarAndLiveBar: React.FC<{
  onOpenInquiry: () => void;
  onSelectReleaseTab?: (tab: ReleaseTab) => void;
  onNavigateSection?: (href: string) => void;
}> = ({ onOpenInquiry, onSelectReleaseTab, onNavigateSection }) => {
  const { currentTrack, isPlaying, isMuted, togglePlay, nextTrack, toggleMute, readFrequencyData } =
    useAudioEngine();
  const { data } = usePortfolio();
  const navCopy = data.site.nav;

  const navItems: NavItem[] = [
    { label: navCopy.releasesLabel, href: '#album-7665' },
    { label: navCopy.liveMvsLabel, href: '#visual-ep' },
    { label: navCopy.stickerWallLabel, href: '#sticker-wall' },
    { label: navCopy.galleryLabel, href: '#gallery' },
  ];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Zero-rerender canvas audio meter inside the top live strip
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bins = new Uint8Array(32);
    let rafId = 0;

    const render = () => {
      const hasLive = readFrequencyData(bins);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const barCount = 10;
      const gap = 2;
      const barW = 3;

      for (let i = 0; i < barCount; i++) {
        const val = hasLive ? bins[i * 2] / 255 : isPlaying ? 0.35 + 0.25 * Math.sin(Date.now() * 0.008 + i) : 0.16;
        const h = Math.max(3, Math.round(val * canvas.height));
        ctx.fillStyle = i % 3 === 0 ? '#FACC15' : '#22C55E';
        ctx.fillRect(i * (barW + gap), canvas.height - h, barW, h);
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, readFrequencyData]);

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-6 pt-3 pointer-events-none">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-3">
          {/* Left: Custom Graffiti Name Tag + The Lot Radio-style Live Player Pill */}
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-full bg-[#0B0C0E]/85 border border-white/12 pl-3 pr-2 py-1.5 backdrop-blur-xl shadow-lg">
            <a
              href="#top"
              onClick={(e) => {
                if (onNavigateSection) {
                  e.preventDefault();
                  onNavigateSection('#top');
                }
              }}
              className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-full"
            >
              <img
                src={navCopy.logoSrc}
                alt="Hrld Vicada"
                width={110}
                height={35}
                className="h-5 sm:h-6 w-auto object-contain"
              />
            </a>

            <span className="h-4 w-px bg-white/15" aria-hidden="true" />

            {/* Live Radio Pill Controls */}
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause 7665 stream' : 'Play 7665 stream'}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FACC15] text-[#0B0C0E] transition-transform duration-200 hover:scale-105 cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current ml-0.5" />}
            </button>

            <canvas
              ref={canvasRef}
              width={50}
              height={18}
              className="hidden xs:block"
              aria-hidden="true"
            />

            <a
              href="#album-7665"
              onClick={(e) => {
                if (onNavigateSection) {
                  e.preventDefault();
                  onNavigateSection('#album-7665');
                }
              }}
              className="max-w-[120px] sm:max-w-[190px] truncate font-mono-tech text-[11px] tracking-wider text-[#F4F3EF] hover:text-[#FACC15] transition-colors"
            >
              <span className="text-[#22C55E] mr-1.5">●</span>
              {currentTrack.number} {currentTrack.title}
            </a>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next track"
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              className="hidden sm:flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5 text-[#FACC15]" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Center Desktop Quick Links */}
          <nav
            aria-label="Primary sections"
            className="pointer-events-auto hidden md:flex items-center gap-1 rounded-full bg-[#0B0C0E]/80 border border-white/10 px-2 py-1.5 backdrop-blur-xl"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (item.releaseTab && onSelectReleaseTab) {
                    onSelectReleaseTab(item.releaseTab);
                  }
                  if (onNavigateSection) {
                    e.preventDefault();
                    onNavigateSection(item.href);
                  }
                }}
                className="rounded-full px-3 lg:px-3.5 py-1.5 text-xs font-medium tracking-wide whitespace-nowrap text-white/80 hover:text-[#0B0C0E] hover:bg-[#FACC15] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right: Booking & Inquiries Modal Trigger */}
          <div className="pointer-events-auto flex items-center">
            <button
              type="button"
              onClick={onOpenInquiry}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 text-xs font-bold tracking-wide text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
            >
              <span>{navCopy.bookingCtaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>
  );
};
