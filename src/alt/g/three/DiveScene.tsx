/**
 * The dive: scrolled, not played. The card folds into the paper plane, the
 * plane flies off with the camera behind it, glides down into a dark card
 * room and lands on the felt, and three chip stacks drop in front of the
 * seat with the three figures beside them.
 *
 * Everything on screen is a pure function of the scroll position (smoothed
 * a little), so scrolling back up plays it backwards exactly, and the scene
 * draws only while that position is moving.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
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
const PATH = new THREE.CatmullRomCurve3(
  [
    START,
    new THREE.Vector3(0.9, 3.5, 3.3),
    new THREE.Vector3(-0.6, 2.4, 1.6),
    new THREE.Vector3(0.1, 1.15, 0.2),
    new THREE.Vector3(0.45, 0.36, -0.7),
    new THREE.Vector3(0.6, 0.17, -1.25),
  ],
  false,
  "centripetal"
);
const CAM0 = new THREE.Vector3(0, 4.25, 10);
const LOOK0 = new THREE.Vector3(0, 4.0, 5.2);
const SEAT = new THREE.Vector3(0, 3.25, 4.7);
const SEAT_LOOK = new THREE.Vector3(0, 0.1, -0.25);
const ROOM = new THREE.Color("#0a0b0a");

/** Phases, as fractions of the section's scroll. */
const PH = {
  fold: [0.04, 0.32],
  turn: [0.28, 0.4],
  camIn: [0.2, 0.4],
  fly: [0.38, 0.78],
  dark: [0.33, 0.56],
  seat: [0.7, 0.88],
  chips: [0.82, 0.95],
  labels: [0.88, 0.97],
} as const;

