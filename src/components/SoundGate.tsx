import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX, FastForward } from 'lucide-react';
import { useAudioEngine } from '../context/AudioEngineContext';
import { DEFAULT_TRACK } from '../data/artistData';
import {
  CharacterRigState,
  SoundGate3DBoundary,
  SoundGateCharacter3D,
  detectSoundGateWebGL,
} from './SoundGateCharacter3D';

interface SoundGateProps {
  isOpen: boolean;
  onEnter: (withSound: boolean) => void;
}

// Measured rig geometry ratios from build_rig_assets.py
const BODY_ASPECT = 290 / 840;
const BODY_SHOULDER_RX = 0.6904;
const BODY_SHOULDER_RY = 0.2225;

const UPPER_ASPECT = 272 / 360;
const UPPER_SH_RX = 0.2128;
const UPPER_SH_RY = 0.1862;
const UPPER_EL_RX = 0.9119;
const UPPER_EL_RY = 0.7609;

const FORE_ASPECT = 460 / 368;
const FORE_EL_RX = 0.0981;
const FORE_EL_RY = 0.7801;
const FORE_NZ_RX = 0.895;
const FORE_NZ_RY = 0.135;

// Pre-painted full-wall HRLD-palette graffiti mural (clear center preserves centerpiece, buttons & painter)
const WALL_MURAL_SRC = '/Typography%20Art/typo-wall-mural.webp';

interface MistParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

interface PaintDrip {
  x: number;
  y: number;
  maxLen: number;
  curLen: number;
  speed: number;
  width: number;
  color: string;
}

