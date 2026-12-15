/**
 * The dive, shot like a film: scrolled, not played.
 *
 * The card folds into the paper plane on the paper page; the page goes to a
 * deep green night and the plane flies off through a field of drifting cards
 * and chips, drawing a gold line behind it that the camera chases, banking
 * and passing close, with dust in the light and the lens racking focus. It
 * comes down in slow motion into a warm pool of light over the card table,
 * lands on the felt, and three chip stacks drop in front of the seat with the
 * three figures beside them.
 *
 * Bloom, depth of field (on the plane), a colour grade that moves with the
 * story, chromatic fringing, vignette and grain are post-processing. Phones
 * get the same film with fewer particles and no depth of field.
 *
 * Everything on screen is a pure function of the scroll position (smoothed a
 * little), so scrolling back plays it backwards exactly, and the scene draws
 * only while that position is moving.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import type { DepthOfFieldEffect, BloomEffect, ChromaticAberrationEffect } from "postprocessing";
import { AMAZON } from "../../../content/copy";
import { GradeEffect } from "./grade";
import { buildField, dustTexture, type Field } from "./field";
import { childOffset, creases, halfRegions, polygonGeometry, type Crease } from "../../../three/cardModel";
import { dive, GROUND, type Theme } from "../store";
import { cardBack, cardFace, chip, felt } from "./textures";

// ── timing helpers ─────────────────────────────────────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outBack = (t: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

// ── the plane ──────────────────────────────────────────────────────────────
/** Folds stop just short of flat so doubled-back layers never z-fight. */
const FLAT = Math.PI * 0.965;
/** The body closes to ~77 degrees and the wings swing back level: see alt/d. */
const HALF_CLOSE = 1.35;
const WING_BACK = 1.35;
/** The card is 2.5 x 3.5; in this room it's drawn at half that. */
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
  return (
    <>
      <mesh geometry={geo} material={face} castShadow />
      <mesh geometry={geoBack} material={back} castShadow />
    </>
  );
}

/** A group pivoting on a crease; ZYX so the fold turns about the crease's own axis. */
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

interface Folds {
  sr: number;
  nose1: number;
  half: number;
  wing: number;
}

/**
 * The plane's orientation from its heading and a bank angle, built as a
 * basis: the nose (+Y) on the heading, the back (-Z; the keel hangs toward
 * +Z) toward world up turned by the bank, and X completing it. Built
 * directly, so there's no roll except the bank asked for.
 */
const _h = new THREE.Vector3();
const _u = new THREE.Vector3();
const _x = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);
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

// ── the table ──────────────────────────────────────────────────────────────
/** A stadium table: straight half-length A, end radius B. */
const A = 3.0;
const B = 2.5;

function stadium(a: number, b: number, path: THREE.Path = new THREE.Shape()) {
  path.moveTo(-a, -b);
  path.lineTo(a, -b);
  path.absarc(a, 0, b, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(-a, b);
  path.absarc(-a, 0, b, Math.PI / 2, (Math.PI * 3) / 2, false);
  return path;
}

function Table() {
  const feltTex = useMemo(() => {
    const t = felt(A, B);
    t.repeat.set(1 / (2 * (A + B)), 1 / (2 * B));
    t.offset.set(0.5, 0.5);
    return t;
  }, []);
  const top = useMemo(() => new THREE.ShapeGeometry(stadium(A, B) as THREE.Shape, 64), []);
  const rail = useMemo(() => {
    const outer = stadium(A, B + 0.4) as THREE.Shape;
    outer.holes.push(stadium(A, B, new THREE.Path()));
    return new THREE.ExtrudeGeometry(outer, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.11,
      bevelSize: 0.13,
      bevelSegments: 6,
      curveSegments: 64,
    });
  }, []);
  const skirt = useMemo(
    () => new THREE.ExtrudeGeometry(stadium(A, B + 0.5) as THREE.Shape, { depth: 0.7, bevelEnabled: false, curveSegments: 48 }),
    []
  );
  useEffect(
    () => () => {
      feltTex.dispose();
      top.dispose();
      rail.dispose();
      skirt.dispose();
    },
    [feltTex, top, rail, skirt]
  );
  return (
    <group>
      <mesh geometry={top} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial map={feltTex} roughness={1} metalness={0} />
      </mesh>
      <mesh geometry={rail} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1c1714" roughness={0.5} metalness={0} />
      </mesh>
      <mesh geometry={skirt} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
        <meshStandardMaterial color="#0f0d0c" roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.4, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#141312" roughness={1} />
      </mesh>
    </group>
  );
}

