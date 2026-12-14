/**
 * Alternative L's dive: a dunk, seen from the dunker's eyes and scrolled,
 * not played.
 *
 * The ball comes up into your hands on the paper ground; the arena fades in
 * around you as you run at the hoop; you take off, the rim grows, and you
 * throw it down: the rim bends and snaps back, the net whips, the backboard
 * shudders. Hanging there, you look down at the floor, and the ball bounces
 * out across it, landing once beside each of the three figures.
 *
 * Everything is a pure function of the (lightly smoothed) scroll position,
 * so scrolling back plays it backwards, and nothing draws unless it moves.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { dive, GROUND, type Theme } from "../../g/store";
import { ballTextures, floorTexture, FLOOR, standsTexture } from "./textures";

// ── timing ─────────────────────────────────────────────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inQuad = (t: number) => t * t;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The story, as fractions of the section's scroll. */
const T = {
  catch: [0.0, 0.07],
  dark: [0.05, 0.3],
  run: [0.06, 0.46],
  jump: [0.46, 0.63],
  slam: [0.63, 0.68],
  /** The ball reaches the rim and pulls it down; let go at `release`. */
  contact: 0.652,
  release: 0.672,
  /** The ball leaves the bottom of the net. */
  exit: 0.682,
  floor: 0.715,
  look: [0.69, 0.8],
  lands: [0.78, 0.85, 0.91],
} as const;

// ── measurements (metres, the real ones) ───────────────────────────────────
const RIM_Y = 3.05;
const RIM_R = 0.2286;
const BOARD_Z = -0.375;
const BALL_R = 0.12;

// ── the camera ─────────────────────────────────────────────────────────────
/**
 * Where the eyes are, and what they look at: a run up the lane with the
 * bob of each stride, the take-off, the slam, and the hang, looking down.
 */
function eyes(p: number, aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const run = seg(p, T.run[0], T.run[1]);
  const jump = seg(p, T.jump[0], T.jump[1]);
  const slam = seg(p, T.slam[0], T.slam[1]);
  const hang = seg(p, T.look[0], T.look[1]);
  // Running: easing in, strides getting longer.
  const u = smooth(run);
  const z = mix(11.5, 2.7, u);
  const stride = Math.sin(u * Math.PI * 2 * 5.5);
  pos.set(stride * 0.025 * (1 - jump), 1.72 + Math.abs(stride) * 0.05 * run * (1 - jump), z);
  look.set(0, 2.35, 0);
  // Take-off: up and in, the rim coming down to meet the eyes.
  if (jump > 0) {
    const j = outCubic(jump);
    pos.y = mix(pos.y, 3.6, j);
    pos.z = mix(z, 0.78, inOut(jump));
    look.y = mix(2.35, 3.0, j);
    look.z = mix(0, -0.1, j);
  }
  // The slam: dropping onto the rim.
  if (slam > 0) {
    pos.y = mix(3.6, 3.36, inOut(slam));
    pos.z = mix(0.78, 0.55, inOut(slam));
    look.y = mix(3.0, 2.55, inOut(slam));
  }
  // The jolt of the slam.
  if (p > T.contact) {
    const t = (p - T.contact) * 45;
    pos.y -= 0.035 * Math.exp(-4 * t) * Math.sin(28 * t);
  }
  // Hanging: a swing that dies away, then the eyes go down to the floor.
  if (p > T.release) {
    const t = (p - T.release) * 40;
    pos.x += 0.05 * Math.exp(-2.4 * t) * Math.sin(5 * t);
    pos.z += 0.04 * Math.exp(-2.4 * t) * Math.sin(5 * t + 1);
  }
  if (hang > 0) {
    const h = inOut(hang);
    // A narrow screen hangs higher, so the whole floor fits.
    const lift = aspect < 1 ? (1 - aspect) * 2.2 : 0;
    pos.y = mix(pos.y, 3.32 + lift, h);
    pos.z = mix(pos.z, 0.5 + lift * 0.35, h);
    look.set(mix(look.x, 0, h), mix(look.y, 0, h), mix(look.z, 3.5, h));
  }
}

/** Where the ball is held, in the camera's own space (further off on a narrow screen, so it doesn't fill it). */
function held(p: number, aspect: number, out: THREE.Vector3) {
  const c = outCubic(seg(p, T.catch[0], T.catch[1]));
  const run = seg(p, T.run[0], T.run[1]);
  const step = Math.sin(smooth(run) * Math.PI * 2 * 5.5 + 0.6);
  out.set(0.02 + step * 0.012, mix(-0.95, -0.31, c) + step * 0.018 * run, -0.74);
  const j = inOut(seg(p, T.jump[0], T.jump[1] - 0.01));
  if (j > 0) out.set(mix(out.x, 0.03, j), mix(out.y, 0.12, j), mix(-0.74, -0.66, j));
  if (aspect < 1) out.multiplyScalar(mix(1.45, 1.15, j));
}