export const SoundGate: React.FC<SoundGateProps> = ({ isOpen, onEnter }) => {
  const { playTrack } = useAudioEngine();

  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [use3D] = useState(() => detectSoundGateWebGL());
  const rigStateRef = useRef<CharacterRigState>({
    vw: 1440,
    vh: 900,
    bodyLeftPx: 260,
    bodyWPx: 190,
    bodyHPx: 520,
    targetScreenX: 620,
    targetScreenY: 360,
    spraying: false,
    finished: false,
    mode: 'shake',
    wristDeg: 0,
    nozzleScreenX: 520,
    nozzleScreenY: 340,
    hasProjectedNozzle: false,
  });

  // Articulated 2D puppet refs (automatic non-WebGL fallback)
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const upperArmRef = useRef<HTMLDivElement | null>(null);
  const forearmRef = useRef<HTMLDivElement | null>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [paintingDone, setPaintingDone] = useState(false);
  const [sfxBlocked, setSfxBlocked] = useState(false);
  const [btnLayout, setBtnLayout] = useState<{ top: number }>({ top: 520 });
  const startTriggerRef = useRef<(() => void) | null>(null);
  const skipTriggerRef = useRef<(() => void) | null>(null);

  const handleChoice = useCallback(
    (withSound: boolean) => {
      if (withSound) {
        playTrack(DEFAULT_TRACK);
      }
      onEnter(withSound);
    },
    [onEnter, playTrack]
  );

  useEffect(() => {
    if (!isOpen) return;
    setHasStarted(false);
    setPaintingDone(false);
    setSfxBlocked(false);

    const paintCanvas = paintCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!paintCanvas || !fxCanvas) return;

    const pCtx = paintCanvas.getContext('2d');
    const fCtx = fxCanvas.getContext('2d');
    if (!pCtx || !fCtx) return;

    let vw = (paintCanvas.width = fxCanvas.width = window.innerWidth);
    let vh = (paintCanvas.height = fxCanvas.height = window.innerHeight);

    const maskCanvas = document.createElement('canvas');
    const compCanvas = document.createElement('canvas');
    maskCanvas.width = compCanvas.width = vw;
    maskCanvas.height = compCanvas.height = vh;
    const mCtx = maskCanvas.getContext('2d')!;
    const cCtx = compCanvas.getContext('2d')!;

    const baseSplashCanvas = document.createElement('canvas');
    baseSplashCanvas.width = vw;
    baseSplashCanvas.height = vh;
    const bCtx = baseSplashCanvas.getContext('2d')!;

    const tagImg = new Image();
    tagImg.src = '/Typography%20Art/hrld-bubble-brand.png';
    const bodyImg = new Image();
    bodyImg.src = '/Typography%20Art/rig-body-15.webp';
    const upperImg = new Image();
    upperImg.src = '/Typography%20Art/rig-upper-arm-15.webp';
    const foreImg = new Image();
    foreImg.src = '/Typography%20Art/rig-forearm-can-15.webp';

    const getLayout = () => {
      const tagW = Math.min(vw * 0.78, Math.max(300, Math.min(540, vh * 0.64)));
      const tagH = tagW * (418 / 759);
      const tagX = (vw - tagW) / 2;
      const tagY = Math.max(54, vh * 0.36 - tagH / 2);

      const btnY = Math.min(vh - 94, tagY + tagH + Math.max(66, vh * 0.1));
      const btnOffset = vw < 460 ? 86 : 112;
      const leftBtnX = vw / 2 - btnOffset;
      const rightBtnX = vw / 2 + btnOffset;

      const bodyH = Math.min(vh * 0.66, Math.max(310, vh * 0.58));
      const bodyW = bodyH * BODY_ASPECT;
      // Match the arm + spray can proportion 1:1 to the 290x840 body sprite
      const armScale = (bodyH / 840) * 0.44;
      const upperH = 360 * armScale;
      const upperW = upperH * UPPER_ASPECT;
      const foreH = 368 * armScale;
      const foreW = foreH * FORE_ASPECT;

      return {
        tagX,
        tagY,
        tagW,
        tagH,
        btnY,
        leftBtnX,
        rightBtnX,
        bodyW,
        bodyH,
        upperW,
        upperH,
        foreW,
        foreH,
      };
    };

    setBtnLayout({ top: getLayout().btnY });

    // Solve 2-bone IK (shoulder -> elbow -> spray nozzle) and position all 3 articulated DOM layers
    const updateRigPose = (
      L: ReturnType<typeof getLayout>,
      bodyLeft: number,
      leanDeg: number,
      nozzleTargetX: number,
      nozzleTargetY: number,
      wristFlickDeg = 0
    ) => {
      const bodyTop = vh - L.bodyH - 14;

      if (bodyRef.current) {
        bodyRef.current.style.width = `${L.bodyW}px`;
        bodyRef.current.style.height = `${L.bodyH}px`;
        bodyRef.current.style.transform = `translate3d(${bodyLeft.toFixed(1)}px, ${bodyTop.toFixed(
          1
        )}px, 0) rotate(${leanDeg.toFixed(2)}deg)`;
      }

      // Compute world shoulder joint accounting for body bottom-center lean
      const pivotX = bodyLeft + L.bodyW * 0.5;
      const pivotY = bodyTop + L.bodyH;
      const localShX = (BODY_SHOULDER_RX - 0.5) * L.bodyW;
      const localShY = (BODY_SHOULDER_RY - 1.0) * L.bodyH;
      const rad = (leanDeg * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const shX = pivotX + localShX * cosR - localShY * sinR;
      const shY = pivotY + localShX * sinR + localShY * cosR;

      // Upper arm bone vector in local sprite space
      const uShX = UPPER_SH_RX * L.upperW;
      const uShY = UPPER_SH_RY * L.upperH;
      const uElX = UPPER_EL_RX * L.upperW;
      const uElY = UPPER_EL_RY * L.upperH;
      const uDx = uElX - uShX;
      const uDy = uElY - uShY;
      const L1 = Math.hypot(uDx, uDy);
      const uBaseAngle = Math.atan2(uDy, uDx);

      // Forearm + can bone vector in local sprite space
      const fElX = FORE_EL_RX * L.foreW;
      const fElY = FORE_EL_RY * L.foreH;
      const fNzX = FORE_NZ_RX * L.foreW;
      const fNzY = FORE_NZ_RY * L.foreH;
      const fDx = fNzX - fElX;
      const fDy = fNzY - fElY;
      const L2 = Math.hypot(fDx, fDy);
      const fBaseAngle = Math.atan2(fDy, fDx);

      // Distance from shoulder to target, clamped cleanly inside reachable IK envelope
      const rawDx = nozzleTargetX - shX;
      const rawDy = nozzleTargetY - shY;
      const rawDist = Math.hypot(rawDx, rawDy);
      const minD = Math.abs(L1 - L2) + 8;
      const maxD = L1 + L2 - 6;
      const d = Math.max(minD, Math.min(maxD, rawDist));

      const targetAngle = Math.atan2(rawDy, rawDx);
      // Law of cosines: bend elbow downward/outward (+cosAngle) like a natural human right arm
      const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
      const angleA = Math.acos(cosA);
      const upperWorldAngle = targetAngle + angleA;

      const elX = shX + Math.cos(upperWorldAngle) * L1;
      const elY = shY + Math.sin(upperWorldAngle) * L1;

      const clampedTargetX = shX + Math.cos(targetAngle) * d;
      const clampedTargetY = shY + Math.sin(targetAngle) * d;
      const foreWorldAngle =
        Math.atan2(clampedTargetY - elY, clampedTargetX - elX) + (wristFlickDeg * Math.PI) / 180;

      const upperRotDeg = ((upperWorldAngle - uBaseAngle) * 180) / Math.PI;
      const foreRotDeg = ((foreWorldAngle - fBaseAngle) * 180) / Math.PI;

      if (upperArmRef.current) {
        upperArmRef.current.style.width = `${L.upperW}px`;
        upperArmRef.current.style.height = `${L.upperH}px`;
        upperArmRef.current.style.transformOrigin = `${uShX.toFixed(1)}px ${uShY.toFixed(1)}px`;
        upperArmRef.current.style.transform = `translate3d(${(shX - uShX).toFixed(1)}px, ${(
          shY - uShY
        ).toFixed(1)}px, 0) rotate(${upperRotDeg.toFixed(2)}deg)`;
      }

      if (forearmRef.current) {
        forearmRef.current.style.width = `${L.foreW}px`;
        forearmRef.current.style.height = `${L.foreH}px`;
        forearmRef.current.style.transformOrigin = `${fElX.toFixed(1)}px ${fElY.toFixed(1)}px`;
        forearmRef.current.style.transform = `translate3d(${(elX - fElX).toFixed(1)}px, ${(
          elY - fElY
        ).toFixed(1)}px, 0) rotate(${foreRotDeg.toFixed(2)}deg)`;
      }

      const actualNozzleX = elX + Math.cos(foreWorldAngle) * L2;
      const actualNozzleY = elY + Math.sin(foreWorldAngle) * L2;

      return { nozzleX: actualNozzleX, nozzleY: actualNozzleY };
    };

    const stampSoftSpray = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      radius: number,
      rgbaInner: string,
      rgbaOuter: string
    ) => {
      const g = ctx.createRadialGradient(x, y, radius * 0.08, x, y, radius);
      g.addColorStop(0, rgbaInner);
      g.addColorStop(0.55, rgbaOuter);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    let rafId = 0;
    let startTime = 0;
    let startedLocal = false;
    let finished = false;

    // Trimmed aerosol spray sound effect synced to active spraying frames
    const sprayAudio = new Audio('/sfx/spraying.mp3');
    sprayAudio.loop = true;
    sprayAudio.volume = 0.9;
    sprayAudio.preload = 'auto';
    let wasSpraying = false;
    let wantsSpraySfx = false;
    let audioUnlocked = false;

    const tryPlaySpray = (mutedPrime = false) => {
      sprayAudio.muted = mutedPrime;
      sprayAudio
        .play()
        .then(() => {
          audioUnlocked = true;
          if (!mutedPrime) setSfxBlocked(false);
          if (finished || !wantsSpraySfx) {
            sprayAudio.pause();
            if (sprayAudio.currentTime > 0) sprayAudio.currentTime = 0;
            sprayAudio.muted = false;
          } else if (sprayAudio.muted) {
            sprayAudio.muted = false;
          }
        })
        .catch((err: unknown) => {
          sprayAudio.muted = false;
          const name = (err as { name?: string } | null)?.name;
          if (!mutedPrime && name === 'NotAllowedError' && !finished) {
            setSfxBlocked(true);
          }
        });
    };

    const syncSprayAudio = (active: boolean) => {
      wantsSpraySfx = active;
      if (active) {
        if (sprayAudio.paused) {
          if (sprayAudio.currentTime > 0) sprayAudio.currentTime = 0;
          tryPlaySpray(false);
        } else if (sprayAudio.muted) {
          sprayAudio.muted = false;
        }
      } else if (!sprayAudio.paused) {
        sprayAudio.pause();
        if (sprayAudio.currentTime > 0) sprayAudio.currentTime = 0;
      }
    };

    const poseReadyStance = () => {
      const L = getLayout();
      const readyBodyLeft = Math.max(24, L.tagX - L.bodyW * 0.85);
      const readyTargetX = readyBodyLeft + L.bodyW * 1.25;
      const readyTargetY = vh - L.bodyH * 0.44;
      updateRigPose(L, readyBodyLeft, -1.2, readyTargetX, readyTargetY, 6);

      rigStateRef.current.vw = vw;
      rigStateRef.current.vh = vh;
      rigStateRef.current.bodyLeftPx = readyBodyLeft;
      rigStateRef.current.bodyWPx = L.bodyW;
      rigStateRef.current.bodyHPx = L.bodyH;
      rigStateRef.current.targetScreenX = readyTargetX;
      rigStateRef.current.targetScreenY = readyTargetY;
      rigStateRef.current.spraying = false;
      rigStateRef.current.finished = false;
      rigStateRef.current.mode = 'rest';
      rigStateRef.current.wristDeg = 6;
    };

    const stampCompletedArtwork = () => {
      startedLocal = true;
      setHasStarted(true);
      finished = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      syncSprayAudio(false);

      const L = getLayout();

      bCtx.clearRect(0, 0, vw, vh);
      stampSoftSpray(
        bCtx,
        L.tagX + L.tagW * 0.42,
        L.tagY + L.tagH * 0.46,
        L.tagW * 0.48,
        'rgba(250, 204, 21, 0.42)',
        'rgba(250, 204, 21, 0.12)'
      );
      stampSoftSpray(
        bCtx,
        L.tagX + L.tagW * 0.62,
        L.tagY + L.tagH * 0.54,
        L.tagW * 0.42,
        'rgba(22, 163, 74, 0.36)',
        'rgba(13, 79, 43, 0.1)'
      );
      stampSoftSpray(bCtx, L.leftBtnX, L.btnY, 96, 'rgba(250, 204, 21, 0.55)', 'rgba(22, 163, 74, 0.18)');
      stampSoftSpray(bCtx, L.rightBtnX, L.btnY, 96, 'rgba(13, 79, 43, 0.52)', 'rgba(34, 197, 94, 0.16)');

      mCtx.fillStyle = '#ffffff';
      mCtx.fillRect(0, 0, vw, vh);

      pCtx.clearRect(0, 0, vw, vh);
      pCtx.drawImage(baseSplashCanvas, 0, 0);
      if (tagImg.complete && tagImg.naturalWidth > 0) {
        pCtx.drawImage(tagImg, L.tagX, L.tagY, L.tagW, L.tagH);
      }
      fCtx.clearRect(0, 0, vw, vh);

      const idleBodyLeft = Math.max(24, L.tagX - L.bodyW * 0.85);
      updateRigPose(L, idleBodyLeft, -1.2, idleBodyLeft + L.bodyW * 1.25, vh - L.bodyH * 0.44, 6);

      rigStateRef.current.vw = vw;
      rigStateRef.current.vh = vh;
      rigStateRef.current.bodyLeftPx = idleBodyLeft;
      rigStateRef.current.bodyWPx = L.bodyW;
      rigStateRef.current.bodyHPx = L.bodyH;
      rigStateRef.current.targetScreenX = idleBodyLeft + L.bodyW * 1.25;
      rigStateRef.current.targetScreenY = vh - L.bodyH * 0.44;
      rigStateRef.current.spraying = false;
      rigStateRef.current.finished = true;
      rigStateRef.current.mode = 'rest';
      rigStateRef.current.wristDeg = 6;

      setBtnLayout({ top: L.btnY });
      setPaintingDone(true);
    };

    skipTriggerRef.current = stampCompletedArtwork;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (tagImg.complete && bodyImg.complete && upperImg.complete && foreImg.complete) {
        stampCompletedArtwork();
      } else {
        tagImg.onload = stampCompletedArtwork;
      }
      return;
    }

    const particles: MistParticle[] = [];
    const drips: PaintDrip[] = [];

    const TOTAL_MS = 5000;

    // Smooth human spray path: shake can -> sweep sunburst -> tag HRLD -> tag VICADA -> spray buttons -> settle rest
    const sampleSprayTarget = (
      progress: number,
      L: ReturnType<typeof getLayout>
    ): {
      x: number;
      y: number;
      spraying: boolean;
      mode: 'shake' | 'aura' | 'tag' | 'btnL' | 'btnR' | 'rest';
      wristDeg: number;
    } => {
      if (progress < 0.12) {
        const t = progress / 0.12;
        const shake = Math.sin(t * Math.PI * 6);
        return {
          x: L.tagX + L.tagW * 0.16,
          y: L.tagY + L.tagH * 0.62 + shake * 22,
          spraying: false,
          mode: 'shake',
          wristDeg: shake * 14,
        };
      }
      if (progress < 0.28) {
        const t = (progress - 0.12) / 0.16;
        const x = L.tagX + L.tagW * (0.14 + 0.72 * t);
        const y = L.tagY + L.tagH * (0.5 + 0.2 * Math.sin(t * Math.PI * 2.5));
        return { x, y, spraying: true, mode: 'aura', wristDeg: Math.sin(t * 10) * 5 };
      }
      if (progress < 0.52) {
        const t = (progress - 0.28) / 0.24;
        const x = L.tagX + L.tagW * (0.08 + 0.74 * t);
        const y = L.tagY + L.tagH * (0.28 + 0.18 * Math.sin(t * Math.PI * 6));
        return { x, y, spraying: true, mode: 'tag', wristDeg: Math.cos(t * 18) * 6 };
      }
      if (progress < 0.74) {
        const t = (progress - 0.52) / 0.22;
        const x = L.tagX + L.tagW * (0.22 + 0.74 * t);
        const y = L.tagY + L.tagH * (0.72 + 0.18 * Math.cos(t * Math.PI * 5));
        return { x, y, spraying: true, mode: 'tag', wristDeg: Math.sin(t * 16) * 6 };
      }
      if (progress < 0.83) {
        const t = (progress - 0.74) / 0.09;
        const x = L.leftBtnX + (t - 0.5) * 115;
        const y = L.btnY + Math.sin(t * Math.PI * 2) * 8;
        return { x, y, spraying: true, mode: 'btnL', wristDeg: 4 };
      }
      if (progress < 0.91) {
        const t = (progress - 0.83) / 0.08;
        const x = L.rightBtnX + (t - 0.5) * 115;
        const y = L.btnY + Math.cos(t * Math.PI * 2) * 8;
        return { x, y, spraying: true, mode: 'btnR', wristDeg: 6 };
      }
      // 0.91 -> 1.00: Stop spraying completely, let particles clear, and lower arm to rest before buttons appear
      return {
        x: Math.max(24, L.tagX - L.bodyW * 0.85) + L.bodyW * 1.25,
        y: vh - L.bodyH * 0.44,
        spraying: false,
        mode: 'rest',
        wristDeg: 6,
      };
    };

    // Smooth exponential damping state for natural human inertia
    let smoothTargetX = vw * 0.4;
    let smoothTargetY = vh * 0.4;
    let smoothBodyLeft = vw * 0.18;
    let smoothLean = 0;

    const startSpraying = () => {
      if (startedLocal || finished) return;
      startedLocal = true;
      setHasStarted(true);
      // Unlock audio synchronously inside the tap/click gesture
      tryPlaySpray(true);
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };
    startTriggerRef.current = startSpraying;

    const unlockAudio = (e: Event) => {
      if (finished) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-skip-gate]')) return;

      if (!startedLocal) {
        if (e.type === 'keydown') {
          const key = (e as KeyboardEvent).key;
          if (key !== 'Enter' && key !== ' ') return;
        }
        startSpraying();
        return;
      }

      if (wantsSpraySfx) {
        if (sprayAudio.paused || sprayAudio.muted) {
          tryPlaySpray(false);
        }
      } else if (!audioUnlocked && sprayAudio.paused) {
        // Prime and unlock the element during early gestures (e.g. shake phase) so later rAF playback isn't blocked
        tryPlaySpray(true);
      }
    };
    const unlockEvents = ['pointerdown', 'click', 'touchend', 'keydown'] as const;
    unlockEvents.forEach((evt) =>
      window.addEventListener(evt, unlockAudio, { capture: true, passive: true })
    );

    const tick = (now: number) => {
      if (!tagImg.complete || !bodyImg.complete || !upperImg.complete || !foreImg.complete) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      if (!startTime) {
        startTime = now;
        const L0 = getLayout();
        smoothBodyLeft = Math.max(24, L0.tagX - L0.bodyW * 0.85);
        smoothTargetX = L0.tagX + L0.tagW * 0.18;
        smoothTargetY = L0.tagY + L0.tagH * 0.55;
      }

      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / TOTAL_MS);
      const L = getLayout();

      if (!finished) {
        const target = sampleSprayTarget(progress, L);

        // Smooth target & subtle weight shift (feet stay anchored near left-center)
        smoothTargetX += (target.x - smoothTargetX) * 0.24;
        smoothTargetY += (target.y - smoothTargetY) * 0.24;

        const baseBodyLeft = Math.max(24, L.tagX - L.bodyW * 0.85);
        const reachOffset = Math.max(-24, Math.min(95, (smoothTargetX - (baseBodyLeft + L.bodyW)) * 0.35));
        const desiredBodyLeft = baseBodyLeft + reachOffset;
        const desiredLean = Math.max(-3, Math.min(4.2, reachOffset * 0.045));

        smoothBodyLeft += (desiredBodyLeft - smoothBodyLeft) * 0.09;
        smoothLean += (desiredLean - smoothLean) * 0.1;

        // Aim nozzle ~20px in front of the paint target so spray mist bridges cleanly onto the wall
        const { nozzleX, nozzleY } = updateRigPose(
          L,
          smoothBodyLeft,
          smoothLean,
          smoothTargetX - 20,
          smoothTargetY + 6,
          target.wristDeg
        );

        rigStateRef.current.vw = vw;
        rigStateRef.current.vh = vh;
        rigStateRef.current.bodyLeftPx = smoothBodyLeft;
        rigStateRef.current.bodyWPx = L.bodyW;
        rigStateRef.current.bodyHPx = L.bodyH;
        rigStateRef.current.targetScreenX = smoothTargetX - 20;
        rigStateRef.current.targetScreenY = smoothTargetY + 6;
        rigStateRef.current.spraying = target.spraying;
        rigStateRef.current.finished = target.mode === 'rest';
        rigStateRef.current.mode = target.mode;
        rigStateRef.current.wristDeg = target.wristDeg;

        if (target.spraying !== wasSpraying) {
          wasSpraying = target.spraying;
          syncSprayAudio(target.spraying);
        }

        const emitX =
          use3D && rigStateRef.current.hasProjectedNozzle ? rigStateRef.current.nozzleScreenX : nozzleX;
        const emitY =
          use3D && rigStateRef.current.hasProjectedNozzle ? rigStateRef.current.nozzleScreenY : nozzleY;

        if (target.spraying) {
          if (target.mode === 'aura') {
            stampSoftSpray(
              bCtx,
              target.x,
              target.y,
              L.tagW * 0.15,
              'rgba(250, 204, 21, 0.09)',
              'rgba(22, 163, 74, 0.03)'
            );
            for (let s = 0; s < 4; s++) {
              bCtx.fillStyle = Math.random() > 0.45 ? 'rgba(250,204,21,0.5)' : 'rgba(22,163,74,0.45)';
              bCtx.beginPath();
              bCtx.arc(
                target.x + (Math.random() - 0.5) * 95,
                target.y + (Math.random() - 0.5) * 75,
                1 + Math.random() * 2.2,
                0,
                Math.PI * 2
              );
              bCtx.fill();
            }
          } else if (target.mode === 'tag') {
            const brushR = L.tagH * 0.34;
            const mg = mCtx.createRadialGradient(
              target.x,
              target.y,
              brushR * 0.25,
              target.x,
              target.y,
              brushR
            );
            mg.addColorStop(0, 'rgba(255,255,255,0.98)');
            mg.addColorStop(0.6, 'rgba(255,255,255,0.65)');
            mg.addColorStop(1, 'rgba(255,255,255,0)');
            mCtx.fillStyle = mg;
            mCtx.beginPath();
            mCtx.arc(target.x, target.y, brushR, 0, Math.PI * 2);
            mCtx.fill();

            if (drips.length < 7 && Math.random() < 0.06) {
              drips.push({
                x: target.x + (Math.random() - 0.5) * 28,
                y: target.y + 18,
                maxLen: 22 + Math.random() * 44,
                curLen: 0,
                speed: 0.45 + Math.random() * 0.55,
                width: 2 + Math.random() * 1.8,
                color: Math.random() > 0.45 ? '#16A34A' : '#EAB308',
              });
            }
          } else if (target.mode === 'btnL') {
            stampSoftSpray(
              bCtx,
              target.x,
              target.y,
              46,
              'rgba(250, 204, 21, 0.18)',
              'rgba(22, 163, 74, 0.05)'
            );
          } else if (target.mode === 'btnR') {
            stampSoftSpray(
              bCtx,
              target.x,
              target.y,
              46,
              'rgba(13, 79, 43, 0.22)',
              'rgba(34, 197, 94, 0.06)'
            );
          }

          for (let i = 0; i < 3; i++) {
            const isYellow = target.mode === 'aura' || target.mode === 'btnL' || Math.random() > 0.45;
            particles.push({
              x: emitX + (Math.random() - 0.5) * 5,
              y: emitY + (Math.random() - 0.5) * 5,
              vx: (target.x - emitX) * 0.14 + (Math.random() - 0.5) * 2.2,
              vy: (target.y - emitY) * 0.14 - Math.random() * 1.5,
              r: 3 + Math.random() * 8,
              alpha: 0.55 + Math.random() * 0.3,
              color: isYellow ? '250, 204, 21' : '22, 163, 74',
            });
          }
        }

        for (const d of drips) {
          if (d.curLen < d.maxLen) {
            bCtx.fillStyle = d.color;
            bCtx.beginPath();
            bCtx.arc(d.x, d.y + d.curLen, d.width / 2, 0, Math.PI * 2);
            bCtx.fill();
            d.curLen += d.speed;
          }
        }

        pCtx.clearRect(0, 0, vw, vh);
        pCtx.drawImage(baseSplashCanvas, 0, 0);

        if (tagImg.complete && tagImg.naturalWidth > 0) {
          cCtx.clearRect(0, 0, vw, vh);
          cCtx.globalCompositeOperation = 'source-over';
          cCtx.drawImage(tagImg, L.tagX, L.tagY, L.tagW, L.tagH);
          cCtx.globalCompositeOperation = 'destination-in';
          cCtx.drawImage(maskCanvas, 0, 0);
          pCtx.drawImage(compCanvas, 0, 0);
        }

        fCtx.clearRect(0, 0, vw, vh);
        if (target.spraying) {
          const coneGrad = fCtx.createLinearGradient(emitX, emitY, target.x, target.y);
          const coneRgb = target.mode === 'btnR' ? '22, 163, 74' : '250, 204, 21';
          coneGrad.addColorStop(0, `rgba(255, 255, 255, 0.85)`);
          coneGrad.addColorStop(0.35, `rgba(${coneRgb}, 0.58)`);
          coneGrad.addColorStop(1, `rgba(${coneRgb}, 0)`);

          fCtx.fillStyle = coneGrad;
          fCtx.beginPath();
          fCtx.moveTo(emitX, emitY);
          fCtx.lineTo(target.x - 16, target.y - 22);
          fCtx.lineTo(target.x + 18, target.y + 22);
          fCtx.closePath();
          fCtx.fill();
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.r += 0.35;
          pt.alpha -= 0.028;
          if (pt.alpha <= 0) {
            particles.splice(i, 1);
            continue;
          }
          fCtx.fillStyle = `rgba(${pt.color}, ${pt.alpha.toFixed(3)})`;
          fCtx.beginPath();
          fCtx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          fCtx.fill();
        }

        if (progress >= 1) {
          finished = true;
          syncSprayAudio(false);
          stampCompletedArtwork();
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    poseReadyStance();
    bodyImg.onload = () => {
      if (!startedLocal && !finished) poseReadyStance();
    };
    upperImg.onload = () => {
      if (!startedLocal && !finished) poseReadyStance();
    };
    foreImg.onload = () => {
      if (!startedLocal && !finished) poseReadyStance();
    };

    const onResize = () => {
      vw = paintCanvas.width = fxCanvas.width = window.innerWidth;
      vh = paintCanvas.height = fxCanvas.height = window.innerHeight;
      setBtnLayout({ top: getLayout().btnY });
      if (finished) {
        stampCompletedArtwork();
      } else if (!startedLocal) {
        poseReadyStance();
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      finished = true;
      startTriggerRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      syncSprayAudio(false);
      sprayAudio.src = '';
      unlockEvents.forEach((evt) =>
        window.removeEventListener(evt, unlockAudio, { capture: true })
      );
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen]);

  const fallback2DRig = (
    <>
      <img
        src="/Typography%20Art/ground-spray-cans.webp"
        alt="Spray paint cans on the ground"
        draggable={false}
        className="pointer-events-none absolute bottom-3 sm:bottom-4 left-5 sm:left-[12%] z-24 w-16 sm:w-24 h-auto object-contain brightness-[0.95] contrast-105"
      />
      <div
        ref={bodyRef}
        aria-hidden="true"
        style={{ willChange: 'transform', transformOrigin: '50% 100%' }}
        className="pointer-events-none absolute top-0 left-0 z-25"
      >
        <img
          src="/Typography%20Art/rig-body-15.webp"
          alt="Hrld Vicada in yellow jersey and jorts"
          draggable={false}
          className="h-full w-full object-contain"
        />
      </div>
      <div
        ref={upperArmRef}
        aria-hidden="true"
        style={{ willChange: 'transform' }}
        className="pointer-events-none absolute top-0 left-0 z-26"
      >
        <img
          src="/Typography%20Art/rig-upper-arm-15.webp"
          alt=""
          draggable={false}
          className="h-full w-full object-contain"
        />
      </div>
      <div
        ref={forearmRef}
        aria-hidden="true"
        style={{ willChange: 'transform' }}
        className="pointer-events-none absolute top-0 left-0 z-27"
      >
        <img
          src="/Typography%20Art/rig-forearm-can-15.webp"
          alt=""
          draggable={false}
          className="h-full w-full object-contain"
        />
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="graffiti-persona-sound-gate"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Audio preference gate"
          className="fixed inset-0 z-50 overflow-hidden bg-[#EAE8E1] select-none"
        >
          {/* 1. Baked Concrete Plaster Wall Base (object-bottom keeps ground visible across all viewports) */}
          <img
            src="/Typography%20Art/graffiti-wall-canvas.webp"
            alt=""
            aria-hidden="true"
            draggable={false}
            {...({ fetchpriority: 'high' } as React.ImgHTMLAttributes<HTMLImageElement>)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
          />

          {/* 2. Pre-Painted Full-Wall Graffiti Mural (aligned object-bottom above the ground horizon) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-5 overflow-hidden">
            <img
              src={WALL_MURAL_SRC}
              alt=""
              draggable={false}
              className="h-full w-full object-cover object-bottom opacity-88 mix-blend-multiply"
            />
          </div>

          {/* 3. Persistent Spray-Painted Centerpiece Canvas (HRLD VICADA + Button Splashes) */}
          <canvas
            ref={paintCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full z-10 mix-blend-multiply opacity-95"
            aria-hidden="true"
          />

          {/* 3B. Concrete Wall Grit & Crack Overlay above painted art so cracks run through the paint */}
          <img
            src="/Typography%20Art/graffiti-wall-canvas.webp"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 z-15 h-full w-full object-cover object-bottom brightness-[1.35] contrast-125 opacity-30 mix-blend-soft-light"
          />

          {/* 4. Live Aerosol Spray Cone & Floating Mist Particles Canvas */}
          <canvas
            ref={fxCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full z-20"
            aria-hidden="true"
          />

          {/* 4B. Subtle Ambient Floor Shadow (uses the real ground already inside graffiti-wall-canvas.webp, no hard shelf edge) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-22 h-16 sm:h-20 bg-gradient-to-t from-[#0B0C0E]/55 via-[#0B0C0E]/18 to-transparent"
          />

          {/* 5 & 6. Real-Time 3D Skeletal Hrld Vicada + 3D Ground Spray Cans (with 2D IK Fallback) */}
          {use3D ? (
            <SoundGate3DBoundary fallback={fallback2DRig}>
              <SoundGateCharacter3D rigRef={rigStateRef} />
            </SoundGate3DBoundary>
          ) : (
            fallback2DRig
          )}

          {/* 7. Initial TAP TO SPRAY Prompt (waits for user tap so spray SFX always plays cleanly) */}
          <AnimatePresence>
            {!hasStarted && !paintingDone && (
              <motion.div
                key="tap-to-spray-prompt"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => startTriggerRef.current?.()}
                className="absolute inset-0 z-30 flex items-center justify-center px-4 cursor-pointer"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startTriggerRef.current?.();
                  }}
                  className="group inline-flex items-center gap-3 rounded-full bg-[#FACC15] border-2 border-[#0B0C0E] px-8 py-4 font-poster text-xl sm:text-2xl tracking-wider text-[#0B0C0E] shadow-[0_14px_34px_rgba(0,0,0,0.28)] transition-transform duration-200 hover:scale-105 hover:-rotate-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0D4F2B] cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" />
                  <span>TAP TO SPRAY</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 7B. Interactive SOUND ON / NO SOUND Buttons — Appear right after Hrld finishes painting them */}
          <AnimatePresence>
            {paintingDone && (
              <motion.div
                key="painted-gate-buttons"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                style={{
                  top: `${btnLayout.top - 28}px`,
                }}
                className="absolute inset-x-0 z-30 flex flex-col items-center justify-center px-4"
              >
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleChoice(true)}
                    className="group relative inline-flex items-center gap-2.5 rounded-full bg-[#FACC15] border-2 border-[#0B0C0E] px-7 py-3.5 font-poster text-lg tracking-wider text-[#0B0C0E] transition-transform duration-200 hover:scale-105 hover:-rotate-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0D4F2B] cursor-pointer"
                  >
                    <Volume2 className="h-5 w-5" />
                    <span>SOUND ON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChoice(false)}
                    className="group relative inline-flex items-center gap-2.5 rounded-full bg-[#0D4F2B] border-2 border-[#0B0C0E] px-7 py-3.5 font-poster text-lg tracking-wider text-[#F4F3EF] transition-transform duration-200 hover:scale-105 hover:-rotate-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FACC15] cursor-pointer"
                  >
                    <VolumeX className="h-5 w-5 text-[#FACC15]" />
                    <span>NO SOUND</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 8. Status Indicator & Quick Skip Control */}
          {!paintingDone && (
            <div className="absolute bottom-6 inset-x-6 z-40 flex items-center justify-between gap-3">
              {hasStarted ? (
                sfxBlocked ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] border-2 border-[#0B0C0E] px-4 py-1.5 font-mono-tech text-[11px] font-bold tracking-[0.16em] text-[#0B0C0E] shadow-lg cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>TAP FOR SPRAY SFX</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full bg-[#0B0C0E]/85 border border-[#FACC15]/40 px-3.5 py-1.5 font-mono-tech text-[11px] tracking-[0.24em] text-[#FACC15] backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-ping" />
                    HRLD TAGGING WALL...
                  </span>
                )
              ) : (
                <span aria-hidden="true" />
              )}

              <button
                type="button"
                data-skip-gate="true"
                onClick={() => skipTriggerRef.current?.()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E]/85 border border-white/20 px-3.5 py-1.5 font-mono-tech text-[11px] tracking-widest text-white/85 hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer backdrop-blur-md"
              >
                <span>SKIP</span>
                <FastForward className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
