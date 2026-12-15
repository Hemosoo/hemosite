/**
 * The set pieces along the plane's path, one per checkpoint, each built in
 * its own frame (+Z faces the path, +Y up) and placed at its anchor. Each
 * registers an update that the director calls every frame with how far its
 * reaction has run (0..1) and the scroll, so every piece is a pure function
 * of the scroll and plays backwards exactly.
 *
 *   Penn       a giant card in Penn's red and blue turns face up
 *   Amazon     a tower of chips in amber and ink; three chips leave it, one
 *              per summer, and the tower settles
 *   Earlier    the AtaxiaV card, with a tracked hand drawn in light over it
 *   A cappella a small stage under a spotlight: a microphone, and the photo
 *              card turning up behind it
 *   Basketball a hoop; a ball drops through it, and the dunk card turns up
 *   Poker      a table: the board comes flop, turn, river, and the stacks go
 *              all in, in slow motion
 *   Contact    the final table, under lamps that come up as the plane lands
 *
 * Every update also gets the idle clock (seconds, advancing only while the
 * journey is on screen): a small breathing motion added on top, so a stop
 * stays alive while the reader reads.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { cardBack, chip, felt } from "../../g/three/textures";
import { ataxiaFace, ballTexture, glowTexture, pennFace, photoCard, spadeFace, yearChip } from "./art";
import { ANCHORS, pins, seg } from "./world";
import { AMAZON, EARLIER } from "../../../content/copy";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outBack = (t: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/** r: the reaction (0..1); p: the scroll; q: the reading through its panel (0..1); T: the idle clock. */
export type Update = (r: number, p: number, q: number, T: number) => void;
export interface PieceProps {
  k: number;
  set: (k: number, fn: Update) => void;
}

const BASE = import.meta.env.BASE_URL;

/** A card: a face plane and a back plane, w x h, centred. */
function useCardMats(face: THREE.Texture, back: THREE.Texture, emissive = 0) {
  const mats = useMemo(
    () => ({
      face: new THREE.MeshStandardMaterial({
        map: face,
        roughness: 0.7,
        alphaTest: 0.5,
        side: THREE.FrontSide,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: face,
        emissiveIntensity: emissive,
      }),
      back: new THREE.MeshStandardMaterial({ map: back, roughness: 0.6, metalness: 0.1, side: THREE.FrontSide }),
    }),
    [face, back, emissive]
  );
  useEffect(
    () => () => {
      mats.face.dispose();
      mats.back.dispose();
    },
    [mats]
  );
  return mats;
}

function Card({ w, h, face, back }: { w: number; h: number; face: THREE.Material; back: THREE.Material }) {
  return (
    <>
      <mesh material={face}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh material={back} rotation={[0, Math.PI, 0]} position={[0, 0, -0.004]}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </>
  );
}

function Anchored({ k, children }: { k: number; children: React.ReactNode }) {
  const a = ANCHORS[k];
  return (
    <group position={a.at} rotation={[0, a.yaw, 0]}>
      {children}
    </group>
  );
}

/** A soft additive glow sprite. */
function Glow({ color, size, refObj }: { color: string; size: number; refObj?: React.Ref<THREE.Sprite> }) {
  const tex = useMemo(() => glowTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite ref={refObj} scale={[size, size, 1]}>
      <spriteMaterial map={tex} color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </sprite>
  );
}

// ── Penn ───────────────────────────────────────────────────────────────────
export function PennPiece({ k, set }: PieceProps) {
  const face = useMemo(() => pennFace(), []);
  const back = useMemo(() => cardBack(), []);
  const mats = useCardMats(face, back, 0.18);
  const card = useRef<THREE.Group>(null);
  const red = useRef<THREE.Sprite>(null);
  const blue = useRef<THREE.Sprite>(null);
  useEffect(() => {
    set(k, (r, p, _q, T) => {
      const g = card.current;
      if (!g) return;
      const f = inOut(seg(r, 0.18, 0.78));
      g.rotation.set(0.06 * Math.sin(p * 30) + 0.025 * Math.sin(T * 0.7), Math.PI * (1 - f) + 0.05 * Math.sin(T * 0.45), -0.08 + 0.08 * f);
      g.position.y = Math.sin(Math.PI * f) * 0.35 + Math.sin(p * 40) * 0.05 + 0.06 * Math.sin(T * 0.9);
      const glow = smooth(seg(r, 0.5, 0.95));
      if (red.current) (red.current.material as THREE.SpriteMaterial).opacity = 0.55 * glow;
      if (blue.current) (blue.current.material as THREE.SpriteMaterial).opacity = 0.55 * glow;
    });
  }, [k, set]);
  useEffect(() => () => [face, back].forEach((t) => t.dispose()), [face, back]);
  return (
    <Anchored k={k}>
      <group position={[-0.9, 0.5, -0.6]}>
        <Glow color="#ff3b3b" size={4.2} refObj={red} />
      </group>
      <group position={[0.9, -0.4, -0.6]}>
        <Glow color="#2f5cff" size={4.2} refObj={blue} />
      </group>
      <group ref={card}>
        <Card w={2.75} h={3.85} face={mats.face} back={mats.back} />
      </group>
    </Anchored>
  );
}

