import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface CharacterRigState {
  vw: number;
  vh: number;
  bodyLeftPx: number;
  bodyWPx: number;
  bodyHPx: number;
  targetScreenX: number;
  targetScreenY: number;
  spraying: boolean;
  finished: boolean;
  mode: 'shake' | 'aura' | 'tag' | 'btnL' | 'btnR' | 'rest';
  wristDeg: number;
  nozzleScreenX: number;
  nozzleScreenY: number;
  hasProjectedNozzle: boolean;
}

export function detectSoundGateWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

export class SoundGate3DBoundary extends React.Component<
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

function createJerseyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 512, 512);

  // Dark navy collar & red piping
  ctx.fillStyle = '#111C38';
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 34, 512, 8);

  // V-neck dip on front chest
  ctx.fillStyle = '#111C38';
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(38, 34);
  ctx.lineTo(0, 34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(512, 82);
  ctx.lineTo(474, 34);
  ctx.lineTo(512, 34);
  ctx.closePath();
  ctx.fill();

  // Horizontal Colombia red & navy chest stripes
  ctx.fillStyle = '#111C38';
  ctx.fillRect(0, 170, 118, 12);
  ctx.fillRect(394, 170, 118, 12);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 186, 118, 7);
  ctx.fillRect(394, 186, 118, 7);

  ctx.beginPath();
  ctx.arc(46, 122, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#111C38';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(46, 122, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#DC2626';
  ctx.fill();

  ctx.fillStyle = '#111C38';
  ctx.textAlign = 'center';
  ctx.font = '900 54px sans-serif';
  ctx.fillText('10', 16, 260);
  ctx.fillText('10', 496, 260);

  // Back print centered at u=0.5 (x=256) — heavy bold jersey lettering
  ctx.fillStyle = '#111C38';
  ctx.strokeStyle = '#111C38';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.font = '900 40px "Arial Black", Impact, sans-serif';
  ctx.strokeText('HRLD', 256, 196);
  ctx.fillText('HRLD', 256, 196);
  ctx.font = '900 98px "Arial Black", Impact, sans-serif';
  ctx.fillText('10', 256, 298);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSleeveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#111C38';
  ctx.fillRect(108, 0, 10, 224);
  ctx.fillRect(124, 0, 10, 224);
  ctx.fillRect(140, 0, 10, 224);

  ctx.fillStyle = '#111C38';
  ctx.fillRect(0, 224, 256, 16);
  ctx.fillStyle = '#F4F3EF';
  ctx.fillRect(0, 240, 256, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDenimTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#22262C');
  grad.addColorStop(0.5, '#353A42');
  grad.addColorStop(1, '#262A30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 238, 256, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTruckerCapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#141518';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#202329';
  for (let y = 16; y < 248; y += 10) {
    for (let x = 230; x < 500; x += 10) {
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // White front foam panel centered at u = 0.25 (x = 128)
  ctx.fillStyle = '#F2F0EA';
  ctx.fillRect(40, 18, 176, 238);
  ctx.strokeStyle = '#141518';
  ctx.lineWidth = 5;
  ctx.strokeRect(40, 18, 176, 238);

  ctx.fillStyle = '#141518';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('DESTROY BOYS', 128, 118);
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText('DBC', 128, 158);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('COLLECTION', 128, 192);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanLabelTexture(
  bg: string,
  band: string,
  textColor: string,
  word: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = band;
  ctx.fillRect(0, 58, 256, 136);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px sans-serif';
  ctx.fillText(word, 128, 126);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function solveArmIK3D(
  shoulderWorld: THREE.Vector3,
  targetWorld: THREE.Vector3,
  upperLen: number,
  foreLen: number
) {
  const delta = targetWorld.clone().sub(shoulderWorld);
  const rawDist = Math.max(0.001, delta.length());
  const minD = Math.abs(upperLen - foreLen) + 0.025;
  const maxD = upperLen + foreLen - 0.015;
  const d = Math.max(minD, Math.min(maxD, rawDist));

  const dir = delta.clone().divideScalar(rawDist);
  const pole = new THREE.Vector3(0.55, -0.42, 0.72).normalize();
  const bendAxis = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (bendAxis.lengthSq() < 1e-4) {
    bendAxis.set(1, -0.5, 0.5).normalize();
  } else {
    bendAxis.normalize();
  }

  const cosA = Math.max(-1, Math.min(1, (upperLen * upperLen + d * d - foreLen * foreLen) / (2 * upperLen * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  const elbowWorld = shoulderWorld
    .clone()
    .addScaledVector(dir, cosA * upperLen)
    .addScaledVector(bendAxis, sinA * upperLen);

  const clampedTarget = shoulderWorld.clone().addScaledVector(dir, d);
  return { elbowWorld, clampedTarget };
}

/** Realistic 3D aerosol spray can prop (standing or tipped on sidewalk) */
const GroundSprayCanMesh: React.FC<{
  texture: THREE.CanvasTexture;
  nozzleColor?: string;
  capColor?: string;
  hasCapOn?: boolean;
  position: [number, number, number];
  rotation?: [number, number, number];
}> = ({
  texture,
  nozzleColor = '#F4F3EF',
  capColor = '#141518',
  hasCapOn = false,
  position,
  rotation = [0, 0, 0],
}) => (
  <group position={position} rotation={rotation}>
    {/* Can Cylinder (height 0.14, base at y=0, top at y=0.14) */}
    <mesh position={[0, 0.07, 0]}>
      <cylinderGeometry args={[0.032, 0.032, 0.14, 20]} />
      <meshStandardMaterial map={texture} roughness={0.34} metalness={0.22} />
    </mesh>
    {/* Bottom metallic chime rim */}
    <mesh position={[0, 0.004, 0]}>
      <cylinderGeometry args={[0.0325, 0.0325, 0.008, 20]} />
      <meshStandardMaterial color="#94A3B8" metalness={0.85} roughness={0.25} />
    </mesh>
    {/* Top beveled aluminum dome */}
    <mesh position={[0, 0.148, 0]}>
      <cylinderGeometry args={[0.017, 0.0315, 0.018, 20]} />
      <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.22} />
    </mesh>
    {hasCapOn ? (
      <mesh position={[0, 0.168, 0]}>
        <cylinderGeometry args={[0.029, 0.031, 0.042, 20]} />
        <meshStandardMaterial color={capColor} roughness={0.45} />
      </mesh>
    ) : (
      <>
        <mesh position={[0, 0.163, 0]}>
          <cylinderGeometry args={[0.0095, 0.011, 0.015, 14]} />
          <meshStandardMaterial color={nozzleColor} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.165, 0.009]}>
          <boxGeometry args={[0.004, 0.004, 0.004]} />
          <meshStandardMaterial color="#0B0C0E" />
        </mesh>
      </>
    )}
  </group>
);

function createGroundDripsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Deterministic PRNG for organic splatters & drips
  let seed = 7665;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const palette = ['#FACC15', '#22C55E', '#0D4F2B', '#141518', '#F8F7F2'];

  // Organic paint puddles
  const puddles: Array<{ x: number; y: number; rx: number; ry: number; rot: number; color: string }> = [
    { x: 170, y: 295, rx: 52, ry: 30, rot: -0.25, color: '#FACC15' },
    { x: 285, y: 318, rx: 46, ry: 26, rot: 0.32, color: '#22C55E' },
    { x: 225, y: 365, rx: 42, ry: 22, rot: -0.1, color: '#141518' },
    { x: 345, y: 270, rx: 34, ry: 20, rot: 0.5, color: '#FACC15' },
    { x: 125, y: 245, rx: 30, ry: 18, rot: -0.4, color: '#0D4F2B' },
    { x: 255, y: 230, rx: 38, ry: 22, rot: 0.15, color: '#F8F7F2' },
  ];

  for (const p of puddles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.color === '#141518' ? 0.88 : 0.92;
    ctx.beginPath();
    const lobes = 14;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const wobble = 0.78 + rand() * 0.42;
      const px = Math.cos(a) * p.rx * wobble;
      const py = Math.sin(a) * p.ry * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle wet-paint sheen highlight
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(-p.rx * 0.22, -p.ry * 0.22, p.rx * 0.24, p.ry * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dripped paint runners / streaks radiating on the concrete
  for (let i = 0; i < 28; i++) {
    const cx = 100 + rand() * 312;
    const cy = 170 + rand() * 230;
    const len = 18 + rand() * 52;
    const ang = (rand() - 0.5) * 1.4;
    const w = 3 + rand() * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(0, -w / 2, len, w, w / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(len, 0, w * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fine spray mist & droplet splatters
  for (let i = 0; i < 95; i++) {
    const x = 60 + rand() * 392;
    const y = 90 + rand() * 350;
    const r = 1.5 + rand() * 6.5;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.45 + rand() * 0.45;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWideGroundDripsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 320);

  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const palette = ['#FACC15', '#22C55E', '#0D4F2B', '#F8F7F2', '#141518'];

  // Organic paint puddles & drips spread across the ground in front of the mural
  const puddles: Array<{ x: number; y: number; rx: number; ry: number; rot: number; color: string }> = [
    { x: 115, y: 155, rx: 46, ry: 26, rot: -0.2, color: '#FACC15' },
    { x: 215, y: 185, rx: 38, ry: 22, rot: 0.3, color: '#22C55E' },
    { x: 335, y: 145, rx: 54, ry: 28, rot: -0.15, color: '#FACC15' },
    { x: 420, y: 195, rx: 42, ry: 24, rot: 0.4, color: '#0D4F2B' },
    { x: 525, y: 155, rx: 48, ry: 25, rot: -0.25, color: '#22C55E' },
    { x: 610, y: 182, rx: 34, ry: 18, rot: 0.2, color: '#F8F7F2' },
    { x: 715, y: 150, rx: 56, ry: 28, rot: 0.18, color: '#FACC15' },
    { x: 825, y: 190, rx: 44, ry: 24, rot: -0.35, color: '#22C55E' },
    { x: 915, y: 160, rx: 40, ry: 22, rot: 0.25, color: '#141518' },
  ];

  for (const p of puddles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.color === '#141518' ? 0.88 : 0.92;
    ctx.beginPath();
    const lobes = 14;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const wobble = 0.76 + rand() * 0.44;
      const px = Math.cos(a) * p.rx * wobble;
      const py = Math.sin(a) * p.ry * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(-p.rx * 0.2, -p.ry * 0.2, p.rx * 0.24, p.ry * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Long dripped streaks & runners across the asphalt
  for (let i = 0; i < 65; i++) {
    const cx = 40 + rand() * 944;
    const cy = 65 + rand() * 190;
    const len = 18 + rand() * 68;
    const ang = (rand() - 0.5) * 1.1;
    const w = 3 + rand() * 7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.roundRect(0, -w / 2, len, w, w / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(len, 0, w * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fine droplet splatters across the full strip
  for (let i = 0; i < 220; i++) {
    const x = 24 + rand() * 976;
    const y = 32 + rand() * 256;
    const r = 1.6 + rand() * 6.5;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.48 + rand() * 0.45;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SprayPaintBagMesh: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
}> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    {/* Heavy canvas base & outer shell (open-top duffel container) */}
    <mesh position={[0, 0.008, 0]}>
      <boxGeometry args={[0.25, 0.016, 0.135]} />
      <meshStandardMaterial color="#101214" roughness={0.88} />
    </mesh>
    {/* Back wall */}
    <mesh position={[0, 0.056, -0.06]}>
      <boxGeometry args={[0.25, 0.095, 0.015]} />
      <meshStandardMaterial color="#181A1F" roughness={0.82} />
    </mesh>
    {/* Front wall */}
    <mesh position={[0, 0.05, 0.06]}>
      <boxGeometry args={[0.25, 0.084, 0.015]} />
      <meshStandardMaterial color="#181A1F" roughness={0.82} />
    </mesh>
    {/* Left & Right end walls */}
    <mesh position={[-0.118, 0.054, 0]}>
      <boxGeometry args={[0.015, 0.09, 0.135]} />
      <meshStandardMaterial color="#14161A" roughness={0.84} />
    </mesh>
    <mesh position={[0.118, 0.054, 0]}>
      <boxGeometry args={[0.015, 0.09, 0.135]} />
      <meshStandardMaterial color="#14161A" roughness={0.84} />
    </mesh>
    {/* Dark inner lining floor */}
    <mesh position={[0, 0.018, 0]}>
      <boxGeometry args={[0.224, 0.006, 0.11]} />
      <meshStandardMaterial color="#070809" roughness={0.95} />
    </mesh>
    {/* Emerald front stash pocket + gold zipper trim */}
    <mesh position={[0, 0.044, 0.071]}>
      <boxGeometry args={[0.185, 0.056, 0.012]} />
      <meshStandardMaterial color="#0D4F2B" roughness={0.75} />
    </mesh>
    <mesh position={[0, 0.073, 0.073]}>
      <boxGeometry args={[0.186, 0.007, 0.013]} />
      <meshStandardMaterial color="#FACC15" roughness={0.35} metalness={0.35} />
    </mesh>
    {/* Gold top rim piping */}
    <mesh position={[0, 0.094, 0.06]}>
      <boxGeometry args={[0.252, 0.007, 0.016]} />
      <meshStandardMaterial color="#FACC15" roughness={0.45} />
    </mesh>
    <mesh position={[0, 0.104, -0.06]}>
      <boxGeometry args={[0.252, 0.007, 0.016]} />
      <meshStandardMaterial color="#FACC15" roughness={0.45} />
    </mesh>
    {/* Side carry webbing straps */}
    <mesh position={[-0.128, 0.072, 0]} rotation={[0, 0, 0.22]}>
      <boxGeometry args={[0.012, 0.058, 0.03]} />
      <meshStandardMaterial color="#0B0C0E" roughness={0.7} />
    </mesh>
    <mesh position={[0.128, 0.072, 0]} rotation={[0, 0, -0.22]}>
      <boxGeometry args={[0.012, 0.058, 0.03]} />
      <meshStandardMaterial color="#0B0C0E" roughness={0.7} />
    </mesh>
  </group>
);

const Hrld3DPersonaRig: React.FC<{ rigRef: React.MutableRefObject<CharacterRigState> }> = ({ rigRef }) => {
  const rootRef = useRef<THREE.Group | null>(null);
  const groundPropsRef = useRef<THREE.Group | null>(null);
  const groundSprayDripsRef = useRef<THREE.Group | null>(null);
  const pelvisRef = useRef<THREE.Group | null>(null);
  const spineRef = useRef<THREE.Group | null>(null);
  const headRef = useRef<THREE.Group | null>(null);

  const leftHipRef = useRef<THREE.Group | null>(null);
  const leftKneeRef = useRef<THREE.Group | null>(null);
  const leftFootRef = useRef<THREE.Group | null>(null);

  const rightHipRef = useRef<THREE.Group | null>(null);
  const rightKneeRef = useRef<THREE.Group | null>(null);
  const rightFootRef = useRef<THREE.Group | null>(null);

  const leftShoulderRef = useRef<THREE.Group | null>(null);
  const leftElbowRef = useRef<THREE.Group | null>(null);

  const rightShoulderRef = useRef<THREE.Group | null>(null);
  const rightElbowRef = useRef<THREE.Group | null>(null);
  const wristRef = useRef<THREE.Group | null>(null);
  const sprayingGripRef = useRef<THREE.Group | null>(null);
  const restingGripRef = useRef<THREE.Group | null>(null);
  const sprayNozzleTipRef = useRef<THREE.Object3D | null>(null);
  const restNozzleTipRef = useRef<THREE.Object3D | null>(null);
  const sprayLightRef = useRef<THREE.PointLight | null>(null);

  const jerseyTex = useMemo(createJerseyTexture, []);
  const sleeveTex = useMemo(createSleeveTexture, []);
  const denimTex = useMemo(createDenimTexture, []);
  const capTex = useMemo(createTruckerCapTexture, []);
  const heldCanTex = useMemo(
    () => createCanLabelTexture('#0D4F2B', '#FACC15', '#0B0C0E', '7665'),
    []
  );
  const groundYellowTex = useMemo(
    () => createCanLabelTexture('#D97706', '#FACC15', '#0B0C0E', '7665'),
    []
  );
  const groundGreenTex = useMemo(
    () => createCanLabelTexture('#0D4F2B', '#22C55E', '#0B0C0E', 'CDO'),
    []
  );
  const groundObsidianTex = useMemo(
    () => createCanLabelTexture('#111827', '#38BDF8', '#0B0C0E', '9000'),
    []
  );
  const groundDripsTex = useMemo(createGroundDripsTexture, []);
  const wideGroundDripsTex = useMemo(createWideGroundDripsTexture, []);

  // Even vertical sampling ensures jersey UVs map smoothly from hem to collar
  const torsoGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.118, 0.0),
      new THREE.Vector2(0.116, 0.05),
      new THREE.Vector2(0.116, 0.1),
      new THREE.Vector2(0.121, 0.15),
      new THREE.Vector2(0.125, 0.2),
      new THREE.Vector2(0.118, 0.25),
      new THREE.Vector2(0.092, 0.288),
      new THREE.Vector2(0.046, 0.308),
      new THREE.Vector2(0.0, 0.308),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  // Seamless one-piece dorsal hand & smooth curved fingers for both Spraying and Resting poses
  const handGeos = useMemo(() => {
    const makeTube = (pts: [number, number, number][], radius: number) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      return new THREE.TubeGeometry(curve, 18, radius, 10, false);
    };

    const dorsalPts = [
      new THREE.Vector2(0.0, -0.038),
      new THREE.Vector2(0.011, -0.0372),
      new THREE.Vector2(0.0175, -0.035),
      new THREE.Vector2(0.0208, -0.03),
      new THREE.Vector2(0.0214, -0.022),
      new THREE.Vector2(0.0205, -0.011),
      new THREE.Vector2(0.0195, 0.0),
    ];
    const dorsal = new THREE.LatheGeometry(dorsalPts, 22);
    dorsal.computeVertexNormals();

    const sprayThumbTip: [number, number, number] = [0.0185, -0.035, -0.009];
    const sprayIndexTip: [number, number, number] = [0.007, -0.098, -0.015];

    return {
      dorsal,
      sprayThumb: makeTube(
        [
          [0.01, -0.01, -0.001],
          [0.019, -0.022, -0.003],
          sprayThumbTip,
        ],
        0.0054
      ),
      sprayThumbTip,
      sprayIndex: makeTube(
        [
          [0.011, -0.027, 0.002],
          [0.0165, -0.054, -0.001],
          [0.016, -0.082, -0.007],
          sprayIndexTip,
        ],
        0.0051
      ),
      sprayIndexTip,
      sprayWrapFingers: [
        {
          geo: makeTube(
            [
              [0.003, -0.028, 0.002],
              [-0.011, -0.048, 0.001],
              [-0.025, -0.063, -0.007],
              [-0.028, -0.065, -0.02],
            ],
            0.005
          ),
          tip: [-0.028, -0.065, -0.02] as [number, number, number],
          r: 0.005,
        },
        {
          geo: makeTube(
            [
              [-0.004, -0.026, 0.002],
              [-0.017, -0.042, 0.001],
              [-0.029, -0.053, -0.007],
              [-0.032, -0.055, -0.02],
            ],
            0.0048
          ),
          tip: [-0.032, -0.055, -0.02] as [number, number, number],
          r: 0.0048,
        },
        {
          geo: makeTube(
            [
              [-0.011, -0.023, 0.001],
              [-0.022, -0.035, 0.0],
              [-0.032, -0.043, -0.008],
              [-0.035, -0.045, -0.02],
            ],
            0.0044
          ),
          tip: [-0.035, -0.045, -0.02] as [number, number, number],
          r: 0.0044,
        },
      ],
      restThumb: makeTube(
        [
          [0.011, -0.011, -0.001],
          [0.0188, -0.021, -0.003],
          [0.0175, -0.031, -0.011],
        ],
        0.0052
      ),
      restFingers: [-0.0132, -0.0044, 0.0044, 0.0132].map((fx, i) => {
        const extra = i === 1 || i === 2 ? 0.0016 : 0;
        const tip: [number, number, number] = [fx, -0.045 - extra, -0.019];
        return {
          geo: makeTube(
            [
              [fx, -0.024, 0.001],
              [fx, -0.038 - extra, 0.001],
              [fx, -0.045 - extra, -0.007],
              tip,
            ],
            0.0046
          ),
          tip,
          r: 0.0046,
        };
      }),
    };
  }, []);

  // Curved arched baseball cap visor built from radial arc so it wraps forehead naturally (never flat!)
  const curvedVisorGeo = useMemo(() => {
    const radialSegs = 22;
    const depthSegs = 6;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let j = 0; j <= depthSegs; j++) {
      const t = j / depthSegs; // 0 = inside cap brow seam, 1 = front visor tip
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const ang = (u - 0.5) * Math.PI * 0.72; // wrap +/- 65 deg around brow
        const radius = 0.068 + t * 0.072 * Math.cos(ang * 0.45);
        const x = Math.sin(ang) * radius;
        const z = Math.cos(ang) * radius - 0.008;
        // Authentic arched brim: curves slightly down at sides + dips gently forward
        const archDrop = Math.pow(Math.abs(u - 0.5) * 2, 1.8) * 0.022;
        const tipSlope = t * 0.016;
        const y = 0.008 - archDrop - tipSlope;
        positions.push(x, y, z);
      }
    }

    for (let j = 0; j < depthSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * (radialSegs + 1) + i;
        const b = a + 1;
        const c = a + radialSegs + 1;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      torsoGeo.dispose();
      curvedVisorGeo.dispose();
      jerseyTex.dispose();
      sleeveTex.dispose();
      denimTex.dispose();
      capTex.dispose();
      heldCanTex.dispose();
      groundYellowTex.dispose();
      groundGreenTex.dispose();
      groundObsidianTex.dispose();
      groundDripsTex.dispose();
      wideGroundDripsTex.dispose();
    };
  }, [
    torsoGeo,
    curvedVisorGeo,
    jerseyTex,
    sleeveTex,
    denimTex,
    capTex,
    heldCanTex,
    groundYellowTex,
    groundGreenTex,
    groundObsidianTex,
    groundDripsTex,
    wideGroundDripsTex,
  ]);

  const math = useMemo(
    () => ({
      shW: new THREE.Vector3(),
      tgtW: new THREE.Vector3(),
      nzW: new THREE.Vector3(),
      dirUpper: new THREE.Vector3(),
      dirFore: new THREE.Vector3(),
      downAxis: new THREE.Vector3(0, -1, 0),
      canUp: new THREE.Vector3(),
      canFwd: new THREE.Vector3(),
      canRight: new THREE.Vector3(),
      rotMat: new THREE.Matrix4(),
      qParentWorld: new THREE.Quaternion(),
      qParentInv: new THREE.Quaternion(),
      qWorld: new THREE.Quaternion(),
      qLocal: new THREE.Quaternion(),
      smoothBodyX: NaN,
      walkPhase: 0,
      smoothCrouch: 0,
      smoothTurn: 2.5,
      smoothLean: 0.08,
      smoothHeadYaw: 0,
      smoothHeadPitch: 0,
    }),
    []
  );

  const UPPER_ARM_LEN = 0.148;
  const FORE_ARM_LEN = 0.148;
  const THIGH_LEN = 0.22;
  const SHIN_LEN = 0.21;
  const FOOT_H = 0.056;

  useFrame(({ camera, size }, delta) => {
    const rig = rigRef.current;
    const root = rootRef.current;
    if (!root || size.width <= 0 || size.height <= 0) return;

    const dt = Math.min(0.05, delta);
    const cam = camera as THREE.PerspectiveCamera;
    const fovRad = (cam.fov * Math.PI) / 180;
    const worldH = 2 * cam.position.z * Math.tan(fovRad / 2);
    const worldW = worldH * (size.width / size.height);

    const screenToWorldX = (sx: number) => (sx / size.width - 0.5) * worldW;
    const screenToWorldY = (sy: number) => (0.5 - sy / size.height) * worldH;

    const charScale = (rig.bodyHPx / size.height) * worldH;
    const desiredFootCenterX = screenToWorldX(rig.bodyLeftPx + rig.bodyWPx * 0.5);
    const floorWorldY = screenToWorldY(size.height - 14);

    if (Number.isNaN(math.smoothBodyX)) {
      math.smoothBodyX = desiredFootCenterX;
    }

    const dx = desiredFootCenterX - math.smoothBodyX;
    math.smoothBodyX += dx * Math.min(1, dt * 8);
    const speedNorm = Math.min(1, Math.abs(dx) / Math.max(0.05, charScale * 0.16));

    if (speedNorm > 0.04) {
      math.walkPhase += dt * (8 + speedNorm * 4);
    } else {
      const nearestZero = Math.round(math.walkPhase / Math.PI) * Math.PI;
      math.walkPhase += (nearestZero - math.walkPhase) * Math.min(1, dt * 7);
    }

    root.position.set(math.smoothBodyX, floorWorldY, 0);
    root.scale.setScalar(charScale);

    // Anchor 3D spray paint props neatly on the sidewalk to the left of Hrld
    if (groundPropsRef.current) {
      const propsScreenX = size.width < 640 ? 54 : size.width * 0.135;
      groundPropsRef.current.position.set(screenToWorldX(propsScreenX), floorWorldY + 0.008, 0.06);
      groundPropsRef.current.scale.setScalar(charScale * 0.92);
    }

    // Static ground paint drips spanning across the sidewalk in front of the mural
    if (groundSprayDripsRef.current) {
      const wallZoneScreenX = size.width < 640 ? size.width * 0.56 : size.width * 0.58;
      groundSprayDripsRef.current.position.set(screenToWorldX(wallZoneScreenX), floorWorldY + 0.008, 0.06);
      groundSprayDripsRef.current.scale.setScalar(charScale * 0.95);
    }

    const tgtWorldX = screenToWorldX(rig.targetScreenX);
    const tgtWorldY = screenToWorldY(rig.targetScreenY);
    const tgtWorldZ = -Math.max(0.06, charScale * 0.16);
    math.tgtW.set(tgtWorldX, tgtWorldY, tgtWorldZ);

    const verticalReachNorm = Math.max(0, 0.72 - (tgtWorldY - floorWorldY) / Math.max(0.2, charScale));
    const desiredCrouch = rig.finished ? 0.03 : Math.min(0.26, verticalReachNorm * 0.32);
    math.smoothCrouch += (desiredCrouch - math.smoothCrouch) * Math.min(1, dt * 7);

    const thighBend = 0.06 + math.smoothCrouch * 1.4;
    const shinBend = -thighBend * 1.9;
    const dynamicHipY =
      FOOT_H + THIGH_LEN * Math.cos(thighBend) + SHIN_LEN * Math.cos(thighBend + shinBend);

    const stride = Math.sin(math.walkPhase) * 0.22 * speedNorm;
    const liftL = Math.max(0, Math.sin(math.walkPhase)) * 0.025 * speedNorm;
    const liftR = Math.max(0, -Math.sin(math.walkPhase)) * 0.025 * speedNorm;

    if (pelvisRef.current) {
      pelvisRef.current.position.set(0, dynamicHipY + (liftL + liftR) * 0.25, 0);
      pelvisRef.current.rotation.z = stride * 0.08;

      const reachTurnOffset = Math.max(-0.2, Math.min(0.24, -(tgtWorldX - math.smoothBodyX) * 0.28));
      const desiredTurn = rig.finished ? 2.34 : 2.52 + reachTurnOffset;
      math.smoothTurn += (desiredTurn - math.smoothTurn) * Math.min(1, dt * 6);
      pelvisRef.current.rotation.y = math.smoothTurn;
    }

    if (leftHipRef.current && leftKneeRef.current && leftFootRef.current) {
      leftHipRef.current.rotation.x = -thighBend + stride;
      leftKneeRef.current.rotation.x = -shinBend + Math.max(0, stride * 0.9);
      leftFootRef.current.rotation.x = -(leftHipRef.current.rotation.x + leftKneeRef.current.rotation.x);
      leftHipRef.current.position.y = liftL;
    }
    if (rightHipRef.current && rightKneeRef.current && rightFootRef.current) {
      rightHipRef.current.rotation.x = -thighBend - stride;
      rightKneeRef.current.rotation.x = -shinBend + Math.max(0, -stride * 0.9);
      rightFootRef.current.rotation.x = -(rightHipRef.current.rotation.x + rightKneeRef.current.rotation.x);
      rightHipRef.current.position.y = liftR;
    }

    if (spineRef.current) {
      const desiredLean = rig.finished ? 0.03 : 0.1 + math.smoothCrouch * 0.32;
      math.smoothLean += (desiredLean - math.smoothLean) * Math.min(1, dt * 6);
      // Breathing moves only the upper body so the legs/shoes stay planted on the ground
      const breath = rig.finished ? Math.sin(performance.now() * 0.0022) : 0;
      spineRef.current.position.y = 0.025 + breath * 0.003;
      spineRef.current.scale.set(1 + breath * 0.01, 1 + breath * 0.006, 1 + breath * 0.015);
      spineRef.current.rotation.x = math.smoothLean + breath * 0.014;
      spineRef.current.rotation.y = rig.finished ? -0.08 : 0.12;
    }

    if (headRef.current) {
      const targetHeadYaw = rig.finished
        ? -0.22 + Math.sin(performance.now() * 0.0016) * 0.05
        : Math.max(-0.34, Math.min(0.34, -(tgtWorldX - math.smoothBodyX) * 0.22));
      const targetHeadPitch = rig.finished
        ? 0.04
        : Math.max(
            -0.36,
            Math.min(0.32, -((tgtWorldY - (floorWorldY + charScale * 0.85)) / Math.max(0.3, charScale)) * 0.52)
          );
      math.smoothHeadYaw += (targetHeadYaw - math.smoothHeadYaw) * Math.min(1, dt * 7);
      math.smoothHeadPitch += (targetHeadPitch - math.smoothHeadPitch) * Math.min(1, dt * 7);
      headRef.current.rotation.y = math.smoothHeadYaw;
      headRef.current.rotation.x = math.smoothHeadPitch;
    }

    if (leftShoulderRef.current && leftElbowRef.current) {
      if (rig.finished) {
        leftShoulderRef.current.rotation.set(0.05, 0, 0.1);
        leftElbowRef.current.rotation.set(-0.22, 0, 0);
      } else {
        leftShoulderRef.current.rotation.set(-0.14 - stride * 0.5, 0, 0.18 + math.smoothCrouch * 0.25);
        leftElbowRef.current.rotation.set(-0.46, 0, 0);
      }
    }

    root.updateWorldMatrix(true, true);

    if (rightShoulderRef.current && rightElbowRef.current && wristRef.current && spineRef.current) {
      rightShoulderRef.current.getWorldPosition(math.shW);
      const upperWLen = UPPER_ARM_LEN * charScale;
      const foreWLen = FORE_ARM_LEN * charScale;

      if (rig.finished) {
        // Resting hold (Reference 3 / 5edbfc8d): forearm flows seamlessly into camera-facing back-of-hand,
        // bottle sits perpendicular across palm (~45-48 deg diagonal) with 4 fingers curled under yellow band
        rightShoulderRef.current.rotation.set(-0.08, 0.04, -0.22);
        rightElbowRef.current.rotation.set(-0.34, 0.04, 0);
        rightShoulderRef.current.updateMatrixWorld(true);

        rightElbowRef.current.getWorldPosition(math.shW);
        wristRef.current.getWorldPosition(math.nzW);
        math.dirFore.copy(math.nzW).sub(math.shW).normalize();

        // +Y_local = -dirFore (collinear with forearm), +Z_local = camera-facing back of hand
        math.canUp.copy(math.dirFore).negate();
        math.canFwd.set(0.16, 0.08, 0.98);
        math.canFwd.addScaledVector(math.canUp, -math.canFwd.dot(math.canUp)).normalize();
        math.canRight.crossVectors(math.canUp, math.canFwd).normalize();
        math.rotMat.makeBasis(math.canRight, math.canUp, math.canFwd);
        math.qWorld.setFromRotationMatrix(math.rotMat);
        rightElbowRef.current.getWorldQuaternion(math.qParentWorld);
        math.qParentInv.copy(math.qParentWorld).invert();
        wristRef.current.quaternion.copy(math.qParentInv).multiply(math.qWorld);
      } else {
        const { elbowWorld, clampedTarget } = solveArmIK3D(math.shW, math.tgtW, upperWLen, foreWLen);

        math.dirUpper.copy(elbowWorld).sub(math.shW).normalize();
        math.qWorld.setFromUnitVectors(math.downAxis, math.dirUpper);
        spineRef.current.getWorldQuaternion(math.qParentWorld);
        math.qParentInv.copy(math.qParentWorld).invert();
        math.qLocal.copy(math.qParentInv).multiply(math.qWorld);
        rightShoulderRef.current.quaternion.copy(math.qLocal);
        rightShoulderRef.current.updateMatrixWorld(true);

        math.dirFore.copy(clampedTarget).sub(elbowWorld).normalize();
        math.qWorld.setFromUnitVectors(math.downAxis, math.dirFore);
        rightShoulderRef.current.getWorldQuaternion(math.qParentWorld);
        math.qParentInv.copy(math.qParentWorld).invert();
        math.qLocal.copy(math.qParentInv).multiply(math.qWorld);
        rightElbowRef.current.quaternion.copy(math.qLocal);

        // Spraying hold (Reference 4 / 3e3d1dc7): keep back-of-hand facing camera seamlessly from forearm
        const wristFlick =
          rig.mode === 'shake' ? ((rig.wristDeg * Math.PI) / 180) * 0.55 : ((rig.wristDeg * Math.PI) / 180) * 0.14;
        math.canUp.copy(math.dirFore).negate();
        math.canUp.y += wristFlick * 0.35;
        math.canUp.normalize();
        math.canFwd.set(0.12, 0.1, 0.98);
        math.canFwd.addScaledVector(math.canUp, -math.canFwd.dot(math.canUp)).normalize();
        math.canRight.crossVectors(math.canUp, math.canFwd).normalize();
        math.rotMat.makeBasis(math.canRight, math.canUp, math.canFwd);
        math.qWorld.setFromRotationMatrix(math.rotMat);
        rightElbowRef.current.getWorldQuaternion(math.qParentWorld);
        math.qParentInv.copy(math.qParentWorld).invert();
        wristRef.current.quaternion.copy(math.qParentInv).multiply(math.qWorld);
      }

      if (sprayingGripRef.current) sprayingGripRef.current.visible = !rig.finished;
      if (restingGripRef.current) restingGripRef.current.visible = rig.finished;
    }

    const activeNozzle = rig.finished ? restNozzleTipRef.current : sprayNozzleTipRef.current;
    if (activeNozzle) {
      root.updateMatrixWorld(true);
      activeNozzle.getWorldPosition(math.nzW);

      if (sprayLightRef.current) {
        // Position gentle spray glow slightly toward the wall so it never washes out the hand shading
        sprayLightRef.current.position.copy(math.nzW).add(new THREE.Vector3(0.05, 0, -0.08));
        sprayLightRef.current.intensity = rig.spraying ? 0.55 : 0;
        sprayLightRef.current.color.set(rig.mode === 'btnR' ? '#22C55E' : '#FACC15');
      }

      math.nzW.project(camera);
      rig.nozzleScreenX = ((math.nzW.x + 1) * 0.5) * size.width;
      rig.nozzleScreenY = ((1 - math.nzW.y) * 0.5) * size.height;
      rig.hasProjectedNozzle = true;
    }
  });

  const skinColor = '#C48453';
  const hairColor = '#151210';
  const shoeBlack = '#141619';
  const soleDark = '#0C0D10';
  const sockWhite = '#F2F0EA';
  const airGreen = '#16A34A';

  return (
    <>
      <ambientLight intensity={1.18} color="#FFFBF0" />
      <directionalLight position={[1.8, 3.2, 3.6]} intensity={2.0} color="#FFF7D6" />
      <directionalLight position={[-2.2, 1.4, -2.5]} intensity={1.0} color="#FACC15" />
      <hemisphereLight args={['#FDE68A', '#2B3036', 0.65]} />
      <pointLight ref={sprayLightRef} distance={1.8} decay={2} intensity={0} color="#FACC15" />

      {/* Real 3D Spray Paint Gear Bag, Cans, Loose Nozzles & Dripped Ground Paint */}
      <group ref={groundPropsRef}>
        {/* Dripped colored paint puddles & splatters on the asphalt around the bag */}
        <mesh position={[0.01, -0.005, 0.045]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <planeGeometry args={[0.58, 0.42]} />
          <meshStandardMaterial
            map={groundDripsTex}
            transparent
            depthWrite={false}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>

        {/* Open-top spray paint duffel bag container holding the upright cans */}
        <group position={[0, 0, -0.025]} rotation={[0, 0.12, 0]}>
          <SprayPaintBagMesh position={[0, 0, 0]} />
          <GroundSprayCanMesh
            texture={groundYellowTex}
            hasCapOn
            capColor="#FACC15"
            position={[-0.072, 0.018, 0]}
            rotation={[0, 0.35, 0]}
          />
          <GroundSprayCanMesh
            texture={groundGreenTex}
            nozzleColor="#F4F3EF"
            position={[0.0, 0.018, -0.005]}
            rotation={[0, -0.2, 0]}
          />
          <GroundSprayCanMesh
            texture={groundObsidianTex}
            hasCapOn
            capColor="#141518"
            position={[0.072, 0.018, 0.005]}
            rotation={[0, -0.55, 0]}
          />
        </group>

        {/* Lying-flat rolled spray can spilled in front of the bag (r = 0.032) */}
        <GroundSprayCanMesh
          texture={groundObsidianTex}
          nozzleColor="#FACC15"
          position={[-0.02, 0.032, 0.085]}
          rotation={[Math.PI / 2, 0.25, -0.9]}
        />
        {/* 2 Small loose colorful nozzle caps on the sidewalk */}
        <mesh position={[0.105, 0.008, 0.078]}>
          <cylinderGeometry args={[0.01, 0.011, 0.016, 12]} />
          <meshStandardMaterial color="#FACC15" roughness={0.4} />
        </mesh>
        <mesh position={[-0.105, 0.008, 0.068]}>
          <cylinderGeometry args={[0.01, 0.011, 0.016, 12]} />
          <meshStandardMaterial color="#22C55E" roughness={0.4} />
        </mesh>
      </group>

      {/* Static dripped paint splatters spread across the ground in front of the wall */}
      <group ref={groundSprayDripsRef}>
        <mesh position={[0, -0.005, 0.06]} rotation={[-Math.PI / 2, 0, -0.04]}>
          <planeGeometry args={[1.95, 0.52]} />
          <meshStandardMaterial
            map={wideGroundDripsTex}
            transparent
            depthWrite={false}
            roughness={0.22}
            metalness={0.08}
          />
        </mesh>
      </group>

      <group ref={rootRef}>
        <group ref={pelvisRef} position={[0, 0.48, 0]}>
          {/* Seamless Charcoal Denim Jorts Waist/Hips */}
          <mesh position={[0, -0.015, 0]} scale={[1.1, 0.72, 0.8]}>
            <sphereGeometry args={[0.106, 20, 14]} />
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>

          {/* Left Leg */}
          <group ref={leftHipRef} position={[0.062, -0.035, 0]}>
            <mesh position={[0, -0.108, 0]}>
              <cylinderGeometry args={[0.066, 0.078, 0.24, 18]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.036, 0.033, 0.14, 14]} />
              <meshStandardMaterial color={skinColor} roughness={0.72} />
            </mesh>
            <group ref={leftKneeRef} position={[0, -THIGH_LEN, 0]}>
              <mesh position={[0, -0.055, 0]}>
                <cylinderGeometry args={[0.033, 0.031, 0.14, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.72} />
              </mesh>
              <mesh position={[0, -0.145, 0]}>
                <cylinderGeometry args={[0.035, 0.033, 0.115, 16]} />
                <meshStandardMaterial color={sockWhite} roughness={0.85} />
              </mesh>
              <group ref={leftFootRef} position={[0, -SHIN_LEN, 0]}>
                <mesh position={[0, -0.008, 0.006]}>
                  <cylinderGeometry args={[0.041, 0.044, 0.042, 16]} />
                  <meshStandardMaterial color={shoeBlack} roughness={0.62} />
                </mesh>
                <mesh position={[0, -0.028, 0.03]} scale={[0.92, 0.68, 1.55]}>
                  <sphereGeometry args={[0.046, 18, 14]} />
                  <meshStandardMaterial color={shoeBlack} roughness={0.52} />
                </mesh>
                <mesh position={[0, -0.045, 0.028]} scale={[0.96, 0.34, 1.62]}>
                  <cylinderGeometry args={[0.044, 0.046, 0.048, 18]} />
                  <meshStandardMaterial color={soleDark} roughness={0.72} />
                </mesh>
                {[-0.018, 0.008, 0.032].map((az) => (
                  <group key={az}>
                    <mesh position={[0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial color={airGreen} emissive={airGreen} emissiveIntensity={0.22} roughness={0.35} />
                    </mesh>
                    <mesh position={[-0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial color={airGreen} emissive={airGreen} emissiveIntensity={0.22} roughness={0.35} />
                    </mesh>
                  </group>
                ))}
              </group>
            </group>
          </group>

          {/* Right Leg */}
          <group ref={rightHipRef} position={[-0.062, -0.035, 0]}>
            <mesh position={[0, -0.108, 0]}>
              <cylinderGeometry args={[0.066, 0.078, 0.24, 18]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.036, 0.033, 0.14, 14]} />
              <meshStandardMaterial color={skinColor} roughness={0.72} />
            </mesh>
            <group ref={rightKneeRef} position={[0, -THIGH_LEN, 0]}>
              <mesh position={[0, -0.055, 0]}>
                <cylinderGeometry args={[0.033, 0.031, 0.14, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.72} />
              </mesh>
              <mesh position={[0, -0.145, 0]}>
                <cylinderGeometry args={[0.035, 0.033, 0.115, 16]} />
                <meshStandardMaterial color={sockWhite} roughness={0.85} />
              </mesh>
              <group ref={rightFootRef} position={[0, -SHIN_LEN, 0]}>
                <mesh position={[0, -0.008, 0.006]}>
                  <cylinderGeometry args={[0.041, 0.044, 0.042, 16]} />
                  <meshStandardMaterial color={shoeBlack} roughness={0.62} />
                </mesh>
                <mesh position={[0, -0.028, 0.03]} scale={[0.92, 0.68, 1.55]}>
                  <sphereGeometry args={[0.046, 18, 14]} />
                  <meshStandardMaterial color={shoeBlack} roughness={0.52} />
                </mesh>
                <mesh position={[0, -0.045, 0.028]} scale={[0.96, 0.34, 1.62]}>
                  <cylinderGeometry args={[0.044, 0.046, 0.048, 18]} />
                  <meshStandardMaterial color={soleDark} roughness={0.72} />
                </mesh>
                {[-0.018, 0.008, 0.032].map((az) => (
                  <group key={az}>
                    <mesh position={[0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial color={airGreen} emissive={airGreen} emissiveIntensity={0.22} roughness={0.35} />
                    </mesh>
                    <mesh position={[-0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial color={airGreen} emissive={airGreen} emissiveIntensity={0.22} roughness={0.35} />
                    </mesh>
                  </group>
                ))}
              </group>
            </group>
          </group>

          {/* Upper Spine */}
          <group ref={spineRef} position={[0, 0.025, 0]}>
            <mesh geometry={torsoGeo} position={[0, -0.015, 0]} scale={[1.04, 1.0, 0.78]}>
              <meshStandardMaterial map={jerseyTex} roughness={0.68} />
            </mesh>

            {/* Tight Crossbody Sling Strap & Hip Pouch */}
            <mesh position={[0, 0.145, 0]} rotation={[0.08, 0, 0.6]} scale={[0.88, 1.02, 0.62]}>
              <torusGeometry args={[0.135, 0.009, 8, 28]} />
              <meshStandardMaterial color="#141619" roughness={0.5} />
            </mesh>
            <mesh position={[0.09, 0.018, 0.078]} rotation={[0.08, 0.45, 0]}>
              <boxGeometry args={[0.056, 0.072, 0.02]} />
              <meshStandardMaterial color="#141619" roughness={0.5} />
            </mesh>

            {/* Neck + Head + Glasses + Seamless Scalp Hairline + Two-Tone DBC Cap */}
            <group ref={headRef} position={[0, 0.295, 0]}>
              <mesh position={[0, 0.022, 0]}>
                <cylinderGeometry args={[0.036, 0.044, 0.078, 16]} />
                <meshStandardMaterial color={skinColor} roughness={0.7} />
              </mesh>

              {/* Head + Chin */}
              <mesh position={[0, 0.1, 0.006]} scale={[0.88, 1.08, 0.94]}>
                <sphereGeometry args={[0.078, 24, 24]} />
                <meshStandardMaterial color={skinColor} roughness={0.68} />
              </mesh>
              <mesh position={[0, 0.068, 0.024]} scale={[0.72, 0.68, 0.74]}>
                <sphereGeometry args={[0.064, 18, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.68} />
              </mesh>

              {/* Ears */}
              <mesh position={[-0.068, 0.092, 0.004]} scale={[0.45, 0.85, 0.6]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.7} />
              </mesh>
              <mesh position={[0.068, 0.092, 0.004]} scale={[0.45, 0.85, 0.6]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshStandardMaterial color={skinColor} roughness={0.7} />
              </mesh>

              {/* Nose Bridge */}
              <mesh position={[0, 0.09, 0.074]} rotation={[-0.18, 0, 0]}>
                <capsuleGeometry args={[0.007, 0.014, 6, 8]} />
                <meshStandardMaterial color={skinColor} roughness={0.68} />
              </mesh>

              {/* Wireframe Glasses */}
              <group position={[0, 0.102, 0.072]}>
                <mesh position={[-0.024, 0, 0]}>
                  <boxGeometry args={[0.032, 0.021, 0.004]} />
                  <meshStandardMaterial color="#181A1F" transparent opacity={0.35} roughness={0.15} />
                </mesh>
                <mesh position={[-0.024, 0.0105, 0.001]}>
                  <boxGeometry args={[0.034, 0.0035, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[-0.024, -0.0105, 0.001]}>
                  <boxGeometry args={[0.034, 0.003, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[-0.04, 0, 0.001]}>
                  <boxGeometry args={[0.003, 0.021, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[-0.008, 0, 0.001]}>
                  <boxGeometry args={[0.003, 0.021, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>

                <mesh position={[0.024, 0, 0]}>
                  <boxGeometry args={[0.032, 0.021, 0.004]} />
                  <meshStandardMaterial color="#181A1F" transparent opacity={0.35} roughness={0.15} />
                </mesh>
                <mesh position={[0.024, 0.0105, 0.001]}>
                  <boxGeometry args={[0.034, 0.0035, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[0.024, -0.0105, 0.001]}>
                  <boxGeometry args={[0.034, 0.003, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[0.04, 0, 0.001]}>
                  <boxGeometry args={[0.003, 0.021, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[0.008, 0, 0.001]}>
                  <boxGeometry args={[0.003, 0.021, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>

                <mesh position={[0, 0.004, 0.002]}>
                  <boxGeometry args={[0.016, 0.003, 0.004]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[-0.055, 0.003, -0.034]} rotation={[0.06, -0.22, 0]}>
                  <boxGeometry args={[0.003, 0.0035, 0.072]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
                <mesh position={[0.055, 0.003, -0.034]} rotation={[0.06, 0.22, 0]}>
                  <boxGeometry args={[0.003, 0.0035, 0.072]} />
                  <meshStandardMaterial color="#0E1014" />
                </mesh>
              </group>

              <mesh position={[0, 0.067, 0.073]}>
                <boxGeometry args={[0.032, 0.0055, 0.006]} />
                <meshStandardMaterial color={hairColor} />
              </mesh>

              {/* Continuous dark hair scalp underneath rear/side cap (prevents bald gap!) */}
              <mesh
                position={[0, 0.11, -0.012]}
                scale={[0.89, 1.05, 0.96]}
                rotation={[-0.35, 0, 0]}
              >
                <sphereGeometry args={[0.08, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                <meshStandardMaterial color={hairColor} roughness={0.9} />
              </mesh>
              {/* Soft tapered braided hair tail/locs curving organically down rear nape */}
              {[-0.028, -0.014, 0, 0.014, 0.028].map((bx, i) => (
                <mesh
                  key={bx}
                  position={[bx, 0.068 - (i % 2) * 0.006, -0.054]}
                  rotation={[0.32, 0, bx * 0.4]}
                >
                  <capsuleGeometry args={[0.01, 0.048, 6, 8]} />
                  <meshStandardMaterial color={hairColor} roughness={0.88} />
                </mesh>
              ))}
              {/* Clean tapered sideburns cleanly in front of ears (never floating on cheek) */}
              <mesh position={[-0.063, 0.102, 0.015]} rotation={[0.05, 0, 0.06]}>
                <boxGeometry args={[0.008, 0.026, 0.014]} />
                <meshStandardMaterial color={hairColor} roughness={0.88} />
              </mesh>
              <mesh position={[0.063, 0.102, 0.015]} rotation={[0.05, 0, -0.06]}>
                <boxGeometry args={[0.008, 0.026, 0.014]} />
                <meshStandardMaterial color={hairColor} roughness={0.88} />
              </mesh>

              {/* Two-Tone DBC Trucker Cap sitting flush + Natural Curved Arched Visor */}
              <group position={[0, 0.125, 0.005]} rotation={[-0.08, 0, 0]}>
                <mesh scale={[0.92, 1.06, 0.98]}>
                  <sphereGeometry args={[0.084, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                  <meshStandardMaterial map={capTex} roughness={0.78} />
                </mesh>
                <mesh geometry={curvedVisorGeo} position={[0, 0, 0]}>
                  <meshStandardMaterial color="#121417" roughness={0.68} side={THREE.DoubleSide} />
                </mesh>
              </group>
            </group>

            {/* Left Balance Arm */}
            <group ref={leftShoulderRef} position={[0.118, 0.238, 0]}>
              <mesh position={[0, 0.004, 0]}>
                <sphereGeometry args={[0.04, 14, 14]} />
                <meshStandardMaterial color="#FACC15" roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.045, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.039, 0.044, 0.098, 16]} />
                <meshStandardMaterial map={sleeveTex} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.094, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.004, 16]} />
                <meshStandardMaterial color="#161412" roughness={0.9} />
              </mesh>
              <mesh position={[0, -0.095, 0]}>
                <cylinderGeometry args={[0.0255, 0.0255, 0.09, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.74} />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.138, 0]}>
                <mesh position={[0, 0, 0]}>
                  <sphereGeometry args={[0.0255, 14, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <mesh position={[0, -0.068, 0]}>
                  <cylinderGeometry args={[0.0255, 0.0205, 0.136, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                {/* Sculpted Left Hand (Palm, Thumb & Relaxed Fingers) */}
                <group position={[0, -0.145, 0.002]}>
                  <mesh position={[0, 0, 0]} scale={[0.92, 1.15, 0.55]}>
                    <sphereGeometry args={[0.021, 12, 12]} />
                    <meshStandardMaterial color={skinColor} roughness={0.74} />
                  </mesh>
                  {[-0.011, -0.003, 0.005, 0.013].map((fx) => (
                    <mesh key={fx} position={[fx, -0.022, 0.003]} rotation={[0.25, 0, 0]}>
                      <capsuleGeometry args={[0.0046, 0.018, 6, 8]} />
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>
                  ))}
                  <mesh position={[-0.016, -0.004, 0.008]} rotation={[0.35, 0, 0.5]}>
                    <capsuleGeometry args={[0.0055, 0.016, 6, 8]} />
                    <meshStandardMaterial color={skinColor} roughness={0.74} />
                  </mesh>
                </group>
              </group>
            </group>

            {/* Right Articulated IK Spraying Arm + Sculpted Concentric Finger Grip */}
            <group ref={rightShoulderRef} position={[-0.118, 0.238, 0]}>
              <mesh position={[0, 0.004, 0]}>
                <sphereGeometry args={[0.04, 14, 14]} />
                <meshStandardMaterial color="#FACC15" roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.045, 0]} rotation={[0, Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.039, 0.044, 0.098, 16]} />
                <meshStandardMaterial map={sleeveTex} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.094, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.004, 16]} />
                <meshStandardMaterial color="#161412" roughness={0.9} />
              </mesh>
              <mesh position={[0, -0.1, 0]}>
                <cylinderGeometry args={[0.0255, 0.0255, 0.096, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.74} />
              </mesh>

              <group ref={rightElbowRef} position={[0, -UPPER_ARM_LEN, 0]}>
                <mesh position={[0, 0, 0]}>
                  <sphereGeometry args={[0.0255, 14, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <mesh position={[0, -FORE_ARM_LEN * 0.5, 0]}>
                  <cylinderGeometry args={[0.0255, 0.0195, FORE_ARM_LEN, 16]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>

                {/* Seamless Wrist Joint + Camera-Facing Dorsal Hand (+Z_local faces camera, -Y_local aligns with forearm) */}
                <group ref={wristRef} position={[0, -FORE_ARM_LEN, 0]}>
                  {/* === POSE 1: ACTIVE SPRAYING GRIP (Matches Reference 4 / 3e3d1dc7: seamless back-of-hand + arched trigger index pressing white nozzle + 3 fingers wrapping right edge) === */}
                  <group ref={sprayingGripRef}>
                    <mesh geometry={handGeos.dorsal} scale={[1.02, 1.0, 0.95]}>
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>

                    {/* Thumb ridge peeking cleanly along upper-left (+X_local) contour */}
                    <mesh geometry={handGeos.sprayThumb}>
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>
                    <mesh position={handGeos.sprayThumbTip}>
                      <sphereGeometry args={[0.0054, 10, 10]} />
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>

                    {/* Continuous Arched Trigger Index Finger pressing directly on top of white spray nozzle */}
                    <mesh geometry={handGeos.sprayIndex}>
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>
                    <mesh position={handGeos.sprayIndexTip}>
                      <sphereGeometry args={[0.005, 10, 10]} />
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>

                    {/* Middle, Ring, & Pinky Fingers fanning across upper barrel & curling around outer right (-X_local) edge */}
                    {handGeos.sprayWrapFingers.map((fg, i) => (
                      <React.Fragment key={i}>
                        <mesh geometry={fg.geo}>
                          <meshStandardMaterial color={skinColor} roughness={0.74} />
                        </mesh>
                        <mesh position={fg.tip}>
                          <sphereGeometry args={[fg.r, 8, 8]} />
                          <meshStandardMaterial color={skinColor} roughness={0.74} />
                        </mesh>
                      </React.Fragment>
                    ))}

                    {/* 7665 Spray Bottle angled upright (~18 deg right of vertical) inside palm */}
                    <group position={[-0.015, -0.029, -0.018]} rotation={[0, 0, -2.84]}>
                      <mesh position={[0, 0, 0]} rotation={[0, Math.PI, 0]}>
                        <cylinderGeometry args={[0.022, 0.022, 0.096, 20]} />
                        <meshStandardMaterial map={heldCanTex} roughness={0.38} metalness={0.18} />
                      </mesh>
                      <mesh position={[0, 0.053, 0]}>
                        <cylinderGeometry args={[0.012, 0.021, 0.015, 16]} />
                        <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
                      </mesh>
                      <mesh position={[0, 0.066, 0]}>
                        <cylinderGeometry args={[0.0085, 0.0095, 0.014, 12]} />
                        <meshStandardMaterial color="#F4F3EF" roughness={0.4} />
                      </mesh>
                      <object3D ref={sprayNozzleTipRef} position={[0.009, 0.066, -0.003]} />
                    </group>
                  </group>

                  {/* === POSE 2: RESTING CARRY GRIP (Matches Reference 3 / 5edbfc8d: seamless back-of-hand over ~45 deg bottle + 4 fingers) === */}
                  <group ref={restingGripRef} visible={false}>
                    <mesh geometry={handGeos.dorsal} scale={[1.02, 1.0, 0.95]}>
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>

                    {/* Subtle thumb bump on upper-right (+X_local) edge */}
                    <mesh geometry={handGeos.restThumb}>
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>

                    {/* 4 Distinct Smooth Fingers flowing seamlessly out of dorsal hand & curling under yellow middle band */}
                    {handGeos.restFingers.map((fg, i) => (
                      <React.Fragment key={i}>
                        <mesh geometry={fg.geo}>
                          <meshStandardMaterial color={skinColor} roughness={0.74} />
                        </mesh>
                        <mesh position={fg.tip}>
                          <sphereGeometry args={[fg.r, 8, 8]} />
                          <meshStandardMaterial color={skinColor} roughness={0.74} />
                        </mesh>
                      </React.Fragment>
                    ))}

                    {/* 7665 Spray Bottle held perpendicular across palm (~45 deg diagonal up-right, nozzle top-right) */}
                    <group position={[0.003, -0.026, -0.019]} rotation={[0, 0, -Math.PI / 2 + 0.05]}>
                      <mesh position={[0, 0, 0]} rotation={[0, Math.PI, 0]}>
                        <cylinderGeometry args={[0.022, 0.022, 0.096, 20]} />
                        <meshStandardMaterial map={heldCanTex} roughness={0.38} metalness={0.18} />
                      </mesh>
                      <mesh position={[0, 0.053, 0]}>
                        <cylinderGeometry args={[0.012, 0.021, 0.015, 16]} />
                        <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.25} />
                      </mesh>
                      <mesh position={[0, 0.066, 0]}>
                        <cylinderGeometry args={[0.0085, 0.0095, 0.014, 12]} />
                        <meshStandardMaterial color="#F4F3EF" roughness={0.4} />
                      </mesh>
                      <object3D ref={restNozzleTipRef} position={[0, 0.072, 0]} />
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
};

export const SoundGateCharacter3D: React.FC<{
  rigRef: React.MutableRefObject<CharacterRigState>;
}> = ({ rigRef }) => {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 5.4], fov: 28, near: 0.1, far: 30 }}
      className="pointer-events-none !absolute !inset-0 !z-25"
    >
      <Hrld3DPersonaRig rigRef={rigRef} />
    </Canvas>
  );
};