// ── chips ──────────────────────────────────────────────────────────────────
const CHIP_R = 0.2;
const CHIP_H = 0.05;
/** Three stacks in front of the seat, one per figure. */
const STACKS = [
  { x: -1.7, z: 1.05, n: 7, base: "#151515", spot: "#efe9dc" },
  { x: 0, z: 1.25, n: 10, base: "#efe9dc", spot: "#1a1a1a" },
  { x: 1.7, z: 1.05, n: 8, base: "#b8955a", spot: "#f3efe6" },
];

function useChipMaterials() {
  return useMemo(
    () =>
      STACKS.map((s) => {
        const { rim, face } = chip(s.base, s.spot);
        const rimM = new THREE.MeshStandardMaterial({ map: rim, roughness: 0.45 });
        const faceM = new THREE.MeshStandardMaterial({ map: face, roughness: 0.45 });
        return [rimM, faceM, faceM];
      }),
    []
  );
}

// ── the flight ─────────────────────────────────────────────────────────────
const START = new THREE.Vector3(0, 4, 5.2);
/**
 * The flight: away from the camera into the dark, a long banking loop
 * through the field, and down into the light over the table.
 */
const PATH = new THREE.CatmullRomCurve3(
  [
    START,
    new THREE.Vector3(0.7, 4.3, 2.6),
    new THREE.Vector3(2.3, 4.9, -1.6),
    new THREE.Vector3(1.7, 5.3, -6.2),
    new THREE.Vector3(-1.4, 5.0, -8.4),
    new THREE.Vector3(-4.7, 4.1, -5.7),
    new THREE.Vector3(-5.3, 3.1, -1.0),
    new THREE.Vector3(-3.5, 2.0, 2.3),
    new THREE.Vector3(-1.1, 1.05, 2.5),
    new THREE.Vector3(0.4, 0.42, 0.7),
    new THREE.Vector3(0.6, 0.17, -1.1),
  ],
  false,
  "centripetal"
);
PATH.arcLengthDivisions = 2000;

/**
 * Where along the path the plane is, for how far through the flight the
 * scroll is: a gentle start, a steady cruise, and a long slow-motion
 * approach and touchdown. Integrated from a speed profile into a table.
 */
const FLY_LUT = (() => {
  const N = 400;
  const v = (s: number) => {
    const up = smooth(seg(s, 0, 0.12));
    const slow = 1 - 0.86 * smooth(seg(s, 0.6, 0.88));
    const stop = 1 - smooth(seg(s, 0.9, 1));
    return up * slow * (0.15 + 0.85 * stop) + 0.002;
  };
  const t = new Float32Array(N + 1);
  for (let i = 1; i <= N; i++) t[i] = t[i - 1] + v((i - 0.5) / N);
  for (let i = 0; i <= N; i++) t[i] /= t[N];
  return t;
})();
const flyU = (s: number) => {
  const x = clamp01(s) * (FLY_LUT.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  return i >= FLY_LUT.length - 1 ? 1 : FLY_LUT[i] + (FLY_LUT[i + 1] - FLY_LUT[i]) * f;
};

const SEAT = new THREE.Vector3(0, 3.25, 4.7);
const SEAT_LOOK = new THREE.Vector3(0, 0.1, -0.25);
const NIGHT = new THREE.Color("#04120c");
const ROOM = new THREE.Color("#0c0805");
const GOLD = new THREE.Color("#ffbf6b");

// ── the "hero" opening (N) ─────────────────────────────────────────────────
/** The entrance: a plane glides in out of the paper and opens into the card. */
const ENTER_S = 2.7;
const ENTER_FROM = new THREE.Vector3(-3.2, 6.2, -7.5);
const ENTER_VIA = new THREE.Vector3(1.6, 5.4, 0.6);
/** Face on, a breath of angle: how the card rests as the first screen. */
const Q_HERO = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.03, 0.06, 0));
/** How much of the window the resting card fills, by height and by width. */
const HERO_FILL_H = 0.7;
const HERO_FILL_W = 0.74;
const _b0 = new THREE.Vector3();
const _b1 = new THREE.Vector3();
/** The entrance curve (quadratic Bezier, ending on the card's spot) and its direction. */
function enterAt(t: number, pos: THREE.Vector3, dir: THREE.Vector3) {
  _b0.copy(ENTER_FROM).lerp(ENTER_VIA, t);
  _b1.copy(ENTER_VIA).lerp(START, t);
  pos.copy(_b0).lerp(_b1, t);
  dir.copy(_b1).sub(_b0).normalize();
}
/** The fold, from a single 0..1: what the scroll plays forward and the entrance plays back. */
const foldsAt = (f: number): Folds => ({
  sr: 0.12 * Math.sin(Math.PI * seg(f, 0, 0.22)),
  nose1: FLAT * inOut(seg(f, 0.12, 0.42)),
  half: HALF_CLOSE * inOut(seg(f, 0.5, 0.92)),
  wing: WING_BACK * inOut(seg(f, 0.56, 1)),
});