// ── Amazon ─────────────────────────────────────────────────────────────────
const TOWER = 30;
const TR = 0.52;
const TH = 0.12;
/** The three summers' chips, by place in the stack, and where each ends up. */
const YEARS = [
  { i: 8, x: -1.08, y: 0.75 },
  { i: 15, x: 0, y: 1.15 },
  { i: 22, x: 1.08, y: 0.75 },
];

export function AmazonPiece({ k, set }: PieceProps) {
  const ink = useMemo(() => chip("#232f3e", "#ff9900"), []);
  const amber = useMemo(() => chip("#ff9900", "#232f3e"), []);
  const yearFaces = useMemo(
    () =>
      AMAZON.work
        .slice()
        .reverse()
        .map((w, j) => (j === 1 ? yearChip("#232f3e", "#ff9900", "#ffb547", w.year) : yearChip("#ff9900", "#232f3e", "#1b2430", w.year))),
    []
  );
  const geo = useMemo(() => new THREE.CylinderGeometry(TR, TR, TH, 48), []);
  const mats = useMemo(() => {
    const m = (t: { rim: THREE.Texture; face: THREE.Texture }) => {
      const rim = new THREE.MeshStandardMaterial({ map: t.rim, roughness: 0.38, metalness: 0.08 });
      const face = new THREE.MeshStandardMaterial({ map: t.face, roughness: 0.38, metalness: 0.08 });
      return [rim, face, face];
    };
    return { ink: m(ink), amber: m(amber) };
  }, [ink, amber]);
  const yearMats = useMemo(
    () =>
      yearFaces.map((t, j) => {
        const rim = j === 1 ? mats.ink[0] : mats.amber[0];
        const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.05, emissive: new THREE.Color(0xffffff), emissiveMap: t, emissiveIntensity: 0.05 });
        return [rim, face, face];
      }),
    [yearFaces, mats]
  );
  useEffect(
    () => () => {
      geo.dispose();
      [ink.rim, ink.face, amber.rim, amber.face, ...yearFaces].forEach((t) => t.dispose());
      [...mats.ink, ...mats.amber].forEach((m) => m.dispose());
      yearMats.forEach((m) => m[1].dispose());
    },
    [geo, ink, amber, yearFaces, mats, yearMats]
  );
  /** The settled camera's direction, in the piece's own frame: the year chips line up facing it. */
  const toCam = useMemo(() => {
    const A = ANCHORS[k];
    const d = A.cam.clone().sub(A.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), -A.yaw).setY(0).normalize();
    return { dx: d.x, dz: d.z, rx: d.z, rz: -d.x, yaw: Math.atan2(d.x, d.z) };
  }, [k]);
  const tower = useRef<THREE.Group>(null);
  const stack = useRef<(THREE.Mesh | null)[]>([]);
  const years = useRef<(THREE.Group | null)[]>([]);
  const glow = useRef<THREE.Sprite>(null);
  useEffect(() => {
    YEARS.forEach((_, j) => {
      const g = years.current[j];
      if (g) pins[j] = g;
    });
    set(k, (r, p, q, T) => {
      // The first summer leaves as the plane arrives; the next two as the panel reaches them.
      const out = [inOut(seg(r, 0.1, 0.62)), inOut(seg(q, 0.3, 0.42)), inOut(seg(q, 0.63, 0.75))];
      const base = -1.85;
      if (tower.current) tower.current.rotation.set(0.02 * Math.sin(p * 37) + 0.012 * Math.sin(T * 0.8), p * 0.6 + T * 0.06, 0.025 * Math.sin(p * 29) + 0.01 * Math.sin(T * 0.6));
      // The chips above each gap settle down into it.
      for (let i = 0; i < TOWER; i++) {
        const m = stack.current[i];
        if (!m) continue;
        let drop = 0;
        YEARS.forEach((Y, j) => {
          if (Y.i < i) drop += smooth(seg(out[j], 0.45, 1));
        });
        m.position.y = base + (i - drop) * TH + TH / 2;
      }
      YEARS.forEach((Y, j) => {
        const g = years.current[j];
        if (!g) return;
        const o = out[j];
        const sy = base + Y.i * TH + TH / 2;
        // Out of the stack toward the settled camera, into a row facing it.
        const lift = smooth(seg(o, 0.25, 1));
        const fw = 1.9 * smooth(seg(o, 0, 0.5));
        const bob = 0.05 * Math.sin(T * 1.1 + j * 2) * o;
        g.position.set(toCam.rx * Y.x * o + toCam.dx * fw, sy + (Y.y - sy) * lift + bob, toCam.rz * Y.x * o + toCam.dz * fw);
        g.rotation.order = "YXZ";
        g.rotation.set((Math.PI / 2) * smooth(seg(o, 0.2, 0.85)), toCam.yaw * smooth(seg(o, 0.1, 0.7)), 0.15 * Math.sin(Math.PI * o));
        g.scale.setScalar(1 - 0.12 * o);
      });
      if (glow.current) (glow.current.material as THREE.SpriteMaterial).opacity = (0.4 + 0.06 * Math.sin(T * 1.3)) * smooth(seg(r, 0.3, 0.8));
    });
  }, [k, set, toCam]);
  return (
    <Anchored k={k}>
      <group position={[0, -0.6, -0.8]}>
        <Glow color="#ff9900" size={6} refObj={glow} />
      </group>
      <group ref={tower}>
        {Array.from({ length: TOWER }, (_, i) =>
          YEARS.some((Y) => Y.i === i) ? null : (
            <mesh
              key={i}
              ref={(m) => {
                stack.current[i] = m;
              }}
              geometry={geo}
              material={i % 2 ? mats.amber : mats.ink}
              rotation={[0, i * 0.9, 0]}
            />
          )
        )}
      </group>
      {YEARS.map((_, j) => (
        <group
          key={j}
          ref={(g) => {
            years.current[j] = g;
          }}
        >
          <mesh geometry={geo} material={yearMats[j]} rotation={[0, Math.PI / 2, 0]} />
        </group>
      ))}
    </Anchored>
  );
}

