import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AudioEngineProvider } from './context/AudioEngineContext';
import { SoundGate } from './components/SoundGate';
import { NavbarAndLiveBar } from './components/NavbarAndLiveBar';
import { HeroSection } from './components/HeroSection';
import { Album7665Section, ReleaseTab } from './components/Album7665Section';
import { ReleaseMarquee } from './components/ReleaseMarquee';
import { VisualEpCinema } from './components/VisualEpCinema';
import { LotRadioStickerWall } from './components/LotRadioStickerWall';
import { ArtistGalleryBento } from './components/ArtistGalleryBento';
import { ArtistStoryPage } from './components/ArtistStoryPage';
import { BookingFooter } from './components/BookingFooter';
import { InquiryModal } from './components/InquiryModal';
import { SprayCursorFX } from './components/SprayCursorFX';
import {
  ScrollMorphBlock,
  ScrollMorphProvider,
} from './components/ScrollMorphStage';

type PageRoute = 'home' | 'story';

function readRouteFromLocation(): PageRoute {
  if (typeof window === 'undefined') return 'home';
  return window.location.hash === '#/story' || window.location.pathname === '/story'
    ? 'story'
    : 'home';
}

export const App: React.FC = () => {
  const [gateOpen, setGateOpen] = useState(true);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [releaseTab, setReleaseTab] = useState<ReleaseTab>('ALBUM');
  const [page, setPage] = useState<PageRoute>(readRouteFromLocation);
  const lenisRef = useRef<Lenis | null>(null);
  const pendingScrollRef = useRef<string | null>(null);
  const reduceMotion = Boolean(useReducedMotion());

  // Initialize Lenis inertial smooth scrolling when reduced motion is not active
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Keep page route synced with browser back/forward history
  useEffect(() => {
    const syncRoute = () => setPage(readRouteFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const scrollToTop = (immediate = false) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate });
    } else {
      window.scrollTo({ top: 0, behavior: immediate ? 'auto' : 'smooth' });
    }
  };

  const openStoryPage = () => {
    if (window.location.hash !== '#/story') {
      window.history.pushState(null, '', '#/story');
    }
    pendingScrollRef.current = '#top';
    setPage('story');
  };

  const scrollToTarget = (targetHash?: string, immediate = false) => {
    if (!targetHash || targetHash === '#top') {
      scrollToTop(immediate);
      return;
    }
    const el = document.querySelector(targetHash);
    if (el instanceof HTMLElement) {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, { immediate });
      } else {
        el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' });
      }
    }
  };

  const navigateHome = (targetHash?: string) => {
    const wasStory = page === 'story';
    if (wasStory) {
      window.history.pushState(null, '', targetHash || window.location.pathname);
      pendingScrollRef.current = targetHash || '#top';
      setPage('home');
      return;
    }
    scrollToTarget(targetHash, false);
  };

  const handleRouteExitComplete = () => {
    const target = pendingScrollRef.current;
    if (!target) return;
    pendingScrollRef.current = null;
    requestAnimationFrame(() => scrollToTarget(target, target === '#top'));
  };

  return (
    <AudioEngineProvider>
      <SprayCursorFX />
      <SoundGate isOpen={gateOpen} onEnter={() => setGateOpen(false)} />
      <InquiryModal isOpen={inquiryOpen} onClose={() => setInquiryOpen(false)} />

      <ScrollMorphProvider>
        <div className="min-h-svh bg-[#0B0C0E] text-[#F4F3EF]">
          <NavbarAndLiveBar
            onOpenInquiry={() => setInquiryOpen(true)}
            onSelectReleaseTab={setReleaseTab}
            onNavigateSection={(href) => navigateHome(href)}
          />
          <AnimatePresence mode="wait" onExitComplete={handleRouteExitComplete}>
            {page === 'story' ? (
              <motion.div
                key="story-view"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <ArtistStoryPage onBackHome={(targetHash) => navigateHome(targetHash)} />
              </motion.div>
            ) : (
              <motion.main
                key="home-view"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <HeroSection onOpenStory={openStoryPage} />

                <ScrollMorphBlock variant="deck">
                  <Album7665Section releaseTab={releaseTab} onChangeReleaseTab={setReleaseTab} />
                </ScrollMorphBlock>

                <ScrollMorphBlock variant="ribbon">
                  <ReleaseMarquee />
                </ScrollMorphBlock>

                <VisualEpCinema />

                <ScrollMorphBlock variant="wall" disableVelocityWarp>
                  <LotRadioStickerWall />
                </ScrollMorphBlock>

                <ArtistGalleryBento />
              </motion.main>
            )}
          </AnimatePresence>
          <BookingFooter
            onOpenInquiry={() => setInquiryOpen(true)}
            onScrollToTop={() => scrollToTop(false)}
            onNavigateSection={(href) => navigateHome(href)}
          />
        </div>
      </ScrollMorphProvider>
    </AudioEngineProvider>
  );
};

export default App;