// ── the net ────────────────────────────────────────────────────────────────
const ROWS = 7;
const COLS = 16;
const NET_LEN = 0.47;
const STRAND = 0.011;

/** Rest positions of the net's knots, relative to the rim's centre. */
function knot(i: number, j: number) {
  const f = i / (ROWS - 1);
  const a = ((j + (i % 2) * 0.5) / COLS) * Math.PI * 2;
  const r = RIM_R - 0.085 * Math.pow(f, 0.8);
  return { a, r, y: -NET_LEN * f };
}

/** The strands: each knot ties to the two below it, as a diamond mesh. */
const STRANDS: [number, number, number, number][] = [];
for (let i = 0; i < ROWS - 1; i++) {
  for (let j = 0; j < COLS; j++) {
    if (i % 2 === 0) {
      STRANDS.push([i, j, i + 1, j], [i, j, i + 1, (j - 1 + COLS) % COLS]);
    } else {
      STRANDS.push([i, j, i + 1, j], [i, j, i + 1, (j + 1) % COLS]);
    }
  }
}

function Net({ api }: { api: React.MutableRefObject<((p: number, ballY: number) => void) | null> }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(STRANDS.length * 4 * 3), 3));
    const idx: number[] = [];
    STRANDS.forEach((_, s) => idx.push(s * 4, s * 4 + 1, s * 4 + 2, s * 4 + 2, s * 4 + 1, s * 4 + 3));
    g.setIndex(idx);
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);

  useLayoutEffect(() => {
    const pts = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => new THREE.Vector3()));
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const out = new THREE.Vector3();
    const side = new THREE.Vector3();
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    api.current = (p, ballY) => {
      // The ball stretches the net as it passes: knots near it pushed out.
      const inside = p > T.contact - 0.01 && p < T.exit + 0.012;
      // After it leaves, the net whips: the bottom swings and twists, dying away.
      const tw = p > T.exit ? (p - T.exit) * 42 : 0;
      const whip = tw > 0 ? Math.exp(-2.6 * tw) : 0;
      // And it snaps longer for a moment as the ball pulls through.
      const pull = smooth(seg(p, T.contact, T.exit)) * (1 - smooth(seg(p, T.exit, T.exit + 0.02)));
      for (let i = 0; i < ROWS; i++) {
        const f = i / (ROWS - 1);
        for (let j = 0; j < COLS; j++) {
          const k = knot(i, j);
          let r = k.r;
          let y = k.y * (1 + 0.28 * pull);
          if (inside) {
            const d = (y - ballY) / 0.13;
            r += Math.max(0, BALL_R + 0.012 - r) * Math.exp(-d * d) * 1.25;
          }
          let ang = k.a;
          let dz = 0;
          let dx = 0;
          if (whip > 0) {
            const w = Math.pow(f, 1.5);
            dz = 0.2 * w * whip * Math.sin(9 * tw);
            dx = 0.06 * w * whip * Math.sin(7 * tw + 1.3);
            ang += 0.35 * w * whip * Math.sin(6 * tw + 0.4);
            y += 0.05 * w * whip * Math.cos(9 * tw);
          }
          pts[i][j].set(Math.cos(ang) * r + dx, y, Math.sin(ang) * r + dz);
        }
      }
      STRANDS.forEach(([i0, j0, i1, j1], s) => {
        a.copy(pts[i0][j0]);
        b.copy(pts[i1][j1]);
        tan.subVectors(b, a);
        out.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2).normalize();
        side.crossVectors(tan, out).normalize().multiplyScalar(STRAND / 2);
        pos.setXYZ(s * 4, a.x - side.x, a.y - side.y, a.z - side.z);
        pos.setXYZ(s * 4 + 1, a.x + side.x, a.y + side.y, a.z + side.z);
        pos.setXYZ(s * 4 + 2, b.x - side.x, b.y - side.y, b.z - side.z);
        pos.setXYZ(s * 4 + 3, b.x + side.x, b.y + side.y, b.z + side.z);
      });
      pos.needsUpdate = true;
      geo.computeBoundingSphere();
    };
    api.current(0, 10);
    return () => {
      api.current = null;
    };
  }, [api, geo]);

  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color="#f3efe6" roughness={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ── the hoop ───────────────────────────────────────────────────────────────
/** The board: glass in a dark frame, a cream target square over the rim, on a padded stanchion. */
function Hoop({
  board,
  rim,
  net,
}: {
  board: React.RefObject<THREE.Group | null>;
  rim: React.RefObject<THREE.Group | null>;
  net: React.MutableRefObject<((p: number, ballY: number) => void) | null>;
}) {
  const BW = 1.83;
  const BH = 1.07;
  const BY = 2.9 + BH / 2;
  const bar = (w: number, h: number, x: number, y: number, color = "#f1ece0") => (
    <mesh position={[x, y, 0.018]}>
      <boxGeometry args={[w, h, 0.006]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  );
  return (
    <group>
      <group ref={board} position={[0, BY, BOARD_Z - 0.015]}>
        {/* Glass. */}
        <mesh>
          <boxGeometry args={[BW, BH, 0.025]} />
          <meshStandardMaterial color="#cfe0e4" transparent opacity={0.16} roughness={0.08} metalness={0.2} depthWrite={false} />
        </mesh>
        {/* Frame. */}
        {bar(BW, 0.05, 0, BH / 2 - 0.025)}
        {bar(BW, 0.05, 0, -BH / 2 + 0.025)}
        {bar(0.05, BH, -BW / 2 + 0.025, 0)}
        {bar(0.05, BH, BW / 2 - 0.025, 0)}
        {/* Target square, its bottom edge level with the rim. */}
        {bar(0.59, 0.05, 0, RIM_Y - BY + 0.45)}
        {bar(0.59, 0.05, 0, RIM_Y - BY + 0.025)}
        {bar(0.05, 0.45, -0.295 + 0.025, RIM_Y - BY + 0.225)}
        {bar(0.05, 0.45, 0.295 - 0.025, RIM_Y - BY + 0.225)}
        {/* The rim hangs from the board, and bends about where it's bolted on. */}
        <group ref={rim} position={[0, RIM_Y - BY, 0.03]}>
          <mesh position={[0, -0.02, 0.07]}>
            <boxGeometry args={[0.2, 0.05, 0.14]} />
            <meshStandardMaterial color="#c4461f" roughness={0.45} metalness={0.4} />
          </mesh>
          <group position={[0, 0, -BOARD_Z - 0.03]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[RIM_R, 0.0095, 12, 64]} />
              <meshStandardMaterial color="#d24e24" roughness={0.4} metalness={0.45} />
            </mesh>
            <Net api={net} />
          </group>
        </group>
      </group>
      {/* Stanchion: arm, padded pole, base. */}
      <mesh position={[0, 3.3, -1.4]}>
        <boxGeometry args={[0.14, 0.14, 2.0]} />
        <meshStandardMaterial color="#1c1c1e" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.7, -2.45]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 3.4, 20]} />
        <meshStandardMaterial color="#1c1c1e" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.9, -2.45]}>
        <boxGeometry args={[0.5, 1.8, 0.5]} />
        <meshStandardMaterial color="#163d2d" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.2, -2.7]}>
        <boxGeometry args={[1.3, 0.4, 1.6]} />
        <meshStandardMaterial color="#163d2d" roughness={0.85} />
      </mesh>
    </group>
  );
}

