/**
 * Alternative Q's film: P's cinematic sword journey, with an anime strike at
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
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import type { BloomEffect, ChromaticAberrationEffect, DepthOfFieldEffect } from "postprocessing";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GradeEffect } from "../../g/three/grade";
import { BEAT, holdT, N, OPENING_GRADE, OPENING_SWORD, pj, shown, smooth, span, STOPS, where, type Grade } from "../script";
import { arcMaterial, ribbonGeometry, ringMaterial, rockGeometry, smokeTexture, streakMaterial, toonRamp } from "./fx";
import { setInk } from "./palette";
import { CARD, glowTexture, GROUND_Y, LENGTH, makeEmbers, makeGround, makeMist, makeMotes, makeRidges, makeShafts, PATH, STATION_U, STATIONS } from "./world";
import { arch, card, hand, hoop, makeCut, mic, parcels, sparks, table, type Cut, type Piece } from "./pieces";
import { makeKatana, TIP } from "./katana";
import { makeTrail } from "./trail";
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
const SMOKE = 9;
const SHARDS = 22;
const SNAP = typeof location !== "undefined" && new URLSearchParams(location.search).has("snap");

/** The blade's swing about its grip during a strike (radians, in the blade's plane). */
function swingAt(cs: number) {
  const wind = smooth(seg(cs, BEAT.approach, BEAT.windup));
  const d = seg(cs, BEAT.windup, BEAT.dash);
  if (cs < BEAT.dash) return 0.4 * wind * (1 - d) - 0.95 * Math.sin(Math.PI * d) - 0.25 * smooth(d);
  return -0.25 * (1 - smooth(seg(cs, BEAT.dash, BEAT.after)));
}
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
/** How far before and after each piece the cut runs, and the drift after (world units). */
const APPROACH = 7;
const PASS = 2.8;
const DRIFT = 1.4;
const OPEN_U = du(4.5);

const lite = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 2;

/** How each stop's piece is framed while it holds: distance, height, look offset. */
const FRAME = [
  { d: 10, h: 0.5, y: 0.6 },
  { d: 8.2, h: 1.3, y: 0.3 },
  { d: 4.6, h: 0.6, y: 0.2 },
  { d: 4.1, h: 0.3, y: -0.3 },
  { d: 4.4, h: 0.5, y: -0.1 },
  { d: 6.6, h: 2.1, y: -0.5 },
];

const colours = STOPS.map((s) => [new THREE.Color(s.sword[0]), new THREE.Color(s.sword[1])] as const);
const openingColours = [new THREE.Color(OPENING_SWORD[0]), new THREE.Color(OPENING_SWORD[1])] as const;

function exitU(k: number) {
  return STATION_U[k] + du(PASS + DRIFT);
}

