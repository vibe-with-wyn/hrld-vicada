import React, { createContext, useContext, useEffect, useRef } from 'react';

export type ScrollMorphVariant =
  | 'deck'
  | 'ribbon'
  | 'cinema'
  | 'wall'
  | 'bento'
  | 'footer';

interface RegisteredBlock {
  variant: ScrollMorphVariant;
  outerEl: HTMLDivElement;
  kineticEl: HTMLDivElement;
  disableVelocityWarp: boolean;
}

interface ScrollMorphRegistry {
  register: (id: symbol, block: RegisteredBlock) => void;
  unregister: (id: symbol) => void;
}

const ScrollMorphContext = createContext<ScrollMorphRegistry | null>(null);

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function applyFallbackViewMorph(block: RegisteredBlock, vh: number): void {
  const rect = block.outerEl.getBoundingClientRect();
  const { variant, outerEl } = block;

  // Entry progress: 0 when top is at bottom of viewport (vh), 1 when entered by 82% of min(vh, height)
  const entrySpan = Math.max(220, Math.min(vh * 0.78, rect.height * 0.85));
  const entryT = clamp((vh - rect.top) / entrySpan, 0, 1);

  // Exit progress: 0 until bottom approaches top 68% of viewport, 1 when bottom leaves top
  const exitSpan = Math.max(220, Math.min(vh * 0.68, rect.height * 0.75));
  const exitT =
    variant === 'footer' ? 0 : clamp((exitSpan - rect.bottom) / exitSpan, 0, 1);

  const morphAmount = Math.max(1 - entryT, exitT);
  if (morphAmount <= 0.003) {
    outerEl.style.transform = '';
    outerEl.style.clipPath = '';
    outerEl.style.opacity = '';
    return;
  }

  const isExiting = exitT > 1 - entryT;
  const dir = isExiting ? -1 : 1;

  if (variant === 'ribbon') {
    const padX = (morphAmount * 16).toFixed(2);
    const padY = (morphAmount * 4).toFixed(2);
    const skew = (dir * -9 * morphAmount).toFixed(2);
    const sc = (1 - morphAmount * 0.11).toFixed(3);
    outerEl.style.clipPath = `inset(${padY}% ${padX}% ${padY}% ${padX}% round 999px)`;
    outerEl.style.transform = `perspective(1100px) skewX(${skew}deg) scale3d(${sc}, ${sc}, 1)`;
    outerEl.style.opacity = (1 - morphAmount * 0.55).toFixed(3);
    return;
  }

  if (variant === 'wall') {
    const padX = (morphAmount * 5.5).toFixed(2);
    const rad = (morphAmount * 52).toFixed(1);
    outerEl.style.clipPath = `inset(0% ${padX}% 0% ${padX}% round ${rad}px)`;
    outerEl.style.transform = '';
    outerEl.style.opacity = '';
    return;
  }

  const tiltSign = variant === 'bento' ? 1.2 : variant === 'deck' ? -1.4 : 0;
  const rotX = (dir * 9.5 * morphAmount).toFixed(2);
  const rotZ = (dir * tiltSign * morphAmount).toFixed(2);
  const ty = (dir * 64 * morphAmount).toFixed(1);
  const scX = (1 - morphAmount * 0.11).toFixed(3);
  const scY = (1 - morphAmount * 0.085).toFixed(3);
  const inY = (morphAmount * 1.8).toFixed(2);
  const inX = (morphAmount * 2.4).toFixed(2);
  const rad = (morphAmount * 48).toFixed(1);

  outerEl.style.clipPath = `inset(${inY}% ${inX}% ${inY}% ${inX}% round ${rad}px)`;
  outerEl.style.transform = `perspective(1400px) translate3d(0, ${ty}px, 0) rotateX(${rotX}deg) rotateZ(${rotZ}deg) scale3d(${scX}, ${scY}, 1)`;
  outerEl.style.opacity = (1 - morphAmount * 0.68).toFixed(3);
}

