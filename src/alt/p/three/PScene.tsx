/**
 * Alternative P's film: the sword journey, shot for real. A modelled katana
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
import type { DepthOfFieldEffect } from "postprocessing";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GradeEffect } from "../../g/three/grade";
import { holdT, N, OPENING_GRADE, OPENING_SWORD, pj, shown, smooth, span, STOPS, where, type Grade } from "../script";
import { CARD, glowTexture, GROUND_Y, LENGTH, makeEmbers, makeGround, makeMist, makeMotes, makeRidges, makeShafts, PATH, STATION_U, STATIONS } from "./world";
import { arch, card, hand, hoop, makeCut, mic, parcels, sparks, table, type Cut, type Piece } from "./pieces";
import { makeKatana, TIP } from "./katana";
import { makeTrail } from "./trail";
import { photo } from "../../../content/profile";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outQ = (t: number) => 1 - (1 - t) * (1 - t);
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
    if (w.phase === "cut") return U + (1 - U) * inOut(w.s);
    return 1;
  }
  if (w.phase === "travel") return from + (U - du(APPROACH) - from) * inOut(w.s);
  if (w.phase === "cut") return U - du(APPROACH) + du(APPROACH + PASS) * w.s;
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
  const dof = useRef<DepthOfFieldEffect>(null);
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
      dom: { chapter: -1, fill: STOPS.map(() => -1), panel: STOPS.map(() => -1), page: STOPS.map(() => -1), title: -9, titleO: -1, intro: -1 },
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

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    const target = pj.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 7));
    if (Math.abs(target - s.p) < 0.00005) s.p = target;
    else invalidate();
    const p = s.p;
    const w = where(p);
    const k = w.i;

    // ── the sword ─────────────────────────────────────────────────────────
    const u = tipAt(p);
    PATH.getPointAt(u, s.tip);
    basisAt(u, s.X, s.Y, s.Z);
    // Each cut is a slash in the blade's own plane, pivoting about the grip.
    let swing = 0;
    if (k >= 0 && k < N - 1 && w.phase === "cut") swing = Math.sin(Math.PI * clamp01((w.s - 0.5) / 0.4)) * -0.7 + (w.s > 0.5 ? 0.25 * smooth((w.s - 0.5) / 0.5) : 0);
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
      st.cut.set(open, hot);
      st.spark.set(u > U ? clamp01((u - U) / du(PASS * 1.5)) : 0);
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
        const m = w.phase === "travel" ? 0 : w.phase === "cut" ? inOut(clamp01((w.s - 0.15) / 0.75)) : 1;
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
    // Never quite still: a weighty, handheld drift.
    s.cam.x += Math.sin(time * 0.47) * 0.05 + Math.sin(time * 1.21) * 0.008;
    s.cam.y += Math.sin(time * 0.39 + 1.3) * 0.04;
    s.cam.z += Math.sin(time * 0.27) * 0.035;
    s.look.x += Math.sin(time * 0.33) * 0.05;
    s.look.y += Math.cos(time * 0.29) * 0.04;
    s.cam.y = Math.max(s.cam.y, GROUND_Y + 0.35);
    camera.position.copy(s.cam);
    camera.lookAt(s.look);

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
    grade.saturation = 1.06;
    grade.contrast = 0.2;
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
    let tk = -1;
    let to = 0;
    if (k >= 0) {
      const U = STATION_U[k];
      const landed = k === N - 1 ? (w.phase === "cut" ? smooth(clamp01((w.s - 0.7) / 0.3)) : w.phase === "hold" ? 1 : 0) : clamp01((u - U) / du(PASS * 0.6));
      const leave = w.phase === "hold" ? smooth(clamp01((w.s - 0.12) / 0.3)) : 0;
      to = smooth(landed) * (1 - leave);
      tk = k;
    }
    if (d.title !== tk && pj.title && tk >= 0) {
      d.title = tk;
      if (pj.titleText) pj.titleText.textContent = STOPS[tk].label;
      if (pj.titleIndex) pj.titleIndex.textContent = String(tk + 1).padStart(2, "0");
      pj.title.style.setProperty("--c", STOPS[tk].sword[0]);
    }
    const tq = Math.round(to * 100);
    if (d.titleO !== tq && pj.title) {
      d.titleO = tq;
      pj.title.style.opacity = String(to);
      pj.title.style.transform = `translate(-50%, ${((1 - to) * 10).toFixed(1)}px) scale(${(0.98 + 0.02 * to).toFixed(3)})`;
      pj.title.style.letterSpacing = `${(0.32 - 0.14 * to).toFixed(3)}em`;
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
      <EffectComposer multisampling={isLite ? 0 : 4} enableNormalPass={false}>
        <Bloom mipmapBlur luminanceThreshold={0.7} luminanceSmoothing={0.25} intensity={1.1} radius={0.78} />
        {isLite ? null : <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={2.4} focalLength={0.05} bokehScale={6} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration radialModulation modulationOffset={0.35} offset={new THREE.Vector2(0.0007, 0.0004)} />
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
