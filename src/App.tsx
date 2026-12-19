import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AudioEngineProvider } from './context/AudioEngineContext';
import { PortfolioProvider, usePortfolio } from './context/PortfolioContext';
import { SoundGate } from './components/SoundGate';
import { preloadAndCacheAllResources, PreloadProgress } from './utils/resourcePreloader';
import { NavbarAndLiveBar } from './components/NavbarAndLiveBar';
import { HeroSection } from './components/HeroSection';
import { Album7665Section, ReleaseTab } from './components/Album7665Section';
import { ReleaseMarquee } from './components/ReleaseMarquee';
import { VisualEpCinema } from './components/VisualEpCinema';
import { LotRadioStickerWall } from './components/LotRadioStickerWall';
import { ArtistGalleryBento } from './components/ArtistGalleryBento';
import { BookingFooter } from './components/BookingFooter';
import { LaurelCursorFX } from './components/LaurelCursorFX';
import {
  ScrollMorphBlock,
  ScrollMorphProvider,
} from './components/ScrollMorphStage';

const loadArtistStoryPage = () =>
  import('./components/ArtistStoryPage').then((m) => ({ default: m.ArtistStoryPage }));
const ArtistStoryPage = lazy(loadArtistStoryPage);
const ArtistPortalPage = lazy(() =>
  import('./components/ArtistPortalPage').then((m) => ({ default: m.ArtistPortalPage }))
);
const InquiryModal = lazy(() =>
  import('./components/InquiryModal').then((m) => ({ default: m.InquiryModal }))
);

type PageRoute = 'home' | 'story' | 'portal';

function readRouteFromLocation(): PageRoute {
  if (typeof window === 'undefined') return 'home';
  const { hash, pathname } = window.location;
  if (
    hash === '#/portal' ||
    hash === '#/admin' ||
    pathname === '/portal' ||
    pathname === '/admin'
  ) {
    return 'portal';
  }
  if (hash === '#/story' || pathname === '/story') {
    return 'story';
  }
  return 'home';
}

const AppContent: React.FC = () => {
  const { data, hasDraft, clearPreviewDraft } = usePortfolio();
  const [gateOpen, setGateOpen] = useState(() => readRouteFromLocation() !== 'portal');
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryMounted, setInquiryMounted] = useState(false);
  const [releaseTab, setReleaseTab] = useState<ReleaseTab>('ALBUM');
  const [page, setPage] = useState<PageRoute>(readRouteFromLocation);
  const [preloadProgress, setPreloadProgress] = useState<PreloadProgress>({
    loaded: 0,
    total: 0,
    cachedHits: 0,
    percent: 0,
    coreLoaded: 0,
    coreTotal: 0,
    corePercent: 0,
    activeCategory: 'core',
    coreReady: false,
    done: false,
  });
  const lenisRef = useRef<Lenis | null>(null);
  const pendingScrollRef = useRef<string | null>(null);
  const initialPortfolioRef = useRef(data);
  const reduceMotion = Boolean(useReducedMotion());

  // Preload and cache portfolio assets on initial load
  useEffect(() => {
    const controller = new AbortController();
    void preloadAndCacheAllResources(
      setPreloadProgress,
      controller.signal,
      initialPortfolioRef.current
    );
    return () => controller.abort();
  }, []);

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

  const openPortalPage = () => {
    if (window.location.pathname !== '/portal') {
      window.history.pushState(null, '', '/portal');
    }
    pendingScrollRef.current = '#top';
    setPage('portal');
  };

  const exitPortalToSite = () => {
    window.history.pushState(null, '', '/');
    setGateOpen(false);
    pendingScrollRef.current = '#top';
    setPage('home');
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
    if (page !== 'home') {
      const nextUrl = targetHash ? `/${targetHash}` : '/';
      window.history.pushState(null, '', nextUrl);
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

  const openInquiry = () => {
    setInquiryMounted(true);
    setInquiryOpen(true);
  };

  if (page === 'portal') {
    return (
      <Suspense fallback={<div className="min-h-svh bg-[#0B0C0E]" />}>
        <ArtistPortalPage onExitPortal={exitPortalToSite} />
      </Suspense>
    );
  }

  return (
    <>
      <LaurelCursorFX />
      <SoundGate
        isOpen={gateOpen}
        preloadProgress={preloadProgress}
        onEnter={() => setGateOpen(false)}
      />
      {inquiryMounted && (
        <Suspense fallback={null}>
          <InquiryModal isOpen={inquiryOpen} onClose={() => setInquiryOpen(false)} />
        </Suspense>
      )}

      {hasDraft && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-wrap items-center gap-2 rounded-full border border-[#FACC15]/50 bg-[#0B0C0E]/95 px-4 py-2 shadow-2xl backdrop-blur-md">
          <span className="font-mono-tech text-[11px] font-bold tracking-wider text-[#FACC15]">
            PREVIEWING DRAFT
          </span>
          <button
            type="button"
            onClick={openPortalPage}
            className="rounded-full bg-[#FACC15] px-3 py-1 font-mono-tech text-[10px] font-bold text-[#0B0C0E] hover:bg-[#fde047] cursor-pointer"
          >
            RETURN TO PORTAL
          </button>
          <button
            type="button"
            onClick={clearPreviewDraft}
            className="rounded-full border border-white/20 px-3 py-1 font-mono-tech text-[10px] text-white/75 hover:text-white cursor-pointer"
          >
            DISCARD
          </button>
        </div>
      )}

      <ScrollMorphProvider>
        <div className="min-h-svh bg-[#0B0C0E] text-[#F4F3EF]">
          <NavbarAndLiveBar
            onOpenInquiry={openInquiry}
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
                <Suspense fallback={<div className="min-h-svh bg-[#0B0C0E]" />}>
                  <ArtistStoryPage onBackHome={(targetHash) => navigateHome(targetHash)} />
                </Suspense>
              </motion.div>
            ) : (
              <motion.main
                key="home-view"
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              >
                <HeroSection
                  isGateOpen={gateOpen}
                  onOpenStory={openStoryPage}
                  onPreloadStory={() => {
                    void loadArtistStoryPage();
                  }}
                />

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
            onOpenInquiry={openInquiry}
            onScrollToTop={() => scrollToTop(false)}
            onNavigateSection={(href) => navigateHome(href)}
          />
        </div>
      </ScrollMorphProvider>
    </>
  );
};

export const App: React.FC = () => (
  <PortfolioProvider>
    <AudioEngineProvider>
      <AppContent />
    </AudioEngineProvider>
  </PortfolioProvider>
);

export default App;