function Director({ theme }: { theme: Theme }) {
  const { camera, scene, invalidate, size } = useThree();
  const plane = useRef<THREE.Group>(null);
  const L = useRef<HalfRefs>(mkRefs()).current;
  const R = useRef<HalfRefs>(mkRefs()).current;
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const chips = useRef<(THREE.Mesh | null)[][]>(STACKS.map(() => []));

  const faceTex = useMemo(() => cardFace(`${import.meta.env.BASE_URL}about/portrait.jpg`), []);
  const backTex = useMemo(() => cardBack(), []);
  const faceMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.9,
        side: THREE.FrontSide,
        alphaTest: 0.5,
        toneMapped: false,
      }),
    [faceTex]
  );
  const backMat = useMemo(() => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, side: THREE.BackSide }), [backTex]);
  const chipMats = useChipMaterials();
  const chipGeo = useMemo(() => new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 40), []);
  useEffect(
    () => () => {
      faceMat.dispose();
      backMat.dispose();
      faceTex.dispose();
      backTex.dispose();
      chipGeo.dispose();
      chipMats.forEach((m) => {
        m[0].map?.dispose();
        m[1].map?.dispose();
        m[0].dispose();
        m[1].dispose();
      });
    },
    [faceMat, backMat, faceTex, backTex, chipGeo, chipMats]
  );

  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const bg = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  useLayoutEffect(() => {
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 8, 28);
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
    }),
    []
  );
  // The flight's opening heading, which the fold turns the card onto.
  useMemo(() => orient(s.qC, PATH.getTangentAt(0), 0), [s]);

  const chase = (u: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    PATH.getPointAt(u, s.v);
    PATH.getTangentAt(u, s.tan2);
    const back = 3.6 - 0.9 * u;
    cam.copy(s.v).addScaledVector(s.tan2, -back);
    cam.y += 1.25 - 0.35 * u;
    look.copy(s.v).addScaledVector(s.tan2, 1.1);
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

  useFrame((_, delta) => {
    const g = plane.current;
    if (!g) return;
    // Scroll arrives in steps; ease toward it so the film never jumps.
    const target = dive.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 9));
    if (Math.abs(target - s.p) < 0.0004) s.p = target;
    else invalidate();
    const p = s.p;

    // The fold.
    const f = seg(p, PH.fold[0], PH.fold[1]);
    applyFolds({
      sr: 0.12 * Math.sin(Math.PI * seg(f, 0, 0.22)),
      nose1: FLAT * inOut(seg(f, 0.12, 0.42)),
      half: HALF_CLOSE * inOut(seg(f, 0.5, 0.92)),
      wing: WING_BACK * inOut(seg(f, 0.56, 1)),
    });

    // Where the plane is, and which way it faces.
    const fly = seg(p, PH.fly[0], PH.fly[1]);
    if (fly <= 0) {
      s.q.copy(s.qA).slerp(s.qB, inOut(seg(p, 0.04, 0.2)));
      s.q.slerp(s.qC, inOut(seg(p, PH.turn[0], PH.turn[1])));
      s.pos.copy(START);
      // A breath of float while it's still a card.
      s.pos.y += Math.sin(p * 20) * 0.02 * (1 - f);
    } else {
      const u = smooth(fly);
      PATH.getPointAt(u, s.pos);
      PATH.getTangentAt(u, s.tan);
      PATH.getTangentAt(Math.min(1, u + 0.04), s.tan2);
      // Bank into the turn: the change in heading, sideways.
      const turn = s.tan.x * s.tan2.z - s.tan.z * s.tan2.x;
      const bank = THREE.MathUtils.clamp(turn * 9, -0.65, 0.65) * (1 - seg(fly, 0.85, 1));
      // Level out for the touchdown.
      if (fly > 0.85) s.tan.y *= 1 - seg(fly, 0.85, 1);
      orient(s.q, s.tan, bank);
    }
    g.position.copy(s.pos);
    g.quaternion.copy(s.q);

    // The camera: in front of the card, then behind the plane, then the seat.
    const camIn = inOut(seg(p, PH.camIn[0], PH.camIn[1]));
    const seat = inOut(seg(p, PH.seat[0], PH.seat[1]));
    chase(smooth(fly), s.cA, s.lA);
    s.cam.copy(CAM0).lerp(s.cA, camIn);
    s.look.copy(LOOK0).lerp(s.lA, camIn);
    s.cam.lerp(SEAT, seat);
    s.look.lerp(SEAT_LOOK, seat);
    camera.position.copy(s.cam);
    camera.lookAt(s.look);

    // The room goes dark and the light comes up on the table.
    const dark = smooth(seg(p, PH.dark[0], PH.dark[1]));
    bg.copy(ground).lerp(ROOM, dark);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      // Thick while it's still a card on the page, so the table is out of sight.
      fog.color.copy(bg);
      fog.near = 5.5 + 3.5 * dark;
      fog.far = 10.5 + 19.5 * dark;
    }
    if (hemi.current) hemi.current.intensity = 1.5 - 1.25 * dark;
    if (key.current) key.current.intensity = 1.6 - 1.25 * dark;
    if (spot.current) spot.current.intensity = 3.4 * smooth(seg(p, 0.36, 0.7));

    // The chips drop, stack by stack.
    const c = seg(p, PH.chips[0], PH.chips[1]);
    STACKS.forEach((st, si) => {
      chips.current[si].forEach((m, i) => {
        if (!m) return;
        const q = clamp01((c * 1.7 - si * 0.2 - i * 0.05) / 0.32);
        m.visible = q > 0;
        m.position.set(st.x + Math.sin(i * 2.1 + si) * 0.012, CHIP_H / 2 + i * CHIP_H + (1 - outBack(q)) * 1.5, st.z + Math.cos(i * 1.7) * 0.012);
      });
    });

    // The figures, beside their stacks (on a wide screen; a row on a narrow one).
    const wide = size.width >= 760;
    STACKS.forEach((st, i) => {
      const el = dive.labels[i];
      if (!el) return;
      const o = smooth(seg(p, PH.labels[0] + i * 0.02, PH.labels[0] + 0.05 + i * 0.02));
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      if (wide) {
        s.v.set(st.x, 0, st.z + CHIP_R).project(camera);
        const x = (s.v.x * 0.5 + 0.5) * size.width;
        const y = (-s.v.y * 0.5 + 0.5) * size.height;
        el.style.transform = `translate(${x.toFixed(1)}px, ${(y + 14 + (1 - o) * 10).toFixed(1)}px) translateX(-50%)`;
      } else {
        el.style.transform = `translateY(${((1 - o) * 10).toFixed(1)}px)`;
      }
    });
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#ffffff", "#3a3632", 1.5]} />
      <directionalLight ref={key} position={[-3, 8, 9]} intensity={1.6} />
      <spotLight
        ref={spot}
        position={[0, 8, 0.8]}
        angle={0.6}
        penumbra={0.85}
        decay={0}
        intensity={0}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <group ref={plane}>
        <group scale={SCALE}>
          <Half sign={-1} refs={L} face={faceMat} back={backMat} />
          <Half sign={1} refs={R} face={faceMat} back={backMat} />
        </group>
      </group>
      <Table />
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
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      shadows
      camera={{ fov: 40, near: 0.1, far: 80, position: [CAM0.x, CAM0.y, CAM0.z] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Director theme={theme} />
      <SpotTarget />
    </Canvas>
  );
}
