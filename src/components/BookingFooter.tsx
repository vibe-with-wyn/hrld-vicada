import React, { useEffect, useState } from 'react';
import { Copy, Check, ArrowUpRight, ArrowUp } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { ScrollMorphBlock } from './ScrollMorphStage';
import { KineticCtaTypography } from './KineticCtaTypography';

export const BookingFooter: React.FC<{
  onOpenInquiry: () => void;
  onScrollToTop: () => void;
  onNavigateSection?: (href: string) => void;
}> = ({ onOpenInquiry, onScrollToTop, onNavigateSection }) => {
  const { data } = usePortfolio();
  const footer = data.site.footer;
  const bookingEmail = data.booking.managementEmail;
  const [copied, setCopied] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const copyEmail = () => {
    navigator.clipboard?.writeText(bookingEmail).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <>
      <footer
        id="booking"
        className="relative overflow-hidden pt-20 pb-14 px-4 sm:px-8 bg-[#08090B] border-t border-white/10"
      >
        <KineticCtaTypography />
        <ScrollMorphBlock variant="footer" className="relative z-10 py-1">
          <div className="mx-auto max-w-7xl">
          {/* Main Booking & Inquiries CTA Banner — unblurred translucent emerald tint keeps dotted kinetic canvas razor-sharp */}
          <div className="rounded-[32px] border border-[#22C55E]/35 bg-gradient-to-br from-[#0D4F2B]/42 via-[#09381E]/38 to-[#0B0C0E]/55 p-7 sm:p-12 lg:p-14 shadow-2xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.06] text-[#F4F3EF]">
                  {footer.headline}
                </h2>

                <p className="mt-3 max-w-xl text-base text-white/80 leading-relaxed">
                  {footer.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenInquiry}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-7 py-3.5 text-sm font-bold tracking-wide text-[#0B0C0E] transition-transform duration-200 hover:scale-[1.03] cursor-pointer"
                >
                  <span>{footer.bookingCtaLabel}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={copyEmail}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0B0C0E]/80 border border-white/20 px-6 py-3.5 font-mono-tech text-xs text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-[#22C55E]" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Copied email' : bookingEmail}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Typography Art + Streaming Platforms Row */}
          <div className="mt-12 flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <img
                src={footer.logoSrc}
                alt="Hrld Vicada"
                width={320}
                height={176}
                loading="lazy"
                className="h-24 sm:h-28 md:h-32 w-auto object-contain"
              />
              <span className="text-xs text-white/45 font-mono-tech pb-1">
                © {new Date().getFullYear()} {footer.copyrightName}
              </span>
            </div>

            <nav aria-label="Streaming platforms" className="flex flex-wrap items-center gap-3 sm:gap-5 pr-0 sm:pr-28">
              {data.streamingLinks.map((platform) => {
                const isExternal = platform.href.startsWith('http');
                return (
                  <a
                    key={platform.label}
                    href={platform.href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    onClick={
                      !isExternal && onNavigateSection
                        ? (e) => {
                            e.preventDefault();
                            onNavigateSection(platform.href);
                          }
                        : undefined
                    }
                    className="inline-flex items-center gap-1 font-mono-tech text-xs tracking-wider text-white/70 hover:text-[#FACC15] transition-colors"
                  >
                    <span>{platform.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#22C55E]" />
                  </a>
                );
              })}
            </nav>
          </div>
          {/* Developer Credit (Fixed) */}
          <div className="mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 pr-0 sm:pr-28 font-mono-tech text-xs text-white/55">
            <span>Developed by Wendel Lapura</span>
            <a
              href="https://wendellapura.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 text-white/75 hover:text-[#FACC15] transition-colors"
            >
              <span>wendellapura.vercel.app</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#22C55E] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FACC15]" />
            </a>
          </div>
        </div>
        </ScrollMorphBlock>
      </footer>

      {/* Fixed Bottom-Right Edge Back to Top Pill */}
      {showTopBtn && (
        <button
          type="button"
          onClick={onScrollToTop}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-35 inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E]/90 border border-white/20 px-4 py-2 font-mono-tech text-[11px] tracking-widest text-[#F4F3EF] backdrop-blur-xl hover:border-[#FACC15] hover:text-[#FACC15] transition-colors shadow-lg cursor-pointer"
        >
          <span>TOP</span>
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
      )}
    </>
  );
};
