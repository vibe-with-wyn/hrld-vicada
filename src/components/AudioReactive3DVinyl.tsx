import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';

interface VinylMeshProps {
  isPlaying: boolean;
  readFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}

const BAR_COUNT = 28;

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const ctx =
      testCanvas.getContext('webgl2') ||
      testCanvas.getContext('webgl') ||
      testCanvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/** Interactive CSS-3D + HTML5 Canvas Radial Spectrum Fallback (runs anywhere, even without WebGL) */
const Css3DVinylFallback: React.FC<VinylMeshProps> = ({ isPlaying, readFrequencyData }) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bins = new Uint8Array(64);
    let rafId = 0;

    const draw = () => {
      const hasAudio = readFrequencyData(bins);
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.clearRect(0, 0, w, h);

      const baseRadius = 112;
      for (let i = 0; i < BAR_COUNT; i++) {
        const angle = (i / BAR_COUNT) * Math.PI * 2;
        const val = hasAudio
          ? bins[(i * 2) % 48] / 255
          : isPlaying
          ? 0.28 + 0.24 * Math.sin(Date.now() * 0.006 + i * 0.6)
          : 0.08;
        const barLen = 8 + val * 36;
        const x1 = cx + Math.cos(angle) * baseRadius;
        const y1 = cy + Math.sin(angle) * baseRadius;
        const x2 = cx + Math.cos(angle) * (baseRadius + barLen);
        const y2 = cy + Math.sin(angle) * (baseRadius + barLen);

        ctx.strokeStyle = i % 3 === 0 ? '#FACC15' : '#22C55E';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, readFrequencyData]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(800px) rotateX(${(16 - py * 18).toFixed(1)}deg) rotateY(${(px * 20).toFixed(1)}deg)`;
  };

  const handlePointerLeave = () => {
    const el = stageRef.current;
    if (!el) return;
    el.style.transform = 'perspective(800px) rotateX(16deg) rotateY(-8deg)';
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-[320px] sm:h-[360px] w-full flex items-center justify-center select-none"
    >
      <div
        ref={stageRef}
        style={{
          transform: 'perspective(800px) rotateX(16deg) rotateY(-8deg)',
          transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative flex items-center justify-center"
      >
        <canvas ref={canvasRef} width={320} height={320} className="pointer-events-none" />

        {/* 3D Layered Vinyl Platter */}
        <div
          className={`absolute h-52 w-52 rounded-full bg-[radial-gradient(circle,#1e222a_0%,#0b0c0e_45%,#181c23_47%,#0b0c0e_66%,#1a1e26_68%,#0b0c0e_100%)] border-2 border-[#FACC15]/50 shadow-[0_22px_50px_rgba(0,0,0,0.85)] flex items-center justify-center animate-vinyl ${
            isPlaying ? '' : 'animate-vinyl-paused'
          }`}
        >
          <div className="h-20 w-20 rounded-full bg-[#0D4F2B] border-2 border-[#FACC15] flex flex-col items-center justify-center text-center">
            <span className="font-poster text-sm tracking-widest text-[#FACC15] leading-none">7665</span>
            <span className="font-mono-tech text-[8px] text-white/80 mt-0.5">HRLD CDO</span>
            <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#0B0C0E] border border-white/30" />
          </div>
        </div>
      </div>
    </div>
  );
};

const VinylScene: React.FC<VinylMeshProps> = ({ isPlaying, readFrequencyData }) => {
  const discGroupRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const barsGroupRef = useRef<THREE.Group>(null);
  const freqBins = useMemo(() => new Uint8Array(64), []);

  const barAngles = useMemo(
    () => Array.from({ length: BAR_COUNT }, (_, i) => (i / BAR_COUNT) * Math.PI * 2),
    []
  );

  useFrame((state, delta) => {
    const group = discGroupRef.current;
    if (!group) return;

    const spinSpeed = isPlaying ? 1.35 : 0.18;
    group.rotation.z -= delta * spinSpeed;

    const targetX = -0.38 + state.pointer.y * 0.22;
    const targetY = state.pointer.x * 0.28;
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, targetX, 0.08);
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, targetY, 0.08);

    const hasAudio = readFrequencyData(freqBins);
    let bassSum = 0;
    for (let i = 0; i < 8; i++) {
      bassSum += hasAudio ? freqBins[i] / 255 : isPlaying ? 0.35 + 0.2 * Math.sin(state.clock.elapsedTime * 5 + i) : 0.05;
    }
    const bassLevel = bassSum / 8;

    if (pulseRingRef.current) {
      const s = 1 + bassLevel * 0.18;
      pulseRingRef.current.scale.set(s, s, 1);
    }

    if (barsGroupRef.current) {
      const children = barsGroupRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const binVal = hasAudio
          ? freqBins[(i * 2) % 48] / 255
          : isPlaying
          ? 0.25 + 0.25 * Math.sin(state.clock.elapsedTime * 6 + i * 0.6)
          : 0.08;
        const bar = children[i];
        const targetScaleZ = 0.2 + binVal * 1.9;
        bar.scale.z = THREE.MathUtils.lerp(bar.scale.z, targetScaleZ, 0.24);
      }
    }
  });

  return (
    <Float speed={1.6} rotationIntensity={0.18} floatIntensity={0.35}>
      <group ref={discGroupRef} rotation={[-0.38, 0.12, 0]}>
        <mesh>
          <cylinderGeometry args={[1.62, 1.62, 0.05, 64]} />
          <meshStandardMaterial color="#101318" roughness={0.24} metalness={0.82} />
        </mesh>

        {[1.42, 1.2, 0.98].map((r) => (
          <mesh key={r} position={[0, 0.028, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.009, 12, 64]} />
            <meshStandardMaterial color="#2a303a" roughness={0.3} metalness={0.85} />
          </mesh>
        ))}

        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.58, 0.58, 0.015, 48]} />
          <meshStandardMaterial color="#0D4F2B" roughness={0.42} metalness={0.2} />
        </mesh>

        <mesh position={[0, 0.039, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.45, 0.02, 12, 48]} />
          <meshStandardMaterial color="#FACC15" emissive="#FACC15" emissiveIntensity={0.45} />
        </mesh>

        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.03, 24]} />
          <meshStandardMaterial color="#0B0C0E" />
        </mesh>

        <mesh ref={pulseRingRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.82, 0.024, 16, 80]} />
          <meshStandardMaterial
            color="#FACC15"
            emissive="#FACC15"
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>

        <group ref={barsGroupRef} rotation={[Math.PI / 2, 0, 0]}>
          {barAngles.map((angle, idx) => {
            const radius = 2.04;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            const isYellow = idx % 3 === 0;
            return (
              <mesh key={idx} position={[x, y, 0]} rotation={[0, 0, angle]}>
                <boxGeometry args={[0.14, 0.055, 0.35]} />
                <meshStandardMaterial
                  color={isYellow ? '#FACC15' : '#22C55E'}
                  emissive={isYellow ? '#FACC15' : '#16A34A'}
                  emissiveIntensity={0.45}
                />
              </mesh>
            );
          })}
        </group>
      </group>
    </Float>
  );
};

export const AudioReactive3DVinyl: React.FC<VinylMeshProps> = ({ isPlaying, readFrequencyData }) => {
  const [webglReady, setWebglReady] = useState(false);
  const [inView, setInView] = useState(true);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '300px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [webglReady]);

  const fallback = <Css3DVinylFallback isPlaying={isPlaying} readFrequencyData={readFrequencyData} />;

  if (!webglReady) {
    return fallback;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div ref={wrapRef} className="relative h-[320px] sm:h-[360px] w-full">
        <Canvas
          frameloop={inView ? 'always' : 'demand'}
          camera={{ position: [0, 0.2, 5.2], fov: 42 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={0.85} />
          <directionalLight position={[4, 6, 5]} intensity={2.1} color="#ffffff" />
          <pointLight position={[-3, -2, 3]} intensity={1.5} color="#22C55E" />
          <pointLight position={[3, 2, 3]} intensity={1.3} color="#FACC15" />
          <VinylScene isPlaying={isPlaying} readFrequencyData={readFrequencyData} />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
};