/** Phases, as fractions of the section's scroll. */
const PH = {
  fold: [0.03, 0.24],
  turn: [0.22, 0.3],
  camIn: [0.2, 0.31],
  fly: [0.28, 0.88],
  night: [0.17, 0.29],
  gold: [0.72, 0.86],
  seat: [0.8, 0.93],
  rack: [0.87, 0.94],
  chips: [0.86, 0.96],
  labels: [0.9, 0.985],
  chapter: [0.33, 0.39, 0.52, 0.58],
} as const;
const win = (p: number, a: number, b: number, c: number, d: number) => smooth(seg(p, a, b)) * (1 - smooth(seg(p, c, d)));

/** The DOM over the canvas that the scene drives: chapter, index, tags. */
const over = {
  chapter: null as HTMLDivElement | null,
  index: [] as (HTMLLIElement | null)[],
  tags: [] as (HTMLDivElement | null)[],
  hud: null as HTMLDivElement | null,
};

/** A cream face for the three tagged cards: a gold spade, nothing else. */
function tagFace() {
  const c = document.createElement("canvas");
  c.width = 250;
  c.height = 350;
  const x = c.getContext("2d")!;
  x.fillStyle = "#f3efe6";
  x.fillRect(0, 0, 250, 350);
  x.strokeStyle = "rgba(20,20,20,0.25)";
  x.lineWidth = 3;
  x.strokeRect(10, 10, 230, 330);
  x.fillStyle = "#b8955a";
  x.font = "120px serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText("♠", 125, 180);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The light cone over the table: brighter toward its axis and its source. */
const CONE_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  vY = uv.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const CONE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float f = pow(abs(dot(vN, vV)), 2.2);
  float a = f * mix(0.5, 1.0, pow(vY, 1.4)) * uAmount;
  gl_FragColor = vec4(uColor * a, a);
}`;

const lite = () =>
  window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 2;

function Director({ theme, isLite }: { theme: Theme; isLite: boolean }) {
  const { camera, scene, invalidate, size } = useThree();
  const plane = useRef<THREE.Group>(null);
  const L = useRef<HalfRefs>(mkRefs()).current;
  const R = useRef<HalfRefs>(mkRefs()).current;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const glow = useRef<THREE.PointLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const chips = useRef<(THREE.Mesh | null)[][]>(STACKS.map(() => []));
  const trail = useRef<THREE.Mesh>(null);
  const tableRef = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const cardsRef = useRef<THREE.InstancedMesh>(null);
  const chipsRef = useRef<(THREE.InstancedMesh | null)[]>([]);
  const taggedRef = useRef<(THREE.Mesh | null)[]>([]);
  const dustRef = useRef<THREE.Points>(null);
  const coneMat = useRef<THREE.ShaderMaterial>(null);
  const dof = useRef<DepthOfFieldEffect>(null);
  const bloom = useRef<BloomEffect>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);
  const vignette = useRef<{ darkness: number } | null>(null);
  const noise = useRef<{ blendMode: { opacity: { value: number } } } | null>(null);
  const grade = useMemo(() => new GradeEffect(), []);

  const faceTex = useMemo(() => cardFace(`${import.meta.env.BASE_URL}about/portrait.jpg`), []);
  const backTex = useMemo(() => cardBack(), []);
  const tagTex = useMemo(() => tagFace(), []);
  const dustTex = useMemo(() => dustTexture(), []);
  const faceMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.9,
        side: THREE.FrontSide,
        alphaTest: 0.5,
        // Lit from within only in the "hero" opening, where the card is the first
        // screen and has to read as printed stock on the paper (0 otherwise).
        emissive: new THREE.Color(0xffffff),
        emissiveMap: faceTex,
        emissiveIntensity: 0,
      }),
    [faceTex]
  );
  const backMat = useMemo(() => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, side: THREE.BackSide }), [backTex]);
  const floatMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }),
    [backTex]
  );
  const tagMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.6, side: THREE.DoubleSide }), [tagTex]);
  const chipMats = useChipMaterials();
  // The whole card as one piece, a hair behind the folding ones: while it lies
  // flat it closes the hairline cracks along the creases, which show as
  // sparkle once the card is as large as the "hero" opening draws it.
  const backing = useRef<THREE.Mesh>(null);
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
  useEffect(() => () => backingGeo.dispose(), [backingGeo]);
  // The resting card's shadow on the paper behind it ("hero" opening only).
  const shadow = useRef<THREE.Mesh>(null);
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
  useEffect(() => () => shadowTex.dispose(), [shadowTex]);
  const chipGeo = useMemo(() => new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 40), []);
  const cardGeo = useMemo(() => new THREE.PlaneGeometry(1.25 * 0.5, 1.75 * 0.5), []);
  const field: Field = useMemo(
    () => buildField(PATH, isLite ? { cards: 46, chips: 30, dust: 700 } : { cards: 90, chips: 60, dust: 2200 }),
    [isLite]
  );
  const dustGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(field.dust, 3));
    return g;
  }, [field]);
  const TUBE = 1200;
  const trailGeo = useMemo(() => new THREE.TubeGeometry(PATH, TUBE, 0.0085, 6, false), []);
  const haloGeo = useMemo(() => new THREE.TubeGeometry(PATH, TUBE, 0.032, 8, false), []);
  const trailMat = useMemo(() => new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(7) }), []);
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: GOLD.clone().multiplyScalar(1.6),
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );
  const coneGeo = useMemo(() => new THREE.ConeGeometry(3.1, 7.6, 64, 1, true), []);
  const coneUniforms = useMemo(() => ({ uColor: { value: new THREE.Color("#ffd9a0") }, uAmount: { value: 0 } }), []);

  useEffect(
    () => () => {
      [faceMat, backMat, floatMat, tagMat, trailMat, haloMat].forEach((m) => m.dispose());
      [faceTex, backTex, tagTex, dustTex].forEach((t) => t.dispose());
      [chipGeo, cardGeo, dustGeo, trailGeo, haloGeo, coneGeo].forEach((g) => g.dispose());
      chipMats.forEach((m) => {
        m[0].map?.dispose();
        m[1].map?.dispose();
        m[0].dispose();
        m[1].dispose();
      });
      grade.dispose();
    },
    [faceMat, backMat, floatMat, tagMat, trailMat, haloMat, faceTex, backTex, tagTex, dustTex, chipGeo, cardGeo, dustGeo, trailGeo, haloGeo, coneGeo, chipMats, grade]
  );

  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const bg = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  useLayoutEffect(() => {
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 5.5, 10.5);
  }, [scene, bg]);

  useEffect(() => {
    dive.wake = invalidate;
    invalidate();
    return () => {
      dive.wake = null;
    };
  }, [invalidate]);

  const s = useMemo(
    () => ({
      p: -1,
      q: new THREE.Quaternion(),
      qA: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0.16, 0.0)),
      qB: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0.34, -0.06)),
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
      gShadow: new THREE.Vector3(),
      gHigh: new THREE.Vector3(),
    }),
    []
  );
  useMemo(() => orient(s.qC, PATH.getTangentAt(0), 0), [s]);

  // The "hero" opening: the entrance clock and the pointer the card leans to.
  const hero = useMemo(() => dive.opening === "hero", []);
  const h = useMemo(
    () => ({
      t0: 0,
      e: 0,
      last: 0,
      tx: 0,
      ty: 0,
      px: 0,
      py: 0,
      t: 0,
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      qFly: new THREE.Quaternion(),
      tilt: new THREE.Quaternion(),
      eul: new THREE.Euler(),
    }),
    []
  );
  useEffect(() => {
    if (!hero) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      h.tx = (e.clientX / window.innerWidth) * 2 - 1;
      h.ty = (e.clientY / window.innerHeight) * 2 - 1;
      h.last = performance.now();
      invalidate();
    };
    const leave = () => {
      h.tx = 0;
      h.ty = 0;
      h.last = performance.now();
      invalidate();
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [hero, h, invalidate]);

  /** The camera behind the plane at u: close, swinging from side to side. */
  const chase = (u: number, bank: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    PATH.getPointAt(u, s.v);
    PATH.getTangentAt(u, s.tan2);
    s.side.crossVectors(s.tan2, UP).normalize();
    const d = 2.55 + 0.6 * Math.sin(u * Math.PI) - 0.5 * smooth(seg(u, 0.88, 1));
    const swing = Math.sin(u * Math.PI * 2.3 + 0.4) * 0.85 * (1 - smooth(seg(u, 0.8, 1)));
    cam.copy(s.v).addScaledVector(s.tan2, -d).addScaledVector(s.side, swing - bank * 0.4);
    cam.y += 0.62 + 0.3 * Math.sin(u * Math.PI * 1.7);
    look.copy(s.v).addScaledVector(s.tan2, 1.4);
  };

  const applyFolds = (f: Folds) => {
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

  const place = (mesh: THREE.InstancedMesh | null, list: typeof field.cards, p: number, k: number) => {
    if (!mesh) return;
    list.forEach((f, i) => {
      s.w.copy(f.pos).addScaledVector(f.drift, p);
      s.qq.setFromAxisAngle(f.axis, f.rot + f.spin * p);
      s.one.setScalar(f.scale * k);
      s.m.compose(s.w, s.qq, s.one);
      mesh.setMatrixAt(i, s.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  useFrame((_, delta) => {
    const g = plane.current;
    if (!g) return;
    const target = dive.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.1) * 7));
    if (Math.abs(target - s.p) < 0.0003) s.p = target;
    else invalidate();
    const p = s.p;

    // ── the "hero" opening: the entrance clock, the pointer ──
    const now = performance.now();
    let e = 1;
    let rest = 0;
    if (hero) {
      if (!dive.entered) {
        e = 0;
      } else {
        if (!h.t0) h.t0 = now;
        // On the wall clock, so a slow device drops frames rather than slowing
        // down; scrolling during the entrance hurries it along.
        h.e = Math.max(h.e, (now - h.t0) / 1000 / ENTER_S);
        if (p > 0.004) h.e += (Math.min(delta, 0.1) / ENTER_S) * 2.5;
        h.e = Math.min(1, h.e);
        e = h.e;
        if (e < 1) invalidate();
      }
      h.px += (h.tx - h.px) * 0.07;
      h.py += (h.ty - h.py) * 0.07;
      const settling = Math.abs(h.tx - h.px) > 0.0005 || Math.abs(h.ty - h.py) > 0.0005;
      // A breath of float for a few seconds after the entrance or the pointer moving.
      const awake = e < 1 || now - h.last < 4000 || now - h.t0 < ENTER_S * 1000 + 4000;
      if (settling || (awake && dive.entered)) invalidate();
      if (dive.entered) h.t += Math.min(delta, 0.1) * (awake ? 1 : 0);
      // The card leans and floats only while it's the first screen.
      rest = (1 - smooth(seg(p, 0, 0.05))) * smooth(seg(e, 0.86, 1));
    }

    // ── the fold ──
    const f = seg(p, PH.fold[0], PH.fold[1]);
    const fEnter = hero ? 1 - inOut(seg(e, 0.42, 0.9)) : 0;
    const fAll = Math.max(f, fEnter);
    applyFolds(foldsAt(fAll));
    if (backing.current) backing.current.visible = hero && fAll < 0.0005;

    // ── the plane ──
    const fs = seg(p, PH.fly[0], PH.fly[1]);
    const u = flyU(fs);
    let bank = 0;
    if (fs <= 0) {
      if (hero) s.q.copy(Q_HERO).slerp(s.qA, smooth(seg(p, 0, 0.04)));
      else s.q.copy(s.qA);
      s.q.slerp(s.qB, inOut(seg(p, 0.03, 0.16)));
      s.q.slerp(s.qC, inOut(seg(p, PH.turn[0], PH.turn[1])));
      s.pos.copy(START);
      s.pos.y += Math.sin(p * 24) * 0.015 * (1 - f);
      if (hero) {
        // The entrance: along the curve out of the paper, flaring up as it opens.
        if (e < 1) {
          const k = 1 - Math.pow(1 - seg(e, 0, 0.82), 3);
          enterAt(k, h.pos, h.dir);
          orient(h.qFly, h.dir, 0.35 * Math.sin(Math.PI * k));
          s.q.slerp(h.qFly, 1 - inOut(seg(e, 0.5, 0.96)));
          s.pos.lerp(h.pos, 1 - smooth(seg(e, 0.8, 1)));
        }
        // Resting: lean toward the pointer, and float.
        if (rest > 0) {
          h.eul.set(h.py * 0.16 * rest, h.px * 0.24 * rest, 0);
          h.tilt.setFromEuler(h.eul);
          s.q.multiply(h.tilt);
          s.pos.y += Math.sin(h.t * 1.15) * 0.035 * rest;
        }
      }
    } else {
      PATH.getPointAt(u, s.pos);
      PATH.getTangentAt(u, s.tan);
      PATH.getTangentAt(Math.min(1, u + 0.02), s.tan2);
      const turn = s.tan.x * s.tan2.z - s.tan.z * s.tan2.x;
      bank = THREE.MathUtils.clamp(turn * 16, -0.75, 0.75) * (1 - smooth(seg(u, 0.88, 1)));
      if (u > 0.9) s.tan.y *= 1 - smooth(seg(u, 0.9, 1));
      orient(s.q, s.tan, bank);
    }
    g.position.copy(s.pos);
    g.quaternion.copy(s.q);
    g.visible = !hero || dive.entered;
    if (hero) faceMat.emissiveIntensity = 0.32 * (1 - smooth(seg(p, 0.02, 0.2)));
    if (shadow.current) {
      const show = hero ? (1 - smooth(seg(p, 0, 0.05))) * smooth(seg(e, 0.8, 1)) : 0;
      shadow.current.visible = show > 0.001;
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = 0.2 * show;
      shadow.current.position.set(s.pos.x + 0.06, s.pos.y - 0.11, s.pos.z - 0.32);
    }
    s.planeUp.set(0, 0, -1).applyQuaternion(s.q);

    // ── the camera ──
    // Around the card while it folds; behind the plane in flight; the seat.
    // A tall screen sees less across: open the lens so the shot holds.
    const persp = camera as THREE.PerspectiveCamera;
    const fov = persp.aspect < 1 ? 40 + 26 * Math.min(1, (1 - persp.aspect) / 0.55) : 40;
    if (Math.abs(persp.fov - fov) > 0.01) {
      persp.fov = fov;
      persp.updateProjectionMatrix();
    }
    const orbit = inOut(seg(p, 0.02, 0.24));
    const a = -0.6 * orbit;
    let dist = 5.0 - 1.5 * orbit;
    let lift = 0.3 + 0.25 * orbit;
    let lookY = 0;
    if (hero) {
      // As close as fills the window: the card is the first screen.
      const span = 2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2);
      const dHero = Math.max((1.75 * SCALE * 2) / (HERO_FILL_H * span), (1.25 * SCALE * 2) / (HERO_FILL_W * span * persp.aspect));
      dist = THREE.MathUtils.lerp(dHero, 3.5, orbit);
      lift = 0.55 * orbit;
      // On a tall screen the card sits a little high, clear of the words under it.
      const high = persp.aspect < 1 ? 0.07 * span * dHero : 0.015 * span * dHero;
      lookY = -high * (1 - smooth(seg(p, 0, 0.16)));
    }
    const camIn = inOut(seg(p, PH.camIn[0], PH.camIn[1]));
    const seat = inOut(seg(p, PH.seat[0], PH.seat[1]));
    s.cam.set(START.x + Math.sin(a) * dist, START.y + lift + lookY, START.z + Math.cos(a) * dist);
    s.look.copy(START);
    s.look.y += lookY;
    chase(u, bank, s.cA, s.lA);
    s.cam.lerp(s.cA, camIn);
    s.look.lerp(s.lA, camIn);
    s.cam.lerp(SEAT, seat);
    s.look.lerp(SEAT_LOOK, seat);
    camera.position.copy(s.cam);
    // Lean with the plane in flight, level again at the seat.
    const lean = 0.35 * camIn * (1 - seat) * (fs > 0 ? 1 : 0);
    s.up.copy(UP).lerp(s.planeUp, lean).normalize();
    camera.up.copy(s.up);
    camera.lookAt(s.look);

    // ── light and grade ──
    const night = smooth(seg(p, PH.night[0], PH.night[1]));
    const gold = smooth(seg(p, PH.gold[0], PH.gold[1]));
    bg.copy(ground).lerp(NIGHT, night).lerp(ROOM, gold);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(bg);
      fog.near = 5.5 - 2.5 * night + 1.5 * gold;
      fog.far = 10.5 + 7 * night + 6 * gold;
    }
    if (hemi.current) {
      hemi.current.intensity = 1.5 - 1.3 * night + 0.1 * gold;
      hemi.current.color.set("#ffffff").lerp(s.c1.set("#6fbf98"), night).lerp(s.c1.set("#ffd29a"), gold);
    }
    if (key.current) key.current.intensity = 1.6 - 1.45 * night;
    if (rim.current) rim.current.intensity = 1.6 * night * (1 - gold);
    if (glow.current) {
      glow.current.position.copy(s.pos);
      glow.current.intensity = 5 * night * (fs > 0 ? 1 : 0) * (1 - 0.6 * gold);
    }
    if (spot.current) spot.current.intensity = 3.8 * smooth(seg(p, 0.68, 0.86));
    coneUniforms.uAmount.value = 0.55 * smooth(seg(p, 0.7, 0.86));

    s.gShadow.set(0, 0, 0).lerp(s.v.set(-0.02, 0.022, 0.012), night).lerp(s.v.set(0.018, 0.006, -0.012), gold);
    s.gHigh.set(0, 0, 0).lerp(s.v.set(0.0, 0.03, 0.006), night).lerp(s.v.set(0.06, 0.03, -0.03), gold);
    grade.shadows.copy(s.gShadow);
    grade.highlights.copy(s.gHigh);
    grade.saturation = 1 - 0.06 * night + 0.14 * gold;
    grade.contrast = 0.3 * night + 0.05 * gold;
    grade.lift = 0.012 * night;
    if (bloom.current) bloom.current.intensity = 0.04 + 1.25 * night;
    if (ca.current) {
      const k = (0.0005 + 0.0014 * night * (1 - gold)) * (isLite ? 0.6 : 1);
      ca.current.offset.set(k, k * 0.6);
    }
    if (vignette.current) vignette.current.darkness = 0.15 + 0.6 * night;
    if (noise.current) noise.current.blendMode.opacity.value = 0.05 + 0.22 * night;
    if (dof.current) {
      // Focus on the plane, racking to the chips as they land.
      s.focus.copy(s.pos).lerp(s.v.set(0, 0.25, 1.15), smooth(seg(p, PH.rack[0], PH.rack[1])));
      dof.current.target?.copy(s.focus);
      dof.current.bokehScale = 1.2 + 6 * night * (1 - 0.35 * gold);
    }

    // The room is there only once it's night: never seen from the paper.
    if (tableRef.current) tableRef.current.visible = night > 0.5;

    // ── the trail, as far as the plane has flown ──
    const n = Math.floor(u * TUBE) * 36;
    trail.current?.geometry.setDrawRange(0, n);
    halo.current?.geometry.setDrawRange(0, Math.floor(u * TUBE) * 48);
    if (trail.current) trail.current.visible = n > 0;
    if (halo.current) halo.current.visible = n > 0;
    trailMat.color.copy(GOLD).multiplyScalar(7 - 3.5 * gold);

    // ── the field ──
    const fieldOn = night > 0.6 && gold < 0.5;
    if (cardsRef.current) cardsRef.current.visible = fieldOn;
    place(cardsRef.current, field.cards, p, 1);
    field.chips.forEach((list, i) => {
      const m = chipsRef.current[i];
      if (m) m.visible = fieldOn;
      place(m ?? null, list, p, 1.4);
    });
    field.tagged.forEach((t, i) => {
      const m = taggedRef.current[i];
      if (!m) return;
      m.visible = fieldOn;
      m.position.copy(t.pos).addScaledVector(t.drift, p);
      m.quaternion.setFromAxisAngle(t.axis, t.rot + t.spin * p);
      m.scale.setScalar(t.scale);
    });
    if (dustRef.current) {
      dustRef.current.visible = night > 0.01;
      dustRef.current.position.set(Math.sin(p * 3) * 0.3, p * 0.8, p * 0.6);
      (dustRef.current.material as THREE.PointsMaterial).opacity = 0.75 * night;
    }

    // ── the chips drop, stack by stack ──
    const c = seg(p, PH.chips[0], PH.chips[1]);
    // On a tall screen the stacks stand closer together, so all three are in shot.
    const sx = (camera as THREE.PerspectiveCamera).aspect < 0.8 ? 0.42 : 1;
    STACKS.forEach((st, si) => {
      chips.current[si].forEach((m, i) => {
        if (!m) return;
        const q = clamp01((c * 1.7 - si * 0.2 - i * 0.05) / 0.32);
        m.visible = q > 0;
        m.position.set(st.x * sx + Math.sin(i * 2.1 + si) * 0.012, CHIP_H / 2 + i * CHIP_H + (1 - outBack(q)) * 1.5, st.z + Math.cos(i * 1.7) * 0.012);
      });
    });

    // ── the DOM over the film ──
    const W = size.width;
    const H = size.height;
    const toScreen = (v: THREE.Vector3) => {
      s.w.copy(v).project(camera);
      return { x: (s.w.x * 0.5 + 0.5) * W, y: (-s.w.y * 0.5 + 0.5) * H, front: s.w.z < 1 && s.w.z > -1 };
    };

    const ch = over.chapter;
    if (ch) {
      const o = win(p, ...PH.chapter);
      ch.style.opacity = o.toFixed(3);
      ch.style.visibility = o > 0.01 ? "visible" : "hidden";
      ch.style.filter = `blur(${((1 - o) * 12).toFixed(1)}px)`;
      ch.style.transform = `translateY(${((1 - o) * 14).toFixed(1)}px)`;
    }
    if (over.hud) {
      const o = win(p, 0.3, 0.36, 0.78, 0.84);
      over.hud.style.opacity = o.toFixed(3);
      over.hud.style.visibility = o > 0.01 ? "visible" : "hidden";
    }
    field.tagged.forEach((t, i) => {
      const el = over.tags[i];
      const li = over.index[i];
      s.v.copy(t.pos).addScaledVector(t.drift, p);
      const d = s.v.distanceTo(camera.position);
      const scr = toScreen(s.v);
      const near = fieldOn && scr.front ? smooth(clamp01((5.2 - d) / 2.4)) : 0;
      const inView = scr.x > 40 && scr.x < W - 40 && scr.y > 60 && scr.y < H - 60 ? 1 : 0;
      const o = near * inView;
      if (li) li.dataset.on = o > 0.35 ? "1" : "";
      if (!el) return;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      if (o > 0.01) {
        const dir = scr.x < W / 2 ? 1 : -1;
        el.style.transform = `translate(${scr.x.toFixed(1)}px, ${scr.y.toFixed(1)}px)`;
        el.dataset.dir = dir > 0 ? "r" : "l";
      }
    });

    // The figures, beside their stacks (on a wide screen; a row on a narrow one).
    const wide = W >= 760;
    STACKS.forEach((st, i) => {
      const el = dive.labels[i];
      if (!el) return;
      const o = smooth(seg(p, PH.labels[0] + i * 0.02, PH.labels[0] + 0.045 + i * 0.02));
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      el.style.filter = o < 0.999 ? `blur(${((1 - o) * 10).toFixed(1)}px)` : "";
      if (wide) {
        s.v.set(st.x * sx, 0, st.z + CHIP_R);
        const scr = toScreen(s.v);
        el.style.transform = `translate(${scr.x.toFixed(1)}px, ${(scr.y + 14 + (1 - o) * 12).toFixed(1)}px) translateX(-50%)`;
      } else {
        el.style.transform = `translateY(${((1 - o) * 12).toFixed(1)}px)`;
      }
    });
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#2a2622", 1.5]} />
      <directionalLight ref={key} position={[-3, 8, 9]} intensity={1.6} />
      <directionalLight ref={rim} position={[2, 6, -12]} color="#3fbf86" intensity={0} />
      <pointLight ref={glow} color="#ffc070" intensity={0} distance={5} decay={2} />
      <spotLight
        ref={spot}
        position={[0, 8, -0.2]}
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
      {field.tagged.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            taggedRef.current[i] = m;
          }}
          geometry={cardGeo}
          material={tagMat}
          visible={false}
        />
      ))}
      <points ref={dustRef} geometry={dustGeo} visible={false} frustumCulled={false}>
        <pointsMaterial
          map={dustTex}
          size={isLite ? 0.06 : 0.045}
          sizeAttenuation
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          color="#ffe2b0"
          opacity={0}
        />
      </points>
      <mesh geometry={coneGeo} position={[0, 3.8, -0.2]}>
        <shaderMaterial
          ref={coneMat}
          vertexShader={CONE_VERT}
          fragmentShader={CONE_FRAG}
          uniforms={coneUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>
      <group ref={tableRef}>
        <Table />
      </group>
      {STACKS.map((st, si) => (
        <group key={si}>
          {Array.from({ length: st.n }, (_, i) => (
            <mesh
              key={i}
              ref={(m) => {
                chips.current[si][i] = m;
              }}
              geometry={chipGeo}
              material={chipMats[si]}
              rotation={[0, i * 0.7, 0]}
              visible={false}
              castShadow
              receiveShadow
            />
          ))}
        </group>
      ))}
      <EffectComposer multisampling={isLite ? 0 : 4} enableNormalPass={false}>
        <Bloom ref={bloom} mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0} radius={0.75} />
        {isLite ? null : <DepthOfField ref={dof} target={[0, 4, 5.2]} worldFocusRange={2.4} focalLength={0.05} bokehScale={1.2} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration ref={ca} radialModulation modulationOffset={0.25} offset={new THREE.Vector2(0.0005, 0.0003)} />
        <Vignette ref={vignette as never} offset={0.28} darkness={0.25} />
        <Noise ref={noise as never} blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.12} />
      </EffectComposer>
    </>
  );
}

/** The spotlight aims at the middle of the table. */
function SpotTarget() {
  const { scene } = useThree();
  useEffect(() => {
    const light = scene.getObjectByProperty("isSpotLight", true) as THREE.SpotLight | undefined;
    if (!light) return;
    light.target.position.set(0, 0, -0.2);
    scene.add(light.target);
    return () => {
      scene.remove(light.target);
    };
  }, [scene]);
  return null;
}

export default function DiveScene({ theme }: { theme: Theme }) {
  const isLite = useMemo(lite, []);
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={isLite ? [1, 1.25] : [1, 1.6]}
        shadows
        camera={{ fov: 40, near: 0.05, far: 80, position: [START.x, START.y + 0.3, START.z + 5] }}
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      >
        <Director theme={theme} isLite={isLite} />
        <SpotTarget />
      </Canvas>
      <div className="gd-over" aria-hidden>
        <div className="gd-chapter" ref={(el) => void (over.chapter = el)}>
          <p className="gd-kicker">
            <span>01</span>
            <i />
            {AMAZON.span}
          </p>
          <p className="gd-title">{AMAZON.employer}</p>
          <p className="gd-sub">
            {AMAZON.role}, {AMAZON.place}.
          </p>
        </div>
        <div className="gd-hud" ref={(el) => void (over.hud = el)}>
          <ol>
            {AMAZON.work.map((w, i) => (
              <li key={w.id} ref={(el) => void (over.index[i] = el)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {w.name}
              </li>
            ))}
          </ol>
        </div>
        {AMAZON.work.map((w, i) => (
          <div className="gd-tag" key={w.id} ref={(el) => void (over.tags[i] = el)}>
            <b />
            <i />
            <span>{w.name}</span>
          </div>
        ))}
      </div>
    </>
  );
}