// ── the tables ─────────────────────────────────────────────────────────────
function stadium(a: number, b: number, path: THREE.Path = new THREE.Shape()) {
  path.moveTo(-a, -b);
  path.lineTo(a, -b);
  path.absarc(a, 0, b, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(-a, b);
  path.absarc(-a, 0, b, Math.PI / 2, (Math.PI * 3) / 2, false);
  return path;
}

function Table({ a, b }: { a: number; b: number }) {
  const feltTex = useMemo(() => {
    const t = felt(a, b);
    t.repeat.set(1 / (2 * (a + b)), 1 / (2 * b));
    t.offset.set(0.5, 0.5);
    return t;
  }, [a, b]);
  const top = useMemo(() => new THREE.ShapeGeometry(stadium(a, b) as THREE.Shape, 64), [a, b]);
  const rail = useMemo(() => {
    const outer = stadium(a, b + 0.32) as THREE.Shape;
    outer.holes.push(stadium(a, b, new THREE.Path()));
    return new THREE.ExtrudeGeometry(outer, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.11, bevelSegments: 5, curveSegments: 64 });
  }, [a, b]);
  const skirt = useMemo(() => new THREE.ExtrudeGeometry(stadium(a, b + 0.42) as THREE.Shape, { depth: 0.6, bevelEnabled: false, curveSegments: 48 }), [a, b]);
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
        <meshStandardMaterial map={feltTex} roughness={1} />
      </mesh>
      <mesh geometry={rail} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1c1714" roughness={0.45} />
      </mesh>
      <mesh geometry={skirt} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <meshStandardMaterial color="#0f0d0c" roughness={0.8} />
      </mesh>
    </group>
  );
}

