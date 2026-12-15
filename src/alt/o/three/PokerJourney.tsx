/**
 * The poker journey, shot like a film and scrolled, not played.
 *
 * It opens on the trading card, large on the paper (as N does): a plane
 * glides in and opens into it, and it leans toward the pointer. Scrolling
 * folds it back into the plane, the page goes to a deep green night, and the
 * plane flies off through a dark card room drawing a gold line the camera
 * chases. At each checkpoint it slows to slow motion past a set piece made
 * for it (see pieces.tsx), the camera settles beside the piece with the
 * plane crossing the foreground, the lens racks onto the piece and the
 * checkpoint's panel comes up. At the end it comes down onto the final table
 * as the room's lamps come up.
 *
 * Everything on screen is a pure function of the scroll position (smoothed
 * a little), so scrolling back plays it backwards exactly. On top of that
 * sits a small idle motion on its own clock, so the world keeps living while
 * the reader reads: the plane hovers, the trail flows, the field drifts, the
 * stop's set piece breathes and the camera floats. That clock runs only while
 * the journey is on screen and the tab is visible (30fps on phones), and not
 * at all with reduced motion.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import type { BloomEffect, ChromaticAberrationEffect, DepthOfFieldEffect } from "postprocessing";
import { GradeEffect } from "../../g/three/grade";
import { dustTexture } from "../../g/three/field";
import { cardBack, cardFace, chip } from "../../g/three/textures";
import { childOffset, creases, halfRegions, polygonGeometry, type Crease } from "../../../three/cardModel";
import { dive, GROUND, type Theme } from "../../g/store";
import { CHECKPOINTS, holdQ, INTRO, jr, N, where } from "../journey";
import { paint } from "../paint";
import { ANCHORS, buildField, PATH, pins, planeU, react, seg, START } from "./world";
import { AcapellaPiece, AmazonPiece, EarlierPiece, EndPiece, HoopPiece, PennPiece, PokerPiece, type Update } from "./pieces";

const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ── the plane (the card's crease pattern; see alt/d) ───────────────────────
const FLAT = Math.PI * 0.965;
const HALF_CLOSE = 1.35;
const WING_BACK = 1.35;
const SCALE = 0.5;

interface HalfRefs {
  half: React.RefObject<THREE.Group | null>;
  wing: React.RefObject<THREE.Group | null>;
  nose1: React.RefObject<THREE.Group | null>;
}
const mkRefs = (): HalfRefs => ({ half: { current: null }, wing: { current: null }, nose1: { current: null } });

function Piece({ points, lift, face, back }: { points: [number, number][]; lift: number; face: THREE.Material; back: THREE.Material }) {
  const geo = useMemo(() => polygonGeometry(points, lift), [points, lift]);
  const geoBack = useMemo(() => polygonGeometry(points, lift - 0.004), [points, lift]);
  useEffect(
    () => () => {
      geo.dispose();
      geoBack.dispose();
    },
    [geo, geoBack]
  );
  return (
    <>
      <mesh geometry={geo} material={face} castShadow />
      <mesh geometry={geoBack} material={back} castShadow />
    </>
  );
}

function Pivot({ crease, refObj, children }: { crease: Crease; refObj: React.RefObject<THREE.Group | null>; children: React.ReactNode }) {
  const off = useMemo(() => childOffset(crease), [crease]);
  useLayoutEffect(() => {
    const g = refObj.current;
    if (!g) return;
    g.rotation.order = "ZYX";
    g.rotation.z = crease.angle;
  }, [crease, refObj]);
  return (
    <group ref={refObj} position={[crease.point[0], crease.point[1], 0]}>
      <group position={off.pos} rotation={[0, 0, off.rotZ]}>
        {children}
      </group>
    </group>
  );
}

function Half({ sign, refs, face, back }: { sign: number; refs: HalfRefs; face: THREE.Material; back: THREE.Material }) {
  const cr = useMemo(() => creases(sign), [sign]);
  const regions = useMemo(() => halfRegions(sign), [sign]);
  const piece = (k: string) => {
    const r = regions.find((x) => x.id.startsWith(k))!;
    return <Piece points={r.points} lift={r.lift} face={face} back={back} />;
  };
  return (
    <Pivot crease={cr.centre} refObj={refs.half}>
      {piece("fuselage")}
      <Pivot crease={cr.wing} refObj={refs.wing}>
        {piece("wing")}
        <Pivot crease={cr.nose1} refObj={refs.nose1}>
          {piece("nose1")}
        </Pivot>
      </Pivot>
    </Pivot>
  );
}

const foldsAt = (f: number) => ({
  sr: 0.12 * Math.sin(Math.PI * seg(f, 0, 0.22)),
  nose1: FLAT * inOut(seg(f, 0.12, 0.42)),
  half: HALF_CLOSE * inOut(seg(f, 0.5, 0.92)),
  wing: WING_BACK * inOut(seg(f, 0.56, 1)),
});

const _h = new THREE.Vector3();
const _u = new THREE.Vector3();
const _x = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
/** Nose (+Y) on the heading, back (-Z) toward world up turned by the bank. */
function orient(out: THREE.Quaternion, heading: THREE.Vector3, bank = 0) {
  _h.copy(heading).normalize();
  _u.copy(UP).addScaledVector(_h, -UP.dot(_h));
  if (_u.lengthSq() < 1e-6) _u.set(0, 0, -1);
  _u.normalize().applyAxisAngle(_h, bank);
  _z.copy(_u).negate();
  _x.crossVectors(_h, _z);
  _m.makeBasis(_x, _h, _z);
  return out.setFromRotationMatrix(_m);
}

