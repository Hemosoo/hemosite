/**
 * Alternative M's journey, directed as an anime chase. Scrolled, not played.
 *
 * It opens on the trading card, hanging large in the night. Scrolling, a
 * sword is drawn past it, leaving a line of blue fire through the dark, and
 * the camera turns to fly behind it. At each checkpoint something stands on
 * the path. The sword pulls up short (the camera swings round to show both),
 * a hard cut to a close-up as it turns its edge forward, a cut to the side as
 * it dashes through, one inverted frame, a flash, then a cut to behind: the
 * object falls open along the cut in blue fire, smoke and debris thrown off
 * it, and the checkpoint's panel comes up while the halves drift apart. At
 * the end of the trail the fire draws a ring and the sword comes to rest.
 *
 * Everything the story does is a pure function of the scroll position
 * (eased a little), so scrolling back plays it all in reverse and every
 * object closes up again. On top of that, while the scroll rests, the scene
 * keeps living on the clock: the sword hovers and its glow breathes, the
 * fire flows, each stop's object has its own small motion (banners ripple,
 * parcels bob, the hologram flickers, the mic sways, the ball bounces, the
 * cards breathe), embers rise, clouds drift and the camera drifts in hand.
 * None of it changes where the story is.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Bloom,
  BrightnessContrast,
  ChromaticAberration,
  EffectComposer,
  HueSaturation,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode, type ChromaticAberrationEffect } from "postprocessing";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GROUND, reducedMotion, type Theme } from "../../g/store";
import { CHECKPOINTS, jr, N, partsOf, span, where } from "../journey";
import { paint } from "../paint";
import { BLADE, BLADE_START, glintTexture, makeKatana, TIP } from "./katana";
import {
  dotTexture,
  linesMaterial,
  ribbonGeometry,
  ringMaterial,
  rockGeometry,
  skyMaterial,
  smokeTexture,
  streakMaterial,
  sweepMaterial,
  toonRamp,
  trailMaterial,
} from "./fx";
import { buildObject, CARD_U, CUTFRAMES, frameAt, GAP_IN, GAP_OUT, LENGTH, mkFrame, PATH, shared, START_U, syncPlanes, U, type Obj } from "./world";
import { INK, inksAt, inkStrip } from "./palette";

// ── timing ─────────────────────────────────────────────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (x: number) => {
  const s = Math.sin(x * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Strike beats, as fractions of the strike phase. */
const S = {
  windup: 0.25,
  dash: 0.42,
  invert: 0.47,
  flash: 0.484,
  split: 0.5,
  settle: 0.78,
} as const;

const LAG = 4.4 / LENGTH;
const LEAD = 1.2 / LENGTH;
const BLADE_MID = BLADE_START + BLADE / 2;
const NIGHT = new THREE.Color("#04081a");
const END = N - 1;

/** When checkpoint k's object is cut, as scroll progress. */
const cutAt = (k: number) => {
  const [a, b] = span(k);
  const P = partsOf(k);
  return a + (b - a) * (P.travel + (P.strike - P.travel) * S.split);
};
/** How long checkpoint k's strike phase is, in scroll progress (stops differ in length). */
const strikeLen = (k: number) => {
  const [a, b] = span(k);
  const P = partsOf(k);
  return (b - a) * (P.strike - P.travel);
};

// ── the sword's flight ─────────────────────────────────────────────────────
interface Sword {
  u: number;
  /** 0: tip first along the path. 1: blade across it, edge forward, for the cut. */
  turn: number;
  k: number;
  /** 0..1 how visible. */
  show: number;
  /** Dash progress, for the swept sheet. */
  dash: number;
  /** How fast it's flying (for speed lines). */
  speed: number;
}

function sword(p: number): Sword {
  const w = where(p);
  if (w.i < 0) {
    // Drawn past the card: from the start of the trail to where the chase begins.
    const d = seg(w.s, 0.28, 1);
    return { u: mix(0.0005, START_U, inOut(d)), turn: 0, k: 0, show: smooth(seg(w.s, 0.26, 0.42)), dash: 0, speed: Math.sin(Math.PI * d) * 1.6 };
  }
  const k = w.i;
  const from = k === 0 ? START_U : U[k - 1] + GAP_OUT;
  const to = k === END ? U[k] : U[k] - GAP_IN;
  const bob = Math.sin(p * 900) * 0.15 / LENGTH;
  if (w.phase === "travel") {
    const e = inOut(w.s);
    const d = w.s < 0.5 ? 12 * w.s * w.s : 12 * (1 - w.s) * (1 - w.s);
    return { u: mix(from, to, e), turn: 0, k, show: 1, dash: 0, speed: d / 3 };
  }
  if (k === END) return { u: to + bob, turn: w.phase === "hold" ? 1 : inOut(seg(w.s, 0.2, 0.7)), k, show: 1, dash: 0, speed: 0 };
  const past = U[k] + GAP_OUT;
  if (w.phase === "hold") return { u: past + bob, turn: 0, k, show: 1, dash: 1, speed: 0 };
  const s = w.s;
  if (s < S.windup) return { u: to + bob, turn: 0, k, show: 1, dash: 0, speed: 0 };
  if (s < S.dash) {
    const pull = Math.sin(Math.PI * seg(s, S.windup, S.dash)) * 0.7 / LENGTH;
    return { u: to - pull, turn: inOut(seg(s, S.windup, S.dash - 0.03)), k, show: 1, dash: 0, speed: 0 };
  }
  if (s < S.invert) {
    const d = outCubic(seg(s, S.dash, S.invert));
    return { u: mix(to, past, d), turn: 1, k, show: 1, dash: d, speed: 3 };
  }
  return { u: past + bob, turn: 1 - inOut(seg(s, 0.62, 0.86)), k, show: 1, dash: 1, speed: 0 };
}