const BOARD = ["A", "K", "Q", "J", "10"];
const SMALL_R = 0.14;
const SMALL_H = 0.034;

function useSmallChips() {
  const geo = useMemo(() => new THREE.CylinderGeometry(SMALL_R, SMALL_R, SMALL_H, 32), []);
  const mats = useMemo(
    () =>
      [
        ["#151515", "#efe9dc"],
        ["#efe9dc", "#1a1a1a"],
        ["#b8955a", "#f3efe6"],
        ["#7a1e1e", "#efe9dc"],
      ].map(([a, b]) => {
        const t = chip(a, b);
        const rim = new THREE.MeshStandardMaterial({ map: t.rim, roughness: 0.4 });
        const face = new THREE.MeshStandardMaterial({ map: t.face, roughness: 0.4 });
        return [rim, face, face];
      }),
    []
  );
  useEffect(
    () => () => {
      geo.dispose();
      mats.forEach((m) => {
        m[0].map?.dispose();
        m[1].map?.dispose();
        m[0].dispose();
        m[1].dispose();
      });
    },
    [geo, mats]
  );
  return { geo, mats };
}

// ── Poker ──────────────────────────────────────────────────────────────────
const STACKS = [
  { x: -1.55, z: 0.55, n: 9 },
  { x: 1.55, z: 0.55, n: 8 },
  { x: -1.2, z: -0.75, n: 7 },
  { x: 1.2, z: -0.75, n: 10 },
];

export function PokerPiece({ k, set }: PieceProps) {
  const back = useMemo(() => cardBack(), []);
  const faces = useMemo(() => BOARD.map((r) => spadeFace(r)), []);
  const backMat = useMemo(() => new THREE.MeshStandardMaterial({ map: back, roughness: 0.6, side: THREE.FrontSide }), [back]);
  const faceMats = useMemo(() => faces.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, alphaTest: 0.5 })), [faces]);
  const small = useSmallChips();
  useEffect(
    () => () => {
      back.dispose();
      backMat.dispose();
      faces.forEach((t) => t.dispose());
      faceMats.forEach((m) => m.dispose());
    },
    [back, backMat, faces, faceMats]
  );
  const board = useRef<(THREE.Group | null)[]>([]);
  const hole = useRef<(THREE.Group | null)[]>([]);
  const chips = useRef<(THREE.Mesh | null)[][]>(STACKS.map(() => []));
  useEffect(() => {
    set(k, (r, p, _q, T) => {
      // Flop together, then turn, then river.
      const at = [0.1, 0.15, 0.2, 0.36, 0.5];
      board.current.forEach((g, i) => {
        if (!g) return;
        const f = inOut(seg(r, at[i], at[i] + 0.14));
        g.rotation.set(-Math.PI / 2, 0, 0);
        g.children[0].rotation.y = Math.PI * (1 - f);
        g.position.y = 0.012 + Math.sin(Math.PI * f) * 0.22;
      });
      // The hole cards lift a corner: a peek.
      const peek = smooth(seg(r, 0.6, 0.75)) * (1 - smooth(seg(r, 0.9, 1)));
      hole.current.forEach((g, i) => {
        if (g) g.rotation.set(-Math.PI / 2 + peek * 0.35 + 0.02 * Math.max(0, Math.sin(T * 0.8 + i)), 0, (i ? -0.12 : 0.1) + Math.sin(p * 20) * 0.002);
      });
      // All in: every stack slides to the pot, in slow motion.
      const push = smooth(seg(r, 0.62, 1));
      STACKS.forEach((st, si) => {
        chips.current[si].forEach((m, i) => {
          if (!m) return;
          const q = clamp01(push * 1.25 - si * 0.08 - i * 0.012);
          const e = outBack(q);
          const tx = st.x * (1 - 0.82 * e) + Math.sin(i * 1.7 + si) * 0.05 * e;
          const tz = st.z * (1 - 0.82 * e) - 0.05 * e + Math.cos(i * 2.3) * 0.05 * e;
          m.position.set(tx, SMALL_H / 2 + 0.01 + i * SMALL_H + Math.sin(Math.PI * q) * 0.06, tz);
        });
      });
    });
  }, [k, set]);
  return (
    <Anchored k={k}>
      <Table a={1.9} b={1.25} />
      {BOARD.map((_, i) => (
        <group
          key={i}
          position={[-0.98 + i * 0.49, 0.012, -0.12]}
          ref={(g) => {
            board.current[i] = g;
          }}
        >
          <group>
            <mesh material={faceMats[i]}>
              <planeGeometry args={[0.42, 0.59]} />
            </mesh>
            <mesh material={backMat} rotation={[0, Math.PI, 0]} position={[0, 0, -0.002]}>
              <planeGeometry args={[0.42, 0.59]} />
            </mesh>
          </group>
        </group>
      ))}
      {[0, 1].map((i) => (
        <group
          key={i}
          position={[-0.2 + i * 0.36, 0.014, 0.95]}
          ref={(g) => {
            hole.current[i] = g;
          }}
        >
          <mesh material={backMat} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.42, 0.59]} />
          </mesh>
        </group>
      ))}
      {STACKS.map((st, si) =>
        Array.from({ length: st.n }, (_, i) => (
          <mesh
            key={`${si}-${i}`}
            ref={(m) => {
              chips.current[si][i] = m;
            }}
            geometry={small.geo}
            material={small.mats[si]}
            rotation={[0, i * 0.8, 0]}
            castShadow
          />
        ))
      )}
    </Anchored>
  );
}

