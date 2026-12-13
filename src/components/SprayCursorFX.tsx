import React, { useEffect, useRef } from 'react';

interface SprayParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  decay: number;
  color: string;
}

export const SprayCursorFX: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = (canvas.width = window.innerWidth);
    let vh = (canvas.height = window.innerHeight);

    const particles: SprayParticle[] = [];
    let isSpraying = false;
    let pointerX = 0;
    let pointerY = 0;
    let rafId = 0;

    const emitBurst = (x: number, y: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 2.1;
        const isYellow = Math.random() > 0.42;
        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + 0.12,
          r: 1.8 + Math.random() * 6.5,
          alpha: 0.42 + Math.random() * 0.34,
          decay: 0.012 + Math.random() * 0.012,
          color: isYellow ? '250, 204, 21' : '34, 197, 94',
        });
      }
      // Fine aerosol overspray dots
      for (let s = 0; s < 3; s++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 26,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          r: 0.9 + Math.random() * 1.4,
          alpha: 0.65,
          decay: 0.014,
          color: Math.random() > 0.5 ? '250, 204, 21' : '22, 163, 74',
        });
      }
    };

    const tick = () => {
      ctx.clearRect(0, 0, vw, vh);

      if (isSpraying) {
        emitBurst(pointerX, pointerY, 4);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.14;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isSpraying || particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      // Mouse 1 / Left click only
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select')) return;

      isSpraying = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      emitBurst(pointerX, pointerY, 7);
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isSpraying) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      emitBurst(pointerX, pointerY, 3);
      ensureLoop();
    };

    const stopSpraying = () => {
      isSpraying = false;
    };

    const onResize = () => {
      vw = canvas.width = window.innerWidth;
      vh = canvas.height = window.innerHeight;
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', stopSpraying, { passive: true });
    window.addEventListener('pointercancel', stopSpraying, { passive: true });
    window.addEventListener('blur', stopSpraying);
    window.addEventListener('resize', onResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopSpraying);
      window.removeEventListener('pointercancel', stopSpraying);
      window.removeEventListener('blur', stopSpraying);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] h-full w-full"
    />
  );
};
