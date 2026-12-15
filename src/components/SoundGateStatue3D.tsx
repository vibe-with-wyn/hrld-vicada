import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface SoundGateStatue3DProps {
  meshUrl?: string;
  detailUrl?: string;
  leftTypeUrl?: string;
  rightTypeUrl?: string;
  onReady?: () => void;
  onFallback?: () => void;
}

// Pass 1 Vertex Shader (falsesaint.space sMat vertex shader with clean entrance scanline slice uCut/uCutOn)
const SMAT_VERT = /* glsl */ `
uniform float uCut;
uniform float uCutOn;

varying vec3 vN;
varying vec3 vP;
varying vec3 vObjPos;
varying float vW;
varying vec2 vUv;
varying float vFront;

void main() {
  vUv = uv;
  vObjPos = position;
  vFront = smoothstep(-0.08, 0.28, normal.z);
  vN = normalize(normalMatrix * normal);

  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.y;

  float h = fract(sin(floor(wp.y * 30.0) * 91.7) * 43758.5);
  float nr = uCutOn * smoothstep(0.36, 0.0, abs(wp.y - uCut));
  wp.x += (h - 0.5) * 0.7 * nr * nr;

  vec4 mv = viewMatrix * wp;
  vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// Pass 1 Fragment Shader (real weathered stone/marble sculpture with organic emerald moss/algae in crevices)
const SMAT_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uL;
uniform float uGain;
uniform float uFade;
uniform float uBk;
uniform float uPr;
uniform float uCut;
uniform float uCutOn;
uniform sampler2D tDetail;
uniform float uHasDetail;

varying vec3 vN;
varying vec3 vP;
varying vec3 vObjPos;
varying float vW;
varying vec2 vUv;
varying float vFront;

float sHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 43.21);
  return fract(p.x * p.y);
}

float sNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x),
    mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float sFbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * sNoise(p);
    p = p * 2.07 + 3.17;
    a *= 0.5;
  }
  return s;
}

void main() {
  float sh = fract(sin(floor(vW * 30.0) * 91.7) * 43758.5);
  if (uCutOn > 0.5 && vW > uCut + (sh - 0.5) * 0.2) discard;
  float nr = uCutOn * smoothstep(0.3, 0.0, abs(vW - uCut));

  vec3 baseN = normalize(vN);
  float cavity = 1.0;
  float detB = 0.54;

  if (uHasDetail > 0.5 && vFront > 0.005) {
    vec3 det = texture2D(tDetail, vUv).rgb;
    vec2 mn = (det.rg * 2.0 - 1.0) * 0.48 * vFront;
    baseN = normalize(baseN + vec3(mn.x, mn.y, 0.0));
    detB = mix(0.54, det.b, vFront);
    cavity = clamp(1.0 + (detB - 0.54) * 1.02, 0.36, 1.35);
  }

  // Natural 3D mineral stone grain, heavy ancient crevice moss, one water-runoff algae stream, and crustose lichen
  float stoneGrain = sNoise(vObjPos.xy * 68.0 + vObjPos.z * 28.0);
  float mossColony = sFbm(vObjPos.xy * 10.5 + vec2(vObjPos.z * 5.2, 1.7));
  float mossColonyWide = sFbm(vObjPos.xy * 6.2 + vec2(9.4, vObjPos.z * 3.1));
  float mossMicro = sNoise(vObjPos.xy * 86.0 + vObjPos.z * 42.0);

  // Protect core eyes, nose ridge & lips slightly while allowing rich ancient moss & lichen around hair, temples, neck & chest
  float centerFaceClean = smoothstep(0.065, 0.22, length((vObjPos.xy - vec2(-0.045, 0.035)) * vec2(1.15, 0.95)));
  float creviceWeight = smoothstep(0.56, 0.32, detB);
  float crownHairZone = smoothstep(0.12, 0.32, vObjPos.y);
  float chestBreakZone = smoothstep(-0.12, -0.34, vObjPos.y);
  float upwardCatch = smoothstep(0.12, 0.70, baseN.y);

  // 1) Heavy ancient velvet moss colonies
  float rawMoss =
    (creviceWeight * 0.78 + crownHairZone * 0.56 + chestBreakZone * 0.64 + upwardCatch * 0.36)
    * (0.48 + 1.12 * mossColony)
    * (0.34 + 0.66 * centerFaceClean)
    + mossColony * mossColonyWide * 0.58 * (0.28 + 0.72 * centerFaceClean);

  float mossMask = smoothstep(0.41, 0.66, rawMoss + (mossMicro - 0.5) * 0.20);
  float algaeHalo = smoothstep(0.26, 0.52, rawMoss) * (1.0 - mossMask * 0.5) * 0.44;

  // 2) ONE single rainwater-runoff algae stream down the viewer-right temple -> cheek edge -> neck -> chest
  float streamWiggle = (sFbm(vec2(vObjPos.y * 7.5, 4.1)) - 0.5) * 0.044;
  float streamCenterX = 0.088 + 0.026 * sin(vObjPos.y * 5.0 + 0.7) + streamWiggle;
  float distMain = abs(vObjPos.x - streamCenterX);
  float distFork = abs(vObjPos.x - (streamCenterX + 0.026 * smoothstep(-0.04, -0.36, vObjPos.y)));
  float streamDist = min(distMain, mix(9.0, distFork, smoothstep(-0.04, -0.18, vObjPos.y)));

  float poolWidth = 0.018 + 0.014 * smoothstep(-0.18, -0.44, vObjPos.y) + 0.010 * creviceWeight;
  float streakDetail = sNoise(vec2(vObjPos.x * 92.0, vObjPos.y * 14.0));
  float streamStart = smoothstep(0.36, 0.28, vObjPos.y) * smoothstep(-0.50, -0.42, vObjPos.y);
  float frontFaceSide = smoothstep(0.01, 0.08, vObjPos.z);

  float waterAlgae =
    smoothstep(poolWidth * (0.75 + 0.65 * streakDetail), poolWidth * 0.22, streamDist)
    * (0.55 + 0.45 * streakDetail)
    * streamStart
    * frontFaceSide;
  // Slightly damp darker wet outer mineral stain around the single water streak
  float wetMargin =
    smoothstep(poolWidth * 1.85, poolWidth * 0.45, streamDist)
    * streamStart
    * frontFaceSide
    * (1.0 - waterAlgae * 0.5) * 0.55;

  // 3) Ancient crustose stone lichen rosettes (pale sage-celadon & dusty chartreuse spots on drier limestone)
  float lichenMacro = sFbm(vObjPos.xy * 8.8 + vec2(3.7, -2.1));
  float lichenSpots = sNoise(vObjPos.xy * 34.0 + vec2(vObjPos.z * 14.0, 5.1));
  float lichenMicro = sNoise(vObjPos.xy * 120.0 + vObjPos.z * 35.0);
  float lichenCore = smoothstep(0.50, 0.68, lichenMacro) * smoothstep(0.56, 0.76, lichenSpots);
  float lichenMask =
    lichenCore
    * smoothstep(0.30, 0.58, 1.0 - mossMask * 0.85)
    * (1.0 - waterAlgae * 0.85)
    * (0.25 + 0.75 * centerFaceClean);
  float lichenRim = smoothstep(0.18, 0.52, lichenMask) * (1.0 - smoothstep(0.52, 0.88, lichenMask));

  // Slightly velvety scatter on moss, grainy crust on lichen, damp smooth stone in water algae track
  vec3 bumpDelta = vec3(
    (mossMicro - 0.5) * 0.20 * mossMask + (lichenMicro - 0.5) * 0.14 * lichenMask,
    (stoneGrain - 0.5) * 0.06 + (lichenMicro - 0.5) * 0.10 * lichenMask,
    0.0
  );
  vec3 N = normalize(baseN + bumpDelta);
  vec3 V = normalize(-vP);
  vec3 Ld = normalize(uL);

  float nl = dot(N, Ld);
  float nv = clamp(dot(N, V), 0.0, 1.0);

  float diff = pow(smoothstep(-0.08, 1.0, nl), 1.5);
  float rim = pow(1.0 - nv, 2.6) * smoothstep(-0.45, 0.35, nl);

  vec3 Hh = normalize(Ld + V);
  // Matte velvet moss & crusty lichen, crisper stone specular, damp wet glint along the water algae stream
  float roughMat = (1.0 - mossMask * 0.72) * (1.0 - lichenMask * 0.55);
  float spec = pow(max(dot(N, Hh), 0.0), 28.0) * (0.38 * roughMat + 0.42 * waterAlgae);

  float I = (diff * 0.92 + rim * 1.40 + spec) * uGain * cavity + nr * nr * 1.5;
  I += pow(1.0 - nv, 3.2) * smoothstep(0.25, -0.5, N.z) * 1.35 * uBk;

  float fill = (0.048 + 0.056 * pow(1.0 - nv, 1.5) + 0.022 * max(N.y, 0.0)) * clamp(cavity, 0.55, 1.15);

  // Material 1: Ancient weathered limestone/marble sculpture + damp water stain + single runoff algae streak
  vec3 stoneBase = vec3(0.65, 0.635, 0.595) * (0.91 + 0.16 * stoneGrain);
  stoneBase = mix(stoneBase, vec3(0.35, 0.46, 0.34), algaeHalo);
  stoneBase = mix(stoneBase, stoneBase * vec3(0.66, 0.72, 0.62), wetMargin);
  vec3 algaeTrackCol = mix(vec3(0.045, 0.22, 0.115), vec3(0.085, 0.36, 0.175), streakDetail);
  stoneBase = mix(stoneBase, algaeTrackCol, waterAlgae * 0.90);

  // Material 2: Pale sage-celadon & chalky chartreuse crustose lichen rosettes on ancient stone
  vec3 lichenCol = mix(vec3(0.52, 0.62, 0.44), vec3(0.76, 0.80, 0.64), lichenRim * 0.75 + lichenMicro * 0.35);
  stoneBase = mix(stoneBase, lichenCol, lichenMask * 0.88);

  vec3 stoneHot = mix(vec3(0.99, 0.95, 0.85), vec3(0.72, 0.84, 0.44), waterAlgae * 0.55);
  vec3 stoneCol = stoneBase * min(I, 1.0) + (stoneHot - stoneBase) * smoothstep(1.04, 2.02, I) + stoneBase * fill * 1.35;

  // Material 3: Lush dark-emerald to sunlit moss cushions
  vec3 mossBase = mix(vec3(0.048, 0.32, 0.125), vec3(0.115, 0.54, 0.195), mossMicro);
  vec3 mossHot = vec3(0.66, 0.82, 0.24);
  vec3 mossCol = mossBase * min(I, 1.0) + (mossHot - mossBase) * smoothstep(0.95, 1.86, I) + mossBase * fill;

  vec3 col = mix(stoneCol, mossCol, mossMask);

  float prm = pow(1.0 - nv, 2.4) * smoothstep(-0.15, 0.75, N.x + 0.2 * N.y) * uPr;
  vec3 rimTint = mix(vec3(0.86, 0.82, 0.72), vec3(0.74, 0.76, 0.22), clamp(mossMask + waterAlgae * 0.6, 0.0, 1.0));
  col += rimTint * prm * 0.26;

  gl_FragColor = vec4(col * uFade, 1.0);
}
`;