// ── Off the clock ──────────────────────────────────────────────────────────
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
  float a = f * mix(0.45, 1.0, pow(vY, 1.4)) * uAmount;
  gl_FragColor = vec4(uColor * a, a);
}`;

/** A beam of light: an open cone, brighter on its axis and toward its source. */
export function Beam({ r, h, color, amount }: { r: number; h: number; color: string; amount: { value: number } }) {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(color) }, uAmount: amount }), [color, amount]);
  return (
    <mesh position={[0, h / 2, 0]}>
      <coneGeometry args={[r, h, 64, 1, true]} />
      <shaderMaterial vertexShader={CONE_VERT} fragmentShader={CONE_FRAG} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </mesh>
  );
}

/** A small round stage with a beam of light over it. */
function Stage({ beam }: { beam: { value: number } }) {
  return (
    <group position={[0, -1.45, 0]}>
      <mesh receiveShadow>
        <cylinderGeometry args={[1.7, 1.8, 0.16, 64]} />
        <meshStandardMaterial color="#20160f" roughness={0.55} />
      </mesh>
      <group position={[0, 0.08, 0]}>
        <Beam r={1.35} h={4.6} color="#ffd9a6" amount={beam} />
      </group>
    </group>
  );
}

// ── A cappella ─────────────────────────────────────────────────────────────
export function AcapellaPiece({ k, set }: PieceProps) {
  const back = useMemo(() => cardBack(), []);
  const sing = useMemo(() => photoCard(`${BASE}about/acapella.jpg`, "A cappella", 0.4), []);
  const m = useCardMats(sing, back, 0.12);
  const beam = useMemo(() => ({ value: 0 }), []);
  const card = useRef<THREE.Group>(null);
  const mic = useRef<THREE.Group>(null);
  useEffect(() => () => [back, sing].forEach((t) => t.dispose()), [back, sing]);
  useEffect(() => {
    set(k, (r, p, _q, T) => {
      beam.value = (0.72 + 0.05 * Math.sin(T * 1.7)) * smooth(seg(r, 0.05, 0.4));
      const f = inOut(seg(r, 0.2, 0.7));
      if (card.current) {
        card.current.rotation.set(0, Math.PI * (1 - f) + 0.06 * Math.sin(T * 0.5), 0.03 * Math.sin(T * 0.7));
        card.current.position.y = 0.05 + 0.25 * Math.sin(Math.PI * f) + 0.04 * Math.sin(T * 0.9 + p * 20);
      }
      // The microphone rises into the light.
      if (mic.current) mic.current.position.y = -1.45 + 1.2 * smooth(seg(r, 0.05, 0.5));
    });
  }, [k, set, beam]);
  return (
    <Anchored k={k}>
      <Stage beam={beam} />
      <group ref={card} position={[-0.35, 0, -0.35]}>
        <Card w={1.3} h={1.82} face={m.face} back={m.back} />
      </group>
      <group ref={mic} position={[0.75, -1.45, 0.45]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 1.2, 10]} />
          <meshStandardMaterial color="#2b2b2b" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.24, 0.04]} rotation={[0.5, 0, 0]}>
          <capsuleGeometry args={[0.045, 0.16, 6, 16]} />
          <meshStandardMaterial color="#1d1d1d" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.36, 0.1]}>
          <sphereGeometry args={[0.068, 20, 14]} />
          <meshStandardMaterial color="#b9b6ae" metalness={0.85} roughness={0.3} wireframe />
        </mesh>
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.16, 0.18, 0.02, 24]} />
          <meshStandardMaterial color="#222" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>
    </Anchored>
  );
}

// ── Basketball ─────────────────────────────────────────────────────────────
export function HoopPiece({ k, set }: PieceProps) {
  const back = useMemo(() => cardBack(), []);
  const dunk = useMemo(() => photoCard(`${BASE}about/dunking.jpg`, "Dunk", 0.3), []);
  const m = useCardMats(dunk, back, 0.12);
  const ballTex = useMemo(() => ballTexture(), []);
  const card = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const net = useRef<THREE.LineSegments>(null);
  const netGeo = useMemo(() => {
    const pts: number[] = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2;
      for (const d of [0.7, -0.7]) {
        pts.push(Math.cos(t0) * 0.34, 0, Math.sin(t0) * 0.34, Math.cos(t0 + d) * 0.22, -0.46, Math.sin(t0 + d) * 0.22);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, []);
  useEffect(
    () => () => {
      [back, dunk, ballTex].forEach((t) => t.dispose());
      netGeo.dispose();
    },
    [back, dunk, ballTex, netGeo]
  );
  useEffect(() => {
    set(k, (r, p, _q, T) => {
      // The ball: up from below, over, and down through the rim.
      const c = seg(r, 0.12, 0.62);
      if (ball.current) {
        const x = -1.2 + 1.2 * c;
        const y = -0.9 + 3.4 * c - 2.4 * c * c;
        ball.current.position.set(x, y, 0.15 - 0.15 * c);
        ball.current.rotation.set(-c * 9, 0, c * 2);
        ball.current.visible = c > 0.001 && c < 0.999;
      }
      // The net gives as it goes through, and sways after.
      if (net.current) {
        const sw = Math.sin(Math.PI * seg(r, 0.5, 0.75));
        net.current.scale.set(1 - 0.14 * sw, 1 + 0.4 * sw + 0.03 * Math.sin(T * 1.4), 1 - 0.14 * sw);
        net.current.rotation.y = 0.05 * Math.sin(T * 0.8 + p * 10);
      }
      const f = inOut(seg(r, 0.45, 0.9));
      if (card.current) {
        card.current.rotation.set(0, Math.PI * (1 - f) + 0.06 * Math.sin(T * 0.5), -0.04 + 0.03 * Math.sin(T * 0.6));
        card.current.position.y = -0.35 + 0.2 * Math.sin(Math.PI * f) + 0.04 * Math.sin(T * 0.85);
      }
    });
  }, [k, set]);
  return (
    <Anchored k={k}>
      <group position={[0.15, 0.45, -0.3]}>
        <mesh position={[0, -0.95, -0.55]}>
          <cylinderGeometry args={[0.035, 0.035, 3.0, 12]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.42, -0.42]}>
          <boxGeometry args={[1.25, 0.78, 0.03]} />
          <meshStandardMaterial color="#d9e6ee" transparent opacity={0.3} roughness={0.1} />
        </mesh>
        <mesh position={[0, 0.3, -0.4]}>
          <planeGeometry args={[0.46, 0.34]} />
          <meshBasicMaterial color="#f3efe6" transparent opacity={0.5} wireframe />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.022, 10, 40]} />
          <meshStandardMaterial color="#e2742c" roughness={0.35} metalness={0.3} emissive="#a2400c" emissiveIntensity={0.4} />
        </mesh>
        <lineSegments ref={net} geometry={netGeo}>
          <lineBasicMaterial color="#f2efe6" transparent opacity={0.85} />
        </lineSegments>
      </group>
      <mesh ref={ball} visible={false}>
        <sphereGeometry args={[0.2, 32, 24]} />
        <meshStandardMaterial map={ballTex} roughness={0.7} />
      </mesh>
      <group ref={card} position={[-1.25, -0.35, 0.1]}>
        <Card w={1.2} h={1.68} face={m.face} back={m.back} />
      </group>
    </Anchored>
  );
}

// ── Earlier: AtaxiaV ───────────────────────────────────────────────────────
/** A hand, palm out: the wrist, a palm, and five fingers of three bones. */
const FINGERS = [
  { x: -0.34, y: -0.05, a: 0.75, len: [0.16, 0.12, 0.1] }, // thumb
  { x: -0.17, y: 0.18, a: 0.12, len: [0.22, 0.15, 0.11] },
  { x: 0, y: 0.21, a: 0, len: [0.24, 0.16, 0.12] },
  { x: 0.16, y: 0.19, a: -0.1, len: [0.22, 0.15, 0.11] },
  { x: 0.3, y: 0.12, a: -0.22, len: [0.17, 0.12, 0.09] },
];
const JOINTS = 2 + FINGERS.length * 4;

export function EarlierPiece({ k, set }: PieceProps) {
  const face = useMemo(() => ataxiaFace(EARLIER.work.name, EARLIER.span), []);
  const back = useMemo(() => cardBack(), []);
  const mats = useCardMats(face, back, 0.35);
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    // Wrist to each finger base, base to tips, and across the knuckles.
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((FINGERS.length * 4 + 4) * 2 * 3), 3));
    return g;
  }, []);
  const ptGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(JOINTS * 3), 3));
    return g;
  }, []);
  const glowTex = useMemo(() => glowTexture(), []);
  useEffect(
    () => () => {
      [face, back, glowTex].forEach((t) => t.dispose());
      lineGeo.dispose();
      ptGeo.dispose();
    },
    [face, back, glowTex, lineGeo, ptGeo]
  );
  const hand = useRef<THREE.Group>(null);
  const lineMat = useRef<THREE.LineBasicMaterial>(null);
  const ptMat = useRef<THREE.PointsMaterial>(null);
  const scan = useRef<THREE.Mesh>(null);
  const card = useRef<THREE.Group>(null);
  useEffect(() => {
    if (hand.current) pins[3] = hand.current;
    set(k, (r, p, _q, T) => {
      const on = smooth(seg(r, 0.15, 0.55));
      if (lineMat.current) lineMat.current.opacity = 0.9 * on;
      if (ptMat.current) ptMat.current.opacity = on;
      if (card.current) card.current.rotation.set(0, Math.PI * (1 - inOut(seg(r, 0, 0.4))) * 0.5 - 0.15, 0);
      if (hand.current) {
        hand.current.rotation.set(-0.1, -0.5 + p * 4 + 0.25 * Math.sin(T * 0.4), 0);
        hand.current.position.y = 0.95 + Math.sin(p * 30) * 0.04 + 0.05 * Math.sin(T * 0.9);
        hand.current.scale.setScalar(1.1 + 0.6 * on);
      }
      // The exercise: the fingers close and open, a slow wave across the hand.
      const P = ptGeo.attributes.position as THREE.BufferAttribute;
      const Lp = lineGeo.attributes.position as THREE.BufferAttribute;
      let j = 0;
      let l = 0;
      const pt = (x: number, y: number, z: number) => {
        P.setXYZ(j++, x, y, z);
        return [x, y, z] as const;
      };
      const ln = (a: readonly number[], b: readonly number[]) => {
        Lp.setXYZ(l++, a[0], a[1], a[2]);
        Lp.setXYZ(l++, b[0], b[1], b[2]);
      };
      const wrist = pt(0, -0.42, 0);
      const palm = pt(0, -0.12, 0.02);
      ln(wrist, palm);
      const bases: (readonly number[])[] = [];
      FINGERS.forEach((F, i) => {
        const curl = (0.45 + 0.45 * Math.sin(p * 90 + T * 1.6 - i * 0.7)) * on;
        let x = F.x;
        let y = F.y - 0.08;
        let z = 0;
        let ang = F.a;
        let bend = 0;
        const base = pt(x, y, z);
        bases.push(base);
        ln(wrist, base);
        let prev = base;
        for (let s = 0; s < 3; s++) {
          bend += curl * (s === 0 ? 0.5 : 0.75);
          x += Math.sin(ang) * F.len[s] * -1 * Math.cos(bend);
          y += Math.cos(ang) * F.len[s] * Math.cos(bend);
          z += F.len[s] * Math.sin(bend);
          ang *= 1.1;
          const q = pt(x, y, z);
          ln(prev, q);
          prev = q;
        }
      });
      for (let i = 0; i < bases.length - 1; i++) ln(bases[i], bases[i + 1]);
      ln(bases[1], palm);
      ln(bases[4], palm);
      ln(bases[0], palm);
      P.needsUpdate = true;
      Lp.needsUpdate = true;
      if (scan.current) {
        scan.current.position.y = 0.5 + ((p * 18 + T * 0.35) % 1) * 1.3;
        (scan.current.material as THREE.MeshBasicMaterial).opacity = 0.18 * on;
      }
    });
  }, [k, set, lineGeo, ptGeo]);
  return (
    <Anchored k={k}>
      <group ref={card} position={[0, -0.6, 0]}>
        <Card w={1.54} h={2.16} face={mats.face} back={mats.back} />
      </group>
      <mesh position={[0, 0.55, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.012, 8, 48]} />
        <meshBasicMaterial color="#7fe9dd" transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <group ref={hand} position={[0, 1.55, 0.2]}>
        <lineSegments geometry={lineGeo}>
          <lineBasicMaterial ref={lineMat} color={new THREE.Color("#8ff3e6").multiplyScalar(2.2)} transparent opacity={0} toneMapped={false} />
        </lineSegments>
        <points geometry={ptGeo}>
          <pointsMaterial ref={ptMat} map={glowTex} color="#d6fff8" size={0.11} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </points>
      </group>
      <mesh ref={scan} position={[0, 1.4, 0.2]}>
        <planeGeometry args={[1.3, 0.025]} />
        <meshBasicMaterial color="#9ff6ea" transparent opacity={0} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </Anchored>
  );
}

// ── Contact: the final table ───────────────────────────────────────────────
const LAMPS = [
  [-2.6, 4.4, -1.4],
  [0, 4.8, -1.8],
  [2.6, 4.4, -1.4],
  [-1.8, 4.6, 1.6],
  [1.8, 4.6, 1.6],
] as const;

export function EndPiece({ k, set }: PieceProps) {
  const small = useSmallChips();
  const beam = useMemo(() => ({ value: 0 }), []);
  const lamps = useRef<(THREE.Sprite | null)[]>([]);
  const bulbs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useEffect(() => {
    set(k, (r, _p, _q, T) => {
      const up = smooth(seg(r, 0.55, 1));
      beam.value = 0.25 + 0.45 * up;
      lamps.current.forEach((s, i) => {
        const o = smooth(seg(r, 0.55 + i * 0.06, 0.8 + i * 0.05));
        if (s) (s.material as THREE.SpriteMaterial).opacity = (0.7 + 0.05 * Math.sin(T * 2.1 + i * 1.7)) * o;
        const b = bulbs.current[i];
        if (b) b.color.setRGB(2.4 * o + 0.05, 1.7 * o + 0.04, 0.9 * o + 0.03);
      });
    });
  }, [k, set, beam]);
  const a = ANCHORS[k];
  return (
    <group position={a.at}>
      <Table a={3} b={2.5} />
      <Beam r={3.0} h={7.4} color="#ffd9a0" amount={beam} />
      {[
        [-2.2, 0.8, 0],
        [2.3, -0.9, 1],
        [-0.9, 1.6, 2],
      ].map(([x, z, m], si) =>
        Array.from({ length: 6 + si * 2 }, (_, i) => (
          <mesh key={`${si}-${i}`} geometry={small.geo} material={small.mats[m]} position={[x, SMALL_H / 2 + i * SMALL_H, z]} rotation={[0, i, 0]} castShadow />
        ))
      )}
      {LAMPS.map((L, i) => (
        <group key={i} position={L as unknown as [number, number, number]}>
          <mesh>
            <sphereGeometry args={[0.09, 16, 12]} />
            <meshBasicMaterial
              ref={(m) => {
                bulbs.current[i] = m;
              }}
              color="#110c08"
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 1.7, 6]} />
            <meshBasicMaterial color="#1a1612" />
          </mesh>
          <Glow
            color="#ffc77a"
            size={1.8}
            refObj={(sp) => {
              lamps.current[i] = sp;
            }}
          />
        </group>
      ))}
    </group>
  );
}
