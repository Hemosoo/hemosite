/**
 * Alternative R's film: Q, deepened. The stops' names are solid 3D letters
 * woven through each set piece (the cut splits them too); they burn into
 * embers that ride behind the sword and gather into the next name. Set
 * pieces build themselves as the sword nears. The world is a moonlit bamboo
 * grove in a travelling wind, and stalks on the line are severed as it passes.
 *
 * Q's notes follow. Alternative Q's film: P's cinematic sword journey, with an anime strike at
 * every stop. Between stops it is P, shot for real; at each cut the film
 * closes in (letterbox, a harder grade), cuts hard to the blade and the dash,
 * throws one inverted frame and a flash, and the piece falls open in cel fire
 * with smoke, debris, a shock ring and speed lines, the title slamming in like
 * an anime title card; then it eases back into the film.
 *
 * P's notes follow. The sword journey, shot for real. A modelled katana
 * flies low over wet ground through mist, leaving a sheet of light in each
 * stop's colour; at every stop it slashes through a set piece, which parts
 * along the blade's plane with a hot edge, sparks and embers; the camera
 * rides close to the blade, racks focus to the piece, and holds on it while
 * the panel pages. At Contact the sword climbs, turns and plants itself in
 * the ground under a shaft of gold.
 *
 * The scroll (smoothed) places everything; a slow clock on top keeps the
 * world alive while the visitor rests: the blade breathes, mist drifts,
 * embers rise, light shafts move, the camera is never quite still.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/**
 * A last line of defence against NaN pixels. Some GPUs (Apple's, through
 * Chrome) return NaN where others return 0 for undefined shader maths, such
 * as pow() of a negative number. One NaN pixel is enough for bloom and depth
 * of field to smear across the whole frame, which then flashes black. Every
 * built-in material ends with this chunk, so a bad pixel becomes black here,
 * before the post-processing can spread it. (The custom shaders are written
 * to avoid NaN in the first place.)
 */