// Gold Laurel Wreath Vertex Shader (shares entrance scanline slice uCut/uCutOn with SMAT_VERT)
const GOLD_VERT = /* glsl */ `
uniform float uCut;
uniform float uCutOn;

varying vec3 vN;
varying vec3 vP;
varying vec3 vObjPos;
varying float vW;
varying vec2 vUv;

void main() {
  vUv = uv;
  vObjPos = position;
  vN = normalize(normalMatrix * normal);

  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.y;

  float h = fract(sin(floor(wp.y * 30.0) * 91.7) * 43758.5);
  float nr = uCutOn * smoothstep(0.36, 0.0, abs(wp.y - uCut));
  wp.x += (h - 0.5) * 0.7 * nr * nr;

  vec4 mv = viewMatrix * wp;
  vP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

// Gold Laurel Wreath Fragment Shader (museum chased bronze-gold with chiaroscuro depth, vein relief & crisp highlights)
const GOLD_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uL;
uniform float uGain;
uniform float uFade;
uniform float uBk;
uniform float uPr;
uniform float uCut;
uniform float uCutOn;

varying vec3 vN;
varying vec3 vP;
varying vec3 vObjPos;
varying float vW;
varying vec2 vUv;

float gHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 43.21);
  return fract(p.x * p.y);
}

float gNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
    mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  float sh = fract(sin(floor(vW * 30.0) * 91.7) * 43758.5);
  if (uCutOn > 0.5 && vW > uCut + (sh - 0.5) * 0.2) discard;
  float nr = uCutOn * smoothstep(0.3, 0.0, abs(vW - uCut));

  // Fine chased antique metal grain & embossed laurel leaf spine / feather veins (vUv.x >= 0 on leaves, < 0 on stem/berries)
  float isLeaf = step(0.0, vUv.x);
  float uSigned = (vUv.x * 2.0 - 1.0) * isLeaf;
  float uAcross = abs(uSigned);
  float midrib = exp(-uAcross * uAcross * 34.0) * isLeaf;
  float featherVein = sin((vUv.y * 20.0 - uAcross * 7.0) * 3.14159)
    * smoothstep(0.06, 0.32, uAcross)
    * (1.0 - smoothstep(0.76, 1.0, uAcross))
    * isLeaf;
  float leafBaseAO = mix(0.28, 0.36 + 0.64 * smoothstep(0.0, 0.46, vUv.y), isLeaf);
  float stemSpecMask = mix(0.20, 1.0, isLeaf);

  float grain = gNoise(vObjPos.xy * 135.0 + vObjPos.zz * 60.0);
  vec3 baseNormal = gl_FrontFacing ? vN : -vN;
  vec3 N = normalize(
    baseNormal +
    vec3(
      (grain - 0.5) * 0.06 + featherVein * 0.095 * sign(uSigned + 0.0001),
      (grain - 0.5) * 0.05 + featherVein * 0.05,
      0.0
    )
  );
  vec3 V = normalize(-vP);
  vec3 Ld = normalize(uL);

  float nl = dot(N, Ld);
  float nv = clamp(dot(N, V), 0.0, 1.0);
  vec3 Hh = normalize(Ld + V);
  float nh = max(dot(N, Hh), 0.0);

  // Chiaroscuro directional wrap matching the dark left vs brightly lit right marble bust
  float diff = pow(smoothstep(-0.08, 1.0, nl), 1.4);
  float fresnel = pow(1.0 - nv, 3.2);

  // Dual metallic gold specular (satin hammered bronze sheen + crisp specular edge glint)
  float specBroad = pow(nh, 18.0) * 0.62 * leafBaseAO * stemSpecMask;
  float specSharp = pow(nh, 76.0) * 1.15 * (0.65 + 0.35 * midrib) * stemSpecMask;
  float backGlow = pow(1.0 - nv, 2.8) * smoothstep(0.25, -0.55, N.z) * 0.95 * uBk * stemSpecMask;

  // Deep tarnished antique bronze in shadow -> warm 22k gold -> bright champagne gold rim
  vec3 goldCrevice = vec3(0.13, 0.075, 0.014);
  vec3 goldBronze = vec3(0.42, 0.25, 0.045);
  vec3 goldMid = vec3(0.90, 0.65, 0.16) * (0.94 + 0.12 * grain + 0.14 * midrib);
  vec3 goldSpec = vec3(1.0, 0.93, 0.58);

  float fillBounce = (0.065 + 0.045 * max(N.y, 0.0) + 0.10 * fresnel) * leafBaseAO;
  float lightMix = clamp((diff * 0.92 + fresnel * 0.35 * smoothstep(-0.25, 0.45, nl)) * uGain * leafBaseAO, 0.0, 1.0);

  vec3 col = goldBronze * fillBounce + mix(goldCrevice, goldMid, lightMix) * (0.70 + 0.30 * leafBaseAO);
  col += goldSpec * (specBroad + specSharp) * uGain * smoothstep(-0.18, 0.25, nl);
  col += vec3(0.94, 0.76, 0.24) * backGlow * leafBaseAO;
  col += vec3(1.0, 0.88, 0.42) * nr * nr * 1.2;

  float prm = pow(1.0 - nv, 2.4) * smoothstep(-0.15, 0.75, N.x + 0.2 * N.y) * uPr;
  col += vec3(0.94, 0.86, 0.36) * prm * 0.26 * leafBaseAO;

  gl_FragColor = vec4(col * uFade, 1.0);
}
`;