// ── the director ───────────────────────────────────────────────────────────
function Director({ theme, phone }: { theme: Theme; phone: boolean }) {
  const { camera, scene, invalidate, size, gl } = useThree();
  const swordG = useRef<THREE.Group>(null);
  const glint = useRef<THREE.Sprite>(null);
  const trailCore = useRef<THREE.Mesh>(null);
  const trailHalo = useRef<THREE.Mesh>(null);
  const sweep = useRef<THREE.Mesh>(null);
  const streak = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const endRing = useRef<THREE.Mesh>(null);
  const sky = useRef<THREE.Mesh>(null);
  const lines = useRef<THREE.Mesh>(null);
  const swordLight = useRef<THREE.PointLight>(null);
  const moon = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const objectsG = useRef<THREE.Group>(null);
  const smokeRefs = useRef<(THREE.Sprite | null)[]>([]);

  const ramp = useMemo(() => toonRamp(), []);
  const sh = useMemo(() => shared(ramp, `${import.meta.env.BASE_URL}about/portrait.jpg`), [ramp]);
  const strip = useMemo(() => inkStrip(), []);
  const objs = useMemo(() => CHECKPOINTS.map((_, k) => buildObject(k, sh)), [sh]);
  const katana = useMemo(() => makeKatana(), []);
  const glintTex = useMemo(() => glintTexture(), []);
  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const reduced = useMemo(() => reducedMotion(), []);
  const card = useRef<THREE.Group>(null);
  // The trading card, hanging at the start of the trail, beside it, facing back down it.
  const cardRig = useMemo(() => {
    const f = frameAt(CARD_U, mkFrame());
    const pos = f.p.clone().addScaledVector(f.r, -1.7).addScaledVector(f.up, 0.55);
    const geo = new THREE.BoxGeometry(2.5, 3.5, 0.05);
    const edge = new THREE.MeshToonMaterial({ color: "#f3efe6", gradientMap: ramp });
    const face = new THREE.MeshToonMaterial({ map: sh.face, emissiveMap: sh.face, emissive: "#ffffff", emissiveIntensity: 0.62, gradientMap: ramp });
    const back = new THREE.MeshToonMaterial({ map: sh.back, gradientMap: ramp });
    const ink = new THREE.MeshBasicMaterial({ color: "#03050c", side: THREE.BackSide });
    // Matrix4.lookAt points local +z from the target to the eye: target ahead, so the face (+z) looks back at the camera.
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, pos.clone().add(f.t), f.up));
    return { pos, q, geo, mats: [edge, edge, edge, edge, face, back], ink, facing: f.t.clone().negate(), up: f.up.clone() };
  }, [ramp, sh]);
  useEffect(
    () => () => {
      cardRig.geo.dispose();
      cardRig.mats.forEach((mm) => mm.dispose());
      cardRig.ink.dispose();
    },
    [cardRig]
  );
  // Each object's resting orientation, which its idle sway is added to.
  const baseQ = useMemo(() => objs.map((o) => o?.root.quaternion.clone() ?? null), [objs]);

  // Materials and shapes made once.
  const m = useMemo(() => {
    const trailGeoCore = new THREE.TubeGeometry(PATH, 1400, 0.035, 8, false);
    const trailGeoHalo = new THREE.TubeGeometry(PATH, 700, 0.22, 10, false);
    const ringCurve = new THREE.EllipseCurve(0, 0, 2.4, 2.4, -Math.PI / 2, Math.PI * 1.5, false, 0);
    const ringPts = ringCurve.getPoints(160).map((v) => new THREE.Vector3(v.x, v.y, 0));
    const endGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts, true), 240, 0.05, 8, true);
    return {
      trailGeoCore,
      trailGeoHalo,
      endGeo,
      core: trailMaterial(false, strip),
      halo: trailMaterial(true, strip),
      endMat: trailMaterial(false, strip),
      sweepMat: sweepMaterial(),
      streakMat: streakMaterial(),
      ringMat: ringMaterial(),
      sweepGeo: ribbonGeometry(1, 1),
      streakGeo: ribbonGeometry(9.5, 0.62),
      ringGeo: new THREE.PlaneGeometry(1, 1),
      skyMat: skyMaterial(ground),
      linesMat: linesMaterial(),
      smokeTex: smokeTexture(),
      dotTex: dotTexture(),
    };
  }, [ground, strip]);

  // Embers: a cloud that rises around wherever the story is.
  const EMBERS = phone ? 140 : 320;
  const embers = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(EMBERS * 3);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.09,
      map: m.dotTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: new THREE.Color(0.5, 1.6, 2.6),
    });
    return { g, mat, pts: new THREE.Points(g, mat) };
  }, [EMBERS, m.dotTex]);

  // Rocks: low-poly, inked, hanging along the path.
  const ROCKS = phone ? 44 : 84;
  const rocks = useMemo(() => {
    const geo = rockGeometry(7);
    const mat = new THREE.MeshToonMaterial({ color: "#1d2742", gradientMap: ramp });
    const ink = new THREE.MeshBasicMaterial({ color: "#03050c", side: THREE.BackSide });
    const fill = new THREE.InstancedMesh(geo, mat, ROCKS);
    const out = new THREE.InstancedMesh(geo, ink, ROCKS);
    const f = mkFrame();
    const data = Array.from({ length: ROCKS }, (_, i) => {
      // Kept clear of the card at the start of the trail.
      const u0 = hash(i + 0.31);
      const u = u0 < 0.045 ? u0 + 0.05 : u0;
      frameAt(u, f);
      const side = hash(i + 7.7) < 0.5 ? -1 : 1;
      const pos = f.p
        .clone()
        .addScaledVector(f.r, side * (4.5 + hash(i + 3.1) * 11))
        .addScaledVector(f.up, -4 + hash(i + 5.3) * 10);
      return { pos, s: 0.25 + Math.pow(hash(i + 9.1), 2) * 1.5, spin: (hash(i + 2.2) - 0.5) * 30, rot: hash(i + 4.4) * 6 };
    });
    return { geo, mat, ink, fill, out, data };
  }, [ROCKS, ramp]);

  // Shards thrown off a cut.
  const SHARDS = phone ? 18 : 30;
  const shards = useMemo(() => {
    const geo = new THREE.TetrahedronGeometry(0.22, 0);
    const mat = new THREE.MeshToonMaterial({ color: "#2b3656", gradientMap: ramp });
    const mesh = new THREE.InstancedMesh(geo, mat, SHARDS);
    return { geo, mat, mesh };
  }, [SHARDS, ramp]);

  const SMOKE = phone ? 4 : 6;

  // A glow along the blade, in the fire's colour: two crossed planes, bright at the edge, fading out.
  const sheath = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.42, "rgba(255,255,255,0.55)");
    g.addColorStop(0.5, "rgba(255,255,255,1)");
    g.addColorStop(0.58, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c);
    const mat = new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: new THREE.Color(),
    });
    const geo = new THREE.PlaneGeometry(BLADE * 1.02, 0.42);
    const dispose = mat.dispose.bind(mat);
    mat.dispose = () => {
      t.dispose();
      dispose();
    };
    return { geo, mat };
  }, []);

  useLayoutEffect(() => {
    gl.localClippingEnabled = true;
    scene.fog = new THREE.Fog(NIGHT.clone(), 16, 70);
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    const g = objectsG.current;
    if (!g) return;
    objs.forEach((o) => o && g.add(o.root));
    return () => {
      objs.forEach((o) => {
        if (!o) return;
        g.remove(o.root);
        o.dispose();
      });
    };
  }, [objs]);

  useEffect(
    () => () => {
      katana.dispose();
      glintTex.dispose();
      Object.values(m).forEach((v) => (v as { dispose?: () => void }).dispose?.());
      embers.g.dispose();
      embers.mat.dispose();
      rocks.geo.dispose();
      rocks.mat.dispose();
      rocks.ink.dispose();
      shards.geo.dispose();
      shards.mat.dispose();
      ramp.dispose();
      sh.dispose();
      strip.dispose();
      sheath.geo.dispose();
      sheath.mat.dispose();
    },
    [katana, glintTex, m, embers, rocks, shards, ramp, sh, strip, sheath]
  );

  useEffect(() => {
    jr.wake = invalidate;
    invalidate();
    return () => {
      jr.wake = null;
    };
  }, [invalidate]);

  // The idle clock: keep drawing while the scene is on screen and the tab is
  // visible, so a resting scroll still shows a living scene. Phones at 30fps.
  useEffect(() => {
    if (reduced) return;
    let alive = true;
    let raf = 0;
    let timer = 0;
    let onScreen = true;
    const io = new IntersectionObserver((es) => {
      onScreen = es.some((e) => e.isIntersecting);
    });
    io.observe(gl.domElement);
    const step = () => {
      if (!alive) return;
      if (onScreen && !document.hidden && !jr.paused) invalidate();
      if (phone) timer = window.setTimeout(step, 33);
      else raf = requestAnimationFrame(step);
    };
    step();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      io.disconnect();
    };
  }, [reduced, phone, gl, invalidate]);

  // Scratch.
  const st = useMemo(
    () => ({
      p: -1,
      f: mkFrame(),
      f2: mkFrame(),
      v: new THREE.Vector3(),
      v2: new THREE.Vector3(),
      c: new THREE.Vector3(),
      l: new THREE.Vector3(),
      cA: new THREE.Vector3(),
      lA: new THREE.Vector3(),
      sw: new THREE.Vector3(),
      x: new THREE.Vector3(),
      y: new THREE.Vector3(),
      z: new THREE.Vector3(),
      qFly: new THREE.Quaternion(),
      qCut: new THREE.Quaternion(),
      q: new THREE.Quaternion(),
      mat: new THREE.Matrix4(),
      e: new THREE.Euler(),
      dummy: new THREE.Object3D(),
      up: new THREE.Vector3(0, 1, 0),
      night: new THREE.Color(),
      zero: new THREE.Vector2(0, 0),
      inks: [INK.uInk0.value, INK.uInk1.value, INK.uInk2.value, INK.uInk3.value],
      glowInks: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()],
      tint: new THREE.Color(),
      io: new THREE.Vector3(),
      qi: new THREE.Quaternion(),
      ax: new THREE.Vector3(),
    }),
    []
  );

  /** The chase camera, behind the sword at path position u. */
  const chase = (u: number, c: THREE.Vector3, l: THREE.Vector3, k = 0) => {
    // Behind and off to one side, so the sword reads in profile; the side swaps each stretch.
    frameAt(u - LAG, st.f);
    const sideways = (k % 2 ? -1 : 1) * (2.3 + 0.5 * Math.sin(u * 23));
    c.copy(st.f.p).addScaledVector(st.f.up, 0.8 + 0.3 * Math.sin(u * 31)).addScaledVector(st.f.r, sideways);
    PATH.getPointAt(Math.min(1, u + LEAD), l);
  };
  const side = (k: number) => (k % 2 ? -1 : 1);
  /** After a cut: behind the object, pushing slowly toward the gap. */
  const after = (k: number, h: number, c: THREE.Vector3, l: THREE.Vector3) => {
    const cf = CUTFRAMES[k];
    // Off the path a little, so the trail runs past the lens rather than through it.
    c.copy(cf.o).addScaledVector(cf.t, -(6.4 - 2.4 * h)).addScaledVector(cf.up, 0.9 + 0.4 * h).addScaledVector(cf.r, 1.5 * side(k));
    l.copy(cf.o).addScaledVector(cf.t, 1.5 + 2.2 * h);
  };

  useFrame((state, delta) => {
    // The idle clock, in seconds: real time, independent of the scroll.
    const tt = reduced ? 0 : state.clock.elapsedTime;
    const target = jr.p;
    if (st.p < 0) st.p = target;
    st.p += (target - st.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 9));
    if (Math.abs(target - st.p) < 0.00008) st.p = target;
    else invalidate();
    const p = st.p;
    const w = where(p);
    const k = Math.max(0, w.i);
    const cf = CUTFRAMES[k];
    const striking = w.phase === "strike" && k !== END;
    const s = w.s;
    // Fire shaders flow on the scroll and on the clock.
    const time = p * 160 + tt * 1.5;

    // ── the sword ──────────────────────────────────────────────────────
    const sd = sword(p);
    frameAt(sd.u, st.f2);
    st.x.copy(st.f2.t);
    st.y.copy(st.f2.up);
    st.z.crossVectors(st.x, st.y);
    st.mat.makeBasis(st.x, st.y, st.z);
    st.qFly.setFromRotationMatrix(st.mat);
    const scf = CUTFRAMES[sd.k];
    st.x.copy(scf.b);
    st.y.copy(scf.t).negate();
    st.z.crossVectors(st.x, st.y);
    st.mat.makeBasis(st.x, st.y, st.z);
    st.qCut.setFromRotationMatrix(st.mat);
    st.q.copy(st.qFly).slerp(st.qCut, sd.turn);
    // The blade's middle rides the path, hovering a little on the clock.
    st.io
      .copy(st.f2.up)
      .multiplyScalar(0.075 * Math.sin(tt * 1.7) + 0.025 * Math.sin(tt * 4.1))
      .addScaledVector(st.f2.r, 0.035 * Math.sin(tt * 1.1));
    st.sw.copy(st.f2.p).add(st.io);
    st.qi.setFromEuler(st.e.set(0.04 * Math.sin(tt * 1.3), 0.025 * Math.sin(tt * 0.9), 0.03 * Math.sin(tt * 1.6)));
    st.q.multiply(st.qi);
    const sg = swordG.current;
    if (sg) {
      sg.quaternion.copy(st.q);
      st.v.set(BLADE_MID, 0, 0).applyQuaternion(st.q);
      sg.position.copy(st.sw).sub(st.v);
      katana.setOpacity(sd.show);
    }
    // The fire takes the colours of what the sword is closing on.
    inksAt(sd.u, st.inks);
    st.tint.copy(st.inks[1]).multiplyScalar(1 / Math.max(1, st.inks[1].r, st.inks[1].g, st.inks[1].b));
    // The glow breathes.
    sheath.mat.color.copy(st.inks[1]).multiplyScalar(0.55 * sd.show * (0.82 + 0.18 * Math.sin(tt * 3.2)));
    if (swordLight.current) {
      swordLight.current.color.copy(st.tint);
      swordLight.current.position.copy(st.sw);
      const hit = striking ? Math.exp(-Math.pow((s - S.split) / 0.04, 2)) : 0;
      swordLight.current.intensity = (6 + 50 * hit) * sd.show * (0.9 + 0.1 * Math.sin(tt * 3.2));
    }

    // ── the trail ──────────────────────────────────────────────────────
    const boost = striking ? 1.6 * Math.exp(-Math.pow((s - S.split) / 0.05, 2)) : 0;
    for (const mat of [m.core, m.halo]) {
      mat.uniforms.uHead.value = sd.show > 0 ? sd.u : 0;
      mat.uniforms.uTime.value = time;
      mat.uniforms.uBoost.value = boost;
    }

    // ── the objects ────────────────────────────────────────────────────
    objs.forEach((o: Obj | null, j) => {
      if (!o) return;
      const near = j >= k - 1 && j <= k + 1;
      o.root.visible = near && !(j === k - 1 && w.phase === "travel" && w.s > 0.6);
      if (!o.root.visible) return;
      // The whole object floats a little, and the mic sways on its stand.
      const ocf = CUTFRAMES[j];
      o.root.position.copy(ocf.o).addScaledVector(ocf.up, 0.07 * Math.sin(tt * 0.9 + j * 1.7));
      const bq = baseQ[j];
      if (bq) {
        const kind = CHECKPOINTS[j].kind;
        const sway = kind === "mic" ? 0.045 * Math.sin(tt * 1.25) : kind === "boxes" ? 0.012 * Math.sin(tt * 0.8) : 0;
        st.qi.setFromAxisAngle(st.ax.set(0, 0, 1), sway);
        o.root.quaternion.copy(bq).multiply(st.qi);
      }
      const sl = strikeLen(j);
      const age = p - cutAt(j);
      const open = age > 0 ? outCubic(clamp01(age / (sl * 0.28))) : 0;
      const drift = Math.max(0, age) * 9;
      o.halves.forEach((h, hi) => {
        const sg2 = hi === 0 ? 1 : -1;
        const sep = 2.7 * open + drift;
        h.group.position.copy(o.nLocal).multiplyScalar(sg2 * sep).addScaledVector(o.bLocal, sg2 * (0.45 * open + drift * 0.3));
        h.group.quaternion.setFromAxisAngle(o.tLocal, sg2 * (0.16 * open + drift * 0.08));
        // Parts that break away: parcels burst, cards scatter, the ball pops loose.
        for (const pr of h.parts) {
          if (pr.fly <= 0 || age <= 0) {
            pr.pg.position.copy(pr.rest);
            pr.pg.quaternion.identity();
            continue;
          }
          const d = pr.fly * (1.5 * open + 2.2 * drift);
          pr.pg.position.copy(pr.rest).addScaledVector(pr.dir, d).addScaledVector(o.down, pr.fly * 2.4 * drift * drift);
          pr.pg.quaternion.setFromAxisAngle(pr.spin, pr.fly * (2.4 * open + 3.4 * drift));
        }
        // Each part's own idle motion, on the clock.
        for (const pr of h.parts) {
          if (!pr.idle || reduced) continue;
          const ph = pr.phase;
          switch (pr.idle) {
            case "ripple":
              st.qi.setFromEuler(st.e.set(0.13 * Math.sin(tt * 2.1 + ph), 0.09 * Math.sin(tt * 1.4 + ph), 0.03 * Math.sin(tt * 2.7 + ph)));
              pr.pg.quaternion.multiply(st.qi);
              break;
            case "bob":
              pr.pg.position.y += 0.05 * Math.sin(tt * 1.3 + ph);
              st.qi.setFromAxisAngle(st.ax.set(0, 1, 0), 0.03 * Math.sin(tt * 0.9 + ph));
              pr.pg.quaternion.multiply(st.qi);
              break;
            case "breathe":
              st.qi.setFromEuler(st.e.set(0.015 * Math.sin(tt * 1.1 + ph), 0.02 * Math.sin(tt * 0.8 + ph), 0));
              pr.pg.quaternion.multiply(st.qi);
              break;
            case "hover":
              pr.pg.position.y += 0.08 * Math.sin(tt * 1.6 + j);
              pr.pg.position.x += 0.02 * Math.sin(tt * 1.1 + j);
              break;
            case "swing":
              st.qi.setFromAxisAngle(st.ax.set(1, 0, 0), 0.07 * Math.sin(tt * 1.5 + ph));
              pr.pg.quaternion.multiply(st.qi);
              break;
            case "bounce":
              pr.pg.position.y += 0.45 * Math.abs(Math.sin(tt * 2.3));
              st.qi.setFromAxisAngle(st.ax.set(1, 0.2, 0).normalize(), tt * 1.8);
              pr.pg.quaternion.multiply(st.qi);
              break;
          }
        }
      });
      syncPlanes(o);
      // The inside glows as it's cut, in this stop's fire, and cools.
      const heat = age > 0 ? Math.exp(-age / (sl * 0.5)) : 0;
      inksAt(U[j], st.glowInks);
      o.glow.value.copy(st.glowInks[3]).multiplyScalar(0.25).lerp(st.glowInks[1], heat);
      // A hologram glitches as it's cut, then fades.
      if (o.holo.length) {
        const cut = age > 0 ? (hash(Math.floor(p * 4000) + j) > 0.45 ? 1 : 0.25) * (1 - smooth(clamp01(age / (sl * 0.9)))) : 1;
        // At rest it flickers on its own, with now and then a glitch.
        const live = reduced ? 1 : (0.86 + 0.14 * Math.sin(tt * 9 + j)) * (hash(Math.floor(tt * 7) + j * 13) > 0.93 ? 0.35 : 1);
        const flick = cut * live;
        o.holo.forEach((hm) => (hm.m.opacity = hm.base * flick));
      }
    });

    // ── the camera ─────────────────────────────────────────────────────
    let roll = 0;
    let shake = 0;
    if (w.i < 0) {
      // The opening: in front of the card, then round behind the sword as it's drawn past.
      chase(sd.u, st.cA, st.lA, 0);
      const dist = phone ? 6.1 : 7.2;
      st.c.copy(cardRig.pos).addScaledVector(cardRig.facing, dist);
      st.l.copy(cardRig.pos).addScaledVector(cardRig.up, phone ? -0.95 : -0.1);
      const b = inOut(seg(s, 0.1, 0.9));
      st.c.lerp(st.cA, b);
      st.l.lerp(st.lA, b);
    } else if (w.phase === "travel") {
      chase(sd.u, st.c, st.l, k);
      if (k > 0) {
        after(k - 1, 1, st.cA, st.lA);
        const b = smooth(seg(s, 0, 0.22));
        st.c.lerpVectors(st.cA, st.c, b);
        st.l.lerpVectors(st.lA, st.l, b);
      }
      shake = 0.02 * sd.speed;
    } else if (k === END) {
      // The end of the trail: settle in front of the ring.
      chase(U[END] - GAP_IN * 0.3, st.cA, st.lA, k);
      st.c.copy(cf.o).addScaledVector(cf.t, -7.6).addScaledVector(cf.up, 1.1).addScaledVector(cf.r, 2.6 * side(k));
      st.l.copy(cf.o).addScaledVector(cf.up, 0.2);
      const b = w.phase === "strike" ? smooth(seg(s, 0, 0.5)) : 1;
      st.c.lerpVectors(st.cA, st.c, b);
      st.l.lerpVectors(st.lA, st.l, b);
    } else if (w.phase === "hold") {
      after(k, s, st.c, st.l);
    } else if (s < S.windup) {
      // Approach: swing round so both the sword and what it will cut are in shot.
      chase(sd.u, st.cA, st.lA, k);
      st.c.copy(cf.o).addScaledVector(cf.t, -7.6).addScaledVector(cf.up, 1.5).addScaledVector(cf.r, 3.4 * side(k));
      st.l.copy(cf.o).multiplyScalar(0.55).addScaledVector(st.sw, 0.45);
      const b = smooth(seg(s, 0, S.windup * 0.8));
      st.c.lerpVectors(st.cA, st.c, b);
      st.l.lerpVectors(st.lA, st.l, b);
    } else if (s < S.dash) {
      // Hard cut: close on the blade as it turns its edge forward.
      const push = seg(s, S.windup, S.dash);
      st.c.copy(st.sw).addScaledVector(cf.r, (2.1 - 0.5 * push) * side(k)).addScaledVector(cf.up, 0.35).addScaledVector(cf.t, 0.5);
      st.l.copy(st.sw).addScaledVector(cf.t, 0.7);
      roll = 0.32 * side(k);
    } else if (s < S.split) {
      // Hard cut: from the side, as it dashes through.
      st.c.copy(cf.o).addScaledVector(cf.n, 7.4 * side(k)).addScaledVector(cf.up, 0.6).addScaledVector(cf.t, -0.6);
      st.l.copy(cf.o).addScaledVector(cf.t, 0.6);
      roll = -0.1 * side(k);
      shake = s > S.invert ? 0.2 : 0.05;
    } else {
      // Hard cut: from behind, as it falls open.
      after(k, 0, st.c, st.l);
      shake = 0.22 * (1 - seg(s, S.split, 0.68));
    }
    // In hand: a slow drift that never quite stops.
    st.c.x += 0.05 * Math.sin(tt * 0.53) + 0.018 * Math.sin(tt * 1.37);
    st.c.y += 0.04 * Math.sin(tt * 0.71) + 0.014 * Math.sin(tt * 1.9);
    st.l.x += 0.03 * Math.sin(tt * 0.6 + 1);
    st.l.y += 0.025 * Math.sin(tt * 0.83 + 2);
    if (shake > 0) {
      const sk = p * 4000;
      st.c.x += (hash(sk) - 0.5) * shake;
      st.c.y += (hash(sk + 3.3) - 0.5) * shake;
      st.l.x += (hash(sk + 7.1) - 0.5) * shake * 0.5;
    }
    camera.position.copy(st.c);
    st.up.set(0, 1, 0);
    camera.up.copy(st.up);
    camera.lookAt(st.l);
    if (roll) camera.rotateZ(roll);
    const cam = camera as THREE.PerspectiveCamera;
    const wantFov = phone ? 58 : 44;
    if (cam.fov !== wantFov) {
      cam.fov = wantFov;
      cam.updateProjectionMatrix();
    }

    // ── night falls ────────────────────────────────────────────────────
    // Night from the first frame: the page opens on the card in the dark.
    const night = 1;
    const skyM = m.skyMat;
    skyM.uniforms.uNight.value = night;
    skyM.uniforms.uTime.value = tt;
    skyM.uniforms.uHeat.value = 0.25 + boost * 0.4;
    (skyM.uniforms.uBand.value as THREE.Color).copy(st.inks[2]).multiplyScalar(0.1);
    if (sky.current) sky.current.position.copy(camera.position);
    st.night.copy(ground).lerp(NIGHT, night);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(st.night);
    if (hemi.current) hemi.current.intensity = mix(1.4, 0.55, night);
    if (moon.current) moon.current.intensity = mix(1.2, 1.6, night);

    // ── the trading card ───────────────────────────────────────────────
    const cg = card.current;
    if (cg) {
      cg.visible = w.i < 1;
      cg.position.copy(cardRig.pos).addScaledVector(cardRig.up, 0.07 * Math.sin(tt * 0.9));
      st.qi.setFromEuler(st.e.set(0.035 * Math.sin(tt * 0.8), 0.09 * Math.sin(tt * 0.55), 0.02 * Math.sin(tt * 0.7)));
      cg.quaternion.copy(cardRig.q).multiply(st.qi);
    }

    // ── the cut's effects ──────────────────────────────────────────────
    // The swept sheet: in the cut plane, from where the dash starts to where it ends.
    const sw2 = sweep.current;
    if (sw2) {
      const on = striking && s > S.dash && s < 0.64;
      sw2.visible = on;
      if (on) {
        const a = PATH.getPointAt(U[k] - GAP_IN, st.v);
        const b = PATH.getPointAt(U[k] + GAP_OUT, st.v2);
        sw2.position.copy(a).add(b).multiplyScalar(0.5);
        st.x.copy(b).sub(a);
        const len = st.x.length();
        st.x.normalize();
        st.y.copy(cf.b);
        st.z.crossVectors(st.x, st.y).normalize();
        st.y.crossVectors(st.z, st.x);
        st.mat.makeBasis(st.x, st.y, st.z);
        sw2.quaternion.setFromRotationMatrix(st.mat);
        sw2.scale.set(len, BLADE * 1.05, 1);
        m.sweepMat.uniforms.uHead.value = outCubic(seg(s, S.dash, S.invert));
        m.sweepMat.uniforms.uFade.value = 1 - seg(s, S.split, 0.64);
        m.sweepMat.uniforms.uTime.value = time;
      }
    }
    // The cut line in fire, facing the camera behind the object.
    const sk = streak.current;
    if (sk) {
      const on = striking && s > S.split - 0.01 && s < 0.82;
      sk.visible = on;
      if (on) {
        sk.position.copy(cf.o).addScaledVector(cf.t, -0.4);
        st.x.copy(cf.b);
        st.z.copy(cf.t).negate();
        st.y.crossVectors(st.z, st.x);
        st.mat.makeBasis(st.x, st.y, st.z);
        sk.quaternion.setFromRotationMatrix(st.mat);
        m.streakMat.uniforms.uHead.value = outCubic(seg(s, S.split - 0.01, 0.54));
        m.streakMat.uniforms.uFade.value = 1 - seg(s, 0.6, 0.82);
        m.streakMat.uniforms.uTime.value = time;
      }
    }
    // The shock ring.
    const rg = ring.current;
    if (rg) {
      const on = striking && s > S.split && s < 0.66;
      rg.visible = on;
      if (on) {
        const t = seg(s, S.split, 0.66);
        rg.position.copy(cf.o);
        rg.quaternion.copy(camera.quaternion);
        rg.scale.setScalar(0.6 + 7 * outCubic(t));
        m.ringMat.uniforms.uFade.value = 1 - t;
        m.ringMat.uniforms.uTime.value = time;
      }
    }
    // Smoke, faintly lit by the fire.
    smokeMats.forEach((sm) => sm.color.setRGB(0.62, 0.7, 0.86).lerp(st.tint, 0.18));
    smokeRefs.current.forEach((sp, i) => {
      if (!sp) return;
      const t = striking ? seg(s, S.split + i * 0.008, 0.98) : w.phase === "hold" && k !== END ? 1 : 0;
      const on = t > 0 && t < 1 && k !== END;
      sp.visible = on;
      if (!on) return;
      const a = (i / SMOKE) * Math.PI * 2 + k;
      st.v.copy(cf.n).multiplyScalar(Math.cos(a)).addScaledVector(cf.b, Math.sin(a));
      sp.position.copy(cf.o).addScaledVector(st.v, 1.2 + 3.0 * outCubic(t)).addScaledVector(cf.t, -0.3 + hash(i + k) * 0.6);
      const sc = (0.55 + 1.3 * outCubic(t)) * (0.7 + hash(i * 3.3 + k) * 0.6);
      sp.scale.set(sc, sc, 1);
      (sp.material as THREE.SpriteMaterial).opacity = 0.85 * Math.min(1, t * 6) * (1 - smooth(seg(t, 0.5, 1)));
      (sp.material as THREE.SpriteMaterial).rotation = a + t;
    });
    // Debris.
    {
      const on = (striking && s > S.split) || (w.phase === "hold" && k !== END && s < 0.4);
      shards.mesh.visible = on;
      if (on) {
        const t = striking ? seg(s, S.split, 1) * 0.75 : 0.75 + s * 0.6;
        for (let i = 0; i < SHARDS; i++) {
          const sgn = hash(i + 1.7) < 0.5 ? -1 : 1;
          st.v.copy(cf.n).multiplyScalar(sgn * (0.6 + hash(i + 2.9)))
            .addScaledVector(cf.b, (hash(i + 4.1) - 0.5) * 2.2)
            .addScaledVector(cf.t, (hash(i + 6.3) - 0.2) * 1.4);
          const d = outCubic(Math.min(1, t * 1.3)) * (2.5 + hash(i + 8.8) * 4);
          st.dummy.position.copy(cf.o).addScaledVector(st.v, d);
          st.dummy.position.y -= 2.2 * t * t;
          st.dummy.rotation.set(t * 9 + i, t * 7 + i * 2, 0);
          st.dummy.scale.setScalar((0.5 + hash(i + 9.9)) * (1 - 0.6 * t));
          st.dummy.updateMatrix();
          shards.mesh.setMatrixAt(i, st.dummy.matrix);
        }
        shards.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // The ring the trail draws at its end.
    const er = endRing.current;
    if (er) {
      const ecf = CUTFRAMES[END];
      const on = k === END && w.phase !== "travel";
      er.visible = on;
      if (on) {
        er.position.copy(ecf.o);
        er.lookAt(st.v.copy(ecf.o).sub(ecf.t));
        m.endMat.uniforms.uHead.value = w.phase === "hold" ? 1 : outCubic(seg(s, 0.15, 0.85));
        m.endMat.uniforms.uTime.value = time;
      }
    }

    // ── focus lines ────────────────────────────────────────────────────
    const ln = lines.current;
    if (ln) {
      const lm = m.linesMat;
      let amt = 0;
      let inner = 0.55;
      let fx = 0.5;
      let fy = 0.5;
      let dark = false;
      if (w.phase === "travel" || w.i < 0) {
        amt = Math.min(0.55, sd.speed * 0.25);
        inner = 0.62;
      } else if (striking) {
        if (s >= S.windup && s < S.dash) {
          amt = 0.4 + 0.5 * seg(s, S.windup, S.dash);
          inner = mix(0.5, 0.2, seg(s, S.windup, S.dash));
          st.v.copy(st.sw).project(camera);
          fx = st.v.x * 0.5 + 0.5;
          fy = st.v.y * 0.5 + 0.5;
        } else if (s >= S.dash && s < 0.6) {
          amt = 1 - seg(s, S.split, 0.6);
          inner = 0.16;
          st.v.copy(cf.o).project(camera);
          fx = st.v.x * 0.5 + 0.5;
          fy = st.v.y * 0.5 + 0.5;
          dark = s > S.flash && s < S.split + 0.02;
        }
      }
      ln.visible = amt > 0.01;
      lm.uniforms.uAmt.value = amt;
      lm.uniforms.uInner.value = inner;
      lm.uniforms.uFocus.value.set(fx, fy);
      lm.uniforms.uSeed.value = Math.floor(p * 900) + Math.floor(tt * 12);
      lm.uniforms.uAspect.value = size.width / Math.max(1, size.height);
      (lm.uniforms.uColor.value as THREE.Color).set(dark ? "#061026" : "#e9f4ff");
      // Hold the quad just in front of the lens, filling the frame.
      const dist = 1;
      const hgt = 2 * Math.tan((cam.fov * Math.PI) / 360) * dist;
      ln.position.set(0, 0, -dist);
      ln.scale.set(hgt * cam.aspect, hgt, 1);
    }

    // ── embers and rocks ───────────────────────────────────────────────
    {
      const pos = embers.g.getAttribute("position") as THREE.BufferAttribute;
      const c0 = w.i < 0 ? PATH.getPointAt(START_U, st.v2) : st.v2.copy(cf.o);
      for (let i = 0; i < EMBERS; i++) {
        const rise = (hash(i + 0.5) + p * (6 + hash(i + 1.5) * 8) + tt * 0.035 * (1 + hash(i + 4.5))) % 1;
        pos.setXYZ(
          i,
          c0.x + (hash(i + 2.5) - 0.5) * 22 + Math.sin(rise * 6 + i) * 0.4,
          c0.y - 4 + rise * 12,
          c0.z + (hash(i + 3.5) - 0.5) * 22
        );
      }
      pos.needsUpdate = true;
      embers.mat.opacity = night * 0.9;
      embers.mat.color.copy(st.inks[1]).multiplyScalar(0.8);
    }
    rocks.data.forEach((r, i) => {
      st.dummy.position.copy(r.pos);
      st.dummy.position.y += Math.sin(p * 40 + tt * 0.45 + i) * 0.25;
      st.dummy.rotation.set(r.rot + p * r.spin + tt * r.spin * 0.006, r.rot * 0.7 + p * r.spin * 0.6 + tt * r.spin * 0.004, 0);
      st.dummy.scale.setScalar(r.s);
      st.dummy.updateMatrix();
      rocks.fill.setMatrixAt(i, st.dummy.matrix);
      st.dummy.scale.setScalar(r.s * 1.08);
      st.dummy.updateMatrix();
      rocks.out.setMatrixAt(i, st.dummy.matrix);
    });
    rocks.fill.instanceMatrix.needsUpdate = true;
    rocks.out.instanceMatrix.needsUpdate = true;

    // ── the glint down the blade ───────────────────────────────────────
    const gs = glint.current;
    if (gs && sg) {
      const t = striking ? seg(s, S.windup + 0.04, S.dash - 0.02) : 0;
      gs.visible = t > 0 && t < 1;
      if (gs.visible) {
        st.v.set(mix(BLADE_START + 0.2, TIP - 0.1, t), 0.04, 0.03).applyMatrix4(sg.matrixWorld);
        gs.position.copy(st.v);
        const sc = 0.5 + 0.7 * Math.sin(Math.PI * t);
        gs.scale.set(sc, sc, 1);
      }
    }

    // ── chromatic aberration ───────────────────────────────────────────
    if (ca.current) {
      const pulse = striking ? Math.exp(-Math.pow((s - S.split) / 0.035, 2)) : 0;
      const o = 0.0006 + 0.006 * pulse;
      ca.current.offset.set(o, o * 0.6);
    }

    // ── the page over the scene ────────────────────────────────────────
    const vh = size.height;
    const vw = size.width;
    const thin = vh * (phone ? 0.035 : 0.045);
    const cinema = phone ? vh * 0.1 : Math.min(vh * 0.2, Math.max(vh * 0.1, (vh - vw / 2.39) / 2));
    let cine = 0;
    if (w.i >= 0) {
      if (w.phase === "strike") cine = smooth(seg(s, 0, 0.12));
      else if (w.phase === "hold") cine = k === END ? 1 : 1 - smooth(seg(s, 0.3, 1));
    }
    const bar = (w.i < 0 ? thin * smooth(seg(w.s, 0.2, 1)) : thin) + (cinema - thin) * cine;
    jr.bars.forEach((b) => b && (b.style.height = `${bar.toFixed(1)}px`));
    if (jr.invert) jr.invert.style.opacity = striking && s >= S.invert && s < S.flash ? "1" : "0";
    if (jr.flash) {
      const f = striking ? (s >= S.flash && s < S.split ? 1 : s >= S.split ? 1 - seg(s, S.split, 0.545) : 0) : 0;
      jr.flash.style.opacity = f.toFixed(3);
    }
    paint(p);
  });

  const smokeMats = useMemo(
    () =>
      Array.from(
        { length: SMOKE },
        () => new THREE.SpriteMaterial({ map: m.smokeTex, transparent: true, depthWrite: false, color: new THREE.Color(0.62, 0.7, 0.86) })
      ),
    [SMOKE, m.smokeTex]
  );
  useEffect(() => () => smokeMats.forEach((s) => s.dispose()), [smokeMats]);

  return (
    <>
      <mesh ref={sky} material={m.skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[400, 48, 24]} />
      </mesh>
      <hemisphereLight ref={hemi} args={["#9fb8ff", "#0a0f22", 0.6]} />
      <directionalLight ref={moon} position={[-30, 40, 20]} color="#cfe0ff" intensity={1.6} />
      <pointLight ref={swordLight} color="#4fb4ff" distance={14} decay={1.6} intensity={6} />

      <group ref={objectsG} />

      <group ref={card}>
        <mesh geometry={cardRig.geo} material={cardRig.mats} />
        <mesh geometry={cardRig.geo} material={cardRig.ink} scale={1.03} />
      </group>

      <group ref={swordG}>
        <primitive object={katana.group} />
        <mesh geometry={sheath.geo} material={sheath.mat} position={[BLADE_MID, 0, 0]} renderOrder={5} />
        <mesh geometry={sheath.geo} material={sheath.mat} position={[BLADE_MID, 0, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={5} />
      </group>
      <sprite ref={glint} visible={false}>
        <spriteMaterial map={glintTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} color={INK.uInk0.value} />
      </sprite>

      <mesh ref={trailCore} geometry={m.trailGeoCore} material={m.core} frustumCulled={false} />
      <mesh ref={trailHalo} geometry={m.trailGeoHalo} material={m.halo} frustumCulled={false} />
      <mesh ref={endRing} geometry={m.endGeo} material={m.endMat} visible={false} />

      <mesh ref={sweep} geometry={m.sweepGeo} material={m.sweepMat} visible={false} frustumCulled={false} />
      <mesh ref={streak} geometry={m.streakGeo} material={m.streakMat} visible={false} frustumCulled={false} />
      <mesh ref={ring} geometry={m.ringGeo} material={m.ringMat} visible={false} />

      {smokeMats.map((mat, i) => (
        <sprite
          key={i}
          material={mat}
          visible={false}
          ref={(el) => {
            smokeRefs.current[i] = el;
          }}
        />
      ))}

      <primitive object={shards.mesh} />
      <primitive object={rocks.fill} />
      <primitive object={rocks.out} />
      <primitive object={embers.pts} frustumCulled={false} />

      <primitive object={camera}>
        <mesh ref={lines} material={m.linesMat} renderOrder={20} frustumCulled={false} visible={false}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      </primitive>

      <EffectComposer multisampling={phone ? 0 : 4} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={phone ? 1.05 : 1.35} luminanceThreshold={1.15} luminanceSmoothing={0.12} radius={0.75} levels={phone ? 5 : 7} />
        <ChromaticAberration ref={ca} offset={st.zero} radialModulation modulationOffset={0.2} blendFunction={BlendFunction.NORMAL} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <HueSaturation saturation={0.12} />
        <BrightnessContrast contrast={0.12} />
        <Vignette offset={0.26} darkness={0.75} />
        <Noise opacity={0.055} premultiply />
      </EffectComposer>
    </>
  );
}

export default function JourneyScene({ theme }: { theme: Theme }) {
  const phone = useMemo(() => window.matchMedia("(max-width: 759px), (pointer: coarse)").matches, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={phone ? [1, 1.5] : [1, 1.75]}
      camera={{ fov: phone ? 58 : 44, near: 0.1, far: 900, position: [0, 2, 6] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
    >
      <Director theme={theme} phone={phone} />
    </Canvas>
  );
}
