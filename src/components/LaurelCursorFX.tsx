import React, { useEffect, useRef } from 'react';

interface LaurelParticle {
  kind: 'leaf' | 'fleck';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  alpha: number;
  decay: number;
  tone: 'bright' | 'bronze';
}

function drawMiniGoldLeaf(
  ctx: CanvasRenderingContext2D,
  p: LaurelParticle
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = Math.max(0, p.alpha);

  const l = p.size;
  const w = p.size * 0.44;

  // Left sunlit champagne-gold half
  ctx.beginPath();
  ctx.moveTo(0, -l * 0.55);
  ctx.quadraticCurveTo(-w, -l * 0.1, 0, l * 0.55);
  ctx.closePath();
  ctx.fillStyle = p.tone === 'bright' ? '#FEF08A' : '#FACC15';
  ctx.fill();

  // Right antique-bronze shaded half
  ctx.beginPath();
  ctx.moveTo(0, -l * 0.55);
  ctx.quadraticCurveTo(w, -l * 0.1, 0, l * 0.55);
  ctx.closePath();
  ctx.fillStyle = p.tone === 'bright' ? '#D97706' : '#B45309';
  ctx.fill();

  // Subtle central gold spine & crisp silhouette stroke
  ctx.beginPath();
  ctx.moveTo(0, -l * 0.52);
  ctx.lineTo(0, l * 0.52);
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  ctx.restore();
}

export const LaurelCursorFX: React.FC = () => {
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

    const particles: LaurelParticle[] = [];
    let isDrawing = false;
    let pointerX = 0;
    let pointerY = 0;
    let lastEmitAt = 0;
    let rafId = 0;

    const emitLaurelBurst = (x: number, y: number, leafCount: number, fleckCount: number) => {
      for (let i = 0; i < leafCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.45 + Math.random() * 1.45;
        particles.push({
          kind: 'leaf',
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.35,
          size: 7 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.11,
          swayPhase: Math.random() * Math.PI * 2,
          alpha: 0.78 + Math.random() * 0.22,
          decay: 0.014 + Math.random() * 0.009,
          tone: Math.random() > 0.38 ? 'bright' : 'bronze',
        });
      }

      for (let i = 0; i < fleckCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.2 + Math.random() * 1.1;
        particles.push({
          kind: 'fleck',
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 16,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.15,
          size: 1.0 + Math.random() * 1.8,
          rot: 0,
          vRot: 0,
          swayPhase: 0,
          alpha: 0.72,
          decay: 0.02 + Math.random() * 0.015,
          tone: Math.random() > 0.4 ? 'bright' : 'bronze',
        });
      }
    };

    const tick = () => {
      ctx.clearRect(0, 0, vw, vh);

      const now = performance.now();
      if (isDrawing && now - lastEmitAt > 42) {
        lastEmitAt = now;
        emitLaurelBurst(pointerX, pointerY, 1, 2);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.032;
        p.x += p.vx + (p.kind === 'leaf' ? Math.sin(p.swayPhase) * 0.25 : 0);
        p.y += p.vy;
        p.swayPhase += 0.09;
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        if (p.kind === 'leaf') {
          drawMiniGoldLeaf(ctx, p);
        } else {
          ctx.fillStyle =
            p.tone === 'bright'
              ? `rgba(254, 240, 138, ${p.alpha.toFixed(3)})`
              : `rgba(217, 119, 6, ${p.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (isDrawing || particles.length > 0) {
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
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select')) return;

      isDrawing = true;
      pointerX = e.clientX;
      pointerY = e.clientY;
      lastEmitAt = performance.now();
      emitLaurelBurst(pointerX, pointerY, 4, 5);
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDrawing) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      const now = performance.now();
      if (now - lastEmitAt > 36) {
        lastEmitAt = now;
        emitLaurelBurst(pointerX, pointerY, 1, 2);
      }
      ensureLoop();
    };

    const stopDrawing = () => {
      isDrawing = false;
    };

    const onResize = () => {
      vw = canvas.width = window.innerWidth;
      vh = canvas.height = window.innerHeight;
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', stopDrawing, { passive: true });
    window.addEventListener('pointercancel', stopDrawing, { passive: true });
    window.addEventListener('blur', stopDrawing);
    window.addEventListener('resize', onResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDrawing);
      window.removeEventListener('pointercancel', stopDrawing);
      window.removeEventListener('blur', stopDrawing);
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