// ── the opening: the card as the first screen ─────────────────────────────
const ENTER_S = 2.7;
const ENTER_FROM = new THREE.Vector3(-3.2, 6.2, -7.5);
const ENTER_VIA = new THREE.Vector3(1.6, 5.4, 0.6);
const Q_HERO = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.03, 0.06, 0));
const Q_A = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0.16, 0));
const Q_B = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0.34, -0.06));
const HERO_FILL_H = 0.7;
const HERO_FILL_W = 0.74;
const _b0 = new THREE.Vector3();
const _b1 = new THREE.Vector3();
function enterAt(t: number, pos: THREE.Vector3, dir: THREE.Vector3) {
  _b0.copy(ENTER_FROM).lerp(ENTER_VIA, t);
  _b1.copy(ENTER_VIA).lerp(START, t);
  pos.copy(_b0).lerp(_b1, t);
  dir.copy(_b1).sub(_b0).normalize();
}

/** The opening, as fractions of the whole scroll. */
const OP = { fold: [0.008, INTRO * 0.82], turn: [INTRO * 0.6, INTRO * 1.05], camIn: [INTRO * 0.45, INTRO * 1.12], night: [INTRO * 0.4, INTRO * 1.15] } as const;

// ── the look of each checkpoint ────────────────────────────────────────────
const NIGHT = new THREE.Color("#04120c");
const ROOM = new THREE.Color("#140d07");
const GOLD = new THREE.Color("#ffbf6b");
/** Per checkpoint: the light on its set piece, the trail's tint, and the grade's shadows and highlights. */
const MOOD: { light: string; trail: string; sh: [number, number, number]; hi: [number, number, number] }[] = [
  { light: "#ffb0b0", trail: "#ff9a8a", sh: [-0.012, -0.004, 0.03], hi: [0.04, 0.0, -0.01] },
  { light: "#ffa43c", trail: "#ffa43c", sh: [0.0, 0.004, 0.012], hi: [0.07, 0.03, -0.035] },
  { light: "#7fe9dd", trail: "#9ff0e2", sh: [-0.012, 0.012, 0.02], hi: [-0.01, 0.03, 0.03] },
  { light: "#ffcf92", trail: "#ffcf92", sh: [0.004, 0.0, -0.006], hi: [0.06, 0.035, -0.02] },
  { light: "#ffb27a", trail: "#ffb27a", sh: [0.004, 0.0, -0.006], hi: [0.06, 0.03, -0.025] },
  { light: "#ffd9a0", trail: "#ffd28a", sh: [-0.01, 0.02, 0.0], hi: [0.04, 0.03, -0.02] },
  { light: "#ffcf8a", trail: "#ffbf6b", sh: [0.02, 0.008, -0.01], hi: [0.07, 0.035, -0.03] },
];

/** The trail: gold light, brightest at its head, with pulses flowing along it toward the plane. */
const TRAIL_VERT = /* glsl */ `
varying float vU;
void main() {
  vU = uv.x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const TRAIL_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uHead;
uniform float uFlow;
varying float vU;
void main() {
  float d = max(0.0, uHead - vU);
  float k = 0.5 + 0.5 * sin(vU * 900.0 - uTime * 4.0);
  float pulse = 1.0 + uFlow * 0.55 * pow(k, 8.0) * smoothstep(0.0, 0.004, d);
  float head = 1.0 + 1.6 * exp(-d * 260.0);
  gl_FragColor = vec4(uColor * pulse * head, 1.0);
}`;

const lite = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 2;

/** How settled the camera is on a set piece: which, and how much (0 = chasing). */
function holdOf(p: number) {
  const w = where(p);
  if (w.i < 0) return { k: 0, w: 0 };
  if (w.i > 0) {
    const out = 1 - smooth(seg(w.t, 0, 0.17));
    if (out > 0) return { k: w.i - 1, w: out };
  }
  return { k: w.i, w: smooth(seg(w.t, 0.34, 0.6)) };
}

