import React from 'react';

type MarqueeVariant = 'solid' | 'outline' | 'gold' | 'mono';

interface MarqueeToken {
  text: string;
  variant: MarqueeVariant;
}

const MARQUEE_ITEMS: MarqueeToken[] = [
  { text: '7665 ALBUM OUT NOW', variant: 'solid' },
  { text: 'CDO 9000', variant: 'mono' },
  { text: 'BULLET SPRAY', variant: 'outline' },
  { text: 'BUHATA BA', variant: 'solid' },
  { text: 'LAB U LAB', variant: 'gold' },
  { text: 'GIKAN NI LORD', variant: 'outline' },
  { text: 'PLAYA ONE', variant: 'solid' },
  { text: 'CONCRETE & GOLD', variant: 'mono' },
];

const DISPLAY_BASE_CLASS =
  'px-4 sm:px-6 font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold uppercase tracking-tight whitespace-nowrap';

const VARIANT_CLASS: Record<MarqueeVariant, string> = {
  solid: `${DISPLAY_BASE_CLASS} text-[#F4F3EF]`,
  gold: `${DISPLAY_BASE_CLASS} text-[#FACC15]`,
  outline: `${DISPLAY_BASE_CLASS} text-transparent select-none`,
  mono: 'px-4 sm:px-6 font-mono-tech text-xs sm:text-sm font-bold uppercase tracking-[0.24em] whitespace-nowrap text-[#22C55E]',
};

export const ReleaseMarquee: React.FC = () => {
  return (
    <div
      aria-label="Release highlights ticker"
      className="relative overflow-hidden border-y border-white/10 bg-[#0B0C0E] py-4 sm:py-5"
    >
      {/* Subtle emerald studio ambient glow behind the kinetic type */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_100%_at_50%_50%,rgba(13,79,43,0.34),transparent_72%)]"
      />

      <div
        className="relative overflow-hidden"
        style={{
          maskImage: 'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
        }}
      >
        <div className="flex w-max items-center animate-marquee">
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              aria-hidden={copyIdx === 1 || undefined}
              className="flex shrink-0 items-center"
            >
              {MARQUEE_ITEMS.map((item) => (
                <React.Fragment key={`${copyIdx}-${item.text}`}>
                  <span
                    style={
                      item.variant === 'outline'
                        ? { WebkitTextStroke: '1.25px rgba(244, 243, 239, 0.55)' }
                        : undefined
                    }
                    className={VARIANT_CLASS[item.variant]}
                  >
                    {item.text}
                  </span>

                  <img
                    src="/Typography%20Art/hrld-bubble-gate.png"
                    alt=""
                    aria-hidden="true"
                    width={58}
                    height={32}
                    draggable={false}
                    decoding="async"
                    className="mx-1 sm:mx-2 h-6 sm:h-8 w-auto shrink-0 object-contain select-none"
                  />
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