if (!THREE.ShaderChunk.dithering_fragment.includes("nan guard")) {
  THREE.ShaderChunk.dithering_fragment +=
    "\n// nan guard\nif (!(gl_FragColor.r >= 0.0 || gl_FragColor.r < 0.0) || !(gl_FragColor.g >= 0.0 || gl_FragColor.g < 0.0) || !(gl_FragColor.b >= 0.0 || gl_FragColor.b < 0.0) || any(isinf(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.0);";
}
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import type { BloomEffect, ChromaticAberrationEffect, DepthOfFieldEffect } from "postprocessing";
import { GradeEffect } from "../../g/three/grade";
import { amazonAt, AMZ, AMZ_H, beatsOf, fuseT, N, OPENING_GRADE, OPENING_SWORD, pageAt, PART, pj, PROJ, shown, slashesOf, slashWindow, smooth, span, STOPS, where, YEARS, type Beats, type Grade, type Kind, type Where } from "../script";
import { secondsAt } from "../nav";
import { arcMaterial, ribbonGeometry, ringMaterial, rockGeometry, smokeTexture, streakMaterial, toonRamp } from "./fx";
import { setInk } from "./palette";
import { CARD, glowTexture, GROUND_FX, GROUND_Y, LAST, LENGTH, makeEmbers, makeGround, makeLanding, makeMist, makeMotes, makeRidges, makeShafts, PATH, STATION_U, STATIONS } from "./world";
import { debrisAt, enableShadows, makeBeam, makeBlobs, makeDebris, makeFireflies, makeKey, makeMoon, makeNotes, makePuffs, makeRoute, makeShotArc, makeSoundRings, nightEnvScene, smallBody, type DebrisBody } from "./world3";
import { firstTier, makeGovernor, pinnedTier, rememberTier, TIERS, type Tier } from "./tier";
import { arch, card, hoop, makeSplit, mic, parcels, sparks, table, type Piece, type Split, type StopState } from "./pieces";
import { forge } from "./forge";
import { COMPILE } from "./compile";
import { curveAt, makeKatana, POMMEL, TIP } from "./katana";
import { makeSwordAura } from "./swordAura";
import { worldNoise } from "./worldKit";
import { makeWorld, type WorldKind } from "./worlds";
import { makeTrail } from "./trail";
import { dissolve, makeTitle, titleUniforms, type TitleSpec } from "./titles";
import { layout } from "./letters";
import { makeGrove, makeLeafFall } from "./bamboo";
import { makeDust } from "./dust";
import { makeAmazonSteps, ROUTINES, type AmazonSteps } from "./amazonSteps";
import { photo } from "../../../content/profile";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outQ = (t: number) => 1 - (1 - t) * (1 - t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const outBack = (t: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const hash = (x: number) => {
  const v = Math.sin(x * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
/** Smoke puffs and debris per strike. */
/** Frees everything a subtree holds on the GPU: geometry, materials and their textures. */
function disposeTree(root: THREE.Object3D) {
  const seen = new Set<unknown>();
  const free = (x: { dispose?: () => void } | null | undefined) => {
    if (!x || seen.has(x)) return;
    seen.add(x);
    x.dispose?.();
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    free(m.geometry);
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    mats.forEach((mat) => {
      Object.values(mat as unknown as Record<string, unknown>).forEach((v) => {
        if ((v as THREE.Texture)?.isTexture) free(v as THREE.Texture);
      });
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u) Object.values(u).forEach((uv) => (uv?.value as THREE.Texture)?.isTexture && free(uv.value as THREE.Texture));
      free(mat);
    });
  });
}

const SMOKE = 9;
const SHARDS = 22;
const SNAP = typeof location !== "undefined" && new URLSearchParams(location.search).has("snap");

/** The swing's angles the fire crescent covers, top to bottom. */
const ARC_A0 = 0.5;
const ARC_A1 = -1.0;
const arcAt = (phi: number) => clamp01((ARC_A0 - phi) / (ARC_A0 - ARC_A1));

/**
 * The crescent of cel fire the slash leaves: a ring sector about the grip,
 * in the blade's plane. aAng runs 0..1 along the swing, aRad 0..1 outwards
 * (the hot edge is the outside, where the tip travels).
 */
function arcGeometry(r0: number, r1: number) {
  const NA = 72;
  const NR = 6;
  const pos: number[] = [];
  const ang: number[] = [];
  const rad: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const t = i / NA;
    const phi = ARC_A0 + (ARC_A1 - ARC_A0) * t;
    for (let j = 0; j <= NR; j++) {
      const r = r0 + ((r1 - r0) * j) / NR;
      pos.push(Math.cos(phi) * r, Math.sin(phi) * r, 0);
      ang.push(t);
      rad.push(j / NR);
      if (i < NA && j < NR) {
        const a = i * (NR + 1) + j;
        idx.push(a, a + NR + 1, a + 1, a + 1, a + NR + 1, a + NR + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aAng", new THREE.Float32BufferAttribute(ang, 1));
  g.setAttribute("aRad", new THREE.Float32BufferAttribute(rad, 1));
  g.setIndex(idx);
  return g;
}
const du = (w: number) => w / LENGTH;
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color("#ffffff");
const ZAXIS = new THREE.Vector3(0, 0, 1);

/** The sword's size in this world, and where its tip is from its grip. */
const SCALE = 0.62;
const TIP_W = TIP * SCALE;
const POMMEL_W = POMMEL * SCALE;
/** How far before and after each piece the cut runs, and the drift after (world units). */
const APPROACH = 7;
const PASS = 2.8;
const DRIFT = 1.4;
const OPEN_U = du(4.5);

/** The opening: its three cuts' windows (in its own 0..1), where the sword bursts in from, and how long idle before it hovers by the pointer. */
const OPEN_SLASH = [
  [0.2, 0.32],
  [0.32, 0.44],
  [0.44, 0.56],
] as const;
const OPEN_FROM = new THREE.Vector3(-4.6, 3.0, 3.6);
const HOVER_AFTER = 4000;
/** While its tip dances round the pointer, the sword is drawn this small. */
const HOVER_SCALE = 0.5;
const AMZ_BASE = new THREE.Vector3();

const lite = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 2;

/**
 * Projects' card, framed whole with room round it. On a phone the camera
 * stands back far enough for the card's width, and looks low so the card sits
 * above the panel.
 */
function forgeFrame() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const t = Math.tan(THREE.MathUtils.degToRad(18));
  if (aspect >= 1) return { d: 9.2, h: 0.7, y: 0.35 };
  // Whole in width, and in height within the space above the panel (about 42% of the screen).
  const d = Math.max(9.2, 1.5 / (0.86 * t * aspect), 4.0 / (0.84 * t));
  return { d, h: 0.7, y: 0.42 - 0.4 * t * d };
}
/**
 * The worlds beyond the bamboo: three samples, for choosing by. Seen in
 * development and in a preview build only; the live site stays as it was.
 */
const WORLDS_ON = import.meta.env.DEV || import.meta.env.VITE_WORLDS === "1";
/** How each kind of piece is framed while it holds: distance, height, look offset. */
const FRAMES: Record<Exclude<Kind, "plant" | "hand">, { d: number; h: number; y: number }> = {
  arch: { d: 10, h: 0.5, y: 0.6 },
  parcels: { d: 8.2, h: 1.3, y: 0.3 },
  forge: forgeFrame(),
  mic: { d: 4.1, h: 0.3, y: -0.3 },
  hoop: { d: 4.4, h: 0.5, y: -0.1 },
  // With a room to look into, the lens tilts up off the felt.
  table: WORLDS_ON ? { d: 6.8, h: 1.9, y: 0.2 } : { d: 6.6, h: 2.1, y: -0.5 },
};
const kindOf = (k: number) => STOPS[k].kind as keyof typeof FRAMES;
const WORLDS: Partial<Record<Kind, WorldKind>> = { arch: "campus", parcels: "depot", forge: "city", mic: "hall", hoop: "court", table: "cards", plant: "heights" };
/** Each world, the way it faces: down the lens's line through the middle of the hold. */
const VISTAS = STOPS.flatMap((st, k) => {
  const kind = WORLDS_ON ? WORLDS[st.kind] : undefined;
  if (!kind) return [];
  const dir = PATH.getTangentAt(STATION_U[k], new THREE.Vector3()).setY(0).normalize().applyAxisAngle(UP, st.side * 0.77);
  // Contact's lens stands still, looking at the planted sword.
  if (k === LAST) dir.set(-1.3, 0, -5).normalize();
  return [{ k, kind, dir, yaw: Math.atan2(-dir.x, -dir.z) }];
});
/** Bamboo standing between a stop and its world, bar a few stalks. */
const inVista = (x: number, z: number, roll: number) =>
  VISTAS.some(({ k, kind, dir }) => {
    const dx = x - STATIONS[k].x;
    const dz = z - STATIONS[k].z;
    const d = Math.hypot(dx, dz);
    return d < 40 && d > 1 && (dx * dir.x + dz * dir.z) / d > 0.8 && (kind === "city" || roll > 0.1);
  });
/** Each stop's frame, in stop order (every stop but the finale). */
const FRAME = STOPS.slice(0, N - 1).map((st) => FRAMES[st.kind as keyof typeof FRAMES]);

// Projects' compile front is measured from its station, along the path there.
COMPILE.uCmpS.value.copy(STATIONS[PROJ]);
PATH.getTangentAt(STATION_U[PROJ], COMPILE.uCmpT.value).normalize();

const colours = STOPS.map((s) => [new THREE.Color(s.sword[0]), new THREE.Color(s.sword[1])] as const);

// ── Phase 3: light and weight ───────────────────────────────────────────────
/** Which pieces fall as debris when cut, and how hard the blade throws them. */
const DEBRIS: Partial<Record<Kind, number>> = { arch: 1.2, mic: 1.0, hoop: 1.0, table: 0.85 };
/** A beat of stillness on the impact before anything moves (seconds). */
const HIT_STOP = 0.07;
/**
 * Each chapter's light: its key (the one that casts the shadows), from how
 * high (el, radians) and from where round the piece (az, from the hold
 * camera's side: 0 is over the camera's shoulder, pi is straight behind the
 * piece), and its rim. Motivated: Penn's last dusk, Amazon's sodium, the
 * Projects screen-glow, PennSori's stage spot overhead, Dunking's cold
 * floodlight, the poker lamp overhead, Contact's moon.
 */
const LIT: { key: string; ki: number; el: number; az: number; rim: string; ri: number }[] = [
  { key: "#ff7650", ki: 2.6, el: 0.36, az: -1.45, rim: "#4c74ff", ri: 2.6 },
  { key: "#ffbe78", ki: 2.3, el: 0.8, az: -1.2, rim: "#ff9900", ri: 1.6 },
  { key: "#cdeeff", ki: 2.0, el: 0.95, az: -1.3, rim: "#46d6ff", ri: 2.0 },
  { key: "#ffd6cc", ki: 2.0, el: 1.42, az: -0.6, rim: "#ff7aa8", ri: 2.6 },
  { key: "#e2eaff", ki: 2.5, el: 1.0, az: -1.1, rim: "#ff6a2a", ri: 2.0 },
  { key: "#ffd9a0", ki: 2.2, el: 1.48, az: -0.4, rim: "#3fd08a", ri: 1.4 },
  { key: "#cbd8ff", ki: 1.7, el: 0, az: 0, rim: "#ffd9a0", ri: 1.8 },
];
const LIT_OPEN = { key: "#c9d4ff", ki: 0.5, el: 1.0, az: -1.2, rim: "#ffe6c8", ri: 0.4 };
const litCol = LIT.map((l) => [new THREE.Color(l.key), new THREE.Color(l.rim)] as const);
const litOpenCol = [new THREE.Color(LIT_OPEN.key), new THREE.Color(LIT_OPEN.rim)] as const;
/** Depth of field per chapter: how strong the blur, how deep the sharp zone (Poker is lighter). */
const BOKEH = [5.2, 5.2, 5, 5.6, 5.2, 3.2, 4.6];
const FOCUS_RANGE = [3.6, 3.4, 3.2, 2.8, 3.0, 4.0, 3.2];
/** Where the sword stands at the end, and the cracks run from. */
const PLANT = PATH.getPointAt(1, new THREE.Vector3());
/**
 * The moon's direction: placed so the finale's frame holds it whole, upper
 * left of the planted sword (a phone's narrow frame wants it nearer the middle).
 */
/** Dunking: the traced shot draws in late in the flight and drops through at this point of it. */
const SHOT = [0.42, 0.8] as const;
/** The rim's rattle as the shot drops through (radians). */
const rimShake = (w: Where) => {
  if (w.phase !== "travel" || w.s < SHOT[1]) return 0;
  const x = w.s - SHOT[1];
  return 0.028 * Math.exp(-x * 14) * Math.sin(x * 95);
};
const moonDir = (aspect: number, out: THREE.Vector3) => (aspect >= 1 ? out.set(-0.17, 0.235, -1) : out.set(-0.23, 0.12, -1)).normalize();

// ── the names, woven through each piece ─────────────────────────────────────
const alt = (front: number, back: number, base = 0) => (i: number) => base + (i % 2 === 0 ? -front : back);
/** Each stop's title, fitted to its piece's size (b: the piece's bounds in its own frame). */
/** How wide a title may be and still fit the hold's frame at this window's shape. */
const fitWidth = (d: number) => {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  // Only narrow windows need it; wide ones frame the piece with room to spare.
  return aspect < 1 ? 2 * d * Math.tan(THREE.MathUtils.degToRad(18)) * aspect * 0.9 : Infinity;
};
function titleSpec(k: number, b: THREE.Box3): TitleSpec {
  const w = b.max.x - b.min.x;
  const h = b.max.y - b.min.y;
  const fit = fitWidth(FRAME[k].d);
  const capFor = (lines: string[], width: number) => Math.min(width, fit) / Math.max(...lines.map((l) => layout(l).width));
  // Every letter in front of the piece, as the approach sees it, so nothing
  // covers the word before the cut: only a slight stagger in depth.
  const front = (gap: number) => (i: number) => b.min.z - gap - 0.1 * (i % 2);
  switch (kindOf(k)) {
    case "arch": {
      // PENN, across the gate's face, before the banners.
      const lines = ["PENN"];
      return { lines, cap: capFor(lines, w * 1.2), y: b.min.y + h * 0.5, z: front(0.22), turn: 0.06 };
    }
    case "parcels": {
      // AMAZON, across the front of the stack.
      const lines = ["AMAZON"];
      return { lines, cap: capFor(lines, 4.6), y: 0.2, z: front(0.3), turn: 0.07 };
    }
    case "forge": {
      // PROJECTS, along the foot of the exploded stack, before its lowest pane.
      const lines = ["PROJECTS"];
      return { lines, cap: capFor(lines, 3.6), y: -1.2, z: front(0.3), turn: 0.06 };
    }
    case "mic": {
      // PENNSORI, before the microphone.
      const lines = ["PENNSORI"];
      return { lines, cap: capFor(lines, 3.0), y: -0.3, z: front(0.18), turn: 0.05 };
    }
    case "hoop": {
      // DUNKING, under the rim.
      const lines = ["DUNKING"];
      return { lines, cap: capFor(lines, 3.2), y: -1.0, z: front(0.2), turn: 0.05 };
    }
    default: {
      // POKER, standing on the felt, before the chips.
      const lines = ["POKER"];
      const cap = capFor(lines, 2.5);
      return { lines, cap, y: -0.47 + cap * 0.5, z: front(0.2), turn: 0.08 };
    }
  }
}
/** A piece's bounds from its solid parts only (no light cones or glass). */
function solidBounds(g: THREE.Object3D) {
  const b = new THREE.Box3();
  const tmp = new THREE.Box3();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some((x) => (x as THREE.ShaderMaterial).isShaderMaterial || x.transparent || x.blending === THREE.AdditiveBlending)) return;
    m.geometry.computeBoundingBox();
    tmp.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    b.union(tmp);
  });
  return b;
}
/** How each piece builds itself as the sword nears. */
const BUILDS: Record<keyof typeof FRAMES, "rise" | "drop" | "grow" | "fly" | "own"> = { arch: "rise", parcels: "drop", forge: "own", mic: "grow", hoop: "fly", table: "drop" };
const BUILD = STOPS.slice(0, N - 1).map((st) => BUILDS[st.kind as keyof typeof FRAMES]);
/** Embers per title. */
const DUST = (lite: boolean) => (lite ? 1400 : 3200);

const openingColours = [new THREE.Color(OPENING_SWORD[0]), new THREE.Color(OPENING_SWORD[1])] as const;

function exitU(k: number) {
  return STATION_U[k] + du(PASS + DRIFT);
}

/** Where the strike is: which slash, how far through its dash (d) and its whip back round (r). */
function slashAt(cs: number, B: Beats) {
  if (B.m <= 0 || cs < B.windup) return { j: 0, d: 0, r: 0, pre: true, done: false };
  if (cs >= B.dash) return { j: B.m - 1, d: 1, r: 0, pre: false, done: true };
  const [a0] = slashWindow(B, 0);
  const w = (B.dash - a0) / B.m;
  const j = Math.min(B.m - 1, Math.floor((cs - a0) / w));
  const x = (cs - a0 - j * w) / w;
  const lastSlash = j === B.m - 1;
  return { j, d: lastSlash ? x : clamp01(x / 0.55), r: lastSlash ? 0 : clamp01((x - 0.55) / 0.45), pre: false, done: false };
}
/** The blade's swing about its grip through one dash. */
const swingD = (d: number) => 0.4 * (1 - d) - 0.95 * Math.sin(Math.PI * d) - 0.25 * smooth(d);
/** The swing over a whole strike: wind back while the edge turns, each slash, the whip back between, the follow-through. */
function swingOf(cs: number, B: Beats) {
  if (cs < B.approach) return 0;
  if (cs < B.windup) return 0.4 * smooth(seg(cs, B.approach, B.windup));
  if (cs < B.dash) {
    const sl = slashAt(cs, B);
    return sl.r > 0 ? -0.25 * (1 - sl.r) + 0.4 * sl.r : swingD(sl.d);
  }
  return -0.25 * (1 - smooth(seg(cs, B.dash, B.after)));
}

/** Where the sword's tip is, as arc-length position, for progress p. */
function tipAt(p: number, beatsFor: (k: number) => Beats) {
  const w = where(p);
  if (w.i < 0) return OPEN_U * inOut(seg(w.s, 0.84, 1));
  const k = w.i;
  const B = beatsFor(k);
  const from = k === 0 ? OPEN_U : exitU(k - 1);
  const U = STATION_U[k];
  if (k === N - 1) {
    if (w.phase === "travel") return from + (U - from) * inOut(w.s);
    // The finale's strike: a breath, then it plunges into the ground at the dash.
    if (w.phase === "cut") {
      const rise = U + (1 - U) * 0.18 * smooth(seg(w.s, 0, B.windup));
      return w.s < B.windup ? rise : rise + (1 - rise) * inOut(seg(w.s, B.windup, B.dash));
    }
    return 1;
  }
  if (w.phase === "travel") return from + (U - du(APPROACH) - from) * inOut(w.s);
  if (w.phase === "cut") {
    // The strike: it slows in, pulls back a hair while the edge turns, then dashes
    // through, whips back round and dashes again, once per slash.
    const A = U - du(APPROACH);
    const W = U - du(APPROACH * 0.55);
    const Wb = W - du(0.45);
    const E = U + du(PASS);
    if (w.s < B.approach) return A + (W - A) * outQ(w.s / B.approach);
    if (w.s < B.windup) return W + (Wb - W) * smooth(seg(w.s, B.approach, B.windup));
    if (w.s < B.dash) {
      const sl = slashAt(w.s, B);
      if (sl.r > 0) return E + (Wb - E) * inOut(sl.r);
      return Wb + (E - Wb) * outCubic(sl.d);
    }
    return E;
  }
  return U + du(PASS) + du(DRIFT) * outQ(w.s);
}

/** The roll of the blade's plane at path position u: each stop's cut angle, eased between. */
function thetaAt(u: number) {
  if (u <= STATION_U[0]) return STOPS[0].theta;
  for (let k = 0; k < N - 1; k++) {
    const a = STATION_U[k];
    const b = STATION_U[k + 1];
    if (u <= b) return STOPS[k].theta + (STOPS[k + 1].theta - STOPS[k].theta) * smooth(clamp01((u - a) / (b - a) * 1.6 - 0.3));
  }
  return 0;
}

/** Which stop's light the sword carries at u, as a blend. */
function colourAt(u: number, a: THREE.Color, b: THREE.Color) {
  let lo = openingColours;
  let hi = colours[0];
  let t = clamp01(u / STATION_U[0]);
  for (let k = 0; k < N; k++) {
    if (u >= STATION_U[k]) {
      lo = colours[k];
      hi = colours[Math.min(N - 1, k + 1)];
      const end = k + 1 < N ? STATION_U[k + 1] : 1;
      t = clamp01((u - STATION_U[k]) / Math.max(1e-6, end - STATION_U[k]));
    }
  }
  // Hold the stop's colour through and after its cut; change late in the flight on.
  const m = smooth(clamp01((t - 0.55) / 0.35));
  a.copy(lo[0]).lerp(hi[0], m);
  b.copy(lo[1]).lerp(hi[1], m);
}

const _t = new THREE.Vector3();
const _s = new THREE.Vector3();
const _d = new THREE.Vector3();
/** The sword's frame at u: X along the flight, Y in the cut's plane, Z across it. */
function basisAt(u: number, X: THREE.Vector3, Y: THREE.Vector3, Z: THREE.Vector3) {
  PATH.getTangentAt(u, _t);
  X.copy(_t).normalize();
  _s.crossVectors(X, UP);
  if (_s.lengthSq() < 1e-4) _s.set(1, 0, 0);
  _s.normalize();
  const th = thetaAt(u);
  _d.copy(UP).multiplyScalar(Math.cos(th)).addScaledVector(_s, Math.sin(th));
  Y.copy(_d).addScaledVector(X, -_d.dot(X)).normalize();
  Z.crossVectors(X, Y).normalize();
}

function mixGrade(a: Grade, b: Grade, t: number, g: Record<string, THREE.Color | THREE.Vector3>) {
  (g.fog as THREE.Color).set(a.fog).lerp(new THREE.Color(b.fog), t);
  (g.key as THREE.Color).set(a.key).lerp(new THREE.Color(b.key), t);
  (g.sky as THREE.Color).set(a.sky).lerp(new THREE.Color(b.sky), t);
  (g.ground as THREE.Color).set(a.ground).lerp(new THREE.Color(b.ground), t);
  (g.shadows as THREE.Vector3).fromArray(a.shadows).lerp(new THREE.Vector3().fromArray(b.shadows), t);
  (g.highlights as THREE.Vector3).fromArray(a.highlights).lerp(new THREE.Vector3().fromArray(b.highlights), t);
}

/** A poker chip's face and edge: its colour, with the white inlays round the rim. */
function chipTexture(colour: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const x = c.getContext("2d")!;
  x.fillStyle = colour;
  x.fillRect(0, 0, 256, 64);
  x.fillStyle = "rgba(255,255,255,0.92)";
  for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 6, 0, 14, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Director({ isLite, tier }: { isLite: boolean; tier: Tier }) {
  const { camera, scene, gl, invalidate, size } = useThree();
  const size_ = size;
  const dof = useRef<DepthOfFieldEffect>(null);
  const bloom = useRef<BloomEffect>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const grade = useMemo(() => new GradeEffect(), []);
  const glow = useMemo(() => glowTexture(), []);
  const ground = useMemo(() => makeGround(isLite), [isLite]);
  const mist = useMemo(() => makeMist(isLite), [isLite]);
  const ridges = useMemo(() => makeRidges(), []);
  const shafts = useMemo(() => makeShafts(STOPS.map((s) => new THREE.Color(s.grade.key).lerp(new THREE.Color(s.sword[0]), 0.35))), []);
  const embers = useMemo(() => makeEmbers(isLite, glow, (u, out) => {
    const b = new THREE.Color();
    colourAt(u, out, b);
    return out;
  }), [isLite, glow]);
  const motes = useMemo(() => makeMotes(isLite, glow), [isLite, glow]);
  const theCard = useMemo(() => card(photo("portrait")), []);
  /** The landing: the card's halo, its sheen, its shadow on the floor, moonlight, leaves by the lens. */
  const landing = useMemo(() => makeLanding(isLite), [isLite]);
  useEffect(() => () => landing.dispose(), [landing]);
  const katana = useMemo(() => {
    const kt = makeKatana();
    // The blade throws its shadow on the floor as it flies low.
    kt.group.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : null));
    return kt;
  }, []);
  // Its aura, which rides on it (added after, so it casts no shadow).
  const swordAura = useMemo(() => {
    const au = makeSwordAura();
    katana.group.add(au.group);
    return au;
  }, [katana]);
  const trail = useMemo(() => makeTrail(isLite ? 40 : 56), [isLite]);
  // ── R: the grove, drifting leaves, the moon, the last name, the embers ──
  const grove = useMemo(() => {
    const clearings = STATIONS.map((at, k) => ({ at, r: k < FRAME.length ? FRAME[k].d + 2.6 : 7.5 }));
    const cuts: { u: number; side: number; colour: THREE.Color }[] = [];
    const per = isLite ? 2 : 4;
    const a = new THREE.Color();
    const b = new THREE.Color();
    for (let j = 0; j < N; j++) {
      const from = j === 0 ? 0.03 : exitU(j - 1) + du(4);
      const to = j === N - 1 ? STATION_U[j] - du(8) : STATION_U[j] - du(APPROACH + 3);
      for (let i = 0; i < per; i++) {
        const uu = from + ((to - from) * (i + 0.5 + (hash(i * 3.1 + j) - 0.5) * 0.5)) / per;
        colourAt(uu, a, b);
        cuts.push({ u: uu, side: -STOPS[j].side, colour: a.clone() });
      }
    }
    return makeGrove({ lite: isLite, clearings, open: VISTAS.length ? inVista : undefined, fromU: 0.016, cuts });
  }, [isLite]);
  const worlds = useMemo(() => {
    const noise = VISTAS.length ? worldNoise() : null;
    const list = VISTAS.map(({ k, kind, yaw }) => {
      const wd = makeWorld(kind, noise!, isLite);
      wd.group.position.set(STATIONS[k].x, GROUND_Y, STATIONS[k].z);
      wd.group.rotation.y = yaw;
      return { k, wd };
    });
    return { list, dispose: () => (list.forEach((x) => x.wd.dispose()), noise?.dispose()) };
  }, [isLite]);
  const leafFall = useMemo(() => makeLeafFall(isLite), [isLite]);
  const finale = useMemo(() => {
    const dustN = DUST(isLite);
    const C = STATIONS[N - 1];
    const lines = ["CONTACT"];
    const cap = Math.min(0.36, fitWidth(5.6) / layout("CONTACT").width);
    const title = makeTitle({ lines, cap, y: cap * 0.5 + 0.05, z: alt(0.32, 0.32), turn: 0.12 }, colours[N - 1][0], dustN, 200);
    // It faces the finale's camera (+z); the sword plants between T and A.
    title.root.rotation.y = Math.PI;
    title.root.position.set(C.x, GROUND_Y, C.z);
    title.root.updateMatrixWorld(true);
    const U = titleUniforms(colours[N - 1][0]);
    const samples = new Float32Array(title.local.length);
    const v = new THREE.Vector3();
    for (let i = 0; i < dustN; i++) v.fromArray(title.local, i * 3).applyMatrix4(title.root.matrixWorld).toArray(samples, i * 3);
    const st0 = title.start.clone().applyMatrix4(title.root.matrixWorld);
    const en0 = title.end.clone().applyMatrix4(title.root.matrixWorld);
    U.uStart.value.copy(st0);
    U.uDir.value.copy(en0).sub(st0);
    U.uLen.value = Math.max(0.01, U.uDir.value.length());
    U.uDir.value.normalize();
    const seen = new Set<THREE.Material>();
    title.root.traverse((o) => {
      if (o.name !== "title") return;
      const mm = (o as THREE.Mesh).material as THREE.Material;
      if (seen.has(mm)) return;
      seen.add(mm);
      dissolve(mm, U);
    });
    return { root: title.root, U, samples, order: title.order };
  }, [isLite]);
  // ── R: each name again, whole and readable, for the hold ────────────────
  // The woven name is for the approach and the cut. After the slashes it burns
  // away and its embers flow here, into a clean copy facing the lens, set
  // where nothing covers it: beside the panel, or above it on a phone. Amazon's
  // carries its summer underneath, rolling over between its checkpoints.
  const holds = useMemo(() => {
    const dustN = DUST(isLite);
    return STOPS.map((st, j) => {
      const word = st.label.toUpperCase();
      const title = makeTitle({ lines: [word], cap: 1, y: 0, z: (i) => (i % 2 ? 0.05 : -0.05), turn: 0.05 }, colours[j][0], dustN, 300 + j);
      const U = titleUniforms(colours[j][0]);
      const seen = new Set<THREE.Material>();
      title.root.traverse((o) => {
        if (o.name !== "title") return;
        const mm = (o as THREE.Mesh).material as THREE.Material;
        if (seen.has(mm)) return;
        seen.add(mm);
        (mm as THREE.MeshStandardMaterial).fog = false;
        // A little more light from within than the woven name: it has to read at a glance.
        const std = mm as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial) std.emissiveIntensity = 0.24;
        dissolve(mm, U);
      });
      title.root.rotation.y = Math.PI;
      const holder = new THREE.Group();
      holder.add(title.root);
      holder.visible = false;
      const years =
        j === AMZ
          ? YEARS.map((y, i) => {
              const t = makeTitle({ lines: [y], cap: 0.62, y: -1.12, z: () => 0, turn: 0.02 }, colours[j][1], 8, 400 + i);
              t.root.rotation.y = Math.PI;
              t.root.traverse((o) => {
                const mm = (o as THREE.Mesh).material as THREE.Material | undefined;
                if (mm) (mm as THREE.MeshStandardMaterial).fog = false;
              });
              // Each rolls about its own middle line.
              const pivot = new THREE.Group();
              pivot.position.y = -1.12;
              t.root.position.y = 1.12;
              pivot.add(t.root);
              holder.add(pivot);
              return pivot;
            })
          : [];
      return {
        holder,
        root: title.root,
        U,
        local: title.local,
        order: title.order,
        samples: new Float32Array(title.local.length),
        start: title.start,
        end: title.end,
        width: Math.max(0.5, title.end.distanceTo(title.start)),
        years,
        placed: false,
      };
    });
  }, [isLite]);
  const dust = useMemo(() => {
    const d = makeDust(DUST(isLite), glow);
    const n = d.count;
    const seeds = new Float32Array(n * 6);
    for (let i = 0; i < n * 6; i++) seeds[i] = hash(i * 1.37 + 0.5);
    const dirs = new Float32Array(n * 3);
    const card = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(seeds[i * 6] - 0.5, seeds[i * 6 + 1] - 0.3, seeds[i * 6 + 2] - 0.5).normalize();
      v.toArray(dirs, i * 3);
      // On the card's face: they are what it burns into.
      card[i * 3] = (seeds[i * 6 + 3] - 0.5) * CARD.w * 0.96;
      card[i * 3 + 1] = (seeds[i * 6 + 4] - 0.5) * CARD.h * 0.96;
      card[i * 3 + 2] = 0.02;
    }
    return { ...d, seeds, dirs, card };
  }, [isLite, glow]);
  useEffect(() => () => [grove, leafFall, dust].forEach((x) => x.dispose()), [grove, leafFall, dust]);

  // ── the opening: the card, cut three ways ──────────────────────────────
  const opening = useMemo(() => {
    const lines = [
      { dir: new THREE.Vector3(Math.cos(-0.62), Math.sin(-0.62), 0), at: new THREE.Vector3(0.12, 0.3, 0) },
      { dir: new THREE.Vector3(Math.cos(0.7), Math.sin(0.7), 0), at: new THREE.Vector3(-0.1, -0.15, 0) },
      { dir: new THREE.Vector3(Math.cos(-0.12), Math.sin(-0.12), 0), at: new THREE.Vector3(0, -0.72, 0) },
    ];
    const normals = lines.map((l) => new THREE.Vector3(-l.dir.y, l.dir.x, 0).normalize());
    const planes = lines.map((l, j) => new THREE.Plane().setFromNormalAndCoplanarPoint(normals[j], l.at));
    theCard.group.updateMatrixWorld(true);
    const split = makeSplit(theCard.group, planes, openingColours[0]);
    // Each piece's middle, from a grid over the card.
    const cen = split.regions.map(() => new THREE.Vector3());
    const cnt = split.regions.map(() => 0);
    const v = new THREE.Vector3();
    for (let gx = 0; gx < 24; gx++)
      for (let gy = 0; gy < 32; gy++) {
        v.set(-CARD.w / 2 + (CARD.w * (gx + 0.5)) / 24, -CARD.h / 2 + (CARD.h * (gy + 0.5)) / 32, 0);
        const r = split.regionOf(v);
        cen[r].add(v);
        cnt[r]++;
      }
    cen.forEach((c, r) => (cnt[r] ? c.multiplyScalar(1 / cnt[r]) : c.set(0, 0, 0)));
    // It burns away left to right, like the names.
    const U = titleUniforms(openingColours[0]);
    U.uStart.value.set(-CARD.w / 2 - 0.15, 0, 0);
    U.uDir.value.set(1, 0, 0);
    U.uLen.value = CARD.w + 0.3;
    U.uForm.value = 1;
    split.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m.material as THREE.Material).type === "ShaderMaterial") return;
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => dissolve(x, U));
    });
    const tumble = split.regions.map((_, r) => {
      const dir = cen[r].clone().setZ(0);
      if (dir.lengthSq() < 1e-4) dir.set(hash(r + 0.5) - 0.5, hash(r + 1.5) - 0.5, 0);
      return {
        dir: dir.normalize(),
        axis: new THREE.Vector3(hash(r + 0.3) - 0.5, hash(r + 1.7) - 0.5, hash(r + 2.9) - 0.5).normalize(),
        spin: 1.5 + hash(r + 4.1) * 2.5,
      };
    });
    const region = new Uint8Array(dust.count);
    for (let i = 0; i < dust.count; i++) region[i] = split.regionOf(v.fromArray(dust.card, i * 3));
    return { lines, normals, planes, split, cen, U, tumble, region };
  }, [theCard, dust]);


  const glint = useMemo(
    () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(1.6, 1.45, 1.25), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })),
    [glow]
  );
  // A ripple of light on the ground where the sword plants itself.
  const ripple = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 96),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 1.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(STATIONS[LAST]).setY(GROUND_Y + 0.02);
    return m;
  }, []);

  // ── the anime strike's pieces ───────────────────────────────────────────
  const fx = useMemo(() => {
    const arcMat = arcMaterial();
    const arc = new THREE.Mesh(arcGeometry(TIP_W * 0.3, TIP_W * 1.08), arcMat);
    // One fire streak per cut (three at most).
    const streakGeo = ribbonGeometry(1, 1);
    const streaks = [0, 1, 2].map(() => {
      const mesh = new THREE.Mesh(streakGeo, streakMaterial());
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      return mesh;
    });
    const ringMat = ringMaterial();
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
    [arc, ring].forEach((m, i) => {
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 5 + i;
    });
    const smokeTex = smokeTexture();
    const smoke = Array.from({ length: SMOKE }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, fog: false }));
      sp.visible = false;
      sp.renderOrder = 4;
      return sp;
    });
    const ramp = toonRamp();
    const rock = rockGeometry(11);
    const shardFill = new THREE.InstancedMesh(rock, new THREE.MeshToonMaterial({ color: "#3a3640", gradientMap: ramp }), SHARDS);
    const shardOut = new THREE.InstancedMesh(rock, new THREE.MeshBasicMaterial({ color: "#050407", side: THREE.BackSide }), SHARDS);
    [shardFill, shardOut].forEach((m) => {
      m.visible = false;
      m.frustumCulled = false;
    });
    const group = new THREE.Group();
    group.add(arc, ...streaks, ring, shardFill, shardOut, ...smoke);
    const dummy = new THREE.Object3D();
    return {
      group,
      arc,
      arcMat,
      streaks,
      ring,
      ringMat,
      smoke,
      shardFill,
      shardOut,
      dummy,
      dispose() {
        [arc, ring].forEach((m) => m.geometry.dispose());
        streakGeo.dispose();
        streaks.forEach((m) => (m.material as THREE.Material).dispose());
        [arcMat, ringMat].forEach((m) => m.dispose());
        smoke.forEach((sp) => sp.material.dispose());
        smokeTex.dispose();
        ramp.dispose();
        rock.dispose();
        (shardFill.material as THREE.Material).dispose();
        (shardOut.material as THREE.Material).dispose();
      },
    };
  }, []);
  useEffect(() => () => fx.dispose(), [fx]);

  const stage = useMemo(() => {
    const builderOf = (k: number): Piece => {
      const y = STATIONS[k].y;
      switch (kindOf(k)) {
        case "arch":
          return arch();
        case "parcels":
          return parcels();
        // The stack faces the hold's camera (swung round to the stop's side).
        case "forge":
          return forge(y, photo("portrait"), STOPS[k].side * 0.74);
        case "mic":
          return mic(y);
        case "hoop":
          return hoop(y);
        default:
          return table(y);
      }
    };
    const builders = FRAME.map((_, k) => () => builderOf(k));
    const t = new THREE.Vector3();
    const dustN = DUST(isLite);
    return builders.map((build, k) => {
      const piece = build();
      // The name, woven through the piece, so the cuts take it too.
      const bounds = solidBounds(piece.group);
      const title = makeTitle(titleSpec(k, bounds), colours[k][0], dustN, 100 + k);
      piece.group.add(title.root);
      const S = STATIONS[k];
      PATH.getTangentAt(STATION_U[k], t);
      const src = piece.group;
      src.position.copy(S);
      src.rotation.y = Math.atan2(t.x, t.z);
      src.updateMatrixWorld(true);
      const X = new THREE.Vector3();
      const Y = new THREE.Vector3();
      const Z = new THREE.Vector3();
      basisAt(STATION_U[k], X, Y, Z);
      // One cut per slash: each the blade's own plane as it passes, rolled by that slash's angle.
      const rolls = slashesOf(k, isLite);
      const normals = rolls.map((r) => Z.clone().applyAxisAngle(X, r).normalize());
      const inPlane = rolls.map((r) => Y.clone().applyAxisAngle(X, r).normalize());
      const planes = normals.map((nn) => new THREE.Plane().setFromNormalAndCoplanarPoint(nn, S));
      const split: Split = makeSplit(src, planes, colours[k][0]);
      // The name's embers' targets, in the world, and which piece each lands on.
      const U = titleUniforms(colours[k][0]);
      const samples = new Float32Array(title.local.length);
      const region = new Uint8Array(dustN);
      const v = new THREE.Vector3();
      for (let i = 0; i < dustN; i++) {
        v.fromArray(title.local, i * 3).applyMatrix4(src.matrixWorld);
        v.toArray(samples, i * 3);
        region[i] = split.regionOf(v);
      }
      const st0 = title.start.clone().applyMatrix4(src.matrixWorld);
      const en0 = title.end.clone().applyMatrix4(src.matrixWorld);
      U.uStart.value.copy(st0);
      U.uDir.value.copy(en0).sub(st0);
      U.uLen.value = Math.max(0.01, U.uDir.value.length());
      U.uDir.value.normalize();
      split.root.traverse((o) => {
        if (o.name !== "title") return;
        const mm = (o as THREE.Mesh).material;
        (Array.isArray(mm) ? mm : [mm]).forEach((x) => dissolve(x, U));
      });
      // The parts it builds itself from, in every cut copy, and where each rests.
      const parts: { o: THREE.Object3D; pos: THREE.Vector3; scl: THREE.Vector3; key: number; dir: THREE.Vector3 }[] = [];
      if (BUILD[k] !== "own") split.regions.forEach((rg) => {
        const copy = rg.group.children[0];
        const kids = copy.children.filter((o) => o.name !== "titleRoot");
        const ys = kids.map((o) => o.position.y);
        const lo = Math.min(...ys);
        const hi = Math.max(...ys);
        kids.forEach((o, i) => {
          const rr = hash(i * 7.7 + k);
          parts.push({
            o,
            pos: o.position.clone(),
            scl: o.scale.clone(),
            key: BUILD[k] === "fly" ? rr : (o.position.y - lo) / Math.max(0.001, hi - lo),
            dir: new THREE.Vector3(hash(i + 1.1 + k) - 0.5, 0.4 + hash(i + 2.2), hash(i + 3.3) - 0.5).normalize(),
          });
        });
      });
      // The piece's lights live outside its cut copies, so hiding a far stop's
      // copies never changes how many lights the scene has (which would make
      // every material recompile).
      const rig = new THREE.Group();
      piece.lights.forEach((l) => {
        l.position.applyMatrix4(src.matrixWorld);
        if ((l as THREE.SpotLight).isSpotLight) {
          (l as THREE.SpotLight).target.position.copy(S);
          rig.add((l as THREE.SpotLight).target);
        }
        rig.add(l);
      });
      // Its parts that are never cut ride with it, drawn once.
      if (piece.loose) {
        piece.loose.position.copy(S);
        piece.loose.rotation.y = src.rotation.y;
        piece.loose.visible = false;
        rig.add(piece.loose);
      }
      const spark = sparks(S, colours[k][1].clone().lerp(new THREE.Color("#ffffff"), 0.3), glow);
      split.root.add(spark.points);
      const names = new Map<string, THREE.Object3D[]>();
      split.root.traverse((o) => {
        if (o.name) names.set(o.name, [...(names.get(o.name) ?? []), o]);
      });
      const lightBase = piece.lights.map((l) => l.intensity);
      // Phase 3: everything solid casts and takes shadows; the pieces that
      // fall get bodies (each cut region, with its weight and its throw).
      enableShadows(split.root);
      // Unlit trim bright enough to bloom (PennSori's LED strip) streaks into
      // laser lines once cut and thrown: held just under the bloom threshold.
      split.root.traverse((o) => {
        const mm = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (!mm || !mm.isMeshBasicMaterial || mm.transparent || !(o as THREE.Mesh).isMesh) return;
        if ((o as THREE.Mesh).geometry.type !== "TorusGeometry") return;
        const mx = Math.max(mm.color.r, mm.color.g, mm.color.b);
        if (mx > 0.85) mm.color.multiplyScalar(0.85 / mx);
      });
      if (piece.loose) enableShadows(piece.loose);
      const power = DEBRIS[kindOf(k)];
      const B = beatsOf(rolls.length);
      const debris: DebrisBody[] | null = power ? makeDebris(src, split.regionOf, split.regions, normals, t.clone().normalize(), k + 1, power) : null;
      // p at this stop's flash: the debris clock starts there.
      const [sa, sb] = span(k);
      const flashP = sa + (sb - sa) * (PART.travel + (PART.cut - PART.travel) * B.flash);
      return {
        piece,
        split,
        rig,
        spark,
        T: t.clone().normalize(),
        Z: Z.clone(),
        /** Per slash: its roll, its plane's normal, and the cut's line across the piece. */
        rolls,
        normals,
        inPlane,
        B,
        /** How far each region has moved, this frame (for the embers). */
        offsets: split.regions.map(() => new THREE.Vector3()),
        /** Each region's whole placement this frame (moved and turned), for the embers. */
        mats: split.regions.map(() => new THREE.Matrix4()),
        debris,
        flashT: secondsAt(flashP),
        /** Seconds since its flash, this frame (−1 before). */
        tau: -1,
        find: (name: string) => names.get(name) ?? [],
        U,
        samples,
        order: title.order,
        region,
        parts,
        lightBase,
        built: -1,
        /** What its own animation is told each frame (the Projects stack). */
        state: { time: 0, build: 0, collapse: 0, pulses: rolls.map(() => 0), complete: 0, hold: 0, current: false } as StopState,
      };
    });
  }, [glow, isLite]);

  // ── Phase 3: the chapter's light, and the things only one chapter has ────
  const extras = useMemo(() => {
    const at = (kind: Kind) => STOPS.findIndex((x) => x.kind === kind);
    const local = (k: number, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(stage[k].piece.group.matrixWorld);
    const keyL = makeKey(isLite);
    const puffs = makePuffs(8, glow);
    const blobs = makeBlobs(64);
    // PennSori: the stage spot as a volume you can see, the song in rings, petals and notes.
    const MIC = at("mic");
    const micTop = local(MIC, 0, 4.5, 0.4);
    const stageBeam = makeBeam(new THREE.Color("#ffcfbf"), micTop.y - GROUND_Y, 0.09, 1.8);
    stageBeam.group.position.copy(micTop);
    const notes = makeNotes(STATIONS[MIC], isLite ? 44 : 96);
    const rings = makeSoundRings(4);
    // Poker: the lamp's cone down onto the felt; the chips the cut sends flying.
    const TAB = at("table");
    const tp = stage[TAB].piece;
    const topY = tp.anchors[0] ? tp.anchors[0].y - 0.2 : -0.5;
    const lampTop = local(TAB, 0, 2.44, 0);
    const lampBeam = makeBeam(new THREE.Color("#ffdcae"), 2.44 - topY - 0.03, 0.4, 1.3);
    lampBeam.group.position.copy(lampTop);
    const CHIPS = isLite ? 24 : 44;
    const chipCols = ["#b8202f", "#1f47a8", "#16161a", "#e9e3d4"];
    const chipGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.026, 28);
    const chipTex = chipCols.map((c) => chipTexture(c));
    const chipMeshes = chipCols.map((_, ci) => {
      const m = new THREE.InstancedMesh(chipGeo, new THREE.MeshStandardMaterial({ map: chipTex[ci], roughness: 0.42, metalness: 0.05 }), Math.ceil(CHIPS / 4));
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.count = 0;
      return m;
    });
    const chipHull: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) for (const y of [-0.013, 0.013]) chipHull.push(new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2) * 0.072, y, Math.sin((i / 8) * Math.PI * 2) * 0.072));
    const TT = stage[TAB].T;
    const chipBodies = Array.from({ length: CHIPS }, (_, i) => {
      const h = (x: number) => hash(i * 7.31 + x);
      const a0 = h(1) * Math.PI * 2;
      const r0 = 0.15 + 0.6 * Math.sqrt(h(2));
      const c = local(TAB, Math.cos(a0) * r0, topY + 0.05 + (i % 6) * 0.027, Math.sin(a0) * r0);
      // Outward from the table's middle, off the blade, and up: clear of the felt before they fall.
      const out = c.clone().sub(STATIONS[TAB]).setY(0).normalize();
      const v0 = out.multiplyScalar(2.4 + 1.8 * h(3)).addScaledVector(TT, 0.4 + 1.2 * h(4)).addScaledVector(UP, 1.6 + 1.6 * h(5));
      const axis = new THREE.Vector3(h(6) - 0.5, h(7) - 0.5, h(8) - 0.5);
      return smallBody(c, chipHull, v0, axis, (h(9) - 0.5) * 34, 0.36);
    });
    // Dunking: a court painted on the forest floor round the hoop, and a shot traced in light.
    const HOOP = at("hoop");
    const rim = local(HOOP, 0, -0.38, -0.05);
    const HT = stage[HOOP].T;
    GROUND_FX.uCourt.value.set(rim.x, rim.z, Math.atan2(-HT.x, -HT.z), 0.85);
    const release = local(HOOP, -2.4, GROUND_Y - STATIONS[HOOP].y + 2.1, -5.8);
    const shot = makeShotArc(release, rim, colours[HOOP][1]);
    // Amazon: a route of light through the bamboo, toward the stack.
    const route = makeRoute(STATION_U[AMZ] - du(64), STATION_U[AMZ] - du(1.5), colours[AMZ][0]);
    // Contact: fireflies, and the moon.
    const flies = makeFireflies(STATIONS[LAST], isLite ? 44 : 90, glow);
    const cloud = smokeTexture();
    const moon3 = makeMoon(glow, cloud);
    const group = new THREE.Group();
    group.add(keyL.light, keyL.light.target, keyL.rim, keyL.rim.target, puffs.points, blobs.mesh, stageBeam.group, notes.points, rings.group, lampBeam.group, shot.mesh, route.mesh, flies.points, moon3.group, ...chipMeshes);
    return {
      group,
      keyL,
      puffs,
      blobs,
      MIC,
      stageBeam,
      notes,
      rings,
      TAB,
      lampBeam,
      chipMeshes,
      chipBodies,
      HOOP,
      shot,
      route,
      flies,
      moon3,
      dispose() {
        [puffs, blobs, stageBeam, notes, rings, lampBeam, shot, route, flies, moon3].forEach((x) => x.dispose());
        chipGeo.dispose();
        chipTex.forEach((t) => t.dispose());
        chipMeshes.forEach((m) => (m.material as THREE.Material).dispose());
        cloud.dispose();
        keyL.light.dispose();
        keyL.rim.dispose();
        GROUND_FX.uCourt.value.set(0, 0, 0, 0);
        GROUND_FX.uCrack.value.set(0, 0, 0, 0);
      },
    };
  }, [stage, glow, isLite]);
  useEffect(() => () => extras.dispose(), [extras]);

  // Everything built for the journey is freed when the scene goes: the cut
  // copies and their cloned materials, every name, the opening card's pieces.
  useEffect(
    () => () => {
      stage.forEach((st) => {
        disposeTree(st.split.root);
        disposeTree(st.piece.group);
        disposeTree(st.rig);
        st.piece.dispose?.();
      });
      holds.forEach((h) => disposeTree(h.holder));
      disposeTree(finale.root);
      disposeTree(opening.split.root);
    },
    [stage, holds, finale, opening]
  );

  useEffect(() => {
    gl.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(gl);
    // The night the steel reflects: deep sky, a warm horizon, the moon.
    const night = nightEnvScene();
    const env = pm.fromScene(night.scene, 0.03).texture;
    night.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.62;
    scene.fog = new THREE.FogExp2("#0b0a09", 0.04);
    scene.background = new THREE.Color("#0b0a09");
    // Every shader the journey will need, compiled now (with the fog, the
    // environment and clipping in place, so they're the very programs the
    // frames will use), while the loading screen is up: no chapter stutters
    // the first time it appears. Hidden things are shown for the one
    // synchronous compile call and hidden again before any frame is drawn.
    {
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
      });
      // The frames render into the post stack's half-float buffer, not the
      // canvas (no tone mapping, linear output), so compile against one too,
      // or the programs won't be the ones the frames ask for.
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      const prev = gl.getRenderTarget();
      // The shadow pass's programs too: one warm render with the key's shadow
      // camera opened over the whole path, so every caster is drawn into it.
      const K = extras.keyL.light;
      const sc = K.shadow.camera as THREE.OrthographicCamera;
      const keep = [sc.left, sc.right, sc.top, sc.bottom, sc.far];
      try {
        gl.setRenderTarget(rt);
        gl.compile(scene, camera);
        sc.left = sc.bottom = -170;
        sc.right = sc.top = 170;
        sc.far = 400;
        sc.updateProjectionMatrix();
        K.target.position.set(0, GROUND_Y, -125);
        K.position.set(40, 120, -60);
        K.target.updateMatrixWorld();
        gl.render(scene, camera);
      } catch {
        /* compiling lazily, as before, is the fallback */
      }
      [sc.left, sc.right, sc.top, sc.bottom, sc.far] = keep;
      sc.updateProjectionMatrix();
      gl.setRenderTarget(prev);
      rt.dispose();
      hidden.forEach((o) => (o.visible = false));
    }
    pj.wake = invalidate;
    invalidate();
    return () => {
      pj.wake = null;
      env.dispose();
      pm.dispose();
      [ground, mist, ridges, shafts, embers, motes, theCard, katana, swordAura, worlds, trail].forEach((x) => x.dispose());
      glow.dispose();
    };
  }, [gl, scene, camera, invalidate, ground, mist, ridges, shafts, embers, motes, theCard, katana, swordAura, worlds, trail, glow, extras]);

  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const bladeLight = useRef<THREE.PointLight>(null);
  const finaleLight = useRef<THREE.SpotLight>(null);
  /** The card's own key: soft, warm, from above and to the left of the lens. */
  const cardKey = useRef<THREE.SpotLight>(null);
  useEffect(() => {
    const l = cardKey.current;
    if (!l) return;
    l.target.position.set(0, -0.1, 0);
    scene.add(l.target);
    return () => void scene.remove(l.target);
  }, [scene]);
  useEffect(() => {
    const l = finaleLight.current;
    if (!l) return;
    l.target.position.copy(STATIONS[LAST]).setY(GROUND_Y + 1);
    scene.add(l.target);
    return () => void scene.remove(l.target);
  }, [scene]);

  const s = useMemo(
    () => ({
      p: -1,
      g: { fog: new THREE.Color(), key: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), shadows: new THREE.Vector3(), highlights: new THREE.Vector3() },
      tip: new THREE.Vector3(),
      X: new THREE.Vector3(),
      Y: new THREE.Vector3(),
      Z: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      c: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      cam2: new THREE.Vector3(),
      look2: new THREE.Vector3(),
      focus: new THREE.Vector3(),
      v: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      ca: new THREE.Color(),
      mistC: new THREE.Color(),
      ta: new THREE.Vector3(),
      tb: new THREE.Vector3(),
      tc: new THREE.Vector3(),
      td: new THREE.Vector3(),
      lat: new THREE.Vector3(),
      cb: new THREE.Color(),
      dom: { chapter: -1, fill: STOPS.map(() => -1), panel: STOPS.map(() => -1), page: STOPS.map(() => -1), title: -9, titleO: -1, intro: -1, titleKey: "", bars: -1, inv: -1, fl: -1, lines: "" },
      /** The world's clock: slows right down while the edge turns (the beat before the strike). */
      vt: 0,
      sx: new THREE.Vector3(),
      sy: new THREE.Vector3(),
      sz: new THREE.Vector3(),
      tint: new THREE.Color(),
      open: new Float32Array(N),
      opens: new Float32Array(3),
      uNow: 0,
      dv: new THREE.Vector3(),
      dw: new THREE.Vector3(),
      dc: new THREE.Color(),
      dd: new THREE.Color(),
      // R: tricks, the opening's choreography, the hover.
      off: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      e3: new THREE.Euler(),
      ov: new THREE.Vector3(),
      oa: new THREE.Vector3(),
      ob: new THREE.Vector3(),
      ox: new THREE.Vector3(),
      oy: new THREE.Vector3(),
      oz: new THREE.Vector3(),
      om: new THREE.Matrix4(),
      oM: new THREE.Matrix4(),
      oq: new THREE.Quaternion(),
      oq2: new THREE.Quaternion(),
      tv: new THREE.Vector3(),
      pom: new THREE.Vector3(),
      tw: new THREE.Vector3(),
      hv: 0,
      hvFirst: true,
      hf: new THREE.Vector3(),
      hr: new THREE.Vector3(),
      hu: new THREE.Vector3(),
      hp: new THREE.Vector3(),
      ht: new THREE.Vector3(),
      hx: new THREE.Vector3(),
      hy: new THREE.Vector3(),
      hz: new THREE.Vector3(),
      hc: new THREE.Vector3(),
      hq: new THREE.Quaternion(),
      /** The tip's dance round the pointer: its spring, the grip, and where it has been. */
      dance: { tip: new THREE.Vector3(), vel: new THREE.Vector3(), grip: new THREE.Vector3(), hist: Array.from({ length: 48 }, () => new THREE.Vector3()), n: 0 },
      tvw: new THREE.Vector3(),
      inkK: -9,
      /** The card's lean toward the pointer (a spring), and its floating transform. */
      tilt: { x: 0, y: 0, vx: 0, vy: 0 },
      cardM: new THREE.Matrix4(),
      /** Phase 3: the lens's jolt as heavy debris lands; the chapter light's working values. */
      land: 0,
      kd: new THREE.Vector3(),
      kd2: new THREE.Vector3(),
      kc: new THREE.Vector3(),
      kr: new THREE.Vector3(),
      fr: 2.4,
    }),
    []
  );

  /** Riding beside the sword, far enough behind that the whole of it and the trail off its grip are in frame (`pull` 0: close in). */
  const chase = (u: number, side: number, cam: THREE.Vector3, look: THREE.Vector3, pull = 1) => {
    PATH.getPointAt(u, s.c);
    basisAt(u, s.a, s.v, s.b);
    const lat = s.lat.crossVectors(s.a, UP);
    if (lat.lengthSq() < 1e-4) lat.set(1, 0, 0);
    lat.normalize();
    cam.copy(s.c).addScaledVector(s.a, -TIP_W - 1.6 - 1.4 * pull).addScaledVector(lat, side * (0.85 + 0.4 * pull)).addScaledVector(UP, 0.42 + 0.3 * pull);
    look.copy(s.c).addScaledVector(s.a, 2.6);
  };
  /** Holding on piece k, swung round it as the hold goes on. */
  const holdPose = (k: number, h: number, side: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    const f = FRAME[k];
    const S = STATIONS[k];
    const a = side * (0.55 + 0.4 * h);
    s.v.copy(stage[k].T).negate().applyAxisAngle(UP, a);
    cam.copy(S).addScaledVector(s.v, f.d * (1 - 0.07 * h)).addScaledVector(UP, f.h);
    look.copy(S).addScaledVector(UP, f.y);
  };
  /** The card, filling the frame. */
  const cardPose = (cam: THREE.Vector3, look: THREE.Vector3) => {
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    const aspect = size.width / Math.max(1, size.height);
    const wide = aspect > 1.15;
    // Short windows: a smaller card, so the intro under it stays clear.
    const frac = size.height < 760 ? 0.48 : wide ? 0.58 : 0.56;
    const dh = CARD.h / frac / (2 * Math.tan(fov / 2));
    const dw = CARD.w / 0.82 / (2 * Math.tan(fov / 2) * aspect);
    const d = Math.max(dh, dw);
    const shiftY = wide ? (size.height < 760 ? -0.75 : -0.5) : -0.85;
    cam.set(0, shiftY, d);
    look.set(0, shiftY, 0);
  };
  /** The finale: low, in front of the planted sword. */
  const plantPose = (h: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    const C = STATIONS[LAST];
    cam.copy(C).add(s.v.set(1.6 - 0.6 * h, 1.1, 5.4 - 0.8 * h));
    look.copy(C).add(s.v.set(0, 1.25, 0));
  };

  /** Where the embers that carry the names are: off one title, behind the sword, into the next. */
  const AHEAD = 48;
  const dustScratch = useMemo(() => ({ cl: new THREE.Vector3(), tg: new THREE.Vector3(), c0: new THREE.Color(), c1: new THREE.Color(), ahead: Array.from({ length: 48 }, () => new THREE.Vector3()) }), []);
  const updateDust = (w: Where, time: number) => {
    const { pos, col, alpha, seeds, dirs } = dust;
    dust.setScale(size.height, (camera as THREE.PerspectiveCamera).fov);
    const n = dust.count;
    const k = w.i;
    const v = s.dv;
    const q = s.dw;
    const { cl, tg, c0, c1 } = dustScratch;
    const targetOf = (j: number) => (j < N - 1 ? stage[j].samples : finale.samples);
    const orderOf = (j: number) => (j < N - 1 ? stage[j].order : finale.order);
    /** Burnt off title j at burn D (0..1), on its piece, drifting on the wind; returns how far it has gone. */
    const drift = (j: number, i: number, D: number) => {
      // Off the clean copy it re-formed into while it held.
      const S = holds[j].placed ? holds[j].samples : targetOf(j);
      q.set(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]);
      const h1 = seeds[i * 6];
      const h2 = seeds[i * 6 + 1];
      const h3 = seeds[i * 6 + 2];
      const h4 = seeds[i * 6 + 3];
      const e = h3 * 0.72;
      const a = clamp01((D - e) / (1 - e));
      if (j < N - 1) {
        const st = stage[j];
        if (!holds[j].placed) q.applyMatrix4(st.mats[st.region[i]]);
        q.addScaledVector(st.T, a * a * 2.6 * (0.5 + h1));
        q.addScaledVector(st.Z, a * (h4 - 0.5) * 1.6);
      }
      q.addScaledVector(UP, a * (0.9 + 1.4 * h2));
      q.x += Math.sin(time * 0.9 + h1 * 20) * 0.2 * a;
      q.y += Math.cos(time * 0.7 + h2 * 20) * 0.15 * a;
      q.z += Math.sin(time * 0.8 + h3 * 20) * 0.2 * a;
      return a;
    };
    // A stream of embers running on ahead of the blade along its line, the way the wind blows.
    for (let q2 = 0; q2 < AHEAD; q2++) PATH.getPointAt(Math.min(1, w.i >= 0 ? s.uNow + du((q2 / (AHEAD - 1)) * 11) : 0), dustScratch.ahead[q2]);
    const cloudAt = (i: number) => {
      const h1 = seeds[i * 6];
      const h2 = seeds[i * 6 + 1];
      const h4 = seeds[i * 6 + 3];
      const h5 = seeds[i * 6 + 4];
      const f = (0.03 + 0.97 * h1) * (AHEAD - 1);
      const f0 = Math.floor(f);
      cl.lerpVectors(dustScratch.ahead[f0], dustScratch.ahead[Math.min(AHEAD - 1, f0 + 1)], f - f0);
      const rr = (0.08 + 0.55 * h2) * (0.5 + h1);
      const ang = h5 * 6.283 + time * (1.2 + h4 * 1.8) - h1 * 9;
      cl.addScaledVector(s.Y, Math.cos(ang) * rr).addScaledVector(s.Z, Math.sin(ang) * rr);
    };
    const Bk = beatsFor(k);
    const cs = w.phase === "cut" ? w.s : 0;
    for (let i = 0; i < n; i++) {
      const h1 = seeds[i * 6];
      const h2 = seeds[i * 6 + 1];
      const h5 = seeds[i * 6 + 4];
      let A = 0;
      if (k < 0) {
        // The card: nothing until the burn reaches each one, then it lifts away.
        const age = cardEmber(i, w.s, time, v);
        A = age > 0 ? 0.95 * Math.min(1, age * 6) : 0;
        c0.copy(openingColours[0]).lerp(openingColours[1], h5);
      } else if (w.phase === "travel") {
        const j = k;
        // Off the card (all burnt), or off the last name as it burns now.
        let lit = 0.9;
        if (j === 0) cardEmber(i, 1, time, v);
        else {
          const a = drift(j - 1, i, seg(w.s, 0, 0.25));
          v.copy(q);
          lit = a > 0 ? 0.9 * Math.min(1, a * 8) : 0;
        }
        const carry = smooth(seg(w.s, j === 0 ? 0 : 0.2, j === 0 ? 0.3 : 0.42));
        cloudAt(i);
        v.lerp(cl, carry);
        const ord = orderOf(j)[i];
        const conv = smooth(seg(w.s, 0.42 + 0.26 * ord, 0.6 + 0.26 * ord));
        tg.fromArray(targetOf(j), i * 3);
        v.lerp(tg, conv);
        // Still blowing about until it lands.
        const loose = 1 - conv;
        v.x += Math.sin(time * 1.3 + h1 * 40) * 0.08 * loose;
        v.y += Math.cos(time * 1.1 + h2 * 40) * 0.08 * loose;
        A = Math.max(lit, 0.9 * carry) * (1 - seg(conv, 0.85, 1));
        const prev = j === 0 ? openingColours : colours[j - 1];
        c0.copy(prev[0]).lerp(prev[1], h5);
        c1.copy(colours[j][0]).lerp(colours[j][1], h5);
        c0.lerp(c1, carry);
      } else if (w.phase === "cut") {
        c0.copy(colours[k][0]).lerp(colours[k][1], h5);
        if (k < N - 1 && i % 3 === 0 && cs > Bk.flash) {
          const t = seg(cs, Bk.flash, 1);
          const st = stage[k];
          v.fromArray(st.samples, i * 3).applyMatrix4(st.mats[st.region[i]]);
          v.x += dirs[i * 3] * outCubic(t) * (0.8 + 2.2 * h1);
          v.y += dirs[i * 3 + 1] * outCubic(t) * (0.8 + 2.2 * h1) - 1.2 * t * t;
          v.z += dirs[i * 3 + 2] * outCubic(t) * (0.8 + 2.2 * h1);
          A = (1 - t) * 0.95;
        }
      } else {
        // Holding: the cut name burns, and its embers fly into the clean copy,
        // letter by letter, sealing it whole; then a few idle about it.
        c0.copy(colours[k][0]).lerp(colours[k][1], h5);
        const F = fuseT(k, w.s);
        const H = holds[k];
        const ord = orderOf(k)[i];
        const ti = smooth(seg(F, 0.06 + 0.22 * h1, 0.55 + 0.38 * ord));
        if (F < 1 && ti < 1 && H.placed) {
          // From where it was on the cut piece…
          v.fromArray(targetOf(k), i * 3);
          if (k < N - 1) v.applyMatrix4(stage[k].mats[stage[k].region[i]]);
          // …to its place on the whole word.
          tg.fromArray(H.samples, i * 3);
          v.lerp(tg, ti).addScaledVector(UP, Math.sin(Math.PI * ti) * 0.45 * (0.5 + h2));
          A = ti > 0 ? 0.95 * Math.sin(Math.PI * Math.min(1, ti * 1.15)) : 0;
        } else if (i % 9 === 0 && H.placed) {
          tg.fromArray(H.samples, i * 3);
          const ph = (time * (0.12 + 0.1 * h2) + h1) % 1;
          v.copy(tg).addScaledVector(UP, ph * 0.6);
          v.x += Math.sin(time * 0.9 + h1 * 30) * 0.08 * ph;
          A = 0.4 * Math.sin(Math.PI * ph);
        }
        // Amazon, between summers: the burst parcels throw embers.
        if (k === AMZ && i % 4 === 0) {
          const am = amazonAt(w.s);
          const tt = am.t > 0 ? seg(am.t, 0.26, 0.78) : 0;
          if (tt > 0 && tt < 1) {
            const st = stage[k];
            v.fromArray(st.samples, i * 3).applyMatrix4(st.mats[st.region[i]]);
            v.x += dirs[i * 3] * outCubic(tt) * (0.6 + 1.9 * h1);
            v.y += dirs[i * 3 + 1] * outCubic(tt) * (0.6 + 1.9 * h1) + 0.6 * tt - 1.1 * tt * tt;
            v.z += dirs[i * 3 + 2] * outCubic(tt) * (0.6 + 1.9 * h1);
            A = (1 - tt) * 0.95;
          }
        }
      }
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
      alpha[i] = A;
      col[i * 3] = c0.r * 2.2;
      col[i * 3 + 1] = c0.g * 2.2;
      col[i * 3 + 2] = c0.b * 2.2;
    }
    dust.commit();
  };

  /** A stop's beats (Contact: the plunge). */
  const beatsFor = (j: number) => (j >= 0 && j < N - 1 ? stage[j].B : beatsOf(0));

  /**
   * The flight's tricks, between stops: an offset from the line and spins
   * about the blade's own axes (x: a barrel roll, y: a helicopter spin, z: end
   * over end). Each flight its own; nothing at either end, so every strike
   * still sets up the same way.
   */
  const trick = (k: number, u: number, X: THREE.Vector3, out: THREE.Vector3, spin: THREE.Vector3) => {
    out.set(0, 0, 0);
    spin.set(0, 0, 0);
    if (k < 0) return;
    const from = k === 0 ? OPEN_U : exitU(k - 1);
    const to = k === N - 1 ? STATION_U[k] : STATION_U[k] - du(APPROACH);
    if (u <= from || u >= to) return;
    const t = (u - from) / (to - from);
    const env = Math.sin(Math.PI * seg(t, 0.06, 0.94));
    const lat = s.lat.crossVectors(X, UP);
    if (lat.lengthSq() < 1e-4) lat.set(1, 0, 0);
    lat.normalize();
    const TAU = Math.PI * 2;
    switch (STOPS[k].kind) {
      case "arch": // a dive and pull-up, rolling over as it climbs
        out.addScaledVector(UP, -1.3 * env).addScaledVector(lat, 0.5 * Math.sin(TAU * t) * env);
        spin.x = TAU * smooth(seg(t, 0.35, 0.75));
        break;
      case "parcels": {
        // a loop round a stalk, flipping end over end twice
        const f = TAU * inOut(seg(t, 0.2, 0.75));
        out.addScaledVector(lat, 1.15 * Math.sin(f)).addScaledVector(UP, 1.15 * (1 - Math.cos(f)));
        spin.z = 2 * TAU * inOut(seg(t, 0.2, 0.75));
        break;
      }
      case "forge": {
        // a raster: it sweeps side to side like a scanline, dropping a row at
        // each turn and snapping a third of a roll there (a whole roll by the end)
        const sweep = 3 * Math.PI * seg(t, 0.08, 0.86);
        const rows = smooth(clamp01(sweep / Math.PI - Math.floor(sweep / Math.PI))) + Math.floor(sweep / Math.PI);
        out.addScaledVector(lat, 1.25 * Math.sin(sweep) * env).addScaledVector(UP, (0.95 - 0.62 * rows) * env);
        spin.x = ((2 * Math.PI) / 3) * rows;
        spin.y = 0.35 * Math.sin(sweep * 2) * env;
        break;
      }
      case "mic": {
        // a corkscrew with two barrel rolls
        const f = 2 * TAU * t;
        out.addScaledVector(lat, Math.sin(f) * 0.85 * env).addScaledVector(UP, (1 - Math.cos(f)) * 0.42 * env);
        spin.x = 2 * TAU * smooth(seg(t, 0.15, 0.85));
        break;
      }
      case "hoop": // a high arc, two front flips
        out.addScaledVector(UP, 1.7 * env).addScaledVector(lat, 0.4 * Math.sin(TAU * t) * env);
        spin.z = -2 * TAU * smooth(seg(t, 0.25, 0.8));
        break;
      case "table": // a figure of eight, spinning flat like a rotor
        out.addScaledVector(lat, 1.2 * Math.sin(TAU * t) * env).addScaledVector(UP, 0.6 * Math.sin(2 * TAU * t) * env);
        spin.y = 3 * TAU * smooth(seg(t, 0.2, 0.8));
        break;
      default: {
        // a loop-the-loop before the last climb
        const f = TAU * inOut(seg(t, 0.22, 0.7));
        out.addScaledVector(UP, 1.5 * (1 - Math.cos(f))).addScaledVector(X, -0.9 * Math.sin(f));
        spin.z = f;
      }
    }
  };

  /** The card's pieces, as the opening slices them: where region r is at opening time o. */
  const cardRegionMatrix = (r: number, o: number, time: number, out: THREE.Matrix4) => {
    const op = opening;
    const v = s.ov.set(0, 0, 0);
    op.lines.forEach((_, j) => {
      const end = OPEN_SLASH[j][0] + (OPEN_SLASH[j][1] - OPEN_SLASH[j][0]) * (j < 2 ? 0.6 : 1);
      const part = smooth(seg(o, end, end + 0.04));
      v.addScaledVector(op.normals[j], op.split.regions[r].signs[j] * 0.06 * part);
    });
    const t = seg(o, 0.58, 0.92);
    const tb = op.tumble[r];
    v.addScaledVector(tb.dir, (0.3 + 1.6 * outCubic(t)) * t).addScaledVector(UP, -1.3 * t * t).addScaledVector(ZAXIS, 0.7 * t);
    out.makeTranslation(op.cen[r].x, op.cen[r].y, op.cen[r].z);
    s.om.makeRotationAxis(tb.axis, tb.spin * outQ(t));
    out.multiply(s.om);
    s.om.makeTranslation(-op.cen[r].x, -op.cen[r].y, -op.cen[r].z);
    out.multiply(s.om);
    s.om.makeTranslation(v.x, v.y, v.z);
    out.premultiply(s.om);
    // Floating, and leaning toward the pointer, until the sword arrives.
    out.premultiply(cardFloat(o, time, s.om));
    return out;
  };
  /** The card's float and its lean toward the pointer, fading as the sword arrives. */
  const cardFloat = (o: number, time: number, out: THREE.Matrix4) => {
    const fl = 1 - smooth(seg(o, 0.06, 0.2));
    s.e3.set(-s.tilt.y * fl, Math.sin(time * 0.4) * 0.1 * fl + s.tilt.x * fl, 0);
    out.makeRotationFromEuler(s.e3);
    out.setPosition(0, Math.sin(time * 0.7) * 0.05 * fl, 0);
    return out;
  };
  /** Ember i of the card: on its piece, until the burn reaches it, then rising. */
  const cardEmber = (i: number, o: number, time: number, out: THREE.Vector3) => {
    const { seeds, card } = dust;
    out.fromArray(card, i * 3);
    cardRegionMatrix(opening.region[i], o, time, s.oM);
    out.applyMatrix4(s.oM);
    const e = (card[i * 3] + CARD.w / 2) / CARD.w;
    const th = 0.62 * e + 0.38 * seeds[i * 6];
    const lo = seg(o, 0.62, 0.9) * 1.3 - 0.15;
    const age = clamp01((lo - th) * 4);
    if (age > 0) {
      out.addScaledVector(UP, age * (0.4 + 0.9 * seeds[i * 6 + 1]));
      out.x += Math.sin(time * 0.9 + seeds[i * 6 + 2] * 20) * 0.18 * age;
      out.z += Math.cos(time * 0.8 + seeds[i * 6 + 3] * 20) * 0.18 * age;
    }
    return age;
  };

  /** The opening's sword: out of the dark, three cuts through the card, then off to the line. */
  const openingPose = (o: number, tip: THREE.Vector3, q: THREE.Quaternion) => {
    const op = opening;
    const TAU = Math.PI * 2;
    const slashAxes = (j: number, out: THREE.Quaternion) => {
      const X = op.lines[j].dir;
      const Z = op.normals[j];
      s.oy.crossVectors(Z, X).normalize();
      s.om.makeBasis(X, s.oy, Z);
      return out.setFromRotationMatrix(s.om);
    };
    const P0 = (j: number, out: THREE.Vector3) => out.copy(op.lines[j].at).addScaledVector(op.lines[j].dir, -2.8).setZ(0.35);
    const P1 = (j: number, out: THREE.Vector3) => out.copy(op.lines[j].at).addScaledVector(op.lines[j].dir, 2.8).setZ(0.35);
    if (o < OPEN_SLASH[0][0]) {
      // Out of nowhere: a streak from beyond the frame, spinning, to the first cut.
      const t = outCubic(seg(o, 0.06, OPEN_SLASH[0][0]));
      P0(0, s.oa);
      tip.copy(OPEN_FROM).lerp(s.oa, t).addScaledVector(ZAXIS, 0.8 * Math.sin(Math.PI * t));
      s.ob.copy(s.oa).sub(OPEN_FROM).normalize();
      s.oq.setFromUnitVectors(s.ox.set(1, 0, 0), s.ob);
      slashAxes(0, q);
      q.slerp(s.oq, 1 - t);
      s.oq.setFromAxisAngle(ZAXIS, 2 * TAU * (1 - t));
      q.multiply(s.oq);
      return;
    }
    for (let j = 0; j < 3; j++) {
      const [a, b] = OPEN_SLASH[j];
      if (o >= b && j < 2) continue;
      const x = seg(o, a, b);
      if (j === 2 && o >= b) break;
      const d = j < 2 ? seg(x, 0, 0.6) : x;
      const r = j < 2 ? seg(x, 0.6, 1) : 0;
      if (r <= 0) {
        P0(j, s.oa);
        P1(j, s.ob);
        tip.lerpVectors(s.oa, s.ob, outCubic(d));
        slashAxes(j, q);
        return;
      }
      // The whip round to the next cut, end over end, swinging out toward the lens.
      P1(j, s.oa);
      P0(j + 1, s.ob);
      const e = inOut(r);
      tip.lerpVectors(s.oa, s.ob, e).addScaledVector(ZAXIS, 1.4 * Math.sin(Math.PI * r)).addScaledVector(UP, 0.5 * Math.sin(Math.PI * r));
      slashAxes(j, q);
      slashAxes(j + 1, s.oq);
      q.slerp(s.oq, e);
      s.oq.setFromAxisAngle(ZAXIS, TAU * e);
      q.multiply(s.oq);
      return;
    }
    // After the last cut: a flourish, and round to where the line begins.
    const t = seg(o, OPEN_SLASH[2][1], 0.84);
    const e = inOut(t);
    P1(2, s.oa);
    PATH.getPointAt(0, s.ob);
    tip.lerpVectors(s.oa, s.ob, e).addScaledVector(UP, 0.9 * Math.sin(Math.PI * t)).addScaledVector(ZAXIS, 1.1 * Math.sin(Math.PI * t));
    slashAxes(2, q);
    basisAt(0, s.ox, s.oy, s.oz);
    s.om.makeBasis(s.ox, s.oy, s.oz);
    s.oq.setFromRotationMatrix(s.om);
    q.slerp(s.oq, e);
    s.oq.setFromAxisAngle(ZAXIS, -TAU * e);
    q.multiply(s.oq);
  };

  // Amazon's routines between summers: built on first use, once the hold camera is known.
  const amzFx = useRef<AmazonSteps | null>(null);
  const amzKids = useRef<{ o: THREE.Object3D; pos: THREE.Vector3 }[][]>([]);
  const amzOffset = (c: THREE.Vector3) => {
    const st = stage[AMZ];
    return st.offsets[st.split.regionOf(c)];
  };
  const amzParts = (kid: number) => amzKids.current[kid] ?? [];
  useEffect(
    () => () => {
      const f = amzFx.current;
      if (f) {
        scene.remove(f.root);
        f.dispose();
        amzFx.current = null;
      }
    },
    [stage, scene]
  );

  useFrame((_state, delta) => {
    // Covered by Quick View or the poker table: nothing to draw for.
    if (pj.paused) return;
    if (!amzFx.current) {
      const st = stage[AMZ];
      const src = st.piece.group;
      const kids = src.children.filter((o) => o.name !== "titleRoot");
      const per = kids.length;
      amzKids.current = kids.map((_, i) => st.parts.filter((_, idx) => idx % per === i));
      const frames = AMZ_H.slice(0, ROUTINES.length).map((h) => {
        const cam = new THREE.Vector3();
        const look = new THREE.Vector3();
        holdPose(AMZ, h, STOPS[AMZ].side, cam, look);
        return { cam, look };
      });
      amzFx.current = makeAmazonSteps(src, kids, frames, colours[AMZ][0], glow, (kids[0] as THREE.Mesh).material as THREE.Material);
      scene.add(amzFx.current.root);
    }
    const target = pj.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 7));
    // Driven by the checkpoints (or ?snap for frame-exact screenshots): exactly where we're told.
    if (SNAP || pj.driven) s.p = target;
    if (Math.abs(target - s.p) < 0.00005) s.p = target;
    else invalidate();
    const p = s.p;
    const w = where(p);
    const k = w.i;
    const B = beatsFor(k);
    // The strike: where in the cut phase we are (cs), and how far the film has closed in (cine).
    const isCut = k >= 0 && w.phase === "cut";
    const cs = isCut ? w.s : 0;
    const last = k === N - 1;
    const os = k < 0 ? w.s : 1;
    const openCine = k < 0 ? smooth(seg(os, 0.12, 0.22)) * (1 - smooth(seg(os, 0.64, 0.8))) : 0;
    const cine = isCut ? smooth(seg(cs, 0, B.approach)) * (1 - smooth(seg(cs, B.after, 1))) : openCine;
    const freeze = isCut && cs > B.approach && cs < B.windup ? 0.78 : 0;
    s.vt += Math.min(delta, 0.05) * (1 - freeze);
    const time = s.vt;
    setInk(Math.max(0, k));
    if (s.inkK !== k) {
      s.inkK = k;
      pj.ink = k < 0 ? OPENING_SWORD : STOPS[k].sword;
    }
    const sl = isCut && !last ? slashAt(cs, B) : null;

    // ── the sword ─────────────────────────────────────────────────────────
    const u = tipAt(p, beatsFor);
    s.uNow = u;
    // Projects: the world near its station renders as the sword reaches it.
    // Ahead of the front it is raw wireframe; behind it, albedo, then normals,
    // then the finished frame. The front rides just ahead of the tip on the way
    // in and through the strike, and sweeps on past at the flash.
    {
      const C = COMPILE;
      C.uCmpOn.value = k >= PROJ - 1 && k <= PROJ + 1 ? 1 : 0;
      C.uCmpTime.value = s.vt;
      const along = (u - STATION_U[PROJ]) * LENGTH;
      const LEAD = 11;
      /** At the hold the front rests past the stack, so the render is still visibly arriving behind it. */
      const CMP_REST = 8.5;
      let front = -60;
      if (k === PROJ) {
        // It leads the blade by a few strides, so the chase camera sees the
        // world render in ahead of it: wire, then albedo, normals, the frame.
        if (w.phase === "travel") front = along + LEAD;
        else if (w.phase === "cut") {
          const runIn = -APPROACH + LEAD + (PASS + 3 + APPROACH) * smooth(seg(cs, 0, B.dash));
          front = cs < B.flash ? runIn : runIn + (CMP_REST - runIn) * smooth(seg(cs, B.flash, B.after));
        } else front = CMP_REST + 0.8 * Math.sin(time * 0.35);
      } else if (k === PROJ + 1) {
        // While it holds, the far grove beyond the stack is still rendering in;
        // leaving, the front runs on and the whole world completes.
        front = w.phase === "travel" ? CMP_REST + (40 - CMP_REST) * smooth(seg(w.s, 0, 0.35)) : 40;
      }
      C.uCmpFront.value = front;
    }
    s.off.set(0, 0, 0);
    s.spin.set(0, 0, 0);
    let swing = 0;
    let flick = 0;
    if (k < 0 && os < 0.84) {
      openingPose(os, s.tip, s.q);
      basisAt(0, s.X, s.Y, s.Z);
    } else {
      PATH.getPointAt(u, s.tip);
      // The blade's roll: each slash its own angle; eased in on the approach, out on the next flight.
      let extra = 0;
      if (k >= 0 && !last) {
        const R = stage[k].rolls;
        if (R.length) {
          if (w.phase === "travel") extra = 0;
          else if (w.phase === "cut") {
            if (cs < B.windup) extra = R[0] * smooth(seg(cs, 0, B.windup));
            else if (sl && !sl.done) extra = sl.r > 0 ? R[sl.j] + (R[sl.j + 1] - R[sl.j]) * inOut(sl.r) : R[sl.j];
            else extra = R[R.length - 1];
          } else extra = R[R.length - 1];
        }
      }
      if (k > 0 && w.phase === "travel") {
        const R = stage[k - 1].rolls;
        if (R.length) extra = R[R.length - 1] * (1 - smooth(seg(w.s, 0, 0.3)));
      }
      basisAt(u, s.X, s.Y, s.Z);
      if (extra) {
        s.Y.applyAxisAngle(s.X, extra);
        s.Z.crossVectors(s.X, s.Y).normalize();
      }
      // Tricks on the flight; between slashes, the whip back round, end over end.
      if (w.phase === "travel") trick(k, u, s.X, s.off, s.spin);
      if (sl && sl.r > 0) {
        s.off.addScaledVector(s.Y, 1.5 * Math.sin(Math.PI * sl.r)).addScaledVector(UP, 0.3 * Math.sin(Math.PI * sl.r));
        s.spin.z = Math.PI * 2 * inOut(sl.r);
      }
      s.tip.add(s.off);
      s.m.makeBasis(s.X, s.Y, s.Z);
      s.q.setFromRotationMatrix(s.m);
      // Each slash pivots the blade about its grip.
      if (isCut && !last) swing = swingOf(cs, B);
      // Amazon, between summers: its routine through the stack (see amazonSteps).
      const AF = amzFx.current;
      if (AF && k === AMZ && w.phase === "hold") {
        const am = amazonAt(w.s);
        if (am.t > 0 && am.i < ROUTINES.length) {
          const r = AF.sword(am.i, am.t, AMZ_BASE.copy(s.tip), amzOffset, s.tip, s.q);
          s.spin.z += r.spin;
          flick += r.flick;
        }
      }
    }
    // Spins turn about the blade's middle.
    s.a.set(TIP_W, 0, 0).applyQuaternion(s.q);
    s.c.copy(s.tip).addScaledVector(s.a, -0.5);
    if (s.spin.lengthSq() > 0) {
      s.e3.set(s.spin.x, s.spin.y, s.spin.z, "ZYX");
      s.q2.setFromEuler(s.e3);
      s.q.multiply(s.q2);
      s.a.set(TIP_W, 0, 0).applyQuaternion(s.q);
      s.tip.copy(s.c).addScaledVector(s.a, 0.5);
    }
    // At rest it breathes.
    const breathe = Math.sin(time * 0.9) * 0.03;
    s.q2.setFromAxisAngle(ZAXIS, swing + flick + breathe);
    s.q.multiply(s.q2);

    // Idle a while at a checkpoint: its tip dances round the pointer, leading,
    // in slow orbits and figure-eights; the grip hangs back on the blade's
    // length and follows on a lag. Springs, not lerps, so it never snaps.
    const nowMs = performance.now();
    const wantHover = pj.driven && !pj.moving && k >= 0 && nowMs - Math.max(pj.arrivedAt, pj.lastInput) > HOVER_AFTER;
    const hdt = Math.min(delta, 0.05);
    s.hv += ((wantHover ? 1 : 0) - s.hv) * (1 - Math.exp(-hdt * (wantHover ? 1.5 : 5)));
    // Dancing, it is drawn small (the tip stays put; the blade shortens toward it).
    const hsc = 1 - (1 - HOVER_SCALE) * smooth(s.hv);
    s.a.set(TIP_W, 0, 0).applyQuaternion(s.q);
    const D_ = s.dance;
    if (s.hv > 0.002) {
      if (s.hvFirst) {
        D_.tip.copy(s.tip);
        D_.vel.set(0, 0, 0);
        D_.grip.copy(s.tip).sub(s.a);
        D_.n = 0;
        s.hvFirst = false;
      }
      camera.getWorldDirection(s.hf);
      s.hr.crossVectors(s.hf, UP).normalize();
      s.hu.crossVectors(s.hr, s.hf).normalize();
      const depth = THREE.MathUtils.clamp(camera.position.distanceTo(s.tip), 2.6, 6.5);
      if (pj.mouse.has && !pj.mouse.touch) {
        s.hp.set(pj.mouse.x, pj.mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
        s.hc.copy(camera.position).addScaledVector(s.hp, depth);
      } else {
        // No pointer: a slow kata in front of the lens.
        s.hc.copy(camera.position).addScaledVector(s.hf, depth).addScaledVector(s.hr, 0.45 * Math.sin(time * 0.5)).addScaledVector(s.hu, 0.2 * Math.sin(time * 0.9));
      }
      // The figure the tip traces round the pointer: an orbit that drifts into a figure-eight.
      const r = (0.2 + 0.05 * Math.sin(time * 0.37)) * (depth / 4) * hsc;
      const ph = time * 1.3;
      const eight = 0.5 + 0.5 * Math.sin(time * 0.21);
      s.ht
        .copy(s.hc)
        .addScaledVector(s.hr, r * Math.cos(ph))
        .addScaledVector(s.hu, r * (0.8 * (1 - eight) * Math.sin(ph) + 0.6 * eight * Math.sin(2 * ph)))
        .addScaledVector(s.hf, -0.12 * Math.sin(ph * 0.5));
      // The tip: a damped spring toward the figure.
      const K = 30;
      const C = 2 * Math.sqrt(K) * 0.72;
      s.hx.copy(s.ht).sub(D_.tip).multiplyScalar(K).addScaledVector(D_.vel, -C);
      D_.vel.addScaledVector(s.hx, hdt);
      D_.tip.addScaledVector(D_.vel, hdt);
      // The grip: drawn toward a place low and to the right of the pointer, and
      // always one blade's length behind the tip, so the tip leads.
      s.hy.copy(s.hc).addScaledVector(s.hr, 0.55 * TIP_W * hsc).addScaledVector(s.hu, -0.62 * TIP_W * hsc).addScaledVector(s.hf, -0.3 * TIP_W * hsc);
      D_.grip.lerp(s.hy, 1 - Math.exp(-hdt * 1.8));
      s.hz.copy(D_.tip).sub(D_.grip).normalize();
      D_.grip.copy(D_.tip).addScaledVector(s.hz, -TIP_W * hsc);
      // Its frame: along the blade, the edge turned toward the lens, a slow roll.
      s.hx.copy(s.hz);
      s.hy.copy(s.hu).addScaledVector(s.hx, -s.hu.dot(s.hx)).normalize();
      s.hz.crossVectors(s.hx, s.hy).normalize();
      s.m.makeBasis(s.hx, s.hy, s.hz);
      s.hq.setFromRotationMatrix(s.m);
      s.oq2.setFromAxisAngle(s.hx, Math.sin(time * 0.7) * 0.35);
      s.hq.premultiply(s.oq2);
      const h = smooth(s.hv);
      s.tip.lerp(D_.tip, h);
      s.q.slerp(s.hq, h);
      // The trail's line: where the end of the grip has been.
      s.a.set(-(TIP_W + POMMEL_W) * hsc, 0, 0).applyQuaternion(s.q);
      D_.hist.unshift(D_.hist.pop()!.copy(s.tip).add(s.a));
      D_.n = Math.min(D_.hist.length, D_.n + 1);
    } else {
      s.hvFirst = true;
      D_.n = 0;
    }
    const kg = katana.group;
    kg.quaternion.copy(s.q);
    kg.scale.setScalar(SCALE * hsc);
    s.a.set(TIP_W * hsc, 0, 0).applyQuaternion(s.q);
    kg.position.copy(s.tip).sub(s.a);
    kg.position.y += Math.sin(time * 1.1) * 0.03;
    const show = k < 0 ? smooth(seg(os, 0.05, 0.1)) : 1;
    katana.setOpacity(show);
    if (bladeLight.current) {
      bladeLight.current.position.copy(kg.position).addScaledVector(s.a, 0.6);
      colourAt(u, s.ca, s.cb);
      bladeLight.current.color.copy(s.ca);
      bladeLight.current.intensity = 5 * show;
    }
    // The glint shows only as the blade turns for a strike (below).
    glint.visible = false;

    // The trail streams from the end of the grip, so the blade itself stays
    // clear: it follows the line of flight one sword's length back, and its
    // head bends to wherever the pommel really is (spins, slashes, tricks).
    colourAt(u, s.ca, s.cb);
    const tn = trail.samples;
    const back = du(5.5);
    const u0 = Math.max(0, u - du(TIP_W + POMMEL_W));
    PATH.getPointAt(u0, s.ta);
    if (w.phase === "travel") {
      basisAt(u0, s.tb, s.tc, s.td);
      trick(k, u0, s.tb, s.tv, s.tw);
      s.ta.add(s.tv);
    }
    s.pom.copy(kg.position).addScaledVector(s.a, -POMMEL_W / TIP_W).sub(s.ta);
    for (let i = 0; i < tn; i++) {
      const ui = Math.max(0, u0 - (back * i) / (tn - 1));
      // A ribbon in the blade's own plane, widest at the pommel, narrowing as it ages.
      PATH.getPointAt(ui, s.ta);
      basisAt(ui, s.tb, s.tc, s.td);
      if (w.phase === "travel") {
        trick(k, ui, s.tb, s.tv, s.tw);
        s.ta.add(s.tv);
      }
      const near = 1 - i / (tn - 1);
      s.ta.addScaledVector(s.pom, near * near);
      // It leaves the pommel as a point and swells within a hand or two.
      const wv = 0.085 * (1 - (0.7 * i) / tn) * (0.12 + 0.88 * smooth(Math.min(1, i / (tn * 0.2))));
      s.tb.copy(s.ta).addScaledVector(s.tc, -wv);
      s.td.copy(s.ta).addScaledVector(s.tc, wv);
      trail.set(i, s.tb, s.td);
    }
    if (s.hv > 0.002 && s.dance.n > 3) {
      // Dancing: the ribbon follows the pommel's own path instead, facing the lens.
      const H = s.dance.hist;
      const n = s.dance.n;
      camera.getWorldDirection(s.tvw);
      for (let i = 0; i < tn; i++) {
        const f = (i / (tn - 1)) * (n - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(n - 1, i0 + 1);
        s.ta.lerpVectors(H[i0], H[i1], f - i0);
        s.tb.copy(H[Math.min(n - 1, i0 + 1)]).sub(H[Math.max(0, i0 - 1)]);
        s.tc.crossVectors(s.tb, s.tvw);
        if (s.tc.lengthSq() < 1e-8) s.tc.set(0, 1, 0);
        s.tc.normalize();
        const wv = 0.09 * (1 - i / tn) * hsc * (0.12 + 0.88 * smooth(Math.min(1, i / (tn * 0.2))));
        s.tb.copy(s.ta).addScaledVector(s.tc, -wv);
        s.td.copy(s.ta).addScaledVector(s.tc, wv);
        trail.set(i, s.tb, s.td);
      }
      trail.commit(s.ca, s.cb, show * smooth(s.hv));
    } else trail.commit(s.ca, s.cb, show * (1 - s.hv) * (u > 0.0005 && (k >= 0 || os >= 0.84) ? 1 : 0));

    // ── the pieces ────────────────────────────────────────────────────────
    stage.forEach((st, j) => {
      // Only this stop and its neighbours are drawn: the others are far down
      // the path, behind the grove and lost in the fog. Pure per frame, so
      // nothing is missed when one comes back into range.
      const near = j >= k - 1 && j <= k + 1;
      st.split.root.visible = near;
      if (st.piece.loose) st.piece.loose.visible = near;
      if (!near) {
        // Its lights keep exactly the level they would have (they sit outside the copies).
        const af = clamp01((u - (STATION_U[j] - du(34))) / du(34 - APPROACH - 2));
        st.piece.lights.forEach((l, i) => (l.intensity = st.lightBase[i] * af));
        return;
      }
      const U = STATION_U[j];
      const Bj = st.B;
      const m = st.rolls.length;
      const opens = s.opens;
      opens.fill(0);
      let hot = 0;
      let spark = 0;
      const breathe = Math.sin(time * 0.6 + j) * 0.02;
      if (j < k || (j === k && w.phase === "hold")) {
        // Parted, and opening a little further while it holds.
        const hold = j === k ? w.s : 1;
        // Projects: the render completes, and the parted stack closes back into one card.
        const closed = BUILD[j] === "own" ? 1 - smooth(seg(hold, 0.02, 0.2)) : 1;
        for (let jj = 0; jj < m; jj++) opens[jj] = st.debris ? (jj < m - 1 ? 0.07 : 0) : (0.3 + 0.4 * outQ(hold) + breathe) * closed;
        hot = 2.4 * (1 - 0.6 * smooth(hold));
        spark = u > U ? clamp01((u - U) / du(PASS * 1.5)) : 0;
      } else if (j === k && isCut) {
        // Each slash parts it a hair as it lands; on the flash it all falls open.
        for (let jj = 0; jj < m; jj++) {
          const [a0, b0] = slashWindow(Bj, jj);
          const end = a0 + (b0 - a0) * (jj < m - 1 ? 0.55 : 1);
          const pre = jj < m - 1 ? 0.07 * smooth(seg(cs, end, end + 0.04)) : 0;
          const post = cs < Bj.flash || st.debris ? 0 : 0.3 * smooth(seg(cs, Bj.flash, Bj.after));
          opens[jj] = pre + post + (st.debris ? 0 : breathe * seg(cs, Bj.flash, Bj.after));
          if (cs > end) hot = Math.max(hot, 1.4);
        }
        if (cs >= Bj.flash) hot = 2.4 * smooth(seg(cs, Bj.flash, Bj.flash + 0.04));
        spark = cs < Bj.flash ? 0 : (2 / 3) * seg(cs, Bj.flash, 1);
      }
      // The pieces that fall: seconds since the flash, held a beat on the
      // impact (the hit-stop), then gravity. A pure function of p.
      let tau = -1;
      if (st.debris) {
        if (j < k) tau = 9;
        else if (j === k && (w.phase === "hold" || (isCut && cs >= Bj.flash))) tau = THREE.MathUtils.clamp(secondsAt(p) - st.flashT, 0, 9);
      }
      st.tau = tau;
      const te = tau < 0 ? -1 : Math.max(0, tau - HIT_STOP);
      // Dunking: the shot rattles the rim before the blade comes.
      const wob = j === k && kindOf(j) === "hoop" ? rimShake(w) : 0;
      const rims = kindOf(j) === "hoop" ? st.find("rim") : null;
      st.split.regions.forEach((rg, r) => {
        const o = st.offsets[r].set(0, 0, 0);
        for (let jj = 0; jj < m; jj++) o.addScaledVector(st.normals[jj], rg.signs[jj] * opens[jj]);
        const M = st.mats[r];
        if (st.debris && te >= 0) {
          const b = st.debris[r];
          const ds = debrisAt(b, te);
          // About its own centre: T(c + o + p) R T(-c).
          M.makeRotationFromQuaternion(ds.q);
          s.dv.copy(b.c).applyQuaternion(ds.q);
          M.setPosition(b.c.x + o.x + ds.p.x - s.dv.x, b.c.y + o.y + ds.p.y - s.dv.y, b.c.z + o.z + ds.p.z - s.dv.z);
          o.add(ds.p);
        } else M.makeTranslation(o.x, o.y, o.z);
        if (wob && !rims?.length) {
          // No rim of its own to shake: the whole hoop nods on its pole.
          s.dw.crossVectors(UP, st.T).normalize();
          s.om.makeRotationAxis(s.dw, wob);
          s.dv.copy(STATIONS[j]).addScaledVector(st.T, 1.5);
          s.oM.makeTranslation(-s.dv.x, -s.dv.y, -s.dv.z).premultiply(s.om);
          s.om.makeTranslation(s.dv.x, s.dv.y, s.dv.z);
          s.oM.premultiply(s.om);
          M.premultiply(s.oM);
        }
        st.split.place(r, M);
      });
      if (rims && rims.length)
        rims.forEach((o) => {
          o.userData.rx ??= o.rotation.x;
          o.rotation.x = (o.userData.rx as number) + wob * 3;
        });
      st.split.glow(hot);
      st.spark.set(spark);
      st.piece.tick?.(time, st.find);

      // It builds itself as the sword nears, done before the strike begins.
      const a = clamp01((u - (U - du(34))) / du(34 - APPROACH - 2));
      if (a < 1 || st.built !== 1) {
        const mode = BUILD[j];
        for (const pt of st.parts) {
          const e = smooth(seg(a, pt.key * 0.55, pt.key * 0.55 + 0.45));
          const o = pt.o;
          o.visible = e > 0.001;
          if (mode === "rise") {
            o.position.copy(pt.pos).addScaledVector(UP, -3.4 * (1 - outBack(e)));
            o.scale.copy(pt.scl);
          } else if (mode === "drop") {
            const f = 1 - e;
            o.position.copy(pt.pos).addScaledVector(UP, 5.5 * f * f + Math.sin(Math.PI * e) * 0.15);
            o.scale.copy(pt.scl);
          } else if (mode === "grow") {
            o.position.copy(pt.pos);
            o.scale.copy(pt.scl).multiplyScalar(Math.max(0.001, outBack(e)));
          } else {
            o.position.copy(pt.pos).addScaledVector(pt.dir, 4.5 * (1 - e) * (1 - e));
            o.scale.copy(pt.scl).multiplyScalar(Math.max(0.001, 0.25 + 0.75 * e));
          }
        }
        st.built = a >= 1 ? 1 : 0;
      }
      st.piece.lights.forEach((l, i) => (l.intensity = st.lightBase[i] * a));
      if (st.piece.loose) st.piece.loose.visible = true;

      // Projects: the stack is told where the strike is. Each slash locks a
      // layer (the stack closes up a step); the last slams it nearly shut, and
      // as the hold begins it closes into the one finished card and the warm
      // light of the completed render comes up.
      if (st.piece.drive) {
        const S = st.state;
        S.time = time;
        S.build = a;
        S.current = j === k;
        S.pulses.fill(0);
        if (j < k) {
          S.collapse = 1;
          S.complete = 1;
          S.hold = 1;
        } else if (j > k || w.phase === "travel") {
          S.collapse = 0;
          S.complete = 0;
          S.hold = 0;
        } else if (isCut) {
          let c = 0;
          for (let jj = 0; jj < m; jj++) {
            const [a0, b0] = slashWindow(Bj, jj);
            const end = a0 + (b0 - a0) * (jj < m - 1 ? 0.55 : 1);
            if (jj < m - 1) c += 0.24 * outBack(smooth(seg(cs, end, end + 0.05)));
            S.pulses[jj] = cs > end ? Math.exp(-(cs - end) * 18) : 0;
          }
          c += (0.78 - 0.24 * (m - 1)) * outBack(smooth(seg(cs, Bj.flash, Bj.flash + 0.08)));
          S.collapse = c;
          S.complete = 0;
          S.hold = 0;
        } else {
          S.hold = w.s;
          S.collapse = 0.78 + 0.22 * outBack(smooth(seg(w.s, 0, 0.14)));
          S.complete = smooth(seg(w.s, 0.08, 0.22));
        }
        st.piece.drive(S, st.find);
      }

      // Amazon, between its summers: the routine cuts parcels in half, they
      // tumble and spill, then drop back onto the stack (see amazonSteps).
      if (j === AMZ && st.built === 1 && amzFx.current) {
        const am = k === AMZ && w.phase === "hold" ? amazonAt(w.s) : null;
        const on = am && am.t > 0 && am.i < ROUTINES.length;
        amzFx.current.update(on ? am.i : -1, on ? am.t : 0, amzOffset, amzParts);
      }

      // Its name: forms from the embers in the flight in and stands through the
      // cut; then, while it holds, burns away into the clean copy (holds[j]).
      const Uj = st.U;
      Uj.uTime.value = time;
      Uj.uHot.value = hot;
      if (k < j) {
        Uj.uForm.value = 0;
        Uj.uDis.value = 0;
      } else if (k === j) {
        Uj.uForm.value = w.phase === "travel" ? clamp01((w.s - 0.42) / 0.44) : 1;
        Uj.uDis.value = w.phase === "hold" ? smooth(seg(fuseT(j, w.s), 0.04, 0.55)) : 0;
      } else {
        Uj.uForm.value = 1;
        Uj.uDis.value = 1;
      }
      st.find("titleRoot").forEach((o) => {
        o.position.y = Math.sin(time * 0.8 + j) * 0.035;
        o.rotation.y = Math.sin(time * 0.45 + j) * 0.025;
      });
    });
    // ── Phase 3: weight, light, and each chapter's own world ─────────────
    s.land = 0;
    {
      const X = extras;
      // Dust where each piece of this stop lands, contact shadows under all of them,
      // and a jolt in the lens when a heavy one hits.
      X.blobs.begin();
      let puffed = false;
      stage.forEach((st, j) => {
        if (!st.debris || j < k - 1 || j > k + 1) return;
        const te = st.tau < 0 ? -1 : Math.max(0, st.tau - HIT_STOP);
        st.debris.forEach((b, r) => {
          const ds = b.st;
          const cy = b.c.y + (te >= 0 ? ds.p.y : 0);
          const cx = b.c.x + (te >= 0 ? ds.p.x : 0);
          const cz = b.c.z + (te >= 0 ? ds.p.z : 0);
          const flying = te > 0 && !b.grounded;
          const lo = flying ? Math.max(0, cy - GROUND_Y - Math.min(b.ext.y, Math.max(b.ext.x, b.ext.z))) : Math.max(0, b.c.y - b.ext.y - GROUND_Y);
          const near = 1 - smooth(clamp01(lo / 1.8));
          const wide = flying ? Math.max(b.ext.x, b.ext.z) * 2.4 : 0;
          if (b.hull.length) X.blobs.add(cx, cz, (flying ? wide : b.ext.x * 2.3) * (1 + 0.35 * lo), (flying ? wide : b.ext.z * 2.3) * (1 + 0.35 * lo), 0, (flying ? 0.55 : 0.42) * near);
          if (j !== k || r >= 8) return;
          if (te >= 0 && ds.contact >= 0 && te >= ds.contact) {
            const age = te - ds.contact;
            X.puffs.set(r, ds.at, age);
            puffed = true;
            const heft = THREE.MathUtils.clamp((b.ext.x + b.ext.y + b.ext.z) / 1.4, 0.3, 1.6);
            if (age < 0.4) s.land = Math.max(s.land, Math.min(0.16, 0.022 * ds.impact * heft) * Math.exp(-age * 13));
          } else X.puffs.set(r, ds.at, -1);
        });
      });
      X.blobs.end();
      if (!puffed) X.puffs.clear();
      X.puffs.commit(s.dc.set("#8b8172").lerp(colours[Math.max(0, k)][0], 0.12));
      X.puffs.points.visible = puffed;

      // Poker: the chips the cut throws, scattering across the floor.
      {
        const st = stage[X.TAB];
        const near = X.TAB >= k - 1 && X.TAB <= k + 1;
        const te = near && st.tau >= 0 ? Math.max(0, st.tau - HIT_STOP) : -1;
        const per = X.chipMeshes[0].instanceMatrix.count;
        X.chipMeshes.forEach((m) => (m.count = 0));
        if (te > 0)
          X.chipBodies.forEach((b, i) => {
            const ds = debrisAt(b, te);
            const m = X.chipMeshes[i % 4];
            const n = m.count;
            if (n >= per) return;
            s.oM.compose(s.dv.copy(b.c).add(ds.p), ds.q, s.dw.set(1, 1, 1));
            m.setMatrixAt(n, s.oM);
            m.count = n + 1;
          });
        X.chipMeshes.forEach((m) => {
          m.visible = m.count > 0;
          m.instanceMatrix.needsUpdate = true;
        });
      }

      /** How present stop i's own world is now: in late on the flight there, out early on the next. */
      const around = (i: number, from = 0.55) => (k === i ? (w.phase === "travel" ? smooth(seg(w.s, from, 1)) : 1) : k === i + 1 && w.phase === "travel" ? 1 - smooth(seg(w.s, 0, 0.35)) : 0);
      const flashOf = (i: number) => (k === i && isCut ? (cs >= B.flash ? Math.exp(-(cs - B.flash) * 9) : 0) : 0);

      // PennSori: the spot as a volume, the song pushing the stalks in rings, petals and notes.
      {
        const a = around(X.MIC);
        X.stageBeam.set(time, a * (1 + 1.4 * flashOf(X.MIC)));
        stage[X.MIC].find("beam").forEach((o) => (o.visible = false));
        const beat = 0.55 + 0.45 * Math.pow(Math.sin(time * 1.9), 2);
        const ring = a * (k === X.MIC && w.phase === "hold" ? beat : 0.35) + 1.6 * flashOf(X.MIC);
        const S = STATIONS[X.MIC];
        grove.setRing(S.x, S.z, time, ring);
        X.rings.set(S, time, ring, s.dd.copy(colours[X.MIC][0]).lerp(colours[X.MIC][1], 0.4));
        X.notes.set(time, a * (k === X.MIC && w.phase === "hold" ? 1 : 0.4));
      }
      // Poker: the lamp's cone over the felt.
      X.lampBeam.set(time, around(X.TAB) * 0.85);
      // Dunking: the shot traced in light late in the flight in; it drops through, the rim rattles,
      // then the blade. It lingers faintly, a memory over the wreck.
      {
        let draw = 0;
        let amt = 1;
        if (k === X.HOOP) {
          if (w.phase === "travel") draw = smooth(seg(w.s, SHOT[0], SHOT[1]));
          else {
            draw = 1;
            amt = w.phase === "cut" ? 1 - 0.75 * smooth(seg(cs, B.flash, B.after)) : 0.25;
          }
        } else if (k === X.HOOP + 1 && w.phase === "travel") {
          draw = 1;
          amt = 0.25 * (1 - seg(w.s, 0, 0.3));
        }
        X.shot.set(draw, time, amt);
      }
      // Amazon: the route of light through the bamboo, toward the stack.
      {
        let a = 0;
        if (k === AMZ) a = w.phase === "travel" ? smooth(seg(w.s, 0.05, 0.4)) : w.phase === "cut" ? 1 - 0.7 * smooth(seg(cs, 0, B.flash)) : 0.3;
        else if (k === AMZ + 1 && w.phase === "travel") a = 0.3 * (1 - seg(w.s, 0, 0.3));
        X.route.set(time, a);
      }
      // Contact: fireflies, and the ground cracking open from where the sword stands.
      X.flies.set(time, around(LAST, 0.4));
      {
        let rad = 0;
        let heat = 0;
        if (k === LAST && w.phase === "cut" && cs >= B.dash) {
          const t = seg(cs, B.dash, B.dash + 0.32);
          rad = 3.8 * outCubic(t);
          heat = 0.5 + 1.8 * Math.exp(-(cs - B.dash) * 7);
        } else if (k === LAST && w.phase === "hold") {
          rad = 3.8 + 0.4 * smooth(w.s);
          heat = 0.5 + 0.16 * Math.sin(time * 1.3);
        }
        GROUND_FX.uCrack.value.set(PLANT.x, PLANT.z, rad, heat);
      }
    }

    {
      const F = finale.U;
      F.uTime.value = time;
      F.uForm.value = k < N - 1 ? 0 : w.phase === "travel" ? clamp01((w.s - 0.42) / 0.44) : 1;
      F.uDis.value = k === N - 1 && w.phase === "hold" ? smooth(seg(fuseT(N - 1, w.s), 0.04, 0.55)) : 0;
      F.uHot.value = k === N - 1 && w.phase !== "travel" ? 0.6 : 0;
    }

    // ── the embers between names ──────────────────────────────────────────
    updateDust(w, time);

    // The finale's ripple.
    const fin = k === N - 1 ? (w.phase === "hold" ? w.s : w.phase === "cut" ? smooth(clamp01((w.s - 0.85) / 0.15)) * 0.05 : 0) : 0;
    if (finaleLight.current) finaleLight.current.intensity = k === N - 1 ? 60 * (w.phase === "travel" ? 0 : w.phase === "cut" ? smooth(w.s) : 1) : 0;
    const rip = (fin * 1.6 + time * 0.25) % 1;
    ripple.scale.setScalar(0.4 + rip * 3.5);
    (ripple.material as THREE.MeshBasicMaterial).opacity = fin > 0 ? (1 - rip) * 0.6 : 0;

    // ── the world's life ──────────────────────────────────────────────────
    (embers.mat.uniforms.uTime as { value: number }).value = time;
    (motes.mat.uniforms.uTime as { value: number }).value = time;
    shafts.set(time, (i) => 0.35 + 0.65 * Math.max(shown(i, p), i === LAST && k === LAST ? 1 : 0));

    // ── the camera ────────────────────────────────────────────────────────
    const sideOf = (i: number) => STOPS[i].side;
    if (k < 0) {
      cardPose(s.cam, s.look);
      // A punch in while the cuts land, then away after the sword.
      const punch = smooth(seg(os, 0.16, 0.24)) * (1 - smooth(seg(os, 0.6, 0.78)));
      s.cam.lerp(s.look, 0.1 * punch);
      chase(u, 1, s.cam2, s.look2);
      const m = inOut(seg(os, 0.8, 1));
      s.cam.lerp(s.cam2, m);
      s.look.lerp(s.look2, m);
    } else {
      // Closer in while it is still threading the last piece, so nothing of it crosses the lens.
      chase(u, sideOf(k), s.cam, s.look, k > 0 && w.phase === "travel" ? smooth(seg(w.s, 0.28, 0.55)) : 1);
      // The camera follows the tricks, with intent: it leans after the blade.
      if (w.phase === "travel") {
        s.cam.addScaledVector(s.off, 0.45);
        s.look.addScaledVector(s.off, 0.85);
      }
      if (w.phase === "travel" && k > 0) {
        holdPose(k - 1, 1, sideOf(k - 1), s.a, s.b);
        const m = inOut(clamp01(w.s / 0.38));
        s.cam.lerpVectors(s.a, s.cam, m);
        s.look.lerpVectors(s.b, s.look, m);
      }
      if (k === N - 1) {
        plantPose(w.phase === "hold" ? w.s : 0, s.cam2, s.look2);
        // Settled on the ground before the plunge, so the strike lands in frame.
        const m = w.phase === "travel" ? 0 : w.phase === "cut" ? inOut(seg(w.s, 0.04, B.windup)) : 1;
        s.cam.lerp(s.cam2, m);
        s.look.lerp(s.look2, m);
      } else {
        // A close pass: late in the approach the camera tucks in by the blade, then turns to the piece.
        if (w.phase === "travel" && w.s > 0.55) s.look.lerp(s.v.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y), 0.5 * smooth((w.s - 0.55) / 0.45));
        if (w.phase !== "travel") {
          if (w.phase === "cut") s.look.lerp(s.v.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y), 0.55);
          holdPose(k, w.phase === "hold" ? w.s : 0, sideOf(k), s.cam2, s.look2);
          const m = w.phase === "cut" ? inOut(clamp01((w.s - 0.45) / 0.55)) : 1;
          s.cam.lerp(s.cam2, m);
          s.look.lerp(s.look2, m);
        }
      }
    }
    // ── the strike's camera: hard cuts ─────────────────────────────────────
    let roll = 0;
    let shake = 0;
    const side = sideOf(Math.max(0, k));
    if (k < 0) {
      // The opening's cuts: a jolt on each, the last the hardest.
      OPEN_SLASH.forEach(([a0, b0], j) => {
        const end = a0 + (b0 - a0) * (j < 2 ? 0.6 : 1);
        shake = Math.max(shake, (j < 2 ? 0.12 : 0.26) * (1 - seg(os, end, end + 0.05)) * (os > end ? 1 : 0));
      });
    }
    if (isCut && cs >= B.approach && cs < B.windup) {
      // Hard cut: close on the blade as its edge turns forward (or, at the end,
      // as it gathers itself above the ground), pushing in.
      const push = seg(cs, B.approach, B.windup);
      s.a.set(TIP_W * 0.55, 0, 0).applyQuaternion(s.q);
      s.b.copy(kg.position).add(s.a);
      s.cam.copy(s.b).addScaledVector(s.Z, side * (2.3 - 0.6 * push)).addScaledVector(UP, 0.34).addScaledVector(s.X, 0.15);
      s.look.copy(s.b).addScaledVector(s.X, 0.35);
      roll = 0.3 * side;
    } else if (isCut && !last && cs >= B.windup) {
      const St = STATIONS[k];
      const f = FRAME[k];
      basisAt(STATION_U[k], s.sx, s.sy, s.sz);
      if (cs < B.flash) {
        // Hard cut on every slash: from the side, square to the cut, each from
        // a new angle (the other side, high, low) as it dashes through.
        const j = sl ? sl.j : 0;
        const sd = side * (j % 2 === 0 ? 1 : -1);
        const lift = j === 1 ? 1.1 : j === 2 ? -0.35 : 0;
        s.cam.copy(St).addScaledVector(s.sz, sd * f.d * 0.95).addScaledVector(UP, f.h * 0.6 + 0.3 + lift).addScaledVector(s.sx, -f.d * (0.1 + 0.12 * j));
        s.look.copy(St).addScaledVector(UP, f.y);
        roll = -0.08 * sd * (j === 2 ? -1.6 : 1);
        shake = cs > B.dash ? 0.16 : 0.04;
        // A jolt as each earlier slash lands.
        for (let jj = 0; jj < B.m - 1; jj++) {
          const [a0, b0] = slashWindow(B, jj);
          const end = a0 + (b0 - a0) * 0.55;
          if (cs > end) shake = Math.max(shake, 0.13 * (1 - seg(cs, end, end + 0.05)));
        }
      } else {
        // Hard cut: the other side, as it falls open; then round into the film's hold.
        holdPose(k, 0, -side, s.cam, s.look);
        holdPose(k, 0, side, s.cam2, s.look2);
        const m = inOut(seg(cs, B.after - 0.06, 1));
        s.cam.lerp(s.cam2, m);
        s.look.lerp(s.look2, m);
        shake = 0.2 * (1 - seg(cs, B.flash, B.flash + 0.12));
      }
    } else if (isCut && last && cs >= B.windup) {
      // Hard cut back to the ground: it comes down into frame and plants.
      s.look.addScaledVector(UP, 1.4 * (1 - smooth(seg(cs, B.windup, B.dash))));
      if (cs > B.dash) shake = 0.24 * (1 - seg(cs, B.dash, B.dash + 0.16));
    }

    // Amazon, between summers: a punch in on the key cut, a jolt on every cut.
    if (amzFx.current && k === AMZ && w.phase === "hold") {
      const am = amazonAt(w.s);
      if (am.t > 0 && am.i < ROUTINES.length) {
        const kt = amzFx.current.keyT(am.i);
        const punch = smooth(seg(am.t, kt - 0.12, kt - 0.02)) * (1 - smooth(seg(am.t, kt + 0.06, kt + 0.2)));
        s.cam.lerp(s.look, 0.2 * punch);
        roll += 0.05 * punch * (am.i === 0 ? 1 : -1);
        shake = Math.max(shake, amzFx.current.shake(am.i, am.t));
      }
    }

    // Heavy debris landing jolts the lens.
    shake = Math.max(shake, s.land);
    // Never quite still: a weighty, handheld drift.
    s.cam.x += Math.sin(time * 0.47) * 0.05 + Math.sin(time * 1.21) * 0.008;
    s.cam.y += Math.sin(time * 0.39 + 1.3) * 0.04;
    s.cam.z += Math.sin(time * 0.27) * 0.035;
    s.look.x += Math.sin(time * 0.33) * 0.05;
    s.look.y += Math.cos(time * 0.29) * 0.04;
    if (shake > 0) {
      const sk = p * 5000;
      s.cam.x += (hash(sk) - 0.5) * shake;
      s.cam.y += (hash(sk + 3.3) - 0.5) * shake;
      s.look.x += (hash(sk + 7.1) - 0.5) * shake * 0.5;
    }
    s.cam.y = Math.max(s.cam.y, GROUND_Y + 0.35);
    camera.position.copy(s.cam);
    camera.lookAt(s.look);
    if (roll) camera.rotateZ(roll);

    // The landing's light: the card's halo, the sheen that invites a scroll, its shadow, moonlight, leaves by the lens.
    landing.group.visible = k < 0;
    if (k < 0) {
      cardFloat(os, time, s.cardM);
      landing.set({
        card: s.cardM,
        time,
        cam: camera as THREE.PerspectiveCamera,
        dist: camera.position.length(),
        halo: 1 - smooth(seg(os, 0.13, 0.2)),
        sheen: (1 - smooth(seg(os, 0, 0.04))) * (pj.locked ? 0 : 1),
        pool: 1 - smooth(seg(os, 0.45, 0.7)),
        shafts: 1 - smooth(seg(os, 0.7, 1)),
        leaves: 1 - smooth(seg(os, 0.55, 0.85)),
      });
    }

    // The grove's wind, the stalks the blade has passed, the leaves, the moon.
    grove.set(time);
    grove.setCuts(u, du);
    camera.getWorldDirection(s.v);
    leafFall.set(time, s.c.copy(camera.position).addScaledVector(s.v, 5), (scene.fog as THREE.FogExp2).color, s.cb.set("#5f7f4a").lerp(colours[Math.max(0, k)][0], 0.12));
    // The moon, at infinity; whole and framed at the finale, cloud drifting across it.
    // Only where the sky opens: the finale's clearing (in the grove it would hang over the pieces).
    const moonAmt = k === LAST && !WORLDS_ON ? (w.phase === "travel" ? smooth(seg(w.s, 0.3, 0.8)) : 1) : 0;
    extras.moon3.set(camera.position, moonDir(size.width / Math.max(1, size.height), s.v), 3.3, time, 1, moonAmt);
    // On the landing, no leaf crosses the portrait.
    leafFall.avoid(s.v.set(0, 0, 0), k < 0 ? 1 - smooth(seg(os, 0.12, 0.3)) : 0);

    // The card leans a little toward the pointer: a spring, so it settles rather than snaps.
    {
      const want = pj.mouse.has && !pj.mouse.touch && k < 0 ? 1 : 0;
      const tx = pj.mouse.x * 0.16 * want;
      const ty = pj.mouse.y * 0.11 * want;
      const dt = Math.min(delta, 0.05);
      const K = 38;
      const D = 2 * Math.sqrt(K) * 0.9;
      s.tilt.vx += (K * (tx - s.tilt.x) - D * s.tilt.vx) * dt;
      s.tilt.vy += (K * (ty - s.tilt.y) - D * s.tilt.vy) * dt;
      s.tilt.x += s.tilt.vx * dt;
      s.tilt.y += s.tilt.vy * dt;
    }
    if (cardKey.current) cardKey.current.intensity = k < 0 ? 2.1 * (1 - smooth(seg(os, 0.55, 0.85))) : 0;
    // The card: floats, is cut three ways, its pieces part, tumble and burn away into embers.
    const ocard = opening.split;
    ocard.root.visible = k < 0;
    if (k < 0) {
      ocard.regions.forEach((_, r) => ocard.place(r, cardRegionMatrix(r, os, time, s.oM)));
      let hot = 0;
      OPEN_SLASH.forEach(([a0, b0], j) => {
        const end = a0 + (b0 - a0) * (j < 2 ? 0.6 : 1);
        if (os > end) hot = Math.max(hot, 2.2);
      });
      ocard.glow(hot);
      opening.U.uDis.value = seg(os, 0.62, 0.9);
      opening.U.uHot.value = hot;
      opening.U.uTime.value = time;
    }

    // ── grade: each stop's own colours, blended across the flight into it ─
    const ga = k <= 0 ? OPENING_GRADE : STOPS[k - 1].grade;
    const gb = k < 0 ? OPENING_GRADE : STOPS[k].grade;
    const gt = k < 0 ? 0 : w.phase === "travel" ? smooth(clamp01((w.s - 0.15) / 0.7)) : 1;
    mixGrade(ga, gb, gt, s.g as unknown as Record<string, THREE.Color | THREE.Vector3>);
    (scene.background as THREE.Color).copy(s.g.fog);
    (scene.fog as THREE.FogExp2).color.copy(s.g.fog);
    (scene.fog as THREE.FogExp2).density = k < 0 ? 0.025 : 0.042;
    // What lies beyond the bamboo comes up on the approach and sinks back on the way out.
    let vista = 0;
    worlds.list.forEach(({ k: j, wd }) => {
      const show = k === j ? (w.phase === "travel" ? smooth(seg(w.s, 0.3, 0.85)) : 1) : k === j + 1 && w.phase === "travel" ? 1 - smooth(seg(w.s, 0.06, 0.42)) : 0;
      vista = Math.max(vista, show);
      wd.set(show, time, s.g.fog);
    });
    // The far ridges are flat black cards: they'd stand in front of it.
    ridges.group.visible = vista < 0.002;
    mist.set(time, s.mistC.copy(s.g.sky).lerp(WHITE, 0.12));
    grade.shadows.copy(s.g.shadows);
    grade.highlights.copy(s.g.highlights);
    // The anime beat: the grade snaps harder, bloom and fringing spike on the impact.
    const amT = k === AMZ && w.phase === "hold" ? amazonAt(w.s).t : 0;
    const impact = isCut
      ? Math.exp(-Math.pow((cs - B.invert) / 0.05, 2))
      : k < 0
        ? Math.exp(-Math.pow((os - 0.575) / 0.03, 2))
        : amT > 0 && amzFx.current
          ? 0.85 * amzFx.current.impact(amazonAt(w.s).i, amT)
          : 0;
    // The sword's aura: banked at rest, up in flight, flaring as it strikes.
    {
      const lit = k < 0 ? smooth(seg(os, 0.05, 0.1)) : 1;
      const power = lit * ((k >= 0 && w.phase === "hold" ? 0.7 : 0.95) + 0.25 * cine + 0.6 * impact);
      colourAt(u, s.ca, s.cb);
      swordAura.update(time, camera, s.ca, s.cb, power);
      katana.charge(s.ca, 0.16 * power);
    }
    grade.saturation = 1.06 + 0.36 * cine + 0.2 * impact;
    grade.contrast = 0.2 + 0.14 * cine;
    if (bloom.current) bloom.current.intensity = 0.8 + 0.55 * cine + 1.25 * impact;
    if (ca.current) ca.current.offset.set(0.0007 + 0.006 * impact, 0.0004 + 0.0036 * impact);
    if (hemi.current) {
      hemi.current.color.copy(s.g.sky);
      hemi.current.groundColor.copy(s.g.ground);
    }
    if (key.current) {
      key.current.color.copy(s.g.key);
      key.current.position.copy(s.cam).add(s.v.set(-5, 7, 2));
      key.current.target.position.copy(s.look);
      key.current.target.updateMatrixWorld();
    }
    // The chapter's key (it casts the shadows) and its rim, blended across the
    // flight like the grade. The key is set in the world, not on the camera,
    // so shadows hold still; the rim stays behind whatever the lens looks at.
    {
      const KL = extras.keyL;
      const ia = k <= 0 ? -1 : k - 1;
      const ib = k < 0 ? -1 : k;
      const lightDir = (i: number, out: THREE.Vector3) => {
        if (i === LAST) {
          // From the moon's side of the sky, but high enough that its glare on
          // the wet floor falls below the frame, not across the planted sword.
          moonDir(size.width / Math.max(1, size.height), out).setY(0).normalize();
          return out.multiplyScalar(Math.cos(0.68)).addScaledVector(UP, Math.sin(0.68)).normalize();
        }
        const L = i < 0 ? LIT_OPEN : LIT[i];
        const sd = i < 0 ? 1 : STOPS[i].side;
        const T = i < 0 ? s.v.set(0, 0, -1) : stage[i].T;
        out.copy(T).negate().setY(0).normalize().applyAxisAngle(UP, sd * (0.75 + L.az));
        return out.multiplyScalar(Math.cos(L.el)).addScaledVector(UP, Math.sin(L.el)).normalize();
      };
      lightDir(ia, s.kd);
      lightDir(ib, s.kd2);
      s.kd.lerp(s.kd2, gt).normalize();
      const La = ia < 0 ? LIT_OPEN : LIT[ia];
      const Lb = ib < 0 ? LIT_OPEN : LIT[ib];
      const ca = ia < 0 ? litOpenCol : litCol[ia];
      const cb = ib < 0 ? litOpenCol : litCol[ib];
      KL.light.color.copy(ca[0]).lerp(cb[0], gt);
      KL.rim.color.copy(ca[1]).lerp(cb[1], gt);
      // A flare of the key on the impact, as if the cut threw light.
      KL.light.intensity = (La.ki + (Lb.ki - La.ki) * gt) * (1 + 0.5 * impact);
      KL.rim.intensity = La.ri + (Lb.ri - La.ri) * gt;
      // What the shadows cover: the card's floor; on the flight, round the blade;
      // at a stop, the piece and where its pieces fall.
      let R = 8;
      if (k < 0) s.kc.set(0, GROUND_Y, -2.5);
      else {
        const Rk = k < N - 1 ? FRAME[k].d * 0.55 + 3.6 : 8.5;
        s.v.copy(STATIONS[k]);
        if (w.phase === "travel") {
          s.kc.copy(s.tip);
          if (k > 0) s.kc.lerpVectors(STATIONS[k - 1], s.tip, inOut(seg(w.s, 0, 0.38)));
          const e = smooth(seg(w.s, 0.55, 1));
          s.kc.lerp(s.v, e);
          R = 8 + (Rk - 8) * e;
        } else {
          s.kc.copy(s.v);
          R = Rk;
        }
      }
      // Behind what the lens looks at, up a little.
      s.kr.copy(camera.position).sub(s.look).setY(0).normalize().negate().addScaledVector(UP, 0.7).normalize();
      KL.aim(s.kc, s.kd, s.kr, R);
    }
    // Depth of field, per chapter: Poker's is lighter.
    {
      const ia = k <= 0 ? 0 : k - 1;
      const ib = k < 0 ? 0 : k;
      s.fr = FOCUS_RANGE[ia] + (FOCUS_RANGE[ib] - FOCUS_RANGE[ia]) * gt;
      // Beyond the bamboo there is something to see: softened, not dissolved.
      if (dof.current) dof.current.bokehScale = (BOKEH[ia] + (BOKEH[ib] - BOKEH[ia]) * gt) * (1 - 0.68 * vista);
    }

    // Focus: the card, the blade, then the piece.
    if (dof.current) {
      s.a.set(TIP_W * 0.5, 0, 0).applyQuaternion(s.q);
      const blade = s.b.copy(kg.position).add(s.a);
      if (k < 0) s.focus.set(0, 0, 0).lerp(blade, smooth(clamp01((w.s - 0.45) / 0.55)));
      else if (k === N - 1) s.focus.copy(blade).lerp(s.v.copy(STATIONS[LAST]).setY(GROUND_Y + 1.2), w.phase === "travel" ? 0 : 1);
      else if (w.phase === "travel") s.focus.copy(blade).lerp(STATIONS[k], smooth(clamp01((w.s - 0.62) / 0.38)));
      else if (isCut && cs >= B.approach && cs < B.windup) s.focus.copy(blade);
      else s.focus.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y);
      // Hovering by the pointer: on the blade.
      if (s.hv > 0.01) s.focus.lerp(blade, smooth(s.hv));
      dof.current.target?.copy(s.focus);
    }

    // ── R: the names, whole, where nothing covers them ──────────────────────
    let focusSet = false;
    {
      const cam = camera as THREE.PerspectiveCamera;
      const aspect = size.width / Math.max(1, size.height);
      const phone = size.width < 760 || aspect < 0.95;
      holds.forEach((H, j) => {
        // Forming while j holds; burning away as the sword leaves for the next stop.
        let form = 0;
        let dis = 0;
        if (k === j && w.phase === "hold") form = smooth(seg(fuseT(j, w.s), 0.3, 1));
        else if (k === j + 1 && w.phase === "travel" && w.s < 0.3) {
          form = 1;
          dis = seg(w.s, 0, 0.25);
        }
        const on = form > 0.001 && dis < 0.999;
        H.holder.visible = on;
        if (!on) return;
        // In the lens's own frame, at the depth of what it's looking at, so it
        // stays in focus; sized to the screen, not the world.
        const at = j < N - 1 ? s.v.copy(STATIONS[j]).addScaledVector(UP, FRAME[j].y) : s.v.copy(STATIONS[LAST]).setY(GROUND_Y + 1.2);
        // Well in front of the piece, where nothing stands between it and the lens.
        const dAt = cam.position.distanceTo(at);
        const D = THREE.MathUtils.clamp(dAt * 0.6, 2.2, 9);
        const hV = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
        const wV = hV * aspect;
        // Beside the panel (it's on the right), or above it on a phone.
        const nx = phone ? 0 : -0.34;
        const ny = phone ? 0.6 : 0.42;
        const cap = Math.min((wV * (phone ? 0.78 : 0.34)) / H.width, hV * (phone ? 0.075 : 0.12));
        H.holder.quaternion.copy(cam.quaternion);
        s.oq2.setFromAxisAngle(ZAXIS, Math.sin(time * 0.5 + j) * 0.012);
        H.holder.quaternion.multiply(s.oq2);
        H.holder.position
          .set((nx * wV) / 2, (ny * hV) / 2 + Math.sin(time * 0.8 + j) * 0.004 * hV, -D)
          .applyQuaternion(cam.quaternion)
          .add(cam.position);
        H.holder.scale.setScalar(cap);
        H.holder.updateMatrixWorld(true);
        const U = H.U;
        U.uForm.value = form;
        U.uDis.value = dis;
        U.uTime.value = time;
        U.uHot.value = 0;
        U.uStart.value.copy(H.start).applyMatrix4(H.root.matrixWorld);
        U.uDir.value.copy(H.end).applyMatrix4(H.root.matrixWorld).sub(U.uStart.value);
        U.uLen.value = Math.max(0.01, U.uDir.value.length());
        U.uDir.value.normalize();
        const L = H.local;
        const out = H.samples;
        const mw = H.root.matrixWorld.elements;
        for (let i = 0; i < L.length; i += 3) {
          const x = L[i];
          const y = L[i + 1];
          const z = L[i + 2];
          out[i] = mw[0] * x + mw[4] * y + mw[8] * z + mw[12];
          out[i + 1] = mw[1] * x + mw[5] * y + mw[9] * z + mw[13];
          out[i + 2] = mw[2] * x + mw[6] * y + mw[10] * z + mw[14];
        }
        H.placed = true;
        // Focus wide enough to hold the word and the piece behind it both sharp.
        if (dof.current) {
          const wgt = form * (1 - dis);
          s.focus.lerp(s.tc.copy(H.holder.position).lerp(at, 0.5), wgt);
          dof.current.target?.copy(s.focus);
          dof.current.cocMaterial.focusRange = s.fr + (dAt - D) * 1.1 * wgt;
          focusSet = true;
        }
        // Amazon's summer, under its name: it rolls over to the next year between checkpoints.
        if (H.years.length) {
          const am = k === AMZ && w.phase === "hold" ? amazonAt(w.s) : { i: YEARS.length - 1, t: 0 };
          const yr = ROUTINES[Math.min(am.i, ROUTINES.length - 1)].year;
          const e = am.t > 0 ? inOut(seg(am.t, yr[0], yr[1])) : 0;
          H.years.forEach((pv, yi) => {
            let rot = Math.PI / 2;
            let sc = 0.001;
            if (yi === am.i) {
              rot = -e * (Math.PI / 2);
              sc = form * (1 - 0.25 * e);
            } else if (yi === am.i + 1 && am.t > 0) {
              rot = (1 - e) * (Math.PI / 2);
              sc = 0.75 + 0.25 * e + 0.12 * Math.sin(Math.PI * e);
            }
            pv.visible = sc > 0.01 && Math.abs(rot) < Math.PI / 2 - 0.02;
            pv.rotation.x = rot;
            pv.scale.setScalar(Math.max(0.001, sc));
          });
        }
      });
      if (!focusSet && dof.current) dof.current.cocMaterial.focusRange = s.fr;
    }

    // ── the overlays ──────────────────────────────────────────────────────
    const d = s.dom;
    if (pj.intro) {
      const io = k < 0 ? 1 - smooth(clamp01(w.s / 0.08)) : 0;
      const q = Math.round(io * 100);
      if (d.intro !== q) {
        d.intro = q;
        pj.intro.style.opacity = String(io);
        pj.intro.style.visibility = io > 0.01 ? "visible" : "hidden";
      }
    }
    const now = k;
    if (d.chapter !== now) {
      d.chapter = now;
      pj.chapters.forEach((el, i) => el?.classList.toggle("is-now", i === now));
    }
    for (let j = 0; j < N; j++) {
      const [a, b] = span(j);
      const f = clamp01((p - a) / (b - a));
      const q = Math.round(f * 200);
      if (d.fill[j] !== q && pj.fills[j]) {
        d.fill[j] = q;
        pj.fills[j]!.style.transform = `scaleX(${f.toFixed(3)})`;
      }
    }
    // The title card: lands with the cut, gives way to the panel.
    // An anime title card: it slams in on the flash, over-scaled, with a shudder,
    // and its brush stroke tears across behind it.
    let tk = -1;
    let to = 0;
    let slam = 0;
    let stroke = 0;
    let jx = 0;
    let jy = 0;
    if (k >= 0) {
      const landed = w.phase === "cut" ? seg(cs, B.flash, B.flash + 0.025) : w.phase === "hold" ? 1 : 0;
      const leave = w.phase === "hold" ? smooth(clamp01((w.s - 0.12) / 0.3)) : 0;
      to = landed * (1 - leave);
      tk = k;
      if (w.phase === "cut") {
        slam = 0.55 * (1 - outBack(seg(cs, B.flash, B.flash + 0.07)));
        stroke = outCubic(seg(cs, B.flash + 0.01, B.flash + 0.09));
        const sh = 8 * (1 - seg(cs, B.flash, B.flash + 0.1));
        if (sh > 0 && cs >= B.flash) {
          jx = (hash(p * 6000) - 0.5) * sh;
          jy = (hash(p * 6000 + 2.2) - 0.5) * sh;
        }
      } else if (w.phase === "hold") stroke = 1;
    }
    if (d.title !== tk && pj.title && tk >= 0) {
      d.title = tk;
      if (pj.titleText) pj.titleText.textContent = STOPS[tk].label;
      if (pj.titleIndex) pj.titleIndex.textContent = String(tk + 1).padStart(2, "0");
      pj.title.style.setProperty("--c", STOPS[tk].sword[0]);
    }
    const tkey = `${to.toFixed(2)}|${slam.toFixed(3)}|${stroke.toFixed(3)}|${jx.toFixed(1)}|${jy.toFixed(1)}`;
    if (d.titleKey !== tkey && pj.title) {
      d.titleKey = tkey;
      pj.title.style.opacity = String(to);
      pj.title.style.transform = `translate(calc(-50% + ${jx.toFixed(1)}px), ${jy.toFixed(1)}px) scale(${(1 + slam).toFixed(3)}) rotate(${(-2 * (1 - stroke * 0.5)).toFixed(2)}deg)`;
      pj.title.style.letterSpacing = "0.04em";
      pj.title.style.setProperty("--stroke", stroke.toFixed(3));
    }
    for (let j = 0; j < N; j++) {
      const el = pj.panels[j];
      if (!el) continue;
      const o = shown(j, p);
      const q = Math.round(o * 100);
      if (d.panel[j] !== q) {
        d.panel[j] = q;
        el.style.opacity = String(o);
        el.style.visibility = o > 0.01 ? "visible" : "hidden";
        el.style.transform = `translateY(${((1 - o) * 14).toFixed(1)}px)`;
      }
    }
    // Amazon's summers in its panel: cross-faded as the year rolls over.
    {
      const am = k === AMZ && w.phase === "hold" ? amazonAt(w.s) : k > AMZ ? { i: YEARS.length - 1, t: 0 } : { i: 0, t: 0 };
      const yr = ROUTINES[Math.min(am.i, ROUTINES.length - 1)].year;
      const e = am.t > 0 ? seg(am.t, yr[0] - 0.03, yr[1] + 0.03) : 0;
      const key = am.i * 1000 + Math.round(e * 100);
      if (d.page[AMZ] !== key) {
        d.page[AMZ] = key;
        pj.yearEls.forEach((el, yi) => {
          if (!el) return;
          // Out as the next comes in, overlapping a moment: the body is never empty.
          const o = yi === am.i ? 1 - smooth(seg(e, 0.2, 0.8)) : yi === am.i + 1 ? smooth(seg(e, 0.2, 0.8)) : 0;
          el.style.opacity = o.toFixed(3);
          el.style.visibility = o > 0.01 ? "visible" : "hidden";
          el.style.transform = `translateY(${(yi === am.i ? -10 * e : 10 * (1 - e)).toFixed(1)}px)`;
        });
      }
    }

    // Any other stop's pages (Projects, once it has several): cross-faded
    // midway through each move between its checkpoints.
    for (const kk in pj.pageEls) {
      const j = Number(kk);
      const els = pj.pageEls[j];
      if (!els || els.length < 2) continue;
      const pg = k === j && w.phase === "hold" ? pageAt(j, w.s) : k > j ? { i: els.length - 1, t: 0 } : { i: 0, t: 0 };
      const e = smooth(seg(pg.t, 0.3, 0.7));
      const key = pg.i * 1000 + Math.round(e * 100);
      if (d.page[j] === key) continue;
      d.page[j] = key;
      els.forEach((el, yi) => {
        if (!el) return;
        const o = yi === pg.i ? 1 - e : yi === pg.i + 1 ? e : 0;
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o > 0.01 ? "visible" : "hidden";
        el.style.transform = `translateY(${(yi === pg.i ? -10 * e : 10 * (1 - e)).toFixed(1)}px)`;
      });
    }

    // ── the anime strike: fire, smoke, debris, speed lines, the frames ──────
    {
      const holding = k >= 0 && w.phase === "hold";
      const live = isCut || (holding && w.s < 0.4);
      const St = k >= 0 ? STATIONS[k] : STATIONS[0];
      const f = k >= 0 && !last ? FRAME[k] : { d: 6, h: 1, y: 0.4 };
      const size = f.d / 6;
      if (k >= 0) basisAt(STATION_U[k], s.sx, s.sy, s.sz);
      s.tint.copy(k >= 0 ? colours[k][0] : colours[0][0]);
      // The centre of the action: the piece, or where the sword plants.
      s.c.copy(St).addScaledVector(UP, last ? 0.4 : f.y);

      // The slash: a crescent of cel fire about the grip, from where the blade
      // was a moment ago to where it is now, travelling with the sword; one per slash.
      const ac = fx.arc;
      ac.visible = isCut && !last && !!sl && cs > B.windup && cs < B.flash + 0.06 && !(sl.r > 0.35);
      if (ac.visible && sl) {
        ac.position.copy(kg.position);
        s.m.makeBasis(s.X, s.Y, s.Z);
        ac.quaternion.setFromRotationMatrix(s.m);
        const d = sl.done ? 1 : sl.d;
        const head = arcAt(swingD(d));
        const tail = arcAt(swingD(Math.max(0, d - 0.5)));
        fx.arcMat.uniforms.uHead.value = Math.max(head, tail + 0.02);
        const fadeAfter = sl.done ? 1 - seg(cs, B.dash, B.flash) : sl.r > 0 ? 1 - seg(sl.r, 0, 0.35) : 1;
        fx.arcMat.uniforms.uTail.value = Math.min(tail, head) * fadeAfter;
        fx.arcMat.uniforms.uFade.value = (sl.done ? 1 - seg(cs, B.invert, B.flash + 0.06) : 1) * (sl.r > 0 ? 1 - seg(sl.r, 0, 0.35) : 1);
        fx.arcMat.uniforms.uTime.value = time;
      }
      // The cut lines in fire across the piece (or the card), turned to the lens.
      const streakAt = (i: number, centre: THREE.Vector3, dir: THREE.Vector3, len: number, width: number, head: number, fade: number) => {
        const mesh = fx.streaks[i];
        mesh.visible = head > 0.001 && fade > 0.001;
        if (!mesh.visible) return;
        mesh.position.copy(centre);
        s.v.copy(dir).normalize();
        s.tc.copy(camera.position).sub(mesh.position);
        s.tc.addScaledVector(s.v, -s.tc.dot(s.v)).normalize();
        s.tb.crossVectors(s.tc, s.v).normalize();
        s.m.makeBasis(s.v, s.tb, s.tc);
        mesh.quaternion.setFromRotationMatrix(s.m);
        mesh.scale.set(len, width, 1);
        const um = (mesh.material as THREE.ShaderMaterial).uniforms;
        um.uHead.value = head;
        um.uFade.value = fade;
        um.uTime.value = time;
      };
      fx.streaks.forEach((m) => (m.visible = false));
      if (k < 0) {
        // The opening: each cut drawn across the card as the blade passes.
        opening.lines.forEach((l, j) => {
          const [a0, b0] = OPEN_SLASH[j];
          const d = j < 2 ? seg(os, a0, a0 + (b0 - a0) * 0.6) : seg(os, a0, b0);
          s.td.copy(l.at).setZ(0.06);
          streakAt(j, s.td, l.dir, 5.4, 0.4, outCubic(d), 1 - seg(os, 0.62, 0.78));
        });
      } else if (isCut && !last) {
        const st = stage[k];
        for (let jj = 0; jj < B.m; jj++) {
          const [a0, b0] = slashWindow(B, jj);
          const lastS = jj === B.m - 1;
          const end = a0 + (b0 - a0) * (lastS ? 1 : 0.55);
          const from = lastS ? B.invert : end;
          streakAt(jj, s.c, st.inPlane[jj], f.d * 1.15, (lastS ? 0.5 : 0.36) * size, outCubic(seg(cs, from, from + 0.05)), 1 - seg(cs, B.flash + 0.12, 0.99));
        }
      }
      // The shock ring.
      const rg = fx.ring;
      const rt = seg(cs, last ? B.dash : B.flash, (last ? B.dash : B.flash) + 0.16);
      rg.visible = isCut && rt > 0 && rt < 1;
      if (rg.visible) {
        rg.position.copy(s.c);
        rg.quaternion.copy(camera.quaternion);
        rg.scale.setScalar(0.5 + f.d * 0.95 * outCubic(rt));
        fx.ringMat.uniforms.uFade.value = 1 - rt;
        fx.ringMat.uniforms.uTime.value = time;
      }
      // Cel smoke, faintly lit by the fire.
      const from = last ? B.dash : B.flash;
      fx.smoke.forEach((sp, i) => {
        const t = isCut ? seg(cs, from + i * 0.008, 1) * 0.8 : holding && w.s < 0.4 ? 0.8 + 0.2 * seg(w.s, 0, 0.4) : 0;
        sp.visible = live && t > 0 && t < 1;
        if (!sp.visible) return;
        const a = (i / SMOKE) * Math.PI * 2 + k;
        s.v.copy(s.sz).multiplyScalar(Math.cos(a)).addScaledVector(last ? UP : s.sy, Math.abs(Math.sin(a)) * (last ? 0.6 : 1) * Math.sign(Math.sin(a) || 1));
        sp.position.copy(s.c).addScaledVector(s.v, (0.5 + 2.2 * outCubic(t)) * size);
        if (last) sp.position.y = GROUND_Y + 0.3 + 0.8 * t * size;
        const sc = (0.45 + 1.05 * outCubic(t)) * (0.7 + hash(i * 3.3 + k) * 0.6) * size;
        sp.scale.set(sc, sc, 1);
        sp.material.color.setRGB(0.95, 0.93, 0.92).lerp(s.tint, last ? 0.55 : 0.28);
        if (last) sp.scale.multiplyScalar(0.6);
        sp.material.opacity = 0.9 * Math.min(1, t * 6) * (1 - smooth(seg(t, 0.5, 1)));
        sp.material.rotation = a + t;
      });
      // Debris, outlined.
      const dOn = live && (isCut ? cs > from : true);
      fx.shardFill.visible = fx.shardOut.visible = dOn;
      if (dOn) {
        const t = isCut ? seg(cs, from, 1) * 0.75 : 0.75 + w.s * 0.6;
        for (let i = 0; i < SHARDS; i++) {
          const sgn = hash(i + 1.7) < 0.5 ? -1 : 1;
          s.v.copy(s.sz).multiplyScalar(sgn * (0.6 + hash(i + 2.9)))
            .addScaledVector(s.sy, (hash(i + 4.1) - 0.5) * 2.2)
            .addScaledVector(s.sx, (hash(i + 6.3) - 0.2) * 1.4);
          const dd = outCubic(Math.min(1, t * 1.3)) * (1.6 + hash(i + 8.8) * 3) * size;
          const dm = fx.dummy;
          dm.position.copy(s.c).addScaledVector(s.v, dd);
          dm.position.y = Math.max(GROUND_Y + 0.08, dm.position.y - 1.6 * t * t * size);
          dm.rotation.set(t * 9 + i, t * 7 + i * 2, 0);
          // They clear away before the hold settles (and between Amazon's summers), not all at once.
          const clear = holding ? 1 - smooth(seg(w.s, 0.22 + 0.1 * hash(i + 3.7), 0.4)) : 1;
          dm.scale.setScalar(Math.max(0.0001, (0.06 + 0.1 * hash(i + 9.9)) * size * (1 - 0.5 * t) * clear));
          dm.updateMatrix();
          fx.shardFill.setMatrixAt(i, dm.matrix);
          dm.scale.multiplyScalar(1.12);
          dm.updateMatrix();
          fx.shardOut.setMatrixAt(i, dm.matrix);
        }
        fx.shardFill.instanceMatrix.needsUpdate = true;
        fx.shardOut.instanceMatrix.needsUpdate = true;
      }

      // The glint runs down the edge while it turns.
      if (isCut && cs >= B.approach && cs < B.windup) {
        const gt = seg(cs, B.approach + 0.03, B.windup - 0.02);
        // Along the blade's own curve, so it stays on the steel to the very tip.
        s.a.set(TIP_W * (0.25 + 0.75 * gt), curveAt(gt) * SCALE, 0).applyQuaternion(s.q);
        glint.visible = true;
        glint.position.copy(kg.position).add(s.a);
        glint.scale.setScalar(0.1 + 0.24 * Math.sin(Math.PI * gt));
      }

      // Speed lines: gathered on the blade as it turns, on the piece as it's cut.
      let amt = 0;
      if (isCut && cs >= B.approach && cs < B.windup) {
        amt = 0.35 + 0.5 * seg(cs, B.approach, B.windup);
        s.a.set(TIP_W * 0.55, 0, 0).applyQuaternion(s.q);
        s.v.copy(kg.position).add(s.a);
      } else if (isCut && cs >= B.windup && cs < B.flash + 0.1) {
        amt = 0.95 * (1 - seg(cs, B.flash, B.flash + 0.1));
        s.v.copy(s.c);
      } else if (amzFx.current && k === AMZ && w.phase === "hold" && amazonAt(w.s).t > 0) {
        // Amazon: gathered on the key parcel as it's cut.
        const am = amazonAt(w.s);
        if (am.i < ROUTINES.length) {
          const kt = amzFx.current.keyT(am.i);
          const dd = Math.abs(am.t - kt);
          if (dd < 0.08) {
            amt = 0.75 * (1 - dd / 0.08);
            amzFx.current.keyPoint(am.i, amzOffset, s.v);
          }
        }
      } else if (k < 0 && os > 0.16 && os < 0.66) {
        // The opening: gathered on the card while it's cut.
        amt = 0.9 * smooth(seg(os, 0.16, 0.22)) * (1 - seg(os, 0.6, 0.66));
        s.v.set(0, 0, 0);
      }
      if (pj.lines) {
        let key = "0";
        if (amt > 0.01) {
          s.v.project(camera);
          const x = (s.v.x * 0.5 + 0.5) * size_.width;
          const y = (-s.v.y * 0.5 + 0.5) * size_.height;
          const rot = (Math.floor(p * 900 + time * 12) * 37) % 360;
          key = `${amt.toFixed(2)}|${x.toFixed(0)}|${y.toFixed(0)}|${rot}`;
          if (d.lines !== key) {
            pj.lines.style.opacity = amt.toFixed(2);
            pj.lines.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot}deg)`;
          }
        } else if (d.lines !== "0") pj.lines.style.opacity = "0";
        d.lines = key;
      }

      // Letterbox: closes in for the strike, relaxes after.
      const vh = size_.height;
      const vw = size_.width;
      const cinema = vw < 760 ? vh * 0.1 : Math.min(vh * 0.18, Math.max(vh * 0.08, (vh - vw / 2.39) / 2));
      const bar = Math.round(cinema * cine);
      if (d.bars !== bar) {
        d.bars = bar;
        pj.bars.forEach((b) => b && (b.style.height = `${bar}px`));
      }
      // The inverted frame, then the flash. For the finale, on the plunge.
      const amNow = amzFx.current && k === AMZ && w.phase === "hold" ? amazonAt(w.s) : null;
      const amOn = !!amNow && amNow.t > 0 && amNow.i < ROUTINES.length;
      const amKt = amOn && amNow ? amzFx.current!.keyT(amNow.i) : 0;
      const amInv = amOn && amNow ? amNow.t >= amKt - 0.014 && amNow.t < amKt + 0.004 : false;
      const inv = (isCut && cs >= B.dash && cs < B.invert) || (k < 0 && os >= 0.56 && os < 0.59) || amInv ? 1 : 0;
      if (d.inv !== inv && pj.invert) {
        d.inv = inv;
        pj.invert.style.opacity = String(inv);
      }
      let fl = isCut ? (cs >= B.invert && cs < B.flash ? 1 : cs >= B.flash ? 1 - seg(cs, B.flash, B.flash + 0.05) : 0) : 0;
      // The smaller beats: a quick flash as each earlier slash lands.
      if (isCut && !last)
        for (let jj = 0; jj < B.m - 1; jj++) {
          const [a0, b0] = slashWindow(B, jj);
          const end = a0 + (b0 - a0) * 0.55;
          if (cs >= end) fl = Math.max(fl, 0.4 * (1 - seg(cs, end, end + 0.03)));
        }
      if (amOn && amNow) {
        // Amazon: a small flash on each cut, a bigger one on the key cut.
        for (const sl of ROUTINES[amNow.i].slashes) {
          if (amNow.t < sl.t) continue;
          fl = Math.max(fl, (sl.key ? 0.6 : 0.25) * (1 - seg(amNow.t, sl.t, sl.t + (sl.key ? 0.06 : 0.03))));
        }
      }
      if (k < 0) {
        OPEN_SLASH.forEach(([a0, b0], j) => {
          if (j === 2) return;
          const end = a0 + (b0 - a0) * 0.6;
          if (os >= end) fl = Math.max(fl, 0.4 * (1 - seg(os, end, end + 0.03)));
        });
        if (os >= 0.59) fl = Math.max(fl, os < 0.61 ? 1 : 1 - seg(os, 0.61, 0.66));
      }
      const flq = Math.round(fl * 100);
      if (d.fl !== flq && pj.flash) {
        d.fl = flq;
        pj.flash.style.opacity = fl.toFixed(2);
        pj.flash.style.setProperty("--fc", k >= 0 ? STOPS[k].sword[1] : OPENING_SWORD[1]);
      }
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#3a332a", "#0a0908", 0.5]} />
      {/* A soft fill from over the lens's shoulder; the chapter's key (extras) casts the shadows. */}
      <directionalLight ref={key} intensity={0.75} position={[-4, 6, 6]} />
      <pointLight ref={bladeLight} intensity={5} distance={6} decay={1.6} />
      <spotLight ref={finaleLight} color="#ffd9a0" intensity={0} distance={16} angle={0.32} penumbra={0.7} decay={1.2} position={[1.2, GROUND_Y + 9, -244]} />
      <spotLight ref={cardKey} color="#ffe6c8" intensity={0} distance={14} angle={0.42} penumbra={0.9} decay={0} position={[-2.8, 3.4, 5.6]} />
      <primitive object={landing.group} />
      <primitive object={katana.group} />
      <primitive object={glint} />
      <primitive object={trail.mesh} />
      <primitive object={ground.group} />
      <primitive object={mist.group} />
      <primitive object={ridges.group} />
      <primitive object={shafts.group} />
      <primitive object={embers.points} />
      <primitive object={motes.points} />
      <primitive object={ripple} />
      <primitive object={opening.split.root} />
      {stage.map((st, i) => (
        <primitive key={i} object={st.split.root} />
      ))}
      {stage.map((st, i) => (
        <primitive key={`rig${i}`} object={st.rig} />
      ))}
      <primitive object={fx.group} />
      <primitive object={grove.group} />
      {worlds.list.map(({ k, wd }) => (
        <primitive key={`world${k}`} object={wd.group} />
      ))}
      <primitive object={leafFall.mesh} />
      <primitive object={extras.group} />
      <primitive object={finale.root} />
      {holds.map((h, i) => (
        <primitive key={`hold${i}`} object={h.holder} />
      ))}
      <primitive object={dust.points} />
      <EffectComposer multisampling={isLite ? 0 : TIERS[tier].msaa} enableNormalPass={false}>
        {/* Bloom only where light earns it: fire, the trail, embers, sparks. The card, the names and the HUD sit below the threshold. */}
        <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.18} intensity={0.8} radius={0.74} />
        {isLite || !TIERS[tier].dof ? null : <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={2.4} focalLength={0.05} bokehScale={6} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration ref={ca} radialModulation modulationOffset={0.35} offset={new THREE.Vector2(0.0007, 0.0004)} />
        <Vignette offset={0.3} darkness={0.45} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.07} />
      </EffectComposer>
    </>
  );
}

/**
 * The slow clock: keeps the world alive when the scroll is still. It does no
 * work at all while the tab is hidden, the canvas is off screen, or the page
 * has paused the scene (Quick View, the poker table). Otherwise full rate.
 * It also watches that rate, and asks for a lower tier (tier.ts) if it's poor.
 */
function Idle({ isLite, tier, onTier }: { isLite: boolean; tier: Tier; onTier: (t: Tier) => void }) {
  const invalidate = useThree((st) => st.invalidate);
  const el = useThree((st) => st.gl.domElement);
  useEffect(() => {
    let raf = 0;
    let n = 0;
    let onScreen = true;
    const io = new IntersectionObserver((es) => {
      onScreen = es.some((e) => e.isIntersecting);
      if (onScreen) invalidate();
    });
    io.observe(el);
    const gov = makeGovernor();
    const pinned = pinnedTier() !== null;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const drawing = !document.hidden && onScreen && !pj.paused;
      // Not while the loader is up: compiling shaders says nothing about speed.
      if (!isLite && !pinned) {
        const next = gov.sample(now, drawing && !pj.locked, tier);
        if (next !== tier) onTier(next);
      }
      if (!drawing) return;
      // Phones: thirty frames a second is plenty for a breathing world.
      if (isLite && n++ % 2) return;
      invalidate();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [invalidate, isLite, el, tier, onTier]);
  // On the lower tiers the shadow map is redrawn every other frame.
  const n = useRef(0);
  useFrame(({ gl }) => {
    const every = isLite ? 1 : TIERS[tier].shadowEvery;
    gl.shadowMap.autoUpdate = every === 1;
    if (every > 1 && n.current++ % every === 0) gl.shadowMap.needsUpdate = true;
  }, -1);
  return null;
}

export default function PScene() {
  const isLite = useMemo(lite, []);
  const [tier, setTier] = useState<Tier>(firstTier);
  const onTier = useCallback((t: Tier) => {
    rememberTier(t);
    setTier(t);
  }, []);
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __tier: setTier });
  }, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={isLite ? [1, 1.25] : Math.min(TIERS[tier].dpr, Math.max(1, window.devicePixelRatio || 1))}
      camera={{ fov: 36, near: 0.05, far: 180, position: [0, 0, 6] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      shadows="percentage"
    >
      <Director isLite={isLite} tier={tier} />
      <Idle isLite={isLite} tier={tier} onTier={onTier} />
    </Canvas>
  );
}