/** How close the story is to checkpoint k, for its colours: up on arrival, down on leaving. */
function moodOf(k: number, p: number) {
  const w = where(p);
  if (w.i < 0) return 0;
  if (w.i === k) return smooth(seg(w.t, 0.2, 0.5));
  if (w.i === k + 1) return 1 - smooth(seg(w.t, 0, 0.35));
  return 0;
}

function Director({ theme, isLite }: { theme: Theme; isLite: boolean }) {
  const { camera, scene, invalidate, size } = useThree();
  const plane = useRef<THREE.Group>(null);
  const L = useRef<HalfRefs>(mkRefs()).current;
  const R = useRef<HalfRefs>(mkRefs()).current;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const glow = useRef<THREE.PointLight>(null);
  const pieceLight = useRef<THREE.PointLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const trail = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const cardsRef = useRef<THREE.InstancedMesh>(null);
  const chipsRef = useRef<(THREE.InstancedMesh | null)[]>([]);
  const dustRef = useRef<THREE.Points>(null);
  const pieceGroups = useRef<(THREE.Group | null)[]>([]);
  const backing = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const dof = useRef<DepthOfFieldEffect>(null);
  const bloom = useRef<BloomEffect>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const vignette = useRef<{ darkness: number } | null>(null);
  const noise = useRef<{ blendMode: { opacity: { value: number } } } | null>(null);
  const grade = useMemo(() => new GradeEffect(), []);

  // The set pieces' updates, by checkpoint.
  const updates = useRef<(Update | null)[]>(CHECKPOINTS.map(() => null));
  const setUpdate = useCallback((k: number, fn: Update) => {
    updates.current[k] = fn;
  }, []);

  const faceTex = useMemo(() => cardFace(`${import.meta.env.BASE_URL}about/portrait.jpg`), []);
  const backTex = useMemo(() => cardBack(), []);
  const dustTex = useMemo(() => dustTexture(), []);
  const faceMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.9,
        side: THREE.FrontSide,
        alphaTest: 0.5,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: faceTex,
        emissiveIntensity: 0,
      }),
    [faceTex]
  );
  const backMat = useMemo(() => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, side: THREE.BackSide }), [backTex]);
  const floatMat = useMemo(() => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }), [backTex]);
  const chipMats = useMemo(
    () =>
      [
        ["#151515", "#efe9dc"],
        ["#efe9dc", "#1a1a1a"],
        ["#b8955a", "#f3efe6"],
      ].map(([a, b]) => {
        const t = chip(a, b);
        const rimM = new THREE.MeshStandardMaterial({ map: t.rim, roughness: 0.45 });
        const faceM = new THREE.MeshStandardMaterial({ map: t.face, roughness: 0.45 });
        return [rimM, faceM, faceM];
      }),
    []
  );
  const backingGeo = useMemo(
    () =>
      polygonGeometry(
        [
          [-1.25, -1.75],
          [1.25, -1.75],
          [1.25, 1.75],
          [-1.25, 1.75],
        ],
        -0.003
      ),
    []
  );
  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const x = c.getContext("2d")!;
    x.filter = "blur(22px)";
    x.fillStyle = "#000";
    x.beginPath();
    x.roundRect(52, 52, 152, 216, 14);
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const chipGeo = useMemo(() => new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), []);
  const cardGeo = useMemo(() => new THREE.PlaneGeometry(0.625, 0.875), []);
  const field = useMemo(() => buildField(isLite ? { cards: 80, chips: 54, dust: 1100 } : { cards: 170, chips: 110, dust: 3200 }), [isLite]);
  const dustGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(field.dust, 3));
    return g;
  }, [field]);
  const TUBE = 3200;
  const trailGeo = useMemo(() => new THREE.TubeGeometry(PATH, TUBE, 0.0095, 6, false), []);
  const haloGeo = useMemo(() => new THREE.TubeGeometry(PATH, TUBE, 0.036, 8, false), []);
  const trailUniforms = useMemo(() => ({ uColor: { value: GOLD.clone().multiplyScalar(7) }, uTime: { value: 0 }, uHead: { value: 0 }, uFlow: { value: 0 } }), []);
  const trailMat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, uniforms: trailUniforms, toneMapped: false }), [trailUniforms]);
  const haloMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(1.6), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
    []
  );
  useEffect(
    () => () => {
      [faceMat, backMat, floatMat, trailMat, haloMat].forEach((m) => m.dispose());
      [faceTex, backTex, dustTex, shadowTex].forEach((t) => t.dispose());
      [chipGeo, cardGeo, dustGeo, trailGeo, haloGeo, backingGeo].forEach((g) => g.dispose());
      chipMats.forEach((m) => {
        m[0].map?.dispose();
        m[1].map?.dispose();
        m[0].dispose();
        m[1].dispose();
      });
      grade.dispose();
    },
    [faceMat, backMat, floatMat, trailMat, haloMat, faceTex, backTex, dustTex, shadowTex, chipGeo, cardGeo, dustGeo, trailGeo, haloGeo, backingGeo, chipMats, grade]
  );

  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const bg = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  useLayoutEffect(() => {
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 5.5, 10.5);
  }, [scene, bg]);

  useEffect(() => {
    jr.wake = invalidate;
    dive.wake = invalidate;
    invalidate();
    return () => {
      jr.wake = null;
      dive.wake = null;
    };
  }, [invalidate]);

  const s = useMemo(
    () => ({
      p: -1,
      q: new THREE.Quaternion(),
      qC: new THREE.Quaternion(),
      pos: new THREE.Vector3(),
      tan: new THREE.Vector3(),
      tan2: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      cA: new THREE.Vector3(),
      lA: new THREE.Vector3(),
      v: new THREE.Vector3(),
      w: new THREE.Vector3(),
      side: new THREE.Vector3(),
      up: new THREE.Vector3(),
      planeUp: new THREE.Vector3(),
      focus: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      qq: new THREE.Quaternion(),
      one: new THREE.Vector3(),
      c1: new THREE.Color(),
      c2: new THREE.Color(),
      gS: new THREE.Vector3(),
      gH: new THREE.Vector3(),
    }),
    []
  );
  useMemo(() => orient(s.qC, PATH.getTangentAt(0), 0), [s]);

  // The idle clock: advances only while the world is live. And the loop that
  // keeps redrawing then (at 30fps on phones), stopped otherwise.
  const idle = useMemo(() => ({ T: 0 }), []);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = isLite ? 1000 / 30 - 2 : 0;
    let raf = 0;
    let last = 0;
    // Only once the journey proper has begun: the first screen has its own float,
    // and nothing should redraw behind the loading screen.
    const going = () => jr.live && !document.hidden && !still && jr.p > INTRO * 0.8;
    const loop = (now: number) => {
      raf = 0;
      if (!going()) return;
      if (now - last >= step) {
        last = now;
        invalidate();
      }
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && going()) raf = requestAnimationFrame(loop);
    };
    jr.onLive = start;
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      jr.onLive = null;
      document.removeEventListener("visibilitychange", start);
    };
  }, [invalidate, isLite]);

  // The opening: the entrance clock and the pointer the card leans to.
  const h = useMemo(
    () => ({ t0: 0, e: 0, last: 0, tx: 0, ty: 0, px: 0, py: 0, t: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3(), qFly: new THREE.Quaternion(), tilt: new THREE.Quaternion(), eul: new THREE.Euler() }),
    []
  );
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      h.tx = (e.clientX / window.innerWidth) * 2 - 1;
      h.ty = (e.clientY / window.innerHeight) * 2 - 1;
      h.last = performance.now();
      invalidate();
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [h, invalidate]);

  /** The camera behind the plane at u: close, swinging gently side to side. */
  const chase = (u: number, bank: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    PATH.getPointAt(u, s.v);
    PATH.getTangentAt(u, s.tan2);
    s.side.crossVectors(s.tan2, UP).normalize();
    const d = 2.7 + 0.5 * Math.sin(u * Math.PI * 6);
    const swing = Math.sin(u * Math.PI * 9 + 0.4) * 0.75;
    cam.copy(s.v).addScaledVector(s.tan2, -d).addScaledVector(s.side, swing - bank * 0.4);
    cam.y += 0.62 + 0.25 * Math.sin(u * Math.PI * 7);
    look.copy(s.v).addScaledVector(s.tan2, 1.5);
  };

  const applyFolds = (f: ReturnType<typeof foldsAt>) => {
    for (const [sign, refs] of [
      [-1, L],
      [1, R],
    ] as const) {
      const d = -sign;
      if (refs.half.current) refs.half.current.rotation.x = d * (f.sr + f.half);
      if (refs.wing.current) refs.wing.current.rotation.x = d * f.wing;
      if (refs.nose1.current) refs.nose1.current.rotation.x = d * f.nose1;
    }
  };

  const place = (mesh: THREE.InstancedMesh | null, list: typeof field.cards, p: number, k: number, T: number) => {
    if (!mesh) return;
    list.forEach((f, i) => {
      s.w.copy(f.pos).addScaledVector(f.drift, p);
      s.w.y += Math.sin(T * 0.45 + i * 1.37) * 0.07;
      s.w.x += Math.sin(T * 0.31 + i * 2.11) * 0.05;
      s.qq.setFromAxisAngle(f.axis, f.rot + f.spin * p + T * 0.1 * Math.sign(f.spin));
      s.one.setScalar(f.scale * k);
      s.m.compose(s.w, s.qq, s.one);
      mesh.setMatrixAt(i, s.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  useFrame((_, delta) => {
    const g = plane.current;
    if (!g) return;
    const target = jr.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.1) * 6));
    if (Math.abs(target - s.p) < 0.00015) s.p = target;
    else invalidate();
    const p = s.p;
    if (jr.live) idle.T += Math.min(delta, 0.1);
    const T = idle.T;
    // The idle motion belongs to the journey, not the first screen.
    const iw = smooth(seg(p, INTRO * 0.8, INTRO * 1.4));

    // ── the opening: the entrance clock, the pointer ──
    const now = performance.now();
    let e = 1;
    if (!dive.entered) e = 0;
    else {
      if (!h.t0) h.t0 = now;
      h.e = Math.max(h.e, (now - h.t0) / 1000 / ENTER_S);
      if (p > 0.002) h.e += (Math.min(delta, 0.1) / ENTER_S) * 2.5;
      h.e = Math.min(1, h.e);
      e = h.e;
      if (e < 1) invalidate();
    }
    h.px += (h.tx - h.px) * 0.07;
    h.py += (h.ty - h.py) * 0.07;
    const settling = Math.abs(h.tx - h.px) > 0.0005 || Math.abs(h.ty - h.py) > 0.0005;
    const awake = e < 1 || now - h.last < 4000 || now - h.t0 < ENTER_S * 1000 + 4000;
    if (p < INTRO && (settling || (awake && dive.entered))) invalidate();
    if (dive.entered) h.t += Math.min(delta, 0.1) * (awake ? 1 : 0);
    const rest = (1 - smooth(seg(p, 0, 0.012))) * smooth(seg(e, 0.86, 1));

    // ── the fold ──
    const f = seg(p, OP.fold[0], OP.fold[1]);
    const fEnter = 1 - inOut(seg(e, 0.42, 0.9));
    const fAll = Math.max(f, fEnter);
    applyFolds(foldsAt(fAll));
    if (backing.current) backing.current.visible = fAll < 0.0005;

    // ── the plane ──
    const u = planeU(p);
    let bank = 0;
    if (p <= INTRO) {
      s.q.copy(Q_HERO).slerp(Q_A, smooth(seg(p, 0, INTRO * 0.3)));
      s.q.slerp(Q_B, inOut(seg(p, INTRO * 0.15, INTRO * 0.7)));
      s.q.slerp(s.qC, inOut(seg(p, OP.turn[0], OP.turn[1])));
      s.pos.copy(START);
      if (e < 1) {
        const kk = 1 - Math.pow(1 - seg(e, 0, 0.82), 3);
        enterAt(kk, h.pos, h.dir);
        orient(h.qFly, h.dir, 0.35 * Math.sin(Math.PI * kk));
        s.q.slerp(h.qFly, 1 - inOut(seg(e, 0.5, 0.96)));
        s.pos.lerp(h.pos, 1 - smooth(seg(e, 0.8, 1)));
      }
      if (rest > 0) {
        h.eul.set(h.py * 0.16 * rest, h.px * 0.24 * rest, 0);
        h.tilt.setFromEuler(h.eul);
        s.q.multiply(h.tilt);
        s.pos.y += Math.sin(h.t * 1.15) * 0.035 * rest;
      }
    } else {
      PATH.getPointAt(u, s.pos);
      PATH.getTangentAt(u, s.tan);
      PATH.getTangentAt(Math.min(1, u + 0.008), s.tan2);
      const turn = s.tan.x * s.tan2.z - s.tan.z * s.tan2.x;
      bank = THREE.MathUtils.clamp(turn * 26, -0.7, 0.7) * (1 - smooth(seg(u, 0.975, 1)));
      if (u > 0.97) s.tan.y *= 1 - smooth(seg(u, 0.97, 1));
      // Hovering: a slow rise and fall and a little roll (none once it has landed).
      const air = (1 - smooth(seg(u, 0.985, 1))) * iw;
      orient(s.q, s.tan, bank + 0.07 * Math.sin(T * 0.9) * air);
      s.pos.y += 0.05 * Math.sin(T * 1.3) * air;
    }
    g.position.copy(s.pos);
    g.quaternion.copy(s.q);
    g.visible = dive.entered;
    faceMat.emissiveIntensity = 0.32 * (1 - smooth(seg(p, 0.004, INTRO * 0.6)));
    if (shadow.current) {
      const show = (1 - smooth(seg(p, 0, 0.012))) * smooth(seg(e, 0.8, 1));
      shadow.current.visible = show > 0.001;
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.2 * show;
      shadow.current.position.set(s.pos.x + 0.06, s.pos.y - 0.11, s.pos.z - 0.32);
    }
    s.planeUp.set(0, 0, -1).applyQuaternion(s.q);

    // ── the camera ──
    const persp = camera as THREE.PerspectiveCamera;
    const tall = persp.aspect < 1;
    const fov = tall ? 40 + 26 * Math.min(1, (1 - persp.aspect) / 0.55) : 40;
    if (Math.abs(persp.fov - fov) > 0.01) persp.fov = fov;
    // Around the card while it folds.
    const orbit = inOut(seg(p, 0.004, INTRO * 0.9));
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const dHero = Math.max((1.75 * SCALE * 2) / (HERO_FILL_H * span), (1.25 * SCALE * 2) / (HERO_FILL_W * span * persp.aspect));
    const a = -0.5 * orbit;
    const dist = THREE.MathUtils.lerp(dHero, 3.4, orbit);
    const high = tall ? 0.07 * span * dHero : 0.015 * span * dHero;
    const lookY = -high * (1 - smooth(seg(p, 0, INTRO * 0.4)));
    s.cam.set(START.x + Math.sin(a) * dist, START.y + 0.5 * orbit + lookY, START.z + Math.cos(a) * dist);
    s.look.copy(START);
    s.look.y += lookY;
    // Behind the plane in flight.
    const camIn = inOut(seg(p, OP.camIn[0], OP.camIn[1]));
    chase(u, bank, s.cA, s.lA);
    s.cam.lerp(s.cA, camIn);
    s.look.lerp(s.lA, camIn);
    // Settled beside the set piece, the plane crossing the foreground.
    const hold = holdOf(p);
    const A = ANCHORS[hold.k];
    const hw = inOut(hold.w);
    s.cam.lerp(A.cam, hw);
    s.look.lerp(A.look, hw);
    // The camera floats a little, as if handheld on a slow rig.
    s.cam.x += 0.12 * Math.sin(T * 0.23) * iw;
    s.cam.y += 0.07 * Math.sin(T * 0.31 + 1) * iw;
    s.cam.z += 0.1 * Math.sin(T * 0.17 + 2) * iw;
    s.look.y += 0.03 * Math.sin(T * 0.27) * iw;
    camera.position.copy(s.cam);
    const lean = 0.3 * camIn * (1 - hw) * (p > INTRO ? 1 : 0);
    s.up.copy(UP).lerp(s.planeUp, lean).normalize();
    camera.up.copy(s.up);
    camera.lookAt(s.look);
    // While settled, the subject sits right of centre (above the panel on a phone).
    const W = size.width;
    const H = size.height;
    const ox = tall ? 0 : -0.13 * W * hw;
    const oy = tall ? 0.17 * H * hw : 0;
    persp.setViewOffset(W, H, ox, oy, W, H);
    persp.updateProjectionMatrix();

    // ── light and grade ──
    const night = smooth(seg(p, OP.night[0], OP.night[1]));
    const endK = N - 1;
    const endUp = smooth(react(endK, p, 0.6, 1));
    bg.copy(ground).lerp(NIGHT, night).lerp(ROOM, smooth(react(endK, p, 0.3, 0.9)));
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(bg);
      fog.near = 5.5 - 1.5 * night + 3 * endUp;
      fog.far = 10.5 + 20 * night + 10 * endUp;
    }
    // Which checkpoint's mood, and how strongly.
    s.gS.set(0, 0, 0);
    s.gH.set(0, 0, 0);
    s.c1.copy(GOLD);
    let lightK = 0;
    let lightW = 0;
    for (let k = 0; k < N; k++) {
      const m = moodOf(k, p);
      if (m <= 0) continue;
      const M = MOOD[k];
      s.gS.x += M.sh[0] * m;
      s.gS.y += M.sh[1] * m;
      s.gS.z += M.sh[2] * m;
      s.gH.x += M.hi[0] * m;
      s.gH.y += M.hi[1] * m;
      s.gH.z += M.hi[2] * m;
      s.c1.lerp(s.c2.set(M.trail), 0.32 * m);
      if (m > lightW) {
        lightW = m;
        lightK = k;
      }
    }
    // The night's own tone under every checkpoint's.
    s.gS.add(s.v.set(-0.02, 0.022, 0.012).multiplyScalar(night));
    s.gH.add(s.v.set(0.0, 0.03, 0.006).multiplyScalar(night));
    grade.shadows.copy(s.gS);
    grade.highlights.copy(s.gH);
    grade.saturation = 1 - 0.04 * night + 0.1 * endUp;
    grade.contrast = 0.28 * night;
    grade.lift = 0.012 * night;
    if (hemi.current) {
      hemi.current.intensity = 1.5 - 1.25 * night + 0.7 * endUp;
      hemi.current.color.set("#ffffff").lerp(s.c2.set("#6fbf98"), night).lerp(s.c2.set("#ffd29a"), endUp);
    }
    if (key.current) key.current.intensity = 1.6 - 1.4 * night + 0.5 * endUp;
    if (rim.current) rim.current.intensity = 1.4 * night;
    if (glow.current) {
      glow.current.position.copy(s.pos);
      glow.current.intensity = 4.5 * night * (p > INTRO ? 1 : 0);
    }
    if (pieceLight.current) {
      const Ak = ANCHORS[lightK];
      pieceLight.current.position.copy(Ak.at).lerp(Ak.cam, 0.55).add(s.v.set(0, 1.6, 0));
      pieceLight.current.color.set(MOOD[lightK].light);
      pieceLight.current.intensity = 16 * lightW * night;
    }
    if (spot.current) spot.current.intensity = 4.2 * smooth(react(endK, p, 0.2, 0.7));
    if (bloom.current) bloom.current.intensity = 0.04 + 1.2 * night;
    if (ca.current) {
      const k = (0.0005 + 0.0012 * night) * (isLite ? 0.6 : 1);
      ca.current.offset.set(k, k * 0.6);
    }
    if (vignette.current) vignette.current.darkness = 0.15 + 0.55 * night - 0.15 * endUp;
    if (noise.current) noise.current.blendMode.opacity.value = 0.05 + 0.2 * night;
    if (dof.current) {
      s.focus.copy(s.pos).lerp(A.focus, hw);
      dof.current.target?.copy(s.focus);
      dof.current.bokehScale = 1.2 + 5.5 * night - 1.8 * hw;
    }

    // ── the trail, as far as the plane has flown ──
    const n = Math.floor(u * TUBE) * 36;
    trail.current?.geometry.setDrawRange(0, n);
    halo.current?.geometry.setDrawRange(0, Math.floor(u * TUBE) * 48);
    if (trail.current) trail.current.visible = n > 0;
    if (halo.current) halo.current.visible = n > 0;
    trailUniforms.uColor.value.copy(s.c1).multiplyScalar(7 - 3 * endUp);
    trailUniforms.uTime.value = T;
    trailUniforms.uHead.value = u;
    trailUniforms.uFlow.value = iw;
    haloMat.color.copy(s.c1).multiplyScalar(1.6);

    // ── the field ──
    const fieldOn = night > 0.5;
    if (cardsRef.current) cardsRef.current.visible = fieldOn;
    place(cardsRef.current, field.cards, p, 1, T * iw);
    field.chips.forEach((list, i) => {
      const m = chipsRef.current[i];
      if (m) m.visible = fieldOn;
      place(m ?? null, list, p, 1.4, T * iw);
    });
    if (dustRef.current) {
      dustRef.current.visible = night > 0.01;
      dustRef.current.position.set(Math.sin(p * 9) * 0.4 + 0.2 * Math.sin(T * 0.11), p * 1.5 + 0.25 * Math.sin(T * 0.07), p * 1.2);
      (dustRef.current.material as THREE.PointsMaterial).opacity = 0.75 * night;
    }

    // ── the set pieces: each plays its reaction; the far ones aren't drawn ──
    for (let k = 0; k < N; k++) {
      const grp = pieceGroups.current[k];
      const near = ANCHORS[k].at.distanceTo(camera.position) < 34 && night > 0.3;
      if (grp) grp.visible = near;
      if (near) updates.current[k]?.(react(k, p), p, holdQ(k, p), T);
    }

    // ── the DOM over the film ──
    paint(p);
    const toScreen = (v: THREE.Vector3) => {
      s.w.copy(v).project(camera);
      return { x: (s.w.x * 0.5 + 0.5) * W, y: (-s.w.y * 0.5 + 0.5) * H, front: s.w.z < 1 && s.w.z > -1 };
    };
    // Captions: the three summers on Amazon's chips (as each leaves the tower), the hand over AtaxiaV.
    const qA = holdQ(1, p);
    const chipOut = [smooth(react(1, p, 0.55, 0.8)), smooth(seg(qA, 0.4, 0.5)), smooth(seg(qA, 0.73, 0.83))];
    jr.captions.forEach((el, i) => {
      if (!el) return;
      const owner = i < 3 ? 1 : 2;
      const obj = pins[i];
      const o = obj && hold.k === owner ? smooth(seg(hold.w, 0.55, 1)) * (i < 3 ? chipOut[i] : smooth(react(owner, p, 0.55, 0.8))) : 0;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      if (o > 0.01 && obj) {
        obj.getWorldPosition(s.v);
        const scr = toScreen(s.v);
        if (i < 3) {
          // Under its chip, centred: the chip's radius on screen, then a gap.
          s.w.copy(s.v).add(s.one.set(0, 0.6, 0)).project(camera);
          const rpx = Math.abs((-s.w.y * 0.5 + 0.5) * H - scr.y);
          el.dataset.dir = "c";
          // Kept inside the window, whatever the chip's position.
          const half = el.offsetWidth / 2;
          const cx = Math.min(W - half - 8, Math.max(half + 8, scr.x));
          el.style.transform = `translate(${(cx - half).toFixed(1)}px, ${(scr.y + rpx + 12).toFixed(1)}px)`;
        } else {
          const right = scr.x < W * 0.72;
          el.dataset.dir = right ? "r" : "l";
          el.style.transform = right
            ? `translate(${(scr.x + 60).toFixed(1)}px, ${(scr.y - 8).toFixed(1)}px)`
            : `translate(${(scr.x - 60).toFixed(1)}px, ${(scr.y - 8).toFixed(1)}px) translateX(-100%)`;
        }
      }
    });
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#2a2622", 1.5]} />
      <directionalLight ref={key} position={[-3, 8, 9]} intensity={1.6} />
      <directionalLight ref={rim} position={[2, 6, -12]} color="#3fbf86" intensity={0} />
      <pointLight ref={glow} color="#ffc070" intensity={0} distance={5} decay={2} />
      <pointLight ref={pieceLight} color="#ffd9a0" intensity={0} distance={10} decay={1.6} />
      <spotLight
        ref={spot}
        position={[ANCHORS[N - 1].at.x, 8, ANCHORS[N - 1].at.z]}
        angle={0.5}
        penumbra={0.9}
        decay={0}
        intensity={0}
        color="#ffd9a6"
        castShadow
        shadow-mapSize={isLite ? [512, 512] : [1024, 1024]}
        shadow-bias={-0.0004}
      />
      <group ref={plane}>
        <group scale={SCALE}>
          <mesh ref={backing} geometry={backingGeo} material={faceMat} visible={false} />
          <Half sign={-1} refs={L} face={faceMat} back={backMat} />
          <Half sign={1} refs={R} face={faceMat} back={backMat} />
        </group>
      </group>
      <mesh ref={shadow} visible={false} renderOrder={-1}>
        <planeGeometry args={[1.25 * 1.68, 1.75 * 1.6]} />
        <meshBasicMaterial map={shadowTex} color="#3b2f22" transparent opacity={0} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
      <mesh ref={trail} geometry={trailGeo} material={trailMat} visible={false} frustumCulled={false} />
      <mesh ref={halo} geometry={haloGeo} material={haloMat} visible={false} frustumCulled={false} />
      <instancedMesh ref={cardsRef} args={[cardGeo, floatMat, field.cards.length]} visible={false} frustumCulled={false} />
      {field.chips.map((list, i) => (
        <instancedMesh
          key={i}
          ref={(m) => {
            chipsRef.current[i] = m;
          }}
          args={[chipGeo, chipMats[i], list.length]}
          visible={false}
          frustumCulled={false}
        />
      ))}
      <points ref={dustRef} geometry={dustGeo} visible={false} frustumCulled={false}>
        <pointsMaterial map={dustTex} size={isLite ? 0.06 : 0.045} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} color="#ffe2b0" opacity={0} />
      </points>
      {[PennPiece, AmazonPiece, EarlierPiece, AcapellaPiece, HoopPiece, PokerPiece, EndPiece].map((P, k) => (
        <group
          key={k}
          ref={(grp) => {
            pieceGroups.current[k] = grp;
          }}
          visible={false}
        >
          <P k={k} set={setUpdate} />
        </group>
      ))}
      <EffectComposer multisampling={isLite ? 0 : 4} enableNormalPass={false}>
        <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0} radius={0.75} />
        {isLite ? null : <DepthOfField ref={dof} target={[START.x, START.y, START.z]} worldFocusRange={2.6} focalLength={0.05} bokehScale={1.2} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration ref={ca} radialModulation modulationOffset={0.25} offset={new THREE.Vector2(0.0005, 0.0003)} />
        <Vignette ref={vignette as never} offset={0.28} darkness={0.25} />
        <Noise ref={noise as never} blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.12} />
      </EffectComposer>
    </>
  );
}

/** The spotlight aims at the final table. */
function SpotTarget() {
  const { scene } = useThree();
  useEffect(() => {
    const light = scene.getObjectByProperty("isSpotLight", true) as THREE.SpotLight | undefined;
    if (!light) return;
    light.target.position.copy(ANCHORS[N - 1].at);
    scene.add(light.target);
    return () => {
      scene.remove(light.target);
    };
  }, [scene]);
  return null;
}

export default function PokerJourney({ theme }: { theme: Theme }) {
  const isLite = useMemo(lite, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={isLite ? [1, 1.25] : [1, 1.6]}
      shadows
      camera={{ fov: 40, near: 0.05, far: 120, position: [START.x, START.y + 0.3, START.z + 5] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
    >
      <Director theme={theme} isLite={isLite} />
      <SpotTarget />
    </Canvas>
  );
}