// Pass 2 Vertex Shader
const PMAT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Pass 2 Fragment Shader (falsesaint.space pMat: 48-tap streaks, FBM smoke, spotlight beams,
// huge split Blackletter typography, pointer halftone matrix, and crisp multi-cluster pixel glitches)
const buildPMatFrag = (taps: number) => /* glsl */ `
#define TAPS ${taps}
precision highp float;

uniform sampler2D tS;
uniform sampler2D tT;
uniform vec2 res;
uniform float uT;
uniform float uAmp;
uniform float uLvl;
uniform float uShift;
uniform float uTextA;
uniform float uZone;
uniform float uGr;
uniform float uIn;
uniform float uHaze;
uniform float uBackI;
uniform float uGl;
uniform float uGlitchBurst;
uniform float uCutY;
uniform float uCutI;
uniform float uCs;
uniform float uTrK;
uniform float uCx;
uniform float uZ2;
uniform float uSd;
uniform float uHt;
uniform float uRt;
uniform vec3 uFc;
uniform vec2 uLight;
uniform vec2 uBack;
uniform vec3 uTr[10];
uniform float uTn[10];

varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = p * 2.03 + 7.1;
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 uv = vUv;
  float asp = max(0.4, res.x / max(1.0, res.y));

  // Protect core face oval (eyes, nose, mustache, lips, chin) during glitch tears
  vec2 fqCore = (uv - vec2(uCx, uZ2 - uFc.x)) * vec2(asp, 1.0) / max(uFc.yz, vec2(0.04));
  float faceSafe = smoothstep(0.85, 1.35, length(fqCore));

  // Subtle horizontal glitch slice on outer hair/shoulders/crown (keeps face clean)
  float tearTick = floor(uT * 14.0);
  float tearBand = floor(gl_FragCoord.y / max(5.0, uCs * 2.4));
  float tearHash = hash(vec2(tearBand, tearTick));
  float tearActive = step(0.86, tearHash) * uGlitchBurst * faceSafe;
  float tearDx = (hash(vec2(tearBand + 19.1, tearTick)) - 0.5) * 0.028 / asp * tearActive;

  vec2 sUv = clamp(vec2(uv.x + tearDx, uv.y), 0.0, 1.0);
  vec4 s = texture2D(tS, sUv);
  if (tearActive > 0.01) {
    float rSplit = texture2D(tS, clamp(vec2(sUv.x + 0.006 / asp * uGlitchBurst, sUv.y), 0.0, 1.0)).r;
    s.r = max(s.r, rSplit * 1.15);
  }

  // 1. 48-Tap Fiber-Gated Horizontal Directional Motion-Streaks (falsesaint.space tr)
  float ez = (uv.y - uZone) / 0.24;
  float env = exp(-ez * ez);
  float fib = 0.55 + 0.45 * noise(vec2(uv.y * res.y * 0.11, 3.0)) * (0.6 + 0.4 * noise(vec2(uv.y * res.y * 0.023, 9.0))) * 1.6;
  float len = (uAmp + uGlitchBurst * 0.25) * (0.06 + 0.94 * env) * fib * 0.36 / asp;

  float jit = hash(gl_FragCoord.xy * 0.71 + 3.3);
  vec3 tr = vec3(0.0);
  float ws = 0.0;

  if (len * asp > 0.002) {
    for (int k = 0; k < TAPS; k++) {
      float f = (float(k) + jit) / float(TAPS);
      float w = exp(-f * 3.2);
      vec4 q = texture2D(tS, clamp(vec2(uv.x + uSd * len * f, uv.y), 0.0, 1.0));
      float qLum = max(q.g, q.r * 0.95);
      tr += q.rgb * smoothstep(0.36, 0.88, qLum) * w;
      ws += w;
    }
  }

  tr = tr / max(ws, 0.001) * 1.7 * smoothstep(0.0, 0.01, len * asp) * mix(1.0, 0.12 + 0.88 * smoothstep(0.7, 1.35, length(fqCore)), smoothstep(0.3, 0.9, s.a));

  // 2. 4-Octave FBM Haze & 3-Layer Skewed Smoke
  vec3 emFog = vec3(0.055, 0.52, 0.24);
  vec3 goldFog = vec3(0.98, 0.78, 0.18);

  vec2 dl = (uv - uLight) * vec2(asp, 1.0);
  float d = length(dl);
  float glow = exp(-d * 3.0 / sqrt(min(asp, 1.0)));
  float n = fbm(vec2(uv.x * asp * 1.2, uv.y * 1.7) + vec2(uT * 0.018, -uT * 0.011));

  vec3 haze = emFog * (glow * (0.14 + 0.5 * n) + 0.012 * n) * (0.9 + 0.35 * uLvl) * uHaze;
  vec3 col = haze;

  vec2 sq = (uv - uBack) * vec2(asp, 1.0);
  vec2 sr = vec2(sq.x * 0.82 + sq.y * 0.57, -sq.x * 0.57 + sq.y * 0.82);
  float s1 = noise(vec2(sr.y * 2.4 + 1.3, sr.x * 0.22 - uT * 0.02));
  float s2 = noise(vec2(sr.y * 5.6 + 7.0, sr.x * 0.3 + uT * 0.03));
  float s3 = noise(vec2(sr.y * 1.1 + 3.0, sr.x * 0.12 + uT * 0.012));
  float sm = (pow(s1, 3.0) * 1.5 + pow(s2, 3.6) * 0.9 + pow(s3, 2.6) * 0.45) * exp(-dot(sq, sq) * 2.6);
  col += mix(emFog, goldFog, clamp(s2 * 1.1 - 0.25, 0.0, 1.0) * 0.65) * sm * uBackI * (0.45 + 0.65 * uLvl);

  // 3. Top-Right Volumetric Spotlight Beams (uRt)
  if (uRt > 0.0) {
    vec2 sp0 = vec2(1.05, 1.12);
    vec2 db = (uv - sp0) * vec2(asp, 1.0);
    float rb = length(db);
    vec2 dr = (uBack + vec2(0.02, 0.1) - sp0) * vec2(asp, 1.0);
    float da = atan(db.x, db.y) - atan(dr.x, dr.y) + 0.06 * sin(uT * 0.24);
    float bm = exp(-da * da / 0.03) + 0.5 * exp(-(da - 0.34) * (da - 0.34) / 0.012) + 0.38 * exp(-(da + 0.3) * (da + 0.3) / 0.009);
    bm *= 0.8 + 0.4 * noise(vec2(da * 3.0, uT * 0.05));
    float fl = exp(-rb * 1.25) * smoothstep(0.02, 0.3, rb);
    float lk = smoothstep(0.2, 0.62, uv.x);
    col += mix(emFog, goldFog, 0.22) * bm * fl * 0.72 * (0.55 + 0.5 * uLvl) * (0.8 + 0.4 * n) * lk * uRt;
  }

  // 4. Split Blackletter Gothic Typography (tT) + Autonomous & Pointer Scanline Glitch Shear
  float dir = uv.x < 0.5 ? 1.0 : -1.0;
  vec2 tu = vec2(uv.x - dir * uShift, uv.y);
  float inb = step(0.0, tu.x) * step(tu.x, 1.0) * step(0.0, tu.y) * step(tu.y, 1.0) * uTextA;

  float tw0 = 0.0;
  if (uHt > 0.0) {
    for (int i = 0; i < 10; i++) {
      vec2 td0 = (uv - uTr[i].xy) * vec2(asp, 1.0);
      tw0 += uTr[i].z * exp(-dot(td0, td0) * uTrK);
    }
    tw0 = min(tw0 * 1.25, 1.0) * uHt;
  }

  float sl0 = floor(gl_FragCoord.y / (uCs * 2.4));
  float autoTextGlitch = uGlitchBurst * step(0.68, hash(vec2(sl0 * 1.3, tearTick))) * uGl;
  float twCombined = clamp(tw0 + autoTextGlitch * 0.95, 0.0, 1.0);

  float so1 = noise(vec2(sl0 * 0.83, uT * 0.85)) - 0.5;
  float so0 = sign(so1) * smoothstep(0.04, 0.20, abs(so1));
  float tw1 = twCombined * sqrt(twCombined);
  tu.x += tw1 * so0 * 0.0085 / asp;

  vec4 texT = texture2D(tT, clamp(tu, 0.0, 1.0));
  float ta = texT.a * inb;
  float tgGold = texture2D(tT, clamp(tu + vec2(tw1 * abs(so0) * 0.0085 / asp, 0.0), 0.0, 1.0)).a * inb;
  float tgEm = texture2D(tT, clamp(tu - vec2(tw1 * abs(so0) * 0.0075 / asp, 0.0), 0.0, 1.0)).a * inb;

  col = mix(col, texT.rgb, ta);
  col += goldFog * max(tgGold - ta, 0.0) * twCombined * 0.78;
  col += vec3(0.08, 0.82, 0.36) * max(tgEm - ta, 0.0) * twCombined * 0.65;

  // 5. Pointer-Trail Halftone Cross / Dot Matrix in Background (uHt)
  float wS = 0.0;
  vec2 gq0 = abs(floor(fract(gl_FragCoord.xy / uCs) * 4.0) - 1.0);
  float dt0 = step(gq0.x, 0.5) * step(gq0.y, 0.5);

  if (uHt > 0.0) {
    vec2 ci = floor(gl_FragCoord.xy / uCs);
    vec2 cu = (ci + 0.5) * uCs / res;
    float w = 0.0;
    float wB = 0.0;
    float wC = 0.0;
    vec2 c8 = (floor(gl_FragCoord.xy / (uCs * 2.0)) + 0.5) * uCs * 2.0;
    vec2 cu8 = c8 / res;
    for (int i = 0; i < 10; i++) {
      vec2 td = (cu - uTr[i].xy) * vec2(asp, 1.0);
      float tm = uTr[i].z;
      w += tm * exp(-dot(td, td) * uTrK * 0.3);
      float tb = tm * (1.0 - smoothstep(0.03, 0.15, uTn[i]));
      wB += tb * exp(-dot(td, td) * uTrK * 0.54);
      vec2 t8 = (cu8 - uTr[i].xy) * vec2(asp, 1.0);
      wC += tb * exp(-dot(t8, t8) * uTrK * 0.54);
    }
    w = min(w, 1.0) * (1.0 - ta) * uHt;
    wS = w;
    wB = min(wB, 1.0) * (1.0 - smoothstep(0.0, 0.9, texture2D(tS, clamp(cu, 0.0, 1.0)).a));
    wC = min(wC, 1.0) * (1.0 - smoothstep(0.0, 0.9, texture2D(tS, clamp(cu8, 0.0, 1.0)).a));

    if (max(wB, wC) > 0.16) {
      float big = step(0.3, wC);
      float m = mix(wB, wC, big);
      float hc = uCs * mix(0.5, 1.0, big);
      vec2 f = gl_FragCoord.xy - mix(cu * res, c8, big);
      float L = clamp(max(col.r, max(col.g, col.b)), 0.13, 0.2);
      float l = clamp(pow(L * 1.2, 0.72), 0.0, 1.0) * mix(0.36, 1.0, smoothstep(0.16, 1.0, m));
      float aa = 0.5;
      float rd = hc * 0.52 * smoothstep(0.015, 0.24, l) * (1.0 - 0.6 * smoothstep(0.24, 0.46, l));
      float al = hc * mix(0.45, 0.95, smoothstep(0.22, 0.5, l));
      float th = hc * mix(mix(0.2, 0.3, smoothstep(0.22, 0.6, l)), 0.95, smoothstep(0.66, 1.0, l));
      float e3 = smoothstep(0.16, 0.46, m);
      float e4 = mix(0.35, 1.0, e3);
      rd *= e4;
      al *= e4;
      th *= e4;
      vec2 g = abs(f);
      float dot_ = 1.0 - smoothstep(rd - aa, rd + aa, length(f));
      float cr = max(
        (1.0 - smoothstep(al - aa, al + aa, g.x)) * (1.0 - smoothstep(th - aa, th + aa, g.y)),
        (1.0 - smoothstep(al - aa, al + aa, g.y)) * (1.0 - smoothstep(th - aa, th + aa, g.x))
      ) * step(0.22, l);
      float pm0 = max(dot_, cr) * e3 * e3 * uHt;
      col += mix(emFog, goldFog, 0.4) * pm0 * (0.16 + 0.3 * m) * (1.0 - ta);
    }
  }

  // 6. Composite 3D Sculpture RenderTarget (tS) + Directional Streaks (tr)
  vec3 sc = s.rgb;
  col = col * (1.0 - s.a) + sc;
  col += haze * 0.06 * s.a;
  col = max(col, tr) + tr * 0.25;

  if (wS > 0.004) {
    float lm = max(s.r, max(s.g, s.b));
    col += (s.rgb * 0.85 + vec3(0.03, 0.22, 0.09)) * dt0 * wS * (0.7 + 1.8 * lm) * s.a;
  }

  // Crisp entrance scanline laser flash (only during uCutI materialization)
  if (uCutI > 0.0) {
    float cy = abs(uv.y - uCutY);
    float cx = abs(uv.x - uBack.x) * asp;
    col += (emFog * exp(-cy * 26.0) * 0.55 + goldFog * exp(-cy * 170.0) * 1.45) * exp(-cx * cx * 14.0) * 0.65 * uCutI * (0.6 + 0.4 * n);
  }

  // 7. Rich Multi-Cluster Digital Pixel-Glitch Blocks (crown, wavy hair, ears, ponytail, shoulders & void squares; face fully protected!)
  if (uGl > 0.0) {
    float px = max(2.0, floor(uCs / 3.2));
    vec2 fc0 = vec2(uCx, uZ2);
    vec2 frr = max(uFc.yz * res.y, vec2(44.0));
    float fpm = step(1.0, length((uv - fc0) * res / (frr * 1.15)));

    for (int k = 0; k < 7; k++) {
      bool isFast = k >= 4;
      float rate = isFast ? 9.5 : 2.6;
      float sd = floor(uT * rate + float(k) * 0.41) + float(k) * 23.7;

      float spreadX = isFast ? 0.78 : 0.54;
      vec2 c = vec2(
        uCx + (hash(vec2(sd, 1.0)) - 0.5) * spreadX / max(min(asp, 1.25), 0.65) * 1.45,
        0.16 + hash(vec2(sd, 2.0)) * 0.70
      );
      c = (floor(c * res / (2.0 * px)) + 0.5) * 2.0 * px / res;

      vec2 hs = vec2(
        px * (5.0 + floor(hash(vec2(sd, 3.0)) * (isFast ? 14.0 : 9.0))),
        px * (3.0 + floor(hash(vec2(sd, 4.0)) * (isFast ? 5.0 : 6.0)))
      );
      float q1 = px * (3.0 + 2.0 * floor(hash(vec2(sd, 7.0)) * 3.0));
      float q2 = px * (3.0 + floor(hash(vec2(sd, 11.0)) * 3.0));

      float fo = step(1.0, length((c - fc0) * res / (frr * 1.32 + hs + 2.0 * q1)));

      vec2 pp = (uv - c) * res;
      float ia = step(abs(pp.x), hs.x) * step(abs(pp.y), hs.y);

      vec2 o1 = vec2(
        (hs.x + q1 + 2.0 * px) * (hash(vec2(sd, 8.0)) < 0.5 ? -1.0 : 1.0),
        (floor(hash(vec2(sd, 9.0)) * 3.0) - 1.0) * (hs.y + q1)
      );
      float s1b = step(abs(pp.x - o1.x), q1) * step(abs(pp.y - o1.y), q1);

      vec2 o2 = vec2(
        (hash(vec2(sd, 12.0)) - 0.5) * 1.8 * hs.x,
        (hash(vec2(sd, 13.0)) < 0.5 ? -1.0 : 1.0) * (hs.y + q2 * 0.5)
      );
      float s2b = step(0.32, hash(vec2(sd, 10.0))) * step(abs(pp.x - o2.x), q2) * step(abs(pp.y - o2.y), q2);

      vec2 o3 = vec2(
        (hash(vec2(sd, 15.0)) - 0.5) * 3.2 * hs.x,
        (hash(vec2(sd, 16.0)) - 0.5) * 3.2 * hs.y
      );
      float q3 = px * 3.5;
      float s3b = step(0.45, hash(vec2(sd, 17.0))) * step(abs(pp.x - o3.x), q3) * step(abs(pp.y - o3.y), q3);

      float thresh = isFast ? mix(0.68, 0.18, uGlitchBurst) : mix(0.36, 0.12, uGlitchBurst);
      vec4 centerSample = texture2D(tS, clamp(c, 0.0, 1.0));
      float nearStatueOrVoidTag = max(step(0.03, s.a + centerSample.a + ta), step(0.76, hash(vec2(sd, 18.0))));
      float on = step(thresh, hash(vec2(sd, 5.0))) * fo * fpm * nearStatueOrVoidTag * uGl;

      vec4 s2c = texture2D(tS, clamp(uv + vec2(0.032 * (hash(vec2(sd, 6.0)) - 0.5), 0.0), 0.0, 1.0));

      vec2 subCell = floor(gl_FragCoord.xy / (px * 3.5));
      float cellHash = hash(subCell + sd);
      vec3 emeraldBlock = vec3(0.09, 0.74, 0.34);
      vec3 darkEmBlock = vec3(0.035, 0.28, 0.13);
      vec3 goldBlock = vec3(0.98, 0.80, 0.15);

      vec3 primaryCol = mix(
        mix(darkEmBlock, emeraldBlock, step(0.38, cellHash)),
        goldBlock,
        step(0.76, cellHash)
      );

      col = mix(col, primaryCol * (0.55 + max(s2c.g, s2c.r) * 1.15), on * max(ia * 0.88, s1b));
      col = mix(col, emeraldBlock * 0.95, on * s3b);
      col = mix(col, vec3(0.97, 0.96, 0.94), on * s2b);
    }
  }

  // 8. Vignette + Entrance Fade + Dynamic Film Grain
  vec2 vq = (uv - 0.5) * vec2(min(asp, 1.4), 0.72);
  col *= 1.0 - 0.38 * smoothstep(0.35, 0.95, length(vq));
  col *= uIn;

  float gr = hash(gl_FragCoord.xy + uGr) - 0.5;
  col += gr * (0.032 + 0.048 * max(col.r, col.g));

  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

const TAU = Math.PI * 2;

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash1(n: number): number {
  return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
}

function decodeBustBinary(buffer: ArrayBuffer): THREE.BufferGeometry {
  const header = new Uint32Array(buffer, 0, 3);
  const vertexCount = header[0];
  const indexCount = header[1];
  const flags = header[2];

  const bbox = new Float32Array(buffer, 12, 6);
  const minX = bbox[0];
  const minY = bbox[1];
  const minZ = bbox[2];
  const spanX = bbox[3] - minX;
  const spanY = bbox[4] - minY;
  const spanZ = bbox[5] - minZ;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  const inv32767 = 1.0 / 32767.0;
  const inv65535 = 1.0 / 65535.0;
  const inv127 = 1.0 / 127.0;

  let idxOffset = 0;

  if ((flags & 2) === 2) {
    // Compact flags=2 layout: 52-byte header (bbox + float32[4] UV projection), Int16 pos, Int8 normals, aligned Uint16 indices
    const uvProj = new Float32Array(buffer, 36, 4);
    const uvScaleX = uvProj[0];
    const uvScaleY = uvProj[1];
    const uvOffsetX = uvProj[2];
    const uvOffsetY = uvProj[3];

    const posOffset = 52;
    const normOffset = posOffset + vertexCount * 6;
    idxOffset = Math.ceil((normOffset + vertexCount * 3) / 2) * 2;

    const posQ = new Int16Array(buffer, posOffset, vertexCount * 3);
    const normQ = new Int8Array(buffer, normOffset, vertexCount * 3);

    for (let i = 0; i < vertexCount; i++) {
      const k = i * 3;
      const px = (posQ[k] * inv32767 * 0.5 + 0.5) * spanX + minX;
      const py = (posQ[k + 1] * inv32767 * 0.5 + 0.5) * spanY + minY;
      const pz = (posQ[k + 2] * inv32767 * 0.5 + 0.5) * spanZ + minZ;
      positions[k] = px;
      positions[k + 1] = py;
      positions[k + 2] = pz;

      normals[k] = normQ[k] * inv127;
      normals[k + 1] = normQ[k + 1] * inv127;
      normals[k + 2] = normQ[k + 2] * inv127;

      const uIdx = i * 2;
      uvs[uIdx] = px * uvScaleX + uvOffsetX;
      uvs[uIdx + 1] = py * uvScaleY + uvOffsetY;
    }
  } else {
    const hasUv = (flags & 1) === 1;
    const posOffset = 36;
    const normOffset = posOffset + vertexCount * 6;
    const uvOffset = normOffset + vertexCount * 6;
    idxOffset = hasUv ? uvOffset + vertexCount * 4 : uvOffset;

    const posQ = new Int16Array(buffer, posOffset, vertexCount * 3);
    const normQ = new Int16Array(buffer, normOffset, vertexCount * 3);
    const uvQ = hasUv ? new Uint16Array(buffer, uvOffset, vertexCount * 2) : null;

    for (let i = 0; i < vertexCount; i++) {
      const k = i * 3;
      positions[k] = (posQ[k] * inv32767 * 0.5 + 0.5) * spanX + minX;
      positions[k + 1] = (posQ[k + 1] * inv32767 * 0.5 + 0.5) * spanY + minY;
      positions[k + 2] = (posQ[k + 2] * inv32767 * 0.5 + 0.5) * spanZ + minZ;

      normals[k] = normQ[k] * inv32767;
      normals[k + 1] = normQ[k + 1] * inv32767;
      normals[k + 2] = normQ[k + 2] * inv32767;

      const uIdx = i * 2;
      if (uvQ) {
        uvs[uIdx] = uvQ[uIdx] * inv65535;
        uvs[uIdx + 1] = uvQ[uIdx + 1] * inv65535;
      } else {
        uvs[uIdx] = (positions[k] - minX) / Math.max(spanX, 1e-5);
        uvs[uIdx + 1] = (positions[k + 1] - minY) / Math.max(spanY, 1e-5);
      }
    }
  }

  const idxQ = new Uint16Array(buffer, idxOffset, indexCount);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idxQ), 1));
  geo.computeBoundingSphere();
  return geo;
}

function buildGoldLaurelGeometry(bustGeometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const posAttr = bustGeometry.getAttribute('position');
  const rawPos = posAttr.array as Float32Array;
  const vertCount = posAttr.count;

  // Center open-front wreath gap directly between HRLD's brow/nose red reference lines (faceYaw = -0.430 rad)
  const headCx = -0.068;
  const headCz = 0.035;
  const faceYaw = -0.430;

  // Build smoothed 2D head-surface radius grid (theta x y) so stems and leaves hug the real curved skull flush
  const yBins = 16;
  const tBins = 72;
  const yMin = 0.10;
  const yMax = 0.34;
  const radiusGrid = new Float32Array(yBins * tBins);

  const wrapPi = (a: number): number => {
    let r = (a + Math.PI) % TAU;
    if (r < 0) r += TAU;
    return r - Math.PI;
  };

  for (let iy = 0; iy < yBins; iy++) {
    const yT = yMin + (iy / (yBins - 1)) * (yMax - yMin);
    for (let it = 0; it < tBins; it++) {
      const th = -Math.PI + (it / tBins) * TAU;
      const hits: number[] = [];
      for (let i = 0; i < vertCount; i++) {
        const k = i * 3;
        const py = rawPos[k + 1];
        if (Math.abs(py - yT) > 0.026) continue;
        const rx = rawPos[k] - headCx;
        const rz = rawPos[k + 2] - headCz;
        const rXZ = Math.hypot(rx, rz);
        if (rXZ < 0.15) continue;
        const vAngle = wrapPi(Math.atan2(rx, rz) - faceYaw - th);
        if (Math.abs(vAngle) < 0.11) {
          hits.push(rXZ);
        }
      }
      if (hits.length === 0) {
        radiusGrid[iy * tBins + it] = 0.26;
      } else {
        hits.sort((a, b) => a - b);
        radiusGrid[iy * tBins + it] = hits[Math.floor(hits.length * 0.65)];
      }
    }
  }

  // Two gentle smoothing passes over the surface lookup so leaf paths flow organically without scanline jitter
  let srcGrid = radiusGrid;
  for (let pass = 0; pass < 2; pass++) {
    const dstGrid = new Float32Array(srcGrid.length);
    for (let iy = 0; iy < yBins; iy++) {
      const ym = Math.max(0, iy - 1);
      const yp = Math.min(yBins - 1, iy + 1);
      for (let it = 0; it < tBins; it++) {
        const tm = (it - 1 + tBins) % tBins;
        const tp = (it + 1) % tBins;
        dstGrid[iy * tBins + it] =
          0.44 * srcGrid[iy * tBins + it] +
          0.16 * (srcGrid[iy * tBins + tm] + srcGrid[iy * tBins + tp]) +
          0.12 * (srcGrid[ym * tBins + it] + srcGrid[yp * tBins + it]);
      }
    }
    srcGrid = dstGrid;
  }

  const sampleSmoothRadius = (thetaSigned: number, yTarget: number): number => {
    const fy = THREE.MathUtils.clamp(((yTarget - yMin) / (yMax - yMin)) * (yBins - 1), 0, yBins - 1.001);
    const y0 = Math.floor(fy);
    const wy = fy - y0;

    const uTh = ((wrapPi(thetaSigned) + Math.PI) / TAU) * tBins;
    const t0 = Math.floor(uTh) % tBins;
    const t1 = (t0 + 1) % tBins;
    const wt = uTh - Math.floor(uTh);

    const r00 = srcGrid[y0 * tBins + t0];
    const r01 = srcGrid[y0 * tBins + t1];
    const r10 = srcGrid[(y0 + 1) * tBins + t0];
    const r11 = srcGrid[(y0 + 1) * tBins + t1];
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(r00, r01, wt), THREE.MathUtils.lerp(r10, r11, wt), wy);
  };

  const sampleHeadSurface = (
    thetaSigned: number,
    yTarget: number,
    radialOffset: number
  ): { pos: THREE.Vector3; outDir: THREE.Vector3 } => {
    const r = sampleSmoothRadius(thetaSigned, yTarget) + radialOffset;
    const dirAngle = thetaSigned + faceYaw;
    const dx = Math.sin(dirAngle);
    const dz = Math.cos(dirAngle);
    const pos = new THREE.Vector3(headCx + dx * r, yTarget, headCz + dz * r);
    const outDir = new THREE.Vector3(dx, 0.22 * (yTarget - 0.16), dz).normalize();
    return { pos, outDir };
  };

  // Classic curved forehead-hairline arch with subtle clockwise roll balancing both temples cleanly above brows
  const wreathHeightAt = (thetaSigned: number): number => {
    const frontFactor = 0.5 * (1.0 + Math.cos(thetaSigned));
    const templeRoll = -0.010 * Math.sin(thetaSigned);
    return 0.172 + 0.074 * frontFactor + templeRoll;
  };

  const verts: number[] = [];
  const norms: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushVertex = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number): number => {
    const idx = verts.length / 3;
    verts.push(p.x, p.y, p.z);
    norms.push(n.x, n.y, n.z);
    uvs.push(u, v);
    return idx;
  };

  const addTube = (points: THREE.Vector3[], radii: number[], radialSegs: number) => {
    const rings: number[][] = [];
    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i < points.length; i++) {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      tangents.push(new THREE.Vector3().subVectors(next, prev).normalize());
    }

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const tan = tangents[i];
      const out = new THREE.Vector3(p.x - headCx, 0.22 * (p.y - 0.16), p.z - headCz).normalize();
      const side = new THREE.Vector3().crossVectors(tan, out).normalize();
      const upDir = new THREE.Vector3().crossVectors(side, tan).normalize();
      // Gentle chased cord rib along the golden branch
      const ribMod = 1.0 + 0.10 * Math.sin(i * 1.45);
      const rad = radii[i] * ribMod;
      const ring: number[] = [];

      for (let j = 0; j <= radialSegs; j++) {
        const ang = (j / radialSegs) * TAU;
        const nVec = new THREE.Vector3()
          .addScaledVector(upDir, Math.cos(ang))
          .addScaledVector(side, Math.sin(ang))
          .normalize();
        const pos = new THREE.Vector3().copy(p).addScaledVector(nVec, rad);
        ring.push(pushVertex(pos, nVec, -1.0, i / Math.max(1, points.length - 1)));
      }
      rings.push(ring);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = rings[i][j];
        const b = rings[i + 1][j];
        const c = rings[i + 1][j + 1];
        const d = rings[i][j + 1];
        indices.push(a, b, d, b, c, d);
      }
    }
  };

  // Surface-projected sculpted Roman bay leaf: bends along the real head contour with 3D V-fold midrib
  const addCurvedLaurelLeaf = (
    thetaStart: number,
    yStart: number,
    dThetaForward: number,
    dYClimb: number,
    lengthScale: number,
    widthArc: number,
    baseOffset: number,
    liftOffset: number
  ) => {
    const segV = 7;
    const segU = 4;
    const gridPts: THREE.Vector3[][] = [];

    const pathLen = Math.hypot(dThetaForward * 0.265, dYClimb) || 0.05;
    const dirTh = (dThetaForward * 0.265) / pathLen;
    const dirY = dYClimb / pathLen;
    // Perpendicular direction across leaf width in (theta*R, y) head surface coordinates
    const perpTh = -dirY;
    const perpY = dirTh;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const profile = Math.sin(Math.PI * Math.pow(Math.max(v, 0.002), 0.70)) * (1.0 - 0.14 * v);
      // Graceful botanical S-curve along leaf spine
      const curveShift = Math.sin(v * Math.PI) * 0.0038 * (dYClimb >= 0 ? 1 : -1);
      const row: THREE.Vector3[] = [];

      for (let iu = 0; iu <= segU; iu++) {
        const u = (iu / segU) * 2.0 - 1.0; // -1..1
        const spineArc = v * pathLen * lengthScale;
        const halfW = 0.5 * widthArc * profile * u;

        const thetaSample = thetaStart + (dirTh * spineArc + perpTh * (halfW + curveShift)) / 0.265;
        const ySample = yStart + dirY * spineArc + perpY * (halfW + curveShift);

        // Crisp 3D V-folded central midrib + delicate edge curl + slight shingle lift over underlying leaves
        const midribRidge = (1.0 - Math.abs(u)) * 0.0038 * profile;
        const edgeBevel = u * u * 0.0014 * profile;
        const shingleArch = Math.sin(v * Math.PI * 0.9) * liftOffset;
        const surfaceOffset = baseOffset + shingleArch + midribRidge + edgeBevel;

        row.push(sampleHeadSurface(thetaSample, ySample, surfaceOffset).pos);
      }
      gridPts.push(row);
    }

    const baseVertexStart = verts.length / 3;
    const tmpU = new THREE.Vector3();
    const tmpV = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const outwardRef = sampleHeadSurface(thetaStart, yStart, baseOffset).outDir;

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u01 = iu / segU;
        const pL = gridPts[iv][Math.max(0, iu - 1)];
        const pR = gridPts[iv][Math.min(segU, iu + 1)];
        const pD = gridPts[Math.max(0, iv - 1)][iu];
        const pU = gridPts[Math.min(segV, iv + 1)][iu];
        tmpU.subVectors(pR, pL);
        tmpV.subVectors(pU, pD);
        nrm.crossVectors(tmpU, tmpV);
        if (nrm.lengthSq() < 1e-10) {
          nrm.copy(outwardRef);
        } else {
          nrm.normalize();
          if (nrm.dot(outwardRef) < 0) nrm.negate();
        }
        pushVertex(gridPts[iv][iu], nrm, u01, v);
      }
    }

    // Orient triangle winding so front faces consistently outward toward outwardRef
    const pC0 = gridPts[Math.floor(segV * 0.5)][Math.floor(segU * 0.5)];
    const pCv = gridPts[Math.min(segV, Math.floor(segV * 0.5) + 1)][Math.floor(segU * 0.5)];
    const pCu = gridPts[Math.floor(segV * 0.5)][Math.min(segU, Math.floor(segU * 0.5) + 1)];
    tmpV.subVectors(pCv, pC0);
    tmpU.subVectors(pCu, pC0);
    const flipWinding = nrm.crossVectors(tmpV, tmpU).dot(outwardRef) < 0;

    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVertexStart + iv * stride + iu;
        const b = baseVertexStart + (iv + 1) * stride + iu;
        const c = baseVertexStart + (iv + 1) * stride + (iu + 1);
        const d = baseVertexStart + iv * stride + (iu + 1);
        if (flipWinding) {
          indices.push(a, d, b, b, d, c);
        } else {
          indices.push(a, b, d, b, c, d);
        }
      }
    }
  };

  const addBerry = (center: THREE.Vector3, radius: number) => {
    const lat = 5;
    const lon = 8;
    const startIdx = verts.length / 3;
    for (let i = 0; i <= lat; i++) {
      const phi = (i / lat) * Math.PI;
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      for (let j = 0; j <= lon; j++) {
        const th = (j / lon) * TAU;
        const nVec = new THREE.Vector3(sp * Math.cos(th), cp, sp * Math.sin(th));
        const pos = new THREE.Vector3().copy(center).addScaledVector(nVec, radius);
        pushVertex(pos, nVec, -1.0, i / lat);
      }
    }
    const stride = lon + 1;
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const a = startIdx + i * stride + j;
        const b = startIdx + (i + 1) * stride + j;
        const c = startIdx + (i + 1) * stride + (j + 1);
        const d = startIdx + i * stride + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
  };

  // Build mirrored left (-1) and right (+1) golden laurel branches hugging HRLD's forehead hairline
  for (const sideSign of [-1, 1] as const) {
    const stemSamples = 32;
    const stemPts: THREE.Vector3[] = [];
    const stemRadii: number[] = [];

    for (let i = 0; i <= stemSamples; i++) {
      const t = i / stemSamples; // 0 = rear nape knot, 1 = front hairline crown
      const absTheta = THREE.MathUtils.lerp(2.92, 0.43, t);
      const thSigned = sideSign * absTheta;
      const yStem = wreathHeightAt(thSigned);
      stemPts.push(sampleHeadSurface(thSigned, yStem, 0.0014).pos);
      stemRadii.push(THREE.MathUtils.lerp(0.0046, 0.0018, Math.pow(t, 0.88)));
    }

    addTube(stemPts, stemRadii, 7);

    // 12 bold, overlapping triple-leaf laurel clusters framing temples & forehead up to exact red-line gap
    const clusterCount = 12;
    for (let c = 0; c < clusterCount; c++) {
      const uT = 0.07 + (c / (clusterCount - 1)) * 0.90;
      const absTheta = THREE.MathUtils.lerp(2.92, 0.49, uT);
      const thNode = sideSign * absTheta;
      const yNode = wreathHeightAt(thNode);

      // Branch moves toward theta=0: dThetaForward has sign -sideSign
      const fwdSign = -sideSign;
      const sizeEnv = 0.86 + 0.20 * Math.sin(uT * Math.PI);
      const leafLenScale = 1.46 * sizeEnv;
      const leafWid = 0.044 * sizeEnv;

      // 1) Lower hairline-hugging leaf (frames brow & temple border boldly)
      addCurvedLaurelLeaf(
        thNode - fwdSign * 0.014,
        yNode - 0.002,
        fwdSign * 0.20,
        -0.024,
        leafLenScale,
        leafWid * 0.94,
        0.0018,
        0.0044
      );

      // 2) Upper crown-sweeping leaf (large royal silhouette sweeping into the hair)
      addCurvedLaurelLeaf(
        thNode - fwdSign * 0.010,
        yNode + 0.0025,
        fwdSign * 0.175,
        0.056,
        leafLenScale * 1.05,
        leafWid * 1.05,
        0.0028,
        0.0068
      );

      // 3) Center spine leaf layered in front along temple & forehead arc
      if (c >= 3) {
        addCurvedLaurelLeaf(
          thNode + fwdSign * 0.010,
          yNode + 0.003,
          fwdSign * 0.20,
          0.016,
          leafLenScale * 0.95,
          leafWid * 0.96,
          0.0042,
          0.0076
        );
      }

      // Paired golden laurel berries tucked neatly at alternating leaf nodes
      if (c >= 2 && c <= 9 && c % 2 === 1) {
        const b1 = sampleHeadSurface(thNode + fwdSign * 0.042, yNode + 0.009, 0.0082).pos;
        const b2 = sampleHeadSurface(thNode + fwdSign * 0.068, yNode - 0.005, 0.0074).pos;
        addBerry(b1, 0.0068);
        addBerry(b2, 0.0058);
      }
    }

    // Dual large royal crown tip leaves terminating cleanly at the exact left & right red reference lines
    const tipTheta = sideSign * 0.42;
    const tipY = wreathHeightAt(tipTheta);
    const fwdSign = -sideSign;
    addCurvedLaurelLeaf(tipTheta, tipY + 0.003, fwdSign * 0.175, 0.024, 1.22, 0.036, 0.0034, 0.0062);
    addCurvedLaurelLeaf(tipTheta, tipY - 0.001, fwdSign * 0.165, -0.012, 1.18, 0.034, 0.0022, 0.0048);
  }

  // Rear golden knot & clasp bridging the twin branches cleanly at the nape
  const backBridge: THREE.Vector3[] = [];
  const backRadii: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const theta = THREE.MathUtils.lerp(-2.92, -Math.PI - (Math.PI - 2.92), i / 8);
    backBridge.push(sampleHeadSurface(theta, wreathHeightAt(theta), 0.0022).pos);
    backRadii.push(0.0052);
  }
  addTube(backBridge, backRadii, 7);

  const laurelGeo = new THREE.BufferGeometry();
  laurelGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  laurelGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  laurelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  laurelGeo.setIndex(indices);
  laurelGeo.computeBoundingSphere();
  return laurelGeo;
}

export const SoundGateStatue3D: React.FC<SoundGateStatue3DProps> = ({
  meshUrl = '/hrld-statue-bust.bin?v=5',
  detailUrl = '/hrld-statue-detail.webp?v=5',
  leftTypeUrl = '/hrld-type-left.webp?v=7',
  rightTypeUrl = '/hrld-type-right.webp?v=7',
  onReady,
  onFallback,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  const onFallbackRef = useRef(onFallback);

  useEffect(() => {
    onReadyRef.current = onReady;
    onFallbackRef.current = onFallback;
  }, [onReady, onFallback]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const controller = new AbortController();
    let disposed = false;
    let rafId = 0;

    const isMobile =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: coarse)').matches &&
      Math.min(window.innerWidth, window.innerHeight) < 768;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.setPixelRatio(1);
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    cam.position.set(0, 0, 3.2);

    const rt = new THREE.WebGLRenderTarget(4, 4, {
      samples: isMobile ? 2 : 4,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    const textCanvas = document.createElement('canvas');
    textCanvas.width = 1024;
    textCanvas.height = 512;
    const textTex = new THREE.CanvasTexture(textCanvas);
    textTex.minFilter = THREE.LinearFilter;
    textTex.magFilter = THREE.LinearFilter;
    textTex.generateMipmaps = false;

    let leftTypeImg: HTMLImageElement | null = null;
    let rightTypeImg: HTMLImageElement | null = null;

    const drawTextTexture = (w: number, h: number, dpr: number, bustScale: number) => {
      const cw = Math.max(512, Math.min(2400, Math.round(w * Math.min(dpr, 1.75))));
      const ch = Math.max(256, Math.min(1400, Math.round(h * Math.min(dpr, 1.75))));
      if (textCanvas.width !== cw || textCanvas.height !== ch) {
        textCanvas.width = cw;
        textCanvas.height = ch;
      }
      const ctx = textCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);

      const asp = Math.max(0.4, w / Math.max(1, h));
      // Project left temple/hair (-0.345) and right ear/ponytail (+0.210) with equal clearGap (~31.5% left, ~61.8% right)
      const frustumW = 1.715 * asp;
      const headLeftPx = 0.5 * cw + ((-0.345 * bustScale) / frustumW) * cw;
      const headRightPx = 0.5 * cw + ((0.210 * bustScale) / frustumW) * cw;

      const clearGap = asp < 0.72 ? Math.max(6, cw * 0.012) : Math.max(20, cw * 0.017);
      const outerPad = cw * (asp < 0.72 ? 0.018 : 0.024);

      const leftAnchorX = Math.max(outerPad + 60, headLeftPx - clearGap);
      const rightAnchorX = Math.min(cw - outerPad - 60, headRightPx + clearGap);

      const availLeft = Math.max(60, leftAnchorX - outerPad);
      const availRight = Math.max(60, cw - outerPad - rightAnchorX);

      if (leftTypeImg && rightTypeImg && leftTypeImg.naturalWidth > 0 && rightTypeImg.naturalWidth > 0) {
        const aspL = leftTypeImg.naturalWidth / Math.max(1, leftTypeImg.naturalHeight);
        const aspR = rightTypeImg.naturalWidth / Math.max(1, rightTypeImg.naturalHeight);

        // Larger monumental scale filling both sides around the 3D sculpture
        const drawH = ch * (asp < 0.72 ? 0.39 : 0.80);
        const topY = asp < 0.72 ? ch * 0.44 - drawH * 0.42 : ch * 0.082;

        const wL = Math.min(availLeft, drawH * aspL);
        const wR = Math.min(availRight, drawH * aspR);

        ctx.drawImage(leftTypeImg, leftAnchorX - wL, topY, wL, drawH);
        ctx.drawImage(rightTypeImg, rightAnchorX, topY, wR, drawH);
      } else {
        const midY = ch * 0.48;
        ctx.font = '400 200px "Pirata One", Georgia, serif';
        const wHrld200 = Math.max(1, ctx.measureText('HRLD').width);
        const wVicada200 = Math.max(1, ctx.measureText('VICADA').width);
        const fontPx = Math.max(
          48,
          Math.min((availLeft / wHrld200) * 200.0, (availRight / wVicada200) * 200.0, ch * (asp < 0.72 ? 0.24 : 0.48))
        );
        ctx.font = `400 ${Math.round(fontPx)}px "Pirata One", Georgia, serif`;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'right';
        ctx.fillText('HRLD', leftAnchorX, midY);
        ctx.textAlign = 'left';
        ctx.fillText('VICADA', rightAnchorX, midY);
      }

      textTex.needsUpdate = true;
    };

    const dummyDetail = new THREE.DataTexture(new Uint8Array([128, 128, 138, 255]), 1, 1);
    dummyDetail.needsUpdate = true;

    const sUniforms = {
      uL: { value: new THREE.Vector3(0.75, 0.33, 0.57).normalize() },
      uGain: { value: 1.06 },
      uFade: { value: 1.0 },
      uBk: { value: 0.25 },
      uPr: { value: 0.85 },
      uCut: { value: 9.0 },
      uCutOn: { value: 0.0 },
      tDetail: { value: dummyDetail as THREE.Texture },
      uHasDetail: { value: 0.0 },
    };

    const sMat = new THREE.ShaderMaterial({
      vertexShader: SMAT_VERT,
      fragmentShader: SMAT_FRAG,
      uniforms: sUniforms,
    });

    const laurelMat = new THREE.ShaderMaterial({
      vertexShader: GOLD_VERT,
      fragmentShader: GOLD_FRAG,
      uniforms: sUniforms,
      side: THREE.DoubleSide,
    });

    const gA = new THREE.Group();
    scene.add(gA);

    const trailVecs = Array.from({ length: 10 }, () => new THREE.Vector3(-9, -9, 0));
    const trailAges = new Float32Array(10);
    let trailHead = 0;
    let lastTrailX = -9;
    let lastTrailY = -9;

    const pUniforms = {
      tS: { value: rt.texture },
      tT: { value: textTex },
      res: { value: new THREE.Vector2(1, 1) },
      uT: { value: 0 },
      uAmp: { value: 0 },
      uLvl: { value: 0.35 },
      uShift: { value: 0 },
      uTextA: { value: 1 },
      uLight: { value: new THREE.Vector2(0.72, 0.62) },
      uZone: { value: 0.55 },
      uGr: { value: 0 },
      uIn: { value: 0 },
      uHaze: { value: 1.0 },
      uBack: { value: new THREE.Vector2(0.5, 0.54) },
      uBackI: { value: 0.55 },
      uGl: { value: reducedMotion ? 0 : 1 },
      uGlitchBurst: { value: 0 },
      uCutY: { value: 0.5 },
      uCutI: { value: 0 },
      uCs: { value: 4.0 },
      uTrK: { value: 120.0 },
      uCx: { value: 0.5 },
      uZ2: { value: 0.58 },
      uSd: { value: 1.0 },
      uHt: { value: isMobile || reducedMotion ? 0 : 1 },
      uRt: { value: 1.0 },
      uFc: { value: new THREE.Vector3(0.0, 0.095, 0.135) },
      uTr: { value: trailVecs },
      uTn: { value: trailAges },
    };

    const pMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: PMAT_VERT,
      fragmentShader: buildPMatFrag(isMobile ? 16 : 48),
      uniforms: pUniforms,
    });

    const qScene = new THREE.Scene();
    const qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pMat);
    quad.frustumCulled = false;
    qScene.add(quad);

    let sw = 1;
    let sh = 1;
    let dpr = 1;
    let currentBustScale = 1.48;

    const layout = () => {
      if (!container) return;
      sw = Math.max(container.clientWidth, 1);
      sh = Math.max(container.clientHeight, 1);
      dpr = Math.min(window.devicePixelRatio || 1, !isMobile && sw < 900 ? 1.5 : 2);
      if (sw * dpr > 2880) dpr = 2880 / sw;
      const px = sw * sh * dpr * dpr;
      if (px > 3.2e6) dpr *= Math.sqrt(3.2e6 / px);

      const pw = Math.max(2, Math.round(sw * dpr));
      const ph = Math.max(2, Math.round(sh * dpr));

      renderer.setSize(pw, ph, false);
      rt.setSize(pw, ph);

      const aspect = sw / sh;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();

      currentBustScale = aspect > 1.2 ? 1.48 : aspect < 0.68 ? 1.12 : 1.30;
      gA.scale.setScalar(currentBustScale);
      gA.position.set(0, aspect < 0.68 ? 0.03 : 0.01, 0);

      pUniforms.res.value.set(pw, ph);
      pUniforms.uCs.value = Math.max(3, Math.round(3.6 * dpr));
      pUniforms.uTrK.value = 2.3 / Math.pow(Math.min(92, 0.22 * Math.min(sw, sh)) / sh, 2);
      pUniforms.uRt.value = aspect > 1.2 ? 1.0 : 0.65;

      drawTextTexture(sw, sh, dpr, currentBustScale);
    };

    layout();
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (!disposed) drawTextTexture(sw, sh, dpr, currentBustScale);
      });
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null;
    ro?.observe(container);
    window.addEventListener('resize', layout, { passive: true });

    let ptrX = 0;
    let ptrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let ptrVel = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = 1.0 - (e.clientY - rect.top) / rect.height;
        ptrX = nx * 2 - 1;
        ptrY = (1 - ny) * 2 - 1;

        const dxTrail = nx - lastTrailX;
        const dyTrail = ny - lastTrailY;
        const distSq = dxTrail * dxTrail + dyTrail * dyTrail;
        ptrVel = Math.min(1.0, ptrVel + Math.sqrt(distSq) * 3.8);

        if (e.pointerType !== 'touch' && distSq > 0.0005) {
          lastTrailX = nx;
          lastTrailY = ny;
          trailVecs[trailHead].set(nx, ny, 1.0);
          trailAges[trailHead] = 0.0;
          trailHead = (trailHead + 1) % 10;
        }
      }
    };

    const el = renderer.domElement;
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let geometry: THREE.BufferGeometry | null = null;
    let laurelGeometry: THREE.BufferGeometry | null = null;
    let detailTexture: THREE.Texture | null = null;
    let mesh: THREE.Mesh | null = null;
    let laurelMesh: THREE.Mesh | null = null;
    let readyFired = false;

    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      detailUrl,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.colorSpace = THREE.NoColorSpace;
        detailTexture = tex;
        sUniforms.tDetail.value = tex;
        sUniforms.uHasDetail.value = 1.0;
      },
      undefined,
      () => { }
    );

    const faceCenterProj = new THREE.Vector3();
    let startTime = performance.now();
    let prevNow = startTime;

    const renderFrame = (now: number) => {
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) * 0.001));
      prevNow = now;
      const T = reducedMotion ? 3.5 : (now - startTime) * 0.001;

      ptrVel *= Math.exp(-dt * 3.0);
      smoothPtrX += (ptrX - smoothPtrX) * (1 - Math.exp(-dt * 6.0));
      smoothPtrY += (ptrY - smoothPtrY) * (1 - Math.exp(-dt * 6.0));

      for (let i = 0; i < 10; i++) {
        trailAges[i] += dt;
        trailVecs[i].z *= Math.exp(-dt * 2.3);
      }

      let burst = 0.0;
      let cutFlash = 0.0;
      let cutPosY = 0.52;

      if (!reducedMotion) {
        const slot = Math.floor(T * 11.0);
        const slotRand = hash1(slot);
        const phase = T % 2.35;
        const inDoubleTap = (phase > 0.12 && phase < 0.30) || (phase > 0.38 && phase < 0.50);
        const randomMicro = slotRand > 0.80 ? 0.72 : 0.0;
        const scheduled = inDoubleTap ? (0.65 + 0.35 * slotRand) : randomMicro;
        burst = Math.min(1.0, Math.max(scheduled, ptrVel * 0.75));

        pUniforms.uGlitchBurst.value = burst;

        if (T < 1.15) {
          const k = T / 1.15;
          sUniforms.uCutOn.value = 1.0 - THREE.MathUtils.smoothstep(k, 0.82, 1.0);
          sUniforms.uCut.value = -0.68 + k * 1.48;
          cutPosY = 0.5 + sUniforms.uCut.value * 0.45;
          cutFlash = Math.sin(k * Math.PI) * 0.95;
        } else {
          sUniforms.uCutOn.value = 0.0;
        }
      } else {
        sUniforms.uCutOn.value = 0.0;
        pUniforms.uGlitchBurst.value = 0.0;
      }

      pUniforms.uCutY.value = cutPosY;
      pUniforms.uCutI.value = cutFlash;

      const introFade = reducedMotion ? 1.0 : THREE.MathUtils.smoothstep(T, 0.0, 0.75);
      pUniforms.uIn.value = 0.28 + 0.72 * introFade;

      const ti = reducedMotion ? 1.0 : THREE.MathUtils.smoothstep(T, 0.12, 1.65);
      const te = 1.0 - Math.pow(1.0 - ti, 2.6);
      pUniforms.uTextA.value = reducedMotion ? 1.0 : THREE.MathUtils.smoothstep(T, 0.05, 1.25);
      pUniforms.uShift.value = reducedMotion
        ? 0.0
        : (sw / Math.max(sh, 1) > 1.1 ? 0.018 * (1.0 - te) + 0.004 * Math.sin((T * TAU) / 38.0) : 0.0);

      const glitchJitterY = !reducedMotion && burst > 0.78 ? (hash1(Math.floor(T * 24.0)) - 0.5) * 0.025 : 0.0;
      gA.rotation.y = 0.21 * Math.sin((T * TAU) / 30.0) + glitchJitterY;
      gA.rotation.x = 0.025 + 0.028 * Math.sin((T * TAU) / 31.0);

      const ph = 0.94 + 0.44 * Math.sin((T * TAU) / 25.0 - 0.5) + smoothPtrX * 0.28;
      const ly = 0.34 - smoothPtrY * 0.14;
      sUniforms.uL.value.set(Math.sin(ph), ly, Math.cos(ph)).normalize();
      sUniforms.uGain.value = 1.05 + 0.055 * Math.sin((T * TAU) / 16.0);

      // Center core-face & forehead crown protection ellipse over eyes, nose, wreath arch & chin
      gA.updateMatrixWorld();
      faceCenterProj.set(-0.075, 0.055, 0.17).applyMatrix4(gA.matrixWorld).project(cam);
      const fsc = gA.scale.x;
      pUniforms.uCx.value = 0.5 + 0.5 * faceCenterProj.x;
      pUniforms.uZ2.value = 0.5 + 0.5 * faceCenterProj.y;
      pUniforms.uFc.value.set(0.0, 0.105 * fsc, 0.175 * fsc);

      pUniforms.uT.value = T;
      pUniforms.uGr.value = (T * 60.0) % 197.0;
      pUniforms.uLvl.value = 0.34 + 0.22 * Math.sin((T * TAU) / 9.0) + ptrVel * 0.28 + burst * 0.18;
      pUniforms.uLight.value.set(0.5 + 0.42 * Math.sin(ph), 0.62);
      pUniforms.uBack.value.set(pUniforms.uCx.value, 0.54);

      if (!reducedMotion) {
        const cycle = ((T + 4.5) % 14.0) / 14.0;
        const pulse =
          THREE.MathUtils.smoothstep(cycle, 0.10, 0.38) *
          (1.0 - THREE.MathUtils.smoothstep(cycle, 0.72, 0.98));
        pUniforms.uSd.value = THREE.MathUtils.clamp(2.4 * Math.cos((T * TAU) / 32.0), -1.0, 1.0);
        pUniforms.uAmp.value = Math.max(0.30, pulse * 0.92 + ptrVel * 0.35);
        pUniforms.uZone.value = 1.12 - 1.24 * (((T + 5.0) % 22.0) / 22.0);
      } else {
        pUniforms.uAmp.value = 0.0;
      }

      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);

      renderer.setRenderTarget(null);
      renderer.render(qScene, qCam);

      if (!readyFired && mesh) {
        readyFired = true;
        onReadyRef.current?.();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const loadSprite = (url: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(disposed ? null : img);
        img.onerror = () => resolve(null);
        img.src = url;
      });

    Promise.all([
      fetch(meshUrl, { signal: controller.signal }).then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${meshUrl}: ${res.status}`);
        return res.arrayBuffer();
      }),
      loadSprite(leftTypeUrl),
      loadSprite(rightTypeUrl),
    ])
      .then(([buf, imgL, imgR]) => {
        if (disposed) return;
        leftTypeImg = imgL;
        rightTypeImg = imgR;
        drawTextTexture(sw, sh, dpr, currentBustScale);

        geometry = decodeBustBinary(buf);
        mesh = new THREE.Mesh(geometry, sMat);
        gA.add(mesh);

        laurelGeometry = buildGoldLaurelGeometry(geometry);
        laurelMesh = new THREE.Mesh(laurelGeometry, laurelMat);
        gA.add(laurelMesh);

        startTime = performance.now();
        prevNow = startTime;
        rafId = requestAnimationFrame(renderFrame);
      })
      .catch((err) => {
        if (!disposed && (err as Error)?.name !== 'AbortError') {
          onFallbackRef.current?.();
        }
      });

    return () => {
      disposed = true;
      controller.abort();
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('pointermove', onPointerMove);

      geometry?.dispose();
      laurelGeometry?.dispose();
      detailTexture?.dispose();
      dummyDetail.dispose();
      textTex.dispose();
      quad.geometry.dispose();
      sMat.dispose();
      laurelMat.dispose();
      pMat.dispose();
      rt.dispose();
      renderer.dispose();
      if (el.parentNode === container) {
        container.removeChild(el);
      }
    };
  }, [meshUrl, detailUrl, leftTypeUrl, rightTypeUrl]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="relative w-full h-full"
    />
  );
};