export const ScrollMorphProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const blocksRef = useRef<Map<symbol, RegisteredBlock>>(new Map());

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const supportsNativeViewTimeline =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

    let rafId = 0;
    let isLooping = false;
    let lastScrollY = window.scrollY;
    let lastEventTime = performance.now();
    let targetVel = 0;
    let smoothVel = 0;

    const clearAllInlineStyles = () => {
      blocksRef.current.forEach((b) => {
        b.kineticEl.style.transform = '';
        if (!supportsNativeViewTimeline) {
          b.outerEl.style.transform = '';
          b.outerEl.style.clipPath = '';
          b.outerEl.style.opacity = '';
        }
      });
    };

    const step = (now: number) => {
      // Decay target velocity quickly when scroll events stop arriving
      if (now - lastEventTime > 42) {
        targetVel *= 0.72;
      }

      // Critically damped spring blend for liquid squash-and-stretch
      smoothVel += (targetVel - smoothVel) * 0.18;

      const norm = clamp(smoothVel / 64, -1, 1);
      const absNorm = Math.abs(norm);
      const vh = window.innerHeight;

      if (absNorm > 0.003) {
        const skewDeg = (norm * 1.55).toFixed(3);
        const scaleY = (1 + absNorm * 0.022).toFixed(4);
        const scaleX = (1 - absNorm * 0.009).toFixed(4);
        const warpTransform = `skewY(${skewDeg}deg) scale3d(${scaleX}, ${scaleY}, 1)`;

        blocksRef.current.forEach((block) => {
          if (!block.disableVelocityWarp) {
            block.kineticEl.style.transform = warpTransform;
          }
          if (!supportsNativeViewTimeline) {
            applyFallbackViewMorph(block, vh);
          }
        });

        rafId = requestAnimationFrame(step);
      } else {
        smoothVel = 0;
        targetVel = 0;
        isLooping = false;
        blocksRef.current.forEach((block) => {
          block.kineticEl.style.transform = '';
          if (!supportsNativeViewTimeline) {
            applyFallbackViewMorph(block, vh);
          }
        });
      }
    };

    const startLoop = () => {
      if (!isLooping && mq.matches) {
        isLooping = true;
        rafId = requestAnimationFrame(step);
      }
    };

    const onScroll = () => {
      if (!mq.matches) return;
      const now = performance.now();
      const y = window.scrollY;
      const dt = Math.max(8, now - lastEventTime);
      const dy = y - lastScrollY;
      lastScrollY = y;
      lastEventTime = now;

      // Normalize velocity to ~16.7ms frame delta
      targetVel = clamp((dy / dt) * 16.67, -72, 72);
      startLoop();
    };

    const onResize = () => {
      if (!mq.matches || supportsNativeViewTimeline) return;
      const vh = window.innerHeight;
      blocksRef.current.forEach((b) => applyFallbackViewMorph(b, vh));
    };

    const onMotionPrefChange = (e: MediaQueryListEvent) => {
      if (!e.matches) {
        if (rafId) cancelAnimationFrame(rafId);
        isLooping = false;
        clearAllInlineStyles();
      } else if (!supportsNativeViewTimeline) {
        onResize();
      }
    };

    if (mq.matches && !supportsNativeViewTimeline) {
      onResize();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    mq.addEventListener('change', onMotionPrefChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotionPrefChange);
    };
  }, []);

  const registryRef = useRef<ScrollMorphRegistry>({
    register: (id, block) => {
      blocksRef.current.set(id, block);
    },
    unregister: (id) => {
      blocksRef.current.delete(id);
    },
  });

  return (
    <ScrollMorphContext.Provider value={registryRef.current}>
      {children}
    </ScrollMorphContext.Provider>
  );
};

/**
 * Wraps a main content section (or inner section stage) in a 3D geometric aperture morph
 * + scroll-velocity elastic squash-and-stretch transformation (no extra color overlays).
 */
export const ScrollMorphBlock: React.FC<{
  variant: ScrollMorphVariant;
  className?: string;
  disableVelocityWarp?: boolean;
  children: React.ReactNode;
}> = ({ variant, className = '', disableVelocityWarp = false, children }) => {
  const registry = useContext(ScrollMorphContext);
  const outerRef = useRef<HTMLDivElement | null>(null);
  const kineticRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!registry || !outerRef.current || !kineticRef.current) return;
    const id = Symbol(variant);
    registry.register(id, {
      variant,
      outerEl: outerRef.current,
      kineticEl: kineticRef.current,
      disableVelocityWarp,
    });
    return () => registry.unregister(id);
  }, [registry, variant, disableVelocityWarp]);

  return (
    <div
      ref={outerRef}
      data-scroll-morph={variant}
      className={`hrld-morph-shell hrld-morph-${variant} ${className}`.trim()}
    >
      <div ref={kineticRef} className="hrld-morph-kinetic">
        {children}
      </div>
    </div>
  );
};