// ── the arena ──────────────────────────────────────────────────────────────
function Arena() {
  const floor = useMemo(() => floorTexture(), []);
  const stands = useMemo(() => standsTexture(), []);
  useEffect(
    () => () => {
      floor.dispose();
      stands.dispose();
    },
    [floor, stands]
  );
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, FLOOR.z0 + FLOOR.size / 2]} receiveShadow>
        <planeGeometry args={[FLOOR.size, FLOOR.size]} />
        <meshStandardMaterial map={floor} roughness={0.42} metalness={0} />
      </mesh>
      {/* Beyond the court: dark floor running out to the stands. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 4]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#17110c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 7, 5]}>
        <cylinderGeometry args={[21, 21, 14, 64, 1, true]} />
        <meshStandardMaterial
          map={stands}
          emissiveMap={stands}
          emissive="#ffffff"
          emissiveIntensity={0.55}
          color="#000000"
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
}

// ── the director ───────────────────────────────────────────────────────────
const ROOM = new THREE.Color("#070605");

function Director({ theme }: { theme: Theme }) {
  const { camera, scene, invalidate, size } = useThree();
  const ball = useRef<THREE.Mesh>(null);
  const board = useRef<THREE.Group>(null);
  const rim = useRef<THREE.Group>(null);
  const net = useRef<((p: number, ballY: number) => void) | null>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const rimLight = useRef<THREE.SpotLight>(null);

  const ballTex = useMemo(() => ballTextures(), []);
  useEffect(
    () => () => {
      ballTex.map.dispose();
      ballTex.bump.dispose();
    },
    [ballTex]
  );

  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const bg = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  useLayoutEffect(() => {
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 2, 8);
  }, [scene, bg]);

  // Lights aim at the lane.
  useLayoutEffect(() => {
    const aimed = [
      [spot.current, [0, 0, 2.6]],
      [rimLight.current, [0, RIM_Y, 0]],
    ] as const;
    const targets: THREE.Object3D[] = [];
    for (const [l, t] of aimed) {
      if (!l) continue;
      l.target.position.set(t[0], t[1], t[2]);
      scene.add(l.target);
      targets.push(l.target);
    }
    return () => targets.forEach((t) => scene.remove(t));
  }, [scene]);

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
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      off: new THREE.Vector3(),
      b: new THREE.Vector3(),
      b0: new THREE.Vector3(),
      v: new THREE.Vector3(),
      rig: new THREE.PerspectiveCamera(),
    }),
    []
  );

  useFrame((_, delta) => {
    const target = dive.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 9));
    if (Math.abs(target - s.p) < 0.0004) s.p = target;
    else invalidate();
    const p = s.p;
    const aspect = size.width / Math.max(1, size.height);
    const spread = aspect >= 1 ? 1.9 : 0.85;
    const LANDS = [
      // Looking back up the floor from the rim, screen left is world +x.
      new THREE.Vector3(spread, 0, 2.5),
      new THREE.Vector3(0, 0, 4.0),
      new THREE.Vector3(-spread, 0, 2.5),
    ];

    // Eyes.
    eyes(p, aspect, s.pos, s.look);
    camera.position.copy(s.pos);
    camera.lookAt(s.look);
    // A narrow screen needs a wider lens to hold the hoop.
    const cam = camera as THREE.PerspectiveCamera;
    const fov = aspect < 1 ? 62 : 50;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // The ball: held, then thrown down through the rim, then out across the floor.
    const B = s.b;
    let spinX = 0.3;
    let spinZ = 0;
    const heldAt = (q: number, out: THREE.Vector3) => {
      eyes(q, aspect, s.rig.position, s.v);
      s.rig.lookAt(s.v);
      s.rig.updateMatrixWorld();
      held(q, aspect, s.off);
      return out.copy(s.off).applyMatrix4(s.rig.matrixWorld);
    };
    if (p < T.slam[0]) {
      heldAt(p, B);
      spinX = 0.3 + seg(p, T.jump[0], T.jump[1]) * -0.6;
    } else if (p < T.exit) {
      // From the hands, over the front of the rim, and straight down through.
      heldAt(T.slam[0], s.b0);
      const u = seg(p, T.slam[0], T.exit);
      const top = new THREE.Vector3(0, RIM_Y + 0.2, 0.06);
      const through = new THREE.Vector3(0, RIM_Y - NET_LEN - 0.05, 0.02);
      if (u < 0.5) B.copy(s.b0).lerp(top, outCubic(u / 0.5));
      else B.copy(top).lerp(through, inQuad((u - 0.5) / 0.5));
      spinX = -0.3 - u * 3.2;
    } else if (p < T.floor) {
      // Falls out of the net to the floor.
      const u = seg(p, T.exit, T.floor);
      B.set(0.02, mix(RIM_Y - NET_LEN - 0.05, BALL_R, inQuad(u)), mix(0.02, 0.35, u));
      spinX = -3.5 - u * 1.5;
    } else {
      // Hops out to each figure: higher first, lower each time.
      const starts = [new THREE.Vector3(0.02, BALL_R, 0.35), ...LANDS.map((l) => l.clone().setY(BALL_R))];
      const times = [T.floor, ...T.lands];
      const peaks = [1.5, 1.05, 0.7];
      let done = true;
      for (let h = 0; h < 3; h++) {
        if (p < times[h + 1]) {
          const u = seg(p, times[h], times[h + 1]);
          B.copy(starts[h]).lerp(starts[h + 1], u);
          B.y = BALL_R + peaks[h] * 4 * u * (1 - u);
          spinX = -5 - h * 2 - u * 2;
          spinZ = (h - 1) * u * 1.5;
          done = false;
          break;
        }
      }
      if (done) {
        // Settles beside the last figure with two small bounces.
        const u = seg(p, T.lands[2], T.lands[2] + 0.06);
        B.copy(starts[3]);
        const b1 = u < 0.6 ? 0.22 * 4 * (u / 0.6) * (1 - u / 0.6) : 0.05 * 4 * ((u - 0.6) / 0.4) * (1 - (u - 0.6) / 0.4);
        B.y = BALL_R + b1;
        B.x += u * 0.25;
        spinX = -11 - u * 1.2;
        spinZ = 1.5;
      }
    }
    if (ball.current) {
      ball.current.position.copy(B);
      ball.current.rotation.set(spinX, 0.6, spinZ);
    }

    // The rim bends under the slam and springs back; the board shudders.
    let bend = 0;
    if (p > T.contact && p <= T.release) bend = 0.3 * smooth(seg(p, T.contact, T.release));
    else if (p > T.release) {
      const t = (p - T.release) * 45;
      bend = 0.3 * Math.exp(-3.2 * t) * Math.cos(11 * t);
    }
    if (rim.current) rim.current.rotation.x = bend;
    if (board.current) {
      const t = p > T.contact ? (p - T.contact) * 45 : 0;
      const sh = t > 0 ? Math.exp(-3 * t) : 0;
      board.current.rotation.x = 0.014 * sh * Math.sin(26 * t);
      board.current.rotation.z = 0.006 * sh * Math.sin(19 * t + 1);
    }
    // The net feels the ball: its height relative to the rim's centre.
    net.current?.(p, B.y - RIM_Y);

    // Impact rings where the ball lands beside each figure.
    LANDS.forEach((l, i) => {
      const r = rings.current[i];
      if (!r) return;
      const k = seg(p, T.lands[i], T.lands[i] + 0.05);
      r.visible = k > 0 && k < 1;
      r.position.set(l.x, 0.004, l.z);
      r.scale.setScalar(0.2 + k * 1.4);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    });

    // The paper gives way to the arena: dark, with light on the lane.
    const dark = smooth(seg(p, T.dark[0], T.dark[1]));
    bg.copy(ground).lerp(ROOM, dark);
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(bg);
      fog.near = mix(1.2, 12, dark);
      fog.far = mix(4.5, 42, dark);
    }
    if (hemi.current) hemi.current.intensity = mix(1.5, 0.32, dark);
    if (key.current) key.current.intensity = mix(1.6, 0.55, dark);
    if (spot.current) spot.current.intensity = 3.0 * dark;
    if (rimLight.current) rimLight.current.intensity = 2.2 * dark;

    // The figures, beside where the ball landed (a row on a narrow screen).
    const wide = size.width >= 760;
    LANDS.forEach((l, i) => {
      const el = dive.labels[i];
      if (!el) return;
      const o = smooth(seg(p, T.lands[i] - 0.004, T.lands[i] + 0.03));
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      if (wide) {
        s.v.set(l.x, 0, l.z + 0.3).project(camera);
        const x = (s.v.x * 0.5 + 0.5) * size.width;
        const y = (-s.v.y * 0.5 + 0.5) * size.height;
        el.style.transform = `translate(${x.toFixed(1)}px, ${(y + 10 + (1 - o) * 10).toFixed(1)}px) translateX(-50%)`;
      } else {
        el.style.transform = `translateY(${((1 - o) * 10).toFixed(1)}px)`;
      }
    });
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#fff6ea", "#2a2018", 1.5]} />
      <directionalLight ref={key} position={[-2, 6, 10]} intensity={1.6} />
      <spotLight
        ref={spot}
        position={[0, 13, 4.5]}
        angle={0.5}
        penumbra={0.75}
        decay={0}
        intensity={0}
        color="#ffe9c9"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <spotLight ref={rimLight} position={[3, 7, 5]} angle={0.28} penumbra={0.9} decay={0} intensity={0} color="#fff1dc" />
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[BALL_R, 48, 32]} />
        <meshStandardMaterial map={ballTex.map} bumpMap={ballTex.bump} bumpScale={0.6} roughness={0.72} />
      </mesh>
      <Hoop board={board} rim={rim} net={net} />
      <Arena />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[i] = m;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.16, 0.2, 48]} />
          <meshBasicMaterial color="#fff4e2" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export default function HoopScene({ theme }: { theme: Theme }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      shadows
      camera={{ fov: 50, near: 0.05, far: 90, position: [0, 1.72, 11.5] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Director theme={theme} />
    </Canvas>
  );
}