/** Where the sword's tip is, as arc-length position, for scroll p. */
function tipAt(p: number) {
  const w = where(p);
  if (w.i < 0) return OPEN_U * inOut(clamp01((w.s - 0.25) / 0.75));
  const k = w.i;
  const from = k === 0 ? OPEN_U : exitU(k - 1);
  const U = STATION_U[k];
  if (k === N - 1) {
    if (w.phase === "travel") return from + (U - from) * inOut(w.s);
    // The finale's strike: a breath, then it plunges into the ground at the dash.
    if (w.phase === "cut") {
      const rise = U + (1 - U) * 0.18 * smooth(seg(w.s, 0, BEAT.windup));
      return w.s < BEAT.windup ? rise : rise + (1 - rise) * inOut(seg(w.s, BEAT.windup, BEAT.dash));
    }
    return 1;
  }
  if (w.phase === "travel") return from + (U - du(APPROACH) - from) * inOut(w.s);
  if (w.phase === "cut") {
    // The strike: it slows in, pulls back a hair while the edge turns, then dashes through.
    const A = U - du(APPROACH);
    const W = U - du(APPROACH * 0.55);
    const Wb = W - du(0.45);
    if (w.s < BEAT.approach) return A + (W - A) * outQ(w.s / BEAT.approach);
    if (w.s < BEAT.windup) return W + (Wb - W) * smooth(seg(w.s, BEAT.approach, BEAT.windup));
    if (w.s < BEAT.dash) return Wb + (U + du(PASS) - Wb) * outCubic(seg(w.s, BEAT.windup, BEAT.dash));
    return U + du(PASS);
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

function Director({ isLite }: { isLite: boolean }) {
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
  const katana = useMemo(() => makeKatana(), []);
  const trail = useMemo(() => makeTrail(isLite ? 40 : 56), [isLite]);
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
    m.position.copy(STATIONS[6]).setY(GROUND_Y + 0.02);
    return m;
  }, []);

  // ── the anime strike's pieces ───────────────────────────────────────────
  const fx = useMemo(() => {
    const arcMat = arcMaterial();
    const arc = new THREE.Mesh(arcGeometry(TIP_W * 0.3, TIP_W * 1.08), arcMat);
    const streakMat = streakMaterial();
    const streak = new THREE.Mesh(ribbonGeometry(1, 1), streakMat);
    const ringMat = ringMaterial();
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
    [arc, streak, ring].forEach((m, i) => {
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
    group.add(arc, streak, ring, shardFill, shardOut, ...smoke);
    const dummy = new THREE.Object3D();
    return {
      group,
      arc,
      arcMat,
      streak,
      streakMat,
      ring,
      ringMat,
      smoke,
      shardFill,
      shardOut,
      dummy,
      dispose() {
        [arc, streak, ring].forEach((m) => m.geometry.dispose());
        [arcMat, streakMat, ringMat].forEach((m) => m.dispose());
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
    const builders: (() => Piece)[] = [
      arch,
      parcels,
      () => hand(STATIONS[2].y),
      () => mic(STATIONS[3].y),
      () => hoop(STATIONS[4].y),
      () => table(STATIONS[5].y),
    ];
    const t = new THREE.Vector3();
    return builders.map((build, k) => {
      const piece = build();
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
      // The cut is the blade's own plane as it passes.
      const cut: Cut = makeCut(src, Z, S, colours[k][0]);
      piece.lights.forEach((l) => {
        l.position.applyMatrix4(src.matrixWorld);
        if ((l as THREE.SpotLight).isSpotLight) {
          (l as THREE.SpotLight).target.position.copy(S);
          cut.root.add((l as THREE.SpotLight).target);
        }
        cut.root.add(l);
      });
      const spark = sparks(S, colours[k][1].clone().lerp(new THREE.Color("#ffffff"), 0.3), glow);
      cut.root.add(spark.points);
      const names = new Map<string, THREE.Object3D[]>();
      cut.root.traverse((o) => {
        if (o.name) names.set(o.name, [...(names.get(o.name) ?? []), o]);
      });
      return { piece, cut, spark, T: t.clone().normalize(), find: (name: string) => names.get(name) ?? [] };
    });
  }, [glow]);

  useEffect(() => {
    gl.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.3;
    scene.fog = new THREE.FogExp2("#0b0a09", 0.04);
    scene.background = new THREE.Color("#0b0a09");
    pj.wake = invalidate;
    invalidate();
    return () => {
      pj.wake = null;
      env.dispose();
      pm.dispose();
      [ground, mist, ridges, shafts, embers, motes, theCard, katana, trail].forEach((x) => x.dispose());
      glow.dispose();
    };
  }, [gl, scene, invalidate, ground, mist, ridges, shafts, embers, motes, theCard, katana, trail, glow]);

  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const bladeLight = useRef<THREE.PointLight>(null);
  const finaleLight = useRef<THREE.SpotLight>(null);
  useEffect(() => {
    const l = finaleLight.current;
    if (!l) return;
    l.target.position.copy(STATIONS[6]).setY(GROUND_Y + 1);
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
    }),
    []
  );

  /** Riding close beside the blade, a little behind its guard. */
  const chase = (u: number, side: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    PATH.getPointAt(u, s.c);
    basisAt(u, s.a, s.v, s.b);
    const lat = s.lat.crossVectors(s.a, UP);
    if (lat.lengthSq() < 1e-4) lat.set(1, 0, 0);
    lat.normalize();
    cam.copy(s.c).addScaledVector(s.a, -TIP_W - 1.6).addScaledVector(lat, side * 0.85).addScaledVector(UP, 0.42);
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
    const C = STATIONS[6];
    cam.copy(C).add(s.v.set(1.6 - 0.6 * h, 1.1, 5.4 - 0.8 * h));
    look.copy(C).add(s.v.set(0, 1.25, 0));
  };

  useFrame((_state, delta) => {
    const target = pj.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 7));
    // ?snap (for frame-exact screenshots): no easing toward the scroll.
    if (SNAP) s.p = target;
    if (Math.abs(target - s.p) < 0.00005) s.p = target;
    else invalidate();
    const p = s.p;
    const w = where(p);
    const k = w.i;
    // The strike: where in the cut phase we are (cs), and how far the film has closed in (cine).
    const isCut = k >= 0 && w.phase === "cut";
    const cs = isCut ? w.s : 0;
    const last = k === N - 1;
    const cine = isCut ? smooth(seg(cs, 0, BEAT.approach)) * (1 - smooth(seg(cs, BEAT.after, 1))) : 0;
    const freeze = isCut && cs > BEAT.approach && cs < BEAT.windup ? 0.78 : 0;
    s.vt += Math.min(delta, 0.05) * (1 - freeze);
    const time = s.vt;
    setInk(Math.max(0, k));

    // ── the sword ─────────────────────────────────────────────────────────
    const u = tipAt(p);
    PATH.getPointAt(u, s.tip);
    basisAt(u, s.X, s.Y, s.Z);
    // Each cut is a slash in the blade's own plane, pivoting about the grip.
    let swing = 0;
    // Wind back while the edge turns, then the slash, with a little follow-through.
    if (isCut && !last) swing = swingAt(cs);
    // At rest it breathes.
    const breathe = Math.sin(time * 0.9) * 0.03;
    s.m.makeBasis(s.X, s.Y, s.Z);
    s.q.setFromRotationMatrix(s.m);
    s.q2.setFromAxisAngle(ZAXIS, swing + breathe);
    s.q.multiply(s.q2);
    const kg = katana.group;
    kg.quaternion.copy(s.q);
    kg.scale.setScalar(SCALE);
    // Placed so the tip is on the path.
    s.a.set(TIP_W, 0, 0).applyQuaternion(s.q);
    kg.position.copy(s.tip).sub(s.a);
    kg.position.y += Math.sin(time * 1.1) * 0.03;
    const show = k < 0 ? smooth(clamp01((w.s - 0.18) / 0.4)) : 1;
    katana.setOpacity(show);
    if (bladeLight.current) {
      bladeLight.current.position.copy(kg.position).addScaledVector(s.a, 0.6);
      colourAt(u, s.ca, s.cb);
      bladeLight.current.color.copy(s.ca);
      bladeLight.current.intensity = 5 * show;
    }
    glint.position.copy(s.tip);
    glint.scale.setScalar(show * (0.16 + 0.03 * Math.sin(time * 3)));

    // The trail: where the blade's outer half has been.
    colourAt(u, s.ca, s.cb);
    const tn = trail.samples;
    const back = du(5.5);
    for (let i = 0; i < tn; i++) {
      const ui = Math.max(0, u - (back * i) / (tn - 1));
      // A ribbon in the blade's own plane, along the edge's line of flight:
      // widest just behind the tip, narrowing as it ages.
      PATH.getPointAt(ui, s.ta);
      basisAt(ui, s.tb, s.tc, s.td);
      const wv = 0.16 * (1 - (0.7 * i) / tn);
      s.tb.copy(s.ta).addScaledVector(s.tc, -wv);
      s.td.copy(s.ta).addScaledVector(s.tc, wv * 0.25);
      trail.set(i, s.tb, s.td);
    }
    trail.commit(s.ca, s.cb, show * (u > 0.0005 ? 1 : 0));

    // ── the pieces ────────────────────────────────────────────────────────
    stage.forEach((st, j) => {
      const U = STATION_U[j];
      const past = clamp01((u - U) / du(PASS));
      let open = 0;
      let hot = 0;
      if (u > U) {
        const hold = j === k && w.phase === "hold" ? w.s : j < k || (j === k && w.phase !== "cut") ? 1 : 0;
        open = 0.3 * smooth(past) + 0.4 * outQ(hold) + Math.sin(time * 0.6 + j) * 0.02;
        hot = 2.4 * (1 - 0.6 * smooth(hold)) * smooth(past);
      }
      let spark = u > U ? clamp01((u - U) / du(PASS * 1.5)) : 0;
      // During its strike the piece holds together until the flash, then falls open.
      if (j === k && isCut) {
        const sp = seg(cs, BEAT.flash, BEAT.after);
        open = cs < BEAT.flash ? 0 : 0.3 * smooth(sp) + Math.sin(time * 0.6 + j) * 0.02 * sp;
        hot = cs < BEAT.flash ? 0 : 2.4 * smooth(seg(cs, BEAT.flash, BEAT.flash + 0.04));
        spark = cs < BEAT.flash ? 0 : (2 / 3) * seg(cs, BEAT.flash, 1);
      }
      st.cut.set(open, hot);
      st.spark.set(spark);
      st.piece.tick?.(time, st.find);
    });

    // The finale's ripple.
    const fin = k === N - 1 ? (w.phase === "hold" ? w.s : w.phase === "cut" ? smooth(clamp01((w.s - 0.85) / 0.15)) * 0.05 : 0) : 0;
    if (finaleLight.current) finaleLight.current.intensity = k === N - 1 ? 60 * (w.phase === "travel" ? 0 : w.phase === "cut" ? smooth(w.s) : 1) : 0;
    const rip = (fin * 1.6 + time * 0.25) % 1;
    ripple.scale.setScalar(0.4 + rip * 3.5);
    (ripple.material as THREE.MeshBasicMaterial).opacity = fin > 0 ? (1 - rip) * 0.6 : 0;

    // ── the world's life ──────────────────────────────────────────────────
    (embers.mat.uniforms.uTime as { value: number }).value = time;
    (motes.mat.uniforms.uTime as { value: number }).value = time;
    shafts.set(time, (i) => 0.35 + 0.65 * Math.max(shown(i, p), i === 6 && k === 6 ? 1 : 0));

    // ── the camera ────────────────────────────────────────────────────────
    const sideOf = (i: number) => (i % 2 === 0 ? 1 : -1);
    if (k < 0) {
      cardPose(s.cam, s.look);
      chase(u, 1, s.cam2, s.look2);
      const m = inOut(clamp01((w.s - 0.3) / 0.7));
      s.cam.lerp(s.cam2, m);
      s.look.lerp(s.look2, m);
    } else {
      chase(u, sideOf(k), s.cam, s.look);
      if (w.phase === "travel" && k > 0) {
        holdPose(k - 1, 1, sideOf(k - 1), s.a, s.b);
        const m = inOut(clamp01(w.s / 0.38));
        s.cam.lerpVectors(s.a, s.cam, m);
        s.look.lerpVectors(s.b, s.look, m);
      }
      if (k === N - 1) {
        plantPose(w.phase === "hold" ? w.s : 0, s.cam2, s.look2);
        // Settled on the ground before the plunge, so the strike lands in frame.
        const m = w.phase === "travel" ? 0 : w.phase === "cut" ? inOut(seg(w.s, 0.04, BEAT.windup)) : 1;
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
    if (isCut && cs >= BEAT.approach && cs < BEAT.windup) {
      // Hard cut: close on the blade as its edge turns forward (or, at the end,
      // as it gathers itself above the ground), pushing in.
      const push = seg(cs, BEAT.approach, BEAT.windup);
      s.a.set(TIP_W * 0.55, 0, 0).applyQuaternion(s.q);
      s.b.copy(kg.position).add(s.a);
      s.cam.copy(s.b).addScaledVector(s.Z, side * (2.3 - 0.6 * push)).addScaledVector(UP, 0.34).addScaledVector(s.X, 0.15);
      s.look.copy(s.b).addScaledVector(s.X, 0.35);
      roll = 0.3 * side;
    } else if (isCut && !last && cs >= BEAT.windup) {
      const St = STATIONS[k];
      const f = FRAME[k];
      basisAt(STATION_U[k], s.sx, s.sy, s.sz);
      if (cs < BEAT.flash) {
        // Hard cut: from the side, square to the cut, as it dashes through.
        s.cam.copy(St).addScaledVector(s.sz, side * f.d * 0.95).addScaledVector(UP, f.h * 0.6 + 0.3).addScaledVector(s.sx, -f.d * 0.1);
        s.look.copy(St).addScaledVector(UP, f.y);
        roll = -0.08 * side;
        shake = cs > BEAT.dash ? 0.16 : 0.04;
      } else {
        // Hard cut: the other side, as it falls open; then round into the film's hold.
        holdPose(k, 0, -side, s.cam, s.look);
        holdPose(k, 0, side, s.cam2, s.look2);
        const m = inOut(seg(cs, BEAT.after - 0.06, 1));
        s.cam.lerp(s.cam2, m);
        s.look.lerp(s.look2, m);
        shake = 0.2 * (1 - seg(cs, BEAT.flash, BEAT.flash + 0.12));
      }
    } else if (isCut && last && cs >= BEAT.windup) {
      // Hard cut back to the ground: it comes down into frame and plants.
      s.look.addScaledVector(UP, 1.4 * (1 - smooth(seg(cs, BEAT.windup, BEAT.dash))));
      if (cs > BEAT.dash) shake = 0.24 * (1 - seg(cs, BEAT.dash, BEAT.dash + 0.16));
    }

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

    // The card floats until the sword is well away.
    const cg = theCard.group;
    cg.visible = p < 0.2;
    cg.rotation.y = Math.sin(time * 0.4) * 0.1 - (k < 0 ? 0.3 * smooth(clamp01((w.s - 0.2) / 0.8)) : 0.3);
    cg.rotation.x = Math.sin(time * 0.33) * 0.04;
    cg.position.y = Math.sin(time * 0.7) * 0.05;

    // ── grade: each stop's own colours, blended across the flight into it ─
    const ga = k <= 0 ? OPENING_GRADE : STOPS[k - 1].grade;
    const gb = k < 0 ? OPENING_GRADE : STOPS[k].grade;
    const gt = k < 0 ? 0 : w.phase === "travel" ? smooth(clamp01((w.s - 0.15) / 0.7)) : 1;
    mixGrade(ga, gb, gt, s.g as unknown as Record<string, THREE.Color | THREE.Vector3>);
    (scene.background as THREE.Color).copy(s.g.fog);
    (scene.fog as THREE.FogExp2).color.copy(s.g.fog);
    (scene.fog as THREE.FogExp2).density = k < 0 ? 0.025 : 0.042;
    mist.set(time, s.mistC.copy(s.g.sky).lerp(WHITE, 0.12));
    grade.shadows.copy(s.g.shadows);
    grade.highlights.copy(s.g.highlights);
    // The anime beat: the grade snaps harder, bloom and fringing spike on the impact.
    const impact = isCut ? Math.exp(-Math.pow((cs - BEAT.invert) / 0.05, 2)) : 0;
    grade.saturation = 1.06 + 0.36 * cine + 0.2 * impact;
    grade.contrast = 0.2 + 0.14 * cine;
    if (bloom.current) bloom.current.intensity = 1.1 + 0.6 * cine + 0.9 * impact;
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

    // Focus: the card, the blade, then the piece.
    if (dof.current) {
      s.a.set(TIP_W * 0.5, 0, 0).applyQuaternion(s.q);
      const blade = s.b.copy(kg.position).add(s.a);
      if (k < 0) s.focus.set(0, 0, 0).lerp(blade, smooth(clamp01((w.s - 0.45) / 0.55)));
      else if (k === N - 1) s.focus.copy(blade).lerp(s.v.copy(STATIONS[6]).setY(GROUND_Y + 1.2), w.phase === "travel" ? 0 : 1);
      else if (w.phase === "travel") s.focus.copy(blade).lerp(STATIONS[k], smooth(clamp01((w.s - 0.62) / 0.38)));
      else if (isCut && cs >= BEAT.approach && cs < BEAT.windup) s.focus.copy(blade);
      else s.focus.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y);
      dof.current.target?.copy(s.focus);
    }

    // ── the overlays ──────────────────────────────────────────────────────
    const d = s.dom;
    if (pj.intro) {
      const io = k < 0 ? 1 - smooth(clamp01(w.s / 0.35)) : 0;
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
      const landed = w.phase === "cut" ? seg(cs, BEAT.flash, BEAT.flash + 0.025) : w.phase === "hold" ? 1 : 0;
      const leave = w.phase === "hold" ? smooth(clamp01((w.s - 0.12) / 0.3)) : 0;
      to = landed * (1 - leave);
      tk = k;
      if (w.phase === "cut") {
        slam = 0.55 * (1 - outBack(seg(cs, BEAT.flash, BEAT.flash + 0.07)));
        stroke = outCubic(seg(cs, BEAT.flash + 0.01, BEAT.flash + 0.09));
        const sh = 8 * (1 - seg(cs, BEAT.flash, BEAT.flash + 0.1));
        if (sh > 0 && cs >= BEAT.flash) {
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
      const n = pj.pages[j] || 1;
      const pg = Math.min(n - 1, Math.floor(holdT(j, p) * n));
      if (d.page[j] !== pg * 100 + n) {
        d.page[j] = pg * 100 + n;
        pj.pageEls[j].forEach((pe, i) => {
          if (!pe) return;
          const on = i === pg;
          pe.style.opacity = on ? "1" : "0";
          pe.style.visibility = on ? "visible" : "hidden";
          pe.style.transform = on ? "none" : `translateY(${i < pg ? -10 : 10}px)`;
        });
        const num = pj.pageNums[j];
        if (num) num.textContent = n > 1 ? `${pg + 1} / ${n}` : "";
      }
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
      // was a moment ago to where it is now, travelling with the sword.
      const ac = fx.arc;
      ac.visible = isCut && !last && cs > BEAT.windup && cs < BEAT.flash + 0.06;
      if (ac.visible) {
        ac.position.copy(kg.position);
        s.m.makeBasis(s.X, s.Y, s.Z);
        ac.quaternion.setFromRotationMatrix(s.m);
        const head = arcAt(swingAt(Math.min(cs, BEAT.dash)));
        const tail = arcAt(swingAt(Math.max(BEAT.windup, Math.min(cs, BEAT.dash) - 0.07)));
        fx.arcMat.uniforms.uHead.value = Math.max(head, tail + 0.02);
        fx.arcMat.uniforms.uTail.value = Math.min(tail, head) * (cs > BEAT.dash ? 1 - seg(cs, BEAT.dash, BEAT.flash) : 1);
        fx.arcMat.uniforms.uFade.value = 1 - seg(cs, BEAT.invert, BEAT.flash + 0.06);
        fx.arcMat.uniforms.uTime.value = time;
      }
      // The cut line in fire across the piece, turned to the lens.
      const sk = fx.streak;
      sk.visible = isCut && !last && cs > BEAT.invert && cs < 0.99;
      if (sk.visible) {
        sk.position.copy(s.c);
        s.v.copy(s.sy);
        s.tc.copy(camera.position).sub(sk.position);
        s.tc.addScaledVector(s.v, -s.tc.dot(s.v)).normalize();
        s.tb.crossVectors(s.tc, s.v).normalize();
        s.m.makeBasis(s.v, s.tb, s.tc);
        sk.quaternion.setFromRotationMatrix(s.m);
        sk.scale.set(f.d * 1.15, 0.5 * size, 1);
        fx.streakMat.uniforms.uHead.value = outCubic(seg(cs, BEAT.invert, BEAT.flash + 0.04));
        fx.streakMat.uniforms.uFade.value = 1 - seg(cs, BEAT.flash + 0.12, 0.99);
        fx.streakMat.uniforms.uTime.value = time;
      }
      // The shock ring.
      const rg = fx.ring;
      const rt = seg(cs, last ? BEAT.dash : BEAT.flash, (last ? BEAT.dash : BEAT.flash) + 0.16);
      rg.visible = isCut && rt > 0 && rt < 1;
      if (rg.visible) {
        rg.position.copy(s.c);
        rg.quaternion.copy(camera.quaternion);
        rg.scale.setScalar(0.5 + f.d * 0.95 * outCubic(rt));
        fx.ringMat.uniforms.uFade.value = 1 - rt;
        fx.ringMat.uniforms.uTime.value = time;
      }
      // Cel smoke, faintly lit by the fire.
      const from = last ? BEAT.dash : BEAT.flash;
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
          dm.scale.setScalar((0.06 + 0.1 * hash(i + 9.9)) * size * (1 - 0.5 * t));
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
      if (isCut && cs >= BEAT.approach && cs < BEAT.windup) {
        const gt = seg(cs, BEAT.approach + 0.03, BEAT.windup - 0.02);
        s.a.set(TIP_W * (0.25 + 0.75 * gt), 0, 0).applyQuaternion(s.q);
        glint.position.copy(kg.position).add(s.a);
        glint.scale.setScalar(0.1 + 0.24 * Math.sin(Math.PI * gt));
      }

      // Speed lines: gathered on the blade as it turns, on the piece as it's cut.
      let amt = 0;
      if (isCut && cs >= BEAT.approach && cs < BEAT.windup) {
        amt = 0.35 + 0.5 * seg(cs, BEAT.approach, BEAT.windup);
        s.a.set(TIP_W * 0.55, 0, 0).applyQuaternion(s.q);
        s.v.copy(kg.position).add(s.a);
      } else if (isCut && cs >= BEAT.windup && cs < BEAT.flash + 0.1) {
        amt = 0.95 * (1 - seg(cs, BEAT.flash, BEAT.flash + 0.1));
        s.v.copy(s.c);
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
      const inv = isCut && cs >= BEAT.dash && cs < BEAT.invert ? 1 : 0;
      if (d.inv !== inv && pj.invert) {
        d.inv = inv;
        pj.invert.style.opacity = String(inv);
      }
      const fl = isCut ? (cs >= BEAT.invert && cs < BEAT.flash ? 1 : cs >= BEAT.flash ? 1 - seg(cs, BEAT.flash, BEAT.flash + 0.05) : 0) : 0;
      const flq = Math.round(fl * 100);
      if (d.fl !== flq && pj.flash) {
        d.fl = flq;
        pj.flash.style.opacity = fl.toFixed(2);
        if (k >= 0) pj.flash.style.setProperty("--fc", STOPS[k].sword[1]);
      }
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#3a332a", "#0a0908", 0.5]} />
      <directionalLight ref={key} intensity={1.4} position={[-4, 6, 6]} />
      <pointLight ref={bladeLight} intensity={5} distance={6} decay={1.6} />
      <spotLight ref={finaleLight} color="#ffd9a0" intensity={0} distance={16} angle={0.32} penumbra={0.7} decay={1.2} position={[1.2, GROUND_Y + 9, -244]} />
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
      <primitive object={theCard.group} />
      {stage.map((st, i) => (
        <primitive key={i} object={st.cut.root} />
      ))}
      <primitive object={fx.group} />
      <EffectComposer multisampling={isLite ? 0 : 4} enableNormalPass={false}>
        <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.7} luminanceSmoothing={0.25} intensity={1.1} radius={0.78} />
        {isLite ? null : <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={2.4} focalLength={0.05} bokehScale={6} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration ref={ca} radialModulation modulationOffset={0.35} offset={new THREE.Vector2(0.0007, 0.0004)} />
        <Vignette offset={0.3} darkness={0.45} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.16} />
      </EffectComposer>
    </>
  );
}

/** The slow clock: keeps the world alive when the scroll is still. */
function Idle({ isLite }: { isLite: boolean }) {
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    let raf = 0;
    let n = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      // Phones: thirty frames a second is plenty for a breathing world.
      if (isLite && n++ % 2) return;
      invalidate();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [invalidate, isLite]);
  return null;
}

export default function PScene() {
  const isLite = useMemo(lite, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={isLite ? [1, 1.25] : [1, 1.6]}
      camera={{ fov: 36, near: 0.05, far: 180, position: [0, 0, 6] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
    >
      <Director isLite={isLite} />
      <Idle isLite={isLite} />
    </Canvas>
  );
}
