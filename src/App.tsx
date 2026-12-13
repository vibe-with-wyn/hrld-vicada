import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { AudioEngineProvider } from './context/AudioEngineContext';
import { SoundGate } from './components/SoundGate';
import { NavbarAndLiveBar } from './components/NavbarAndLiveBar';
import { HeroSection } from './components/HeroSection';
import { Album7665Section } from './components/Album7665Section';
import { VisualEpCinema } from './components/VisualEpCinema';
import { LotRadioStickerWall } from './components/LotRadioStickerWall';
import { ArtistGalleryBento } from './components/ArtistGalleryBento';
import { BookingFooter } from './components/BookingFooter';
import { InquiryModal } from './components/InquiryModal';
import { SprayCursorFX } from './components/SprayCursorFX';

export const App: React.FC = () => {
  const [gateOpen, setGateOpen] = useState(true);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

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

  const scrollToTop = () => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: false });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <AudioEngineProvider>
      <SprayCursorFX />
      <SoundGate isOpen={gateOpen} onEnter={() => setGateOpen(false)} />
      <InquiryModal isOpen={inquiryOpen} onClose={() => setInquiryOpen(false)} />

      <div className="min-h-svh bg-[#0B0C0E] text-[#F4F3EF]">
        <NavbarAndLiveBar onOpenInquiry={() => setInquiryOpen(true)} />
        <main>
          <HeroSection />
          <Album7665Section />
          <VisualEpCinema />
          <LotRadioStickerWall />
          <ArtistGalleryBento />
        </main>
        <BookingFooter onOpenInquiry={() => setInquiryOpen(true)} onScrollToTop={scrollToTop} />
      </div>
    </AudioEngineProvider>
  );
};

export default App;
