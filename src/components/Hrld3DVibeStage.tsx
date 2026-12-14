import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { detectSoundGateWebGL, SoundGate3DBoundary } from './SoundGateCharacter3D';

interface Hrld3DVibeStageProps {
  isPlaying: boolean;
  trackTitle: string;
  trackAlbum: string;
  trackVibe: string;
  trackBpm: string;
  readFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}

const EQ_BAR_COUNT = 28;
const THIGH_LEN = 0.22;
const SHIN_LEN = 0.21;
const FOOT_H = 0.056;

function parseBpmNumber(bpmStr: string): number {
  const m = bpmStr.match(/(\d+)/);
  const parsed = m ? Number(m[1]) : 128;
  return Number.isFinite(parsed) && parsed >= 60 && parsed <= 220 ? parsed : 128;
}

function createFrontBackJerseyTexture(): THREE.CanvasTexture {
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

  // V-neck dip centered across front seam (u=0 / u=1 -> x=0 & x=512)
  ctx.fillStyle = '#111C38';
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.lineTo(40, 34);
  ctx.lineTo(0, 34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(512, 84);
  ctx.lineTo(472, 34);
  ctx.lineTo(512, 34);
  ctx.closePath();
  ctx.fill();

  // Horizontal Colombia navy & red chest stripes
  ctx.fillStyle = '#111C38';
  ctx.fillRect(0, 170, 122, 12);
  ctx.fillRect(390, 170, 122, 12);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 186, 122, 7);
  ctx.fillRect(390, 186, 122, 7);

  // Chest crest badge on left chest
  ctx.beginPath();
  ctx.arc(52, 122, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#111C38';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(52, 122, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#DC2626';
  ctx.fill();

  // Front chest number "10" joined cleanly across u=0/1 seam
  ctx.fillStyle = '#111C38';
  ctx.textAlign = 'center';
  ctx.font = '900 58px "Arial Black", Impact, sans-serif';
  ctx.fillText('10', 0, 266);
  ctx.fillText('10', 512, 266);

  // Back print centered at u=0.5 (x=256)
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

const HrldVibingRig: React.FC<{
  isPlaying: boolean;
  bpm: number;
  reduceMotion: boolean;
  dragYawRef: React.MutableRefObject<{ target: number; active: boolean }>;
  readFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}> = ({ isPlaying, bpm, reduceMotion, dragYawRef, readFrequencyData }) => {
  const stageGroupRef = useRef<THREE.Group | null>(null);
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

  const eqBarsGroupRef = useRef<THREE.Group | null>(null);
  const rimRingRef = useRef<THREE.Mesh | null>(null);
  const earGlowLRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const earGlowRRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const freqBins = useMemo(() => new Uint8Array(new ArrayBuffer(64)), []);
  const animState = useMemo(
    () => ({
      beatPhase: 0,
      smoothBass: 0,
      smoothMid: 0,
      smoothEnergy: 0,
      currentYaw: -0.34, // angled slightly toward the iPod Nano on the left
    }),
    []
  );

  const jerseyTex = useMemo(createFrontBackJerseyTexture, []);
  const sleeveTex = useMemo(createSleeveTexture, []);
  const denimTex = useMemo(createDenimTexture, []);
  const capTex = useMemo(createTruckerCapTexture, []);

  const torsoGeo = useMemo(() => {
    const rawPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.118, 0.0),
      new THREE.Vector2(0.116, 0.05),
      new THREE.Vector2(0.116, 0.1),
      new THREE.Vector2(0.121, 0.15),
      new THREE.Vector2(0.125, 0.2),
      new THREE.Vector2(0.118, 0.25),
      new THREE.Vector2(0.092, 0.288),
      new THREE.Vector2(0.048, 0.302),
      new THREE.Vector2(0.0, 0.302),
    ];
    const geo = new THREE.LatheGeometry(rawPts, 28);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const curvedVisorGeo = useMemo(() => {
    const radialSegs = 22;
    const depthSegs = 6;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let j = 0; j <= depthSegs; j++) {
      const t = j / depthSegs;
      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const ang = (u - 0.5) * Math.PI * 0.72;
        const radius = 0.068 + t * 0.072 * Math.cos(ang * 0.45);
        const x = Math.sin(ang) * radius;
        const z = Math.cos(ang) * radius - 0.008;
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
    };
  }, [torsoGeo, curvedVisorGeo, jerseyTex, sleeveTex, denimTex, capTex]);

  const eqAngles = useMemo(
    () => Array.from({ length: EQ_BAR_COUNT }, (_, i) => (i / EQ_BAR_COUNT) * Math.PI * 2),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const hasAudio = isPlaying && readFrequencyData(freqBins);

    let bass = 0;
    let mid = 0;
    if (hasAudio) {
      for (let i = 0; i < 6; i++) bass += freqBins[i];
      bass /= 6 * 255;
      for (let i = 6; i < 20; i++) mid += freqBins[i];
      mid /= 14 * 255;
    } else if (isPlaying) {
      // Fallback BPM groove envelope if Web Audio analyser hasn't unlocked yet
      const pulse = Math.max(0, Math.sin(animState.beatPhase));
      bass = 0.35 + pulse * 0.45;
      mid = 0.28 + Math.max(0, Math.cos(animState.beatPhase * 0.5)) * 0.35;
    }

    const targetEnergy = isPlaying && !reduceMotion ? 1 : 0;
    animState.smoothEnergy += (targetEnergy - animState.smoothEnergy) * Math.min(1, dt * 6);
    animState.smoothBass += (bass - animState.smoothBass) * Math.min(1, dt * 14);
    animState.smoothMid += (mid - animState.smoothMid) * Math.min(1, dt * 12);

    // Advance BPM phase (1 cycle = 1 beat)
    const beatsPerSec = bpm / 60;
    animState.beatPhase += dt * beatsPerSec * Math.PI * 2 * (0.25 + 0.75 * animState.smoothEnergy);

    // Interactive horizontal spin with gentle spring return toward -0.34 rad (facing iPod + viewer)
    if (!dragYawRef.current.active) {
      dragYawRef.current.target += (-0.34 - dragYawRef.current.target) * Math.min(1, dt * 1.6);
    }
    animState.currentYaw +=
      (dragYawRef.current.target - animState.currentYaw) * Math.min(1, dt * 10);

    if (stageGroupRef.current) {
      stageGroupRef.current.rotation.y = animState.currentYaw;
    }

    const e = animState.smoothEnergy;
    const beatSin = Math.sin(animState.beatPhase);
    const halfSin = Math.sin(animState.beatPhase * 0.5);
    const downbeat = Math.pow(Math.max(0, beatSin), 1.6);

    // Planted sneakers knee-bounce kinematics (feet stay 100% locked flat to plinth y=0!)
    const crouchAmount = e * (0.045 + downbeat * 0.065 + animState.smoothBass * 0.055);
    const thighBend = 0.06 + crouchAmount * 1.45;
    const shinBend = -thighBend * 1.92;
    const dynamicHipY =
      FOOT_H + THIGH_LEN * Math.cos(thighBend) + SHIN_LEN * Math.cos(thighBend + shinBend);

    const hipSwayX = e * halfSin * 0.018;

    if (pelvisRef.current) {
      pelvisRef.current.position.set(hipSwayX, dynamicHipY, 0);
      pelvisRef.current.rotation.z = e * halfSin * -0.045;
      pelvisRef.current.rotation.y = e * Math.sin(animState.beatPhase * 0.25) * 0.08;
    }

    if (leftHipRef.current && leftKneeRef.current && leftFootRef.current) {
      const lThigh = thighBend + e * halfSin * 0.04;
      const lShin = -lThigh * 1.92;
      leftHipRef.current.rotation.x = -lThigh;
      leftKneeRef.current.rotation.x = -lShin;
      leftFootRef.current.rotation.x = -(leftHipRef.current.rotation.x + leftKneeRef.current.rotation.x);
    }

    if (rightHipRef.current && rightKneeRef.current && rightFootRef.current) {
      const rThigh = thighBend - e * halfSin * 0.04;
      const rShin = -rThigh * 1.92;
      rightHipRef.current.rotation.x = -rThigh;
      rightKneeRef.current.rotation.x = -rShin;
      rightFootRef.current.rotation.x = -(rightHipRef.current.rotation.x + rightKneeRef.current.rotation.x);
    }

    // Upper body breathing (when paused) + hip-hop torso bounce & shoulder roll (when playing)
    if (spineRef.current) {
      const idleBreath = reduceMotion ? 0 : Math.sin(performance.now() * 0.0022) * (1 - e);
      spineRef.current.position.y = 0.025 + idleBreath * 0.003;
      spineRef.current.scale.set(
        1 + idleBreath * 0.01,
        1 + idleBreath * 0.006,
        1 + idleBreath * 0.014
      );
      spineRef.current.rotation.x = 0.03 + idleBreath * 0.014 + e * (0.04 + downbeat * 0.075);
      spineRef.current.rotation.z = e * halfSin * 0.055;
      spineRef.current.rotation.y = e * Math.cos(animState.beatPhase * 0.5) * 0.08;
    }

    // Boom-bap / 808 head-nod + glance toward the iPod Nano
    if (headRef.current) {
      const nodPitch = e * (-0.04 + downbeat * 0.22 + animState.smoothBass * 0.12);
      const idleLook = reduceMotion ? 0 : Math.sin(performance.now() * 0.0014) * 0.06 * (1 - e);
      const vibeYaw = -0.14 + idleLook + e * halfSin * 0.12;
      headRef.current.rotation.x = 0.02 + nodPitch;
      headRef.current.rotation.y = vibeYaw;
      headRef.current.rotation.z = e * Math.cos(animState.beatPhase * 0.5) * 0.06;
    }

    // Left arm: relaxed hip-hop pocket bounce
    if (leftShoulderRef.current && leftElbowRef.current) {
      leftShoulderRef.current.rotation.set(
        -0.12 - e * (0.16 + downbeat * 0.14),
        0,
        0.12 + e * 0.05
      );
      leftElbowRef.current.rotation.set(-0.32 - e * (0.35 + animState.smoothMid * 0.25), 0, -0.08);
    }

    // Right arm: expressive cadence hand bounce (rises on beat & mids, relaxes when paused)
    if (rightShoulderRef.current && rightElbowRef.current) {
      const cadenceWave = Math.sin(animState.beatPhase - 0.6);
      rightShoulderRef.current.rotation.set(
        -0.14 - e * (0.48 + cadenceWave * 0.18 + animState.smoothMid * 0.22),
        e * -0.14,
        -0.12 - e * 0.08
      );
      rightElbowRef.current.rotation.set(
        -0.28 - e * (0.85 + Math.max(0, cadenceWave) * 0.28),
        0,
        e * 0.18
      );
    }

    // Headphone earcup gold ring pulse
    const glowIntensity = 0.25 + animState.smoothBass * 1.4;
    if (earGlowLRef.current) earGlowLRef.current.emissiveIntensity = glowIntensity;
    if (earGlowRRef.current) earGlowRRef.current.emissiveIntensity = glowIntensity;

    // Studio plinth rim pulse + 28 radial 3D EQ bars around Hrld's sneakers
    if (rimRingRef.current) {
      const s = 1 + animState.smoothBass * 0.05;
      rimRingRef.current.scale.set(s, s, 1);
    }

    if (eqBarsGroupRef.current) {
      const children = eqBarsGroupRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const bar = children[i];
        const binVal = hasAudio
          ? freqBins[(i % 20) + 1] / 255
          : isPlaying && !reduceMotion
            ? 0.2 + 0.45 * Math.abs(Math.sin(animState.beatPhase + i * 0.35))
            : 0.08;
        const targetH = 0.15 + binVal * 1.85;
        bar.scale.y += (targetH - bar.scale.y) * Math.min(1, dt * 16);
      }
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
      <ambientLight intensity={1.15} color="#FFFBF0" />
      <directionalLight position={[2.2, 3.4, 3.8]} intensity={2.05} color="#FFF7D6" />
      <directionalLight position={[-2.4, 1.8, -2.0]} intensity={1.1} color="#22C55E" />
      <pointLight position={[-1.4, 1.1, 1.8]} intensity={1.15} color="#FACC15" />
      <hemisphereLight args={['#FDE68A', '#18221D', 0.6]} />

      <group ref={stageGroupRef} position={[0, -0.35, 0]} scale={0.78}>
        {/* Brushed Obsidian & Emerald Turntable Studio Plinth */}
        <mesh position={[0, -0.018, 0]}>
          <cylinderGeometry args={[0.35, 0.37, 0.036, 48]} />
          <meshStandardMaterial color="#101418" roughness={0.35} metalness={0.55} />
        </mesh>
        <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.335, 48]} />
          <meshStandardMaterial color="#0D4F2B" roughness={0.45} metalness={0.25} />
        </mesh>
        <mesh ref={rimRingRef} position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.352, 0.006, 12, 64]} />
          <meshStandardMaterial
            color="#FACC15"
            emissive="#FACC15"
            emissiveIntensity={0.45}
            roughness={0.25}
          />
        </mesh>

        {/* Radial Audio-Reactive 3D EQ Pillars circling the Plinth */}
        <group ref={eqBarsGroupRef} position={[0, 0.002, 0]}>
          {eqAngles.map((ang, idx) => {
            const r = 0.405;
            const x = Math.cos(ang) * r;
            const z = Math.sin(ang) * r;
            const isGold = idx % 3 === 0;
            return (
              <mesh key={idx} position={[x, 0.018, z]} rotation={[0, -ang, 0]}>
                <boxGeometry args={[0.026, 0.036, 0.014]} />
                <meshStandardMaterial
                  color={isGold ? '#FACC15' : '#22C55E'}
                  emissive={isGold ? '#FACC15' : '#16A34A'}
                  emissiveIntensity={0.4}
                  roughness={0.3}
                />
              </mesh>
            );
          })}
        </group>

        {/* 3D Hrld Vicada Character */}
        <group ref={pelvisRef} position={[0, 0.48, 0]}>
          {/* Charcoal Denim Jorts Waist/Hips */}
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
                      <meshStandardMaterial
                        color={airGreen}
                        emissive={airGreen}
                        emissiveIntensity={0.25}
                        roughness={0.35}
                      />
                    </mesh>
                    <mesh position={[-0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial
                        color={airGreen}
                        emissive={airGreen}
                        emissiveIntensity={0.25}
                        roughness={0.35}
                      />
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
                      <meshStandardMaterial
                        color={airGreen}
                        emissive={airGreen}
                        emissiveIntensity={0.25}
                        roughness={0.35}
                      />
                    </mesh>
                    <mesh position={[-0.041, -0.044, az]} scale={[0.45, 0.65, 0.85]}>
                      <sphereGeometry args={[0.009, 8, 8]} />
                      <meshStandardMaterial
                        color={airGreen}
                        emissive={airGreen}
                        emissiveIntensity={0.25}
                        roughness={0.35}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            </group>
          </group>

          {/* Upper Spine + Colombia #10 HRLD Jersey */}
          <group ref={spineRef} position={[0, 0.025, 0]}>
            <mesh geometry={torsoGeo} position={[0, -0.015, 0]} scale={[1.04, 1.0, 0.78]}>
              <meshStandardMaterial map={jerseyTex} roughness={0.68} />
            </mesh>

            {/* Crossbody Sling Strap & Hip Pouch */}
            <mesh position={[0, 0.145, 0]} rotation={[0.08, 0, 0.6]} scale={[0.88, 1.02, 0.62]}>
              <torusGeometry args={[0.135, 0.009, 8, 28]} />
              <meshStandardMaterial color="#141619" roughness={0.5} />
            </mesh>
            <mesh position={[0.09, 0.018, 0.078]} rotation={[0.08, 0.45, 0]}>
              <boxGeometry args={[0.056, 0.072, 0.02]} />
              <meshStandardMaterial color="#141619" roughness={0.5} />
            </mesh>

            {/* Head + Glasses + DBC Trucker Cap + Studio Headphones */}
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

              {/* Nose Bridge */}
              <mesh position={[0, 0.09, 0.074]} rotation={[-0.18, 0, 0]}>
                <capsuleGeometry args={[0.007, 0.014, 6, 8]} />
                <meshStandardMaterial color={skinColor} roughness={0.68} />
              </mesh>

              {/* Wireframe Glasses */}
              <group position={[0, 0.102, 0.072]}>
                <mesh position={[-0.024, 0, 0]}>
                  <boxGeometry args={[0.032, 0.021, 0.004]} />
                  <meshStandardMaterial color="#181A1F" transparent opacity={0.38} roughness={0.15} />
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
                  <meshStandardMaterial color="#181A1F" transparent opacity={0.38} roughness={0.15} />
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
              </group>

              {/* Mustache / Lip detail */}
              <mesh position={[0, 0.067, 0.073]}>
                <boxGeometry args={[0.032, 0.0055, 0.006]} />
                <meshStandardMaterial color={hairColor} />
              </mesh>

              {/* Hair Scalp + Rear Braided Locs */}
              <mesh
                position={[0, 0.11, -0.012]}
                scale={[0.89, 1.05, 0.96]}
                rotation={[-0.35, 0, 0]}
              >
                <sphereGeometry args={[0.08, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                <meshStandardMaterial color={hairColor} roughness={0.9} />
              </mesh>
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

              {/* Two-Tone DBC Trucker Cap */}
              <group position={[0, 0.125, 0.005]} rotation={[-0.08, 0, 0]}>
                <mesh scale={[0.92, 1.06, 0.98]}>
                  <sphereGeometry args={[0.084, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                  <meshStandardMaterial map={capTex} roughness={0.78} />
                </mesh>
                <mesh geometry={curvedVisorGeo}>
                  <meshStandardMaterial color="#121417" roughness={0.68} side={THREE.DoubleSide} />
                </mesh>
              </group>

              {/* Studio Over-Ear Headphones (Anodized Emerald Cups + Audio-Reactive Gold Rings) */}
              <group position={[0, 0.095, 0.004]}>
                {/* Over-cap headband arc */}
                <mesh position={[0, 0.025, -0.005]} rotation={[0, 0, 0]} scale={[0.95, 1.12, 0.9]}>
                  <torusGeometry args={[0.088, 0.0075, 10, 32, Math.PI]} />
                  <meshStandardMaterial color="#14171C" roughness={0.35} metalness={0.5} />
                </mesh>
                {/* Left Earcup */}
                <group position={[-0.076, -0.002, 0.002]} rotation={[0, 0, Math.PI / 2]}>
                  <mesh>
                    <cylinderGeometry args={[0.028, 0.026, 0.022, 20]} />
                    <meshStandardMaterial color="#0D4F2B" roughness={0.32} metalness={0.35} />
                  </mesh>
                  <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.021, 0.003, 10, 24]} />
                    <meshStandardMaterial
                      ref={earGlowLRef}
                      color="#FACC15"
                      emissive="#FACC15"
                      emissiveIntensity={0.4}
                      roughness={0.25}
                    />
                  </mesh>
                </group>
                {/* Right Earcup */}
                <group position={[0.076, -0.002, 0.002]} rotation={[0, 0, -Math.PI / 2]}>
                  <mesh>
                    <cylinderGeometry args={[0.028, 0.026, 0.022, 20]} />
                    <meshStandardMaterial color="#0D4F2B" roughness={0.32} metalness={0.35} />
                  </mesh>
                  <mesh position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[0.021, 0.003, 10, 24]} />
                    <meshStandardMaterial
                      ref={earGlowRRef}
                      color="#FACC15"
                      emissive="#FACC15"
                      emissiveIntensity={0.4}
                      roughness={0.25}
                    />
                  </mesh>
                </group>
              </group>
            </group>

            {/* Left Arm */}
            <group ref={leftShoulderRef} position={[0.118, 0.238, 0]}>
              <mesh position={[0, 0.004, 0]}>
                <sphereGeometry args={[0.04, 14, 14]} />
                <meshStandardMaterial color="#FACC15" roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.045, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.039, 0.044, 0.098, 16]} />
                <meshStandardMaterial map={sleeveTex} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.095, 0]}>
                <cylinderGeometry args={[0.0255, 0.0255, 0.09, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.74} />
              </mesh>
              <group ref={leftElbowRef} position={[0, -0.138, 0]}>
                <mesh>
                  <sphereGeometry args={[0.0255, 14, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <mesh position={[0, -0.068, 0]}>
                  <cylinderGeometry args={[0.0255, 0.0205, 0.136, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <group position={[0, -0.145, 0.002]}>
                  <mesh scale={[0.92, 1.15, 0.55]}>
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

            {/* Right Arm (Beat Cadence Hand) */}
            <group ref={rightShoulderRef} position={[-0.118, 0.238, 0]}>
              <mesh position={[0, 0.004, 0]}>
                <sphereGeometry args={[0.04, 14, 14]} />
                <meshStandardMaterial color="#FACC15" roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.045, 0]} rotation={[0, Math.PI / 2, 0]}>
                <cylinderGeometry args={[0.039, 0.044, 0.098, 16]} />
                <meshStandardMaterial map={sleeveTex} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.095, 0]}>
                <cylinderGeometry args={[0.0255, 0.0255, 0.09, 14]} />
                <meshStandardMaterial color={skinColor} roughness={0.74} />
              </mesh>
              <group ref={rightElbowRef} position={[0, -0.138, 0]}>
                <mesh>
                  <sphereGeometry args={[0.0255, 14, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <mesh position={[0, -0.068, 0]}>
                  <cylinderGeometry args={[0.0255, 0.0205, 0.136, 14]} />
                  <meshStandardMaterial color={skinColor} roughness={0.74} />
                </mesh>
                <group position={[0, -0.145, 0.002]}>
                  <mesh scale={[0.92, 1.15, 0.55]}>
                    <sphereGeometry args={[0.021, 12, 12]} />
                    <meshStandardMaterial color={skinColor} roughness={0.74} />
                  </mesh>
                  {[-0.013, -0.005, 0.003, 0.011].map((fx) => (
                    <mesh key={fx} position={[fx, -0.022, 0.003]} rotation={[0.28, 0, 0]}>
                      <capsuleGeometry args={[0.0046, 0.018, 6, 8]} />
                      <meshStandardMaterial color={skinColor} roughness={0.74} />
                    </mesh>
                  ))}
                  <mesh position={[0.016, -0.004, 0.008]} rotation={[0.35, 0, -0.5]}>
                    <capsuleGeometry args={[0.0055, 0.016, 6, 8]} />
                    <meshStandardMaterial color={skinColor} roughness={0.74} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </>
  );
};

export const Hrld3DVibeStage: React.FC<Hrld3DVibeStageProps> = ({
  isPlaying,
  trackTitle,
  trackAlbum,
  trackVibe,
  trackBpm,
  readFrequencyData,
}) => {
  const [use3D] = useState(() => detectSoundGateWebGL());
  const [inView, setInView] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragYawRef = useRef({ target: -0.34, active: false });
  const lastPointerXRef = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { rootMargin: '300px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const bpm = parseBpmNumber(trackBpm);

  const fallback2D = (
    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
      <img
        src="/Typography%20Art/hrld-painter-persona.webp"
        alt="Hrld Vicada"
        className="h-64 w-auto object-contain drop-shadow-2xl"
      />
    </div>
  );

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        dragYawRef.current.active = true;
        lastPointerXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!dragYawRef.current.active) return;
        const dx = e.clientX - lastPointerXRef.current;
        lastPointerXRef.current = e.clientX;
        dragYawRef.current.target += dx * 0.012;
      }}
      onPointerUp={() => {
        dragYawRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragYawRef.current.active = false;
      }}
      onPointerLeave={() => {
        dragYawRef.current.active = false;
      }}
      className="relative flex h-[480px] sm:h-[540px] w-full flex-col justify-between select-none cursor-grab active:cursor-grabbing"
    >
      {/* Background DBC Grind Typography Art */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <img
          src="/Typography%20Art/DBC%20Grind.PNG"
          alt=""
          draggable={false}
          className="w-[92%] max-w-[560px] h-auto object-contain opacity-60 mix-blend-screen -translate-y-6 drop-shadow-[0_12px_36px_rgba(34,197,94,0.25)]"
        />
      </div>

      {/* Center 3D Audio-Reactive Hrld Vicada Canvas */}
      <div className="relative z-10 flex-1 min-h-0">
        {use3D ? (
          <SoundGate3DBoundary fallback={fallback2D}>
            <Canvas
              frameloop={inView ? 'always' : 'demand'}
              dpr={[1, 1.75]}
              camera={{ position: [0, 0.04, 2.15], fov: 38 }}
              gl={{ alpha: true, antialias: true }}
            >
              <HrldVibingRig
                isPlaying={isPlaying}
                bpm={bpm}
                reduceMotion={reduceMotion}
                dragYawRef={dragYawRef}
                readFrequencyData={readFrequencyData}
              />
            </Canvas>
          </SoundGate3DBoundary>
        ) : (
          fallback2D
        )}
      </div>

      {/* Minimal Current Played Song Readout */}
      <div className="relative z-10 pt-2 text-center">
        <p className="font-mono-tech text-[10.5px] tracking-widest text-[#FACC15]">
          {trackAlbum.toUpperCase()}
        </p>
        <p className="mt-0.5 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F4F3EF] truncate">
          {trackTitle}
        </p>
        <p className="text-xs text-white/60 truncate">{trackVibe}</p>
      </div>
    </div>
  );
};
