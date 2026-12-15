/**
 * Alternative M's dive: three cuts, directed as a fight scene. Scrolled, not
 * played.
 *
 * Night falls on the paper page and letterbox bars close in. A close-up on
 * the blade, a light running down its edge. Then three strikes, each its own
 * little sequence of shots with hard cuts between them: the camera pushes in
 * while focus lines gather on the line it's about to cut; the swing; one
 * frame inverted, then a flash; the cut in fire, the shake, rock and smoke
 * thrown off it; a cut to a new angle as the card parts; and a figure slams
 * into the frame like a title card. The third strike ends in a fireball that
 * fills the screen, a white-out, and the aftermath: the pieces hanging apart
 * in the night, embers rising, all three figures standing.
 *
 * Everything on screen is a pure function of the scroll position (eased a
 * little), so scrolling back plays it all in reverse and the card closes up.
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
import { dive, GROUND, type Theme } from "../../g/store";
import { cardBack, cardFace } from "../../g/three/textures";
import { CUTS, pieceGeometry, pieces, rng, segment, T, type V2 } from "./cuts";
import { BLADE, BLADE_START, glintTexture, makeKatana, TIP } from "./katana";
import {
  arcMaterial,
  blastMaterial,
  dotTexture,
  linesMaterial,
  ringMaterial,
  rockGeometry,
  skyMaterial,
  ribbonGeometry,
  smokeTexture,
  streakMaterial,
  toonRamp,
} from "./fx";

// ── timing ─────────────────────────────────────────────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inCubic = (t: number) => t * t * t;
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DEG = Math.PI / 180;

/** Night falls, and the bars close in. */
const NIGHT: [number, number] = [0, 0.06];
const BARS: [number, number] = [0.02, 0.07];
/** The close-up on the blade. */
const BLADE_SHOT: [number, number] = [0.065, 0.15];
/** When each strike's sequence begins. */
const B = [0.15, 0.37, 0.59];
/** Within a strike (offsets from its B): */
const S = {
  ready: [0, 0.038],
  swing: [0.038, 0.06],
  exit: [0.06, 0.075],
  invert: [0.06, 0.067],
  flash: [0.067, 0.082],
  /** The hard cut to the next angle, under the flash. */
  cut: 0.067,
  shake: [0.06, 0.12],
  burn: [0.075, 0.19],
  /** The streak along the cut: laid down with the swing, burning away after. */
  streak: [0.05, 0.062],
  streakBurn: [0.09, 0.2],
  burst: [0.06, 0.17],
  smoke: [0.062, 0.21],
  ring: [0.06, 0.1],
  open: [0.075, 0.15],
  title: [0.105, 0.13],
} as const;
/** The last strike's fireball, the white-out, and the aftermath. */
const BLAST: [number, number] = [0.735, 0.79];
const AFTER = 0.8;

/** The swing: the hands are this far in front of the card. */
const REACH = 2.4;
const THETA0 = 12 * DEG;
const THETA1 = 168 * DEG;
/** How far each side of a cut moves: across it, and along it. */
const GAP = 0.36;
const SLIP = 0.13;
/** Which side of each cut the hands are on (relative to the cut's n). */
const HANDS = [1, 1, -1];
/** How steeply the swing crosses the card. */
const PITCH = 38 * DEG;

function frame(k: number) {
  const c = CUTS[k];
  const [a, b] = segment(c);
  const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
  const u = new THREE.Vector3(-c.d[0], -c.d[1], 0);
  const n = new THREE.Vector3(c.n[0], c.n[1], 0).multiplyScalar(HANDS[k]);
  const w = n.multiplyScalar(Math.cos(PITCH)).add(new THREE.Vector3(0, 0, Math.sin(PITCH)));
  const pivot = mid.clone().addScaledVector(w, REACH);
  return { mid, u, w, pivot, seg: [a, b] as [V2, V2] };
}
const FRAMES = CUTS.map((_, k) => frame(k));

/** The sword's orientation at swing angle theta: blade along +X, edge leading. */
function swing(out: THREE.Quaternion, k: number, theta: number) {
  const { u, w } = FRAMES[k];
  const X = new THREE.Vector3().copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(w, -Math.sin(theta));
  const Y = new THREE.Vector3().copy(u).multiplyScalar(Math.sin(theta)).addScaledVector(w, Math.cos(theta));
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}

/** The arc's ribbon: radius from the hands out past the tip, swept through the swing. */
function arcGeometry(k: number) {
  const { u, w, pivot } = FRAMES[k];
  const R0 = 0.55;
  const R1 = TIP + 1.1;
  const NA = 120;
  const NR = 8;
  const pos: number[] = [];
  const ang: number[] = [];
  const rad: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const th = THETA0 + ((THETA1 + 30 * DEG - THETA0) * i) / NA;
    for (let j = 0; j <= NR; j++) {
      const r = R0 + ((R1 - R0) * j) / NR;
      const p = pivot
        .clone()
        .addScaledVector(u, r * Math.cos(th))
        .addScaledVector(w, -r * Math.sin(th));
      pos.push(p.x, p.y, p.z);
      ang.push(th);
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

/** A soft bar of light, for the seam a cut leaves before it opens. */
function seamTexture() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(255,160,80,0)");
  g.addColorStop(0.4, "rgba(255,170,90,0.45)");
  g.addColorStop(0.5, "rgba(255,250,235,1)");
  g.addColorStop(0.6, "rgba(255,170,90,0.45)");
  g.addColorStop(1, "rgba(255,160,80,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 64);
  return new THREE.CanvasTexture(c);
}

// ── debris, smoke, embers: precomputed, then placed by scroll ──────────────
const DEBRIS = 34;
const PUFFS = 9;
const EMBERS = 520;
const ROCKS = 18;

interface Shard {
  k: number;
  o: THREE.Vector3;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  size: THREE.Vector3;
  life: number;
}
function shards(): Shard[] {
  const r = rng(53);
  const out: Shard[] = [];
  CUTS.forEach((c, k) => {
    const [a, b] = segment(c);
    for (let i = 0; i < DEBRIS; i++) {
      const t = 0.05 + r() * 0.9;
      const o = new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.02);
      const s = r() < 0.5 ? -1 : 1;
      const sp = 1.4 + r() * 3.6;
      const v = new THREE.Vector3(
        c.n[0] * s * sp + c.d[0] * (r() - 0.5) * 3,
        c.n[1] * s * sp + c.d[1] * (r() - 0.5) * 3 + 0.6,
        (r() - 0.25) * 3.4
      );
      const base = 0.035 + Math.pow(r(), 2.2) * 0.16;
      out.push({
        k,
        o,
        v,
        spin: new THREE.Vector3(r() * 9 - 4.5, r() * 9 - 4.5, r() * 9 - 4.5),
        size: new THREE.Vector3(base * (0.7 + r() * 0.6), base * (0.6 + r() * 0.5), base * (0.7 + r() * 0.6)),
        life: 0.6 + r() * 0.4,
      });
    }
  });
  return out;
}

interface Puff {
  k: number;
  o: THREE.Vector3;
  v: THREE.Vector3;
  size: number;
  rot: number;
  delay: number;
}
function puffs(): Puff[] {
  const r = rng(91);
  const out: Puff[] = [];
  CUTS.forEach((c, k) => {
    const [a, b] = segment(c);
    for (let i = 0; i < PUFFS; i++) {
      const t = (i + 0.5) / PUFFS + (r() - 0.5) * 0.08;
      const o = new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -0.25 - r() * 0.5);
      const s = i % 2 ? 1 : -1;
      out.push({
        k,
        o,
        v: new THREE.Vector3(c.n[0] * s * (0.9 + r() * 1.2), c.n[1] * s * (0.9 + r() * 1.2) + 0.25, -0.2 - r() * 0.4),
        size: 0.55 + r() * 0.75,
        rot: r() * Math.PI * 2,
        delay: r() * 0.12,
      });
    }
  });
  return out;
}

// ── the scene ──────────────────────────────────────────────────────────────
interface Overlays {
  top: HTMLElement | null;
  bot: HTMLElement | null;
  invert: HTMLElement | null;
  flash: HTMLElement | null;
}

function Director({ theme, ovl, phone }: { theme: Theme; ovl: Overlays; phone: boolean }) {
  const { camera, scene, invalidate, size, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const card = useRef<THREE.Group>(null);
  const pieceRefs = useRef<(THREE.Group | null)[]>([]);
  const glint = useRef<THREE.Sprite>(null);
  const fireLight = useRef<THREE.PointLight>(null);
  const ca = useRef<ChromaticAberrationEffect>(null);

  // The card.
  const parts = useMemo(() => pieces(), []);
  const geos = useMemo(() => parts.map(pieceGeometry), [parts]);
  const faceTex = useMemo(() => cardFace(`${import.meta.env.BASE_URL}about/portrait.jpg`), []);
  const backTex = useMemo(() => cardBack(), []);
  const mats = useMemo(() => {
    // Printed stock, kept under the bloom threshold: only fire glows here.
    const face = new THREE.MeshStandardMaterial({ map: faceTex, color: "#d9d3c8", roughness: 0.95, envMapIntensity: 0.12 });
    const back = new THREE.MeshStandardMaterial({ map: backTex, color: "#d9d3c8", roughness: 0.95, envMapIntensity: 0.12 });
    const edge = new THREE.MeshStandardMaterial({ color: "#bdb6aa", roughness: 1, envMapIntensity: 0.12 });
    return [face, back, edge];
  }, [faceTex, backTex]);
  // Ink outlines round every piece: a black copy, a touch larger, just behind
  // the face (only its face group draws, so it never covers the back).
  const outlineMats = useMemo(() => {
    const ink = new THREE.MeshBasicMaterial({ color: "#07060a" });
    const none = new THREE.MeshBasicMaterial({ visible: false });
    return [ink, none, none];
  }, []);

  // The sword.
  const katana = useMemo(() => makeKatana(), []);
  const ghostMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.2, 1.6, 0.9),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );
  const ghosts = useMemo(
    () =>
      Array.from({ length: 12 }, () => {
        const g = new THREE.Group();
        for (const geo of katana.bladeGeo) g.add(new THREE.Mesh(geo, ghostMat));
        g.visible = false;
        return g;
      }),
    [katana, ghostMat]
  );
  const glintTex = useMemo(() => glintTexture(), []);

  // Fire, light and smoke.
  const arcs = useMemo(
    () =>
      CUTS.map((_, k) => {
        const mesh = new THREE.Mesh(arcGeometry(k), arcMaterial());
        mesh.visible = false;
        mesh.renderOrder = 5;
        return mesh;
      }),
    []
  );
  const seamTex = useMemo(() => seamTexture(), []);
  const seams = useMemo(
    () =>
      CUTS.map((_, k) => {
        const [a, b] = FRAMES[k].seg;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const m = new THREE.MeshBasicMaterial({
          map: seamTex,
          color: new THREE.Color(3, 1.6, 0.7),
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len * 1.08, 0.2), m);
        mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, T / 2 + 0.006);
        mesh.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
        mesh.visible = false;
        return mesh;
      }),
    [seamTex]
  );
  const rings = useMemo(
    () =>
      CUTS.map((_, k) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMaterial());
        mesh.position.copy(FRAMES[k].mid).setZ(0.05);
        mesh.visible = false;
        mesh.renderOrder = 4;
        return mesh;
      }),
    []
  );
  const streaks = useMemo(
    () =>
      CUTS.map((c, k) => {
        const mesh = new THREE.Mesh(ribbonGeometry(11, 0.62), streakMaterial());
        const { mid } = FRAMES[k];
        mesh.position.set(mid.x, mid.y, 0.04);
        // Along the cut, in the direction the blade travels.
        mesh.rotation.z = Math.atan2(c.d[1], c.d[0]);
        mesh.visible = false;
        mesh.renderOrder = 6;
        return mesh;
      }),
    []
  );
  const blast = useMemo(() => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), blastMaterial());
    m.visible = false;
    m.renderOrder = 8;
    return m;
  }, []);

  const smokeTex = useMemo(() => smokeTexture(), []);
  const puffList = useMemo(() => puffs(), []);
  const puffSprites = useMemo(
    () =>
      puffList.map((pf) => {
        const s = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, rotation: pf.rot, opacity: 0 })
        );
        s.visible = false;
        s.renderOrder = 3;
        return s;
      }),
    [puffList, smokeTex]
  );

  // Rocks: some hanging in the night, and the debris every impact throws.
  const ramp = useMemo(() => toonRamp(), []);
  const rockGeo = useMemo(() => rockGeometry(11), []);
  const shardGeo = useMemo(() => rockGeometry(29), []);
  const rockMat = useMemo(() => new THREE.MeshToonMaterial({ color: "#4b4866", gradientMap: ramp }), [ramp]);
  const inkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#050408", side: THREE.BackSide }), []);
  const shardList = useMemo(() => shards(), []);
  const rockList = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: ROCKS }, () => {
      const a = r() * Math.PI * 2;
      const rad = 5.5 + r() * 7;
      return {
        p: new THREE.Vector3(Math.cos(a) * rad, (r() - 0.45) * 7, -2 - r() * 9 + Math.sin(a) * 2),
        s: 0.25 + Math.pow(r(), 1.6) * 0.9,
        spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5),
        bob: r() * 6,
      };
    });
  }, []);
  const rocksMesh = useMemo(() => new THREE.InstancedMesh(rockGeo, rockMat, ROCKS), [rockGeo, rockMat]);
  const rocksInk = useMemo(() => new THREE.InstancedMesh(rockGeo, inkMat, ROCKS), [rockGeo, inkMat]);
  const shardMesh = useMemo(() => new THREE.InstancedMesh(shardGeo, rockMat, shardList.length), [shardGeo, rockMat, shardList]);
  const shardInk = useMemo(() => new THREE.InstancedMesh(shardGeo, inkMat, shardList.length), [shardGeo, inkMat, shardList]);

  // Embers rising through it all.
  const dotTex = useMemo(() => dotTexture(), []);
  const ember = useMemo(() => {
    const r = rng(5);
    const base = new Float32Array(EMBERS * 3);
    const speed = new Float32Array(EMBERS);
    const col = new Float32Array(EMBERS * 3);
    for (let i = 0; i < EMBERS; i++) {
      base[i * 3] = (r() - 0.5) * 22;
      base[i * 3 + 1] = (r() - 0.5) * 14;
      base[i * 3 + 2] = -8 + r() * 12;
      speed[i] = 0.4 + r() * 1.4;
      const hot = r();
      col[i * 3] = 2.2 + hot;
      col[i * 3 + 1] = 0.5 + hot * 1.2;
      col[i * 3 + 2] = 0.1 + hot * 0.25;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(EMBERS * 3), 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return { g, base, speed };
  }, []);

  // The sky, and the focus lines held in front of the lens.
  const sky = useMemo(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), skyMaterial(new THREE.Color(GROUND[theme])));
    m.renderOrder = -10;
    m.frustumCulled = false;
    return m;
  }, [theme]);
  const lines = useMemo(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), linesMaterial());
    m.renderOrder = 20;
    m.frustumCulled = false;
    return m;
  }, []);

  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      outlineMats.forEach((m) => m.dispose());
      faceTex.dispose();
      backTex.dispose();
      katana.dispose();
      ghostMat.dispose();
      glintTex.dispose();
      for (const m of [...arcs, ...seams, ...rings, ...streaks, blast, sky, lines]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      seamTex.dispose();
      smokeTex.dispose();
      puffSprites.forEach((s) => s.material.dispose());
      ramp.dispose();
      rockGeo.dispose();
      shardGeo.dispose();
      rockMat.dispose();
      inkMat.dispose();
      for (const m of [rocksMesh, rocksInk, shardMesh, shardInk]) m.dispose();
      dotTex.dispose();
      ember.g.dispose();
    },
    [geos, mats, outlineMats, faceTex, backTex, katana, ghostMat, glintTex, arcs, seams, rings, streaks, blast, sky, lines, seamTex, smokeTex, puffSprites, ramp, rockGeo, shardGeo, rockMat, inkMat, rocksMesh, rocksInk, shardMesh, shardInk, dotTex, ember]
  );

  // Reflections for the steel: a soft studio, prefiltered once.
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.8;
    pm.dispose();
    scene.background = null;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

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
      q2: new THREE.Quaternion(),
      e: new THREE.Euler(),
      v: new THREE.Vector3(),
      v2: new THREE.Vector3(),
      axis: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      m2: new THREE.Matrix4(),
      one: new THREE.Vector3(1, 1, 1),
      sc: new THREE.Vector3(),
      ca: new THREE.Vector2(),
    }),
    []
  );

  useFrame((_, delta) => {
    const cg = card.current;
    if (!cg) return;
    const target = dive.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 9));
    if (Math.abs(target - s.p) < 0.0004) s.p = target;
    else invalidate();
    const p = s.p;
    const tick = p * 60; // the "clock" the fire and smoke animate on

    const W = size.width;
    const H = size.height;
    const aspect = W / H;
    const narrow = aspect < 0.8;

    // ── where we are in the sequence ──
    const strikeOf = (k: number, o: readonly [number, number] | number[]) => seg(p, B[k] + o[0], B[k] + o[1]);
    // How hard the most recent impact still rings: 1 at the hit, decaying.
    let impact = 0;
    B.forEach((b) => {
      if (p >= b + S.shake[0]) impact = Math.max(impact, 1 - seg(p, b + S.shake[0], b + S.shake[1]));
    });
    const blastT = seg(p, BLAST[0], BLAST[1]);
    const blasting = p >= BLAST[0] && p < AFTER + 0.01;
    if (blasting) impact = Math.max(impact, 0.55 + 0.45 * blastT);
    const night = smooth(seg(p, NIGHT[0], NIGHT[1]));
    const free = smooth(seg(p, AFTER, 1));
    const blown = outCubic(seg(p, BLAST[0] + 0.02, AFTER + 0.06));

    // ── the sky, the light ──
    const skyU = (sky.material as THREE.ShaderMaterial).uniforms;
    skyU.uNight.value = night;
    skyU.uHeat.value = Math.min(1, impact * 1.2 + blastT * 0.8);
    if (fireLight.current) fireLight.current.intensity = 8 * impact + 14 * (blasting ? blastT : 0);

    // ── the card ──
    const open = B.map((b) => outCubic(seg(p, b + S.open[0], b + S.open[1])));
    cg.rotation.set(0.03 * Math.sin(p * 5), 0.08 * Math.sin(p * 4) + free * 0.3, 0);
    parts.forEach((pc, i) => {
      const g = pieceRefs.current[i];
      if (!g) return;
      let ox = 0;
      let oy = 0;
      let oz = 0;
      s.q.identity();
      CUTS.forEach((c, k) => {
        const o = open[k] * pc.signs[k];
        ox += o * (c.n[0] * GAP + c.d[0] * SLIP);
        oy += o * (c.n[1] * GAP + c.d[1] * SLIP);
        oz += o * 0.07;
        s.axis.set(c.d[0], c.d[1], 0);
        s.q2.setFromAxisAngle(s.axis, -o * 0.12);
        s.q.multiply(s.q2);
      });
      s.v2.set(pc.centroid[0], pc.centroid[1], 0).applyQuaternion(s.q);
      // The blast throws them apart; after, they drift and turn.
      const out = blown * 0.55 + free * 0.35;
      ox += out * pc.centroid[0] * 1.1;
      oy += out * pc.centroid[1] * 0.45;
      oz += out * pc.spin[2] * 1.4;
      s.axis.set(pc.spin[0], pc.spin[1], pc.spin[2]);
      s.q2.setFromAxisAngle(s.axis, (blown * 0.6 + free * 0.5) * pc.spinAmount);
      s.q.multiply(s.q2);
      g.position.set(s.v2.x + ox, s.v2.y + oy, s.v2.z + oz);
      g.quaternion.copy(s.q);
    });

    // ── the sword ──
    let opacity = 0;
    ghosts.forEach((g) => (g.visible = false));
    const gl2 = glint.current;
    if (gl2) gl2.visible = false;
    const kw = B.findIndex((b) => p >= b + S.ready[0] && p <= b + S.exit[1]);
    if (p >= BLADE_SHOT[0] && p < BLADE_SHOT[1]) {
      // The close-up: the blade slides in level, a light runs down its edge.
      const t = seg(p, BLADE_SHOT[0], BLADE_SHOT[1]);
      const slide = outCubic(seg(t, 0, 0.55));
      katana.group.position.set(-7.4 + slide * 1.6, 1.3, 2.2);
      s.e.set(0.35, 0.5, 0.18);
      katana.group.quaternion.setFromEuler(s.e);
      opacity = smooth(seg(t, 0, 0.12)) * (1 - smooth(seg(t, 0.94, 1)));
      if (gl2) {
        const gt = seg(t, 0.4, 0.92);
        const along = inOut(gt);
        gl2.position.set(BLADE_START + along * BLADE, 0.13 * along * along + (0.158 - 0.04 * along) / 2 - 0.012, 0.03);
        (gl2.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * gt);
        gl2.scale.setScalar(0.9);
        gl2.visible = gt > 0 && gt < 1;
      }
    } else if (kw >= 0) {
      const b = B[kw];
      const fr = FRAMES[kw];
      const ready = strikeOf(kw, S.ready);
      const strike = strikeOf(kw, S.swing);
      const exit = strikeOf(kw, S.exit);
      let theta: number;
      s.pos.copy(fr.pivot);
      if (strike <= 0) {
        // Drawn back, trembling a hair as it waits.
        const e = outCubic(ready);
        theta = THETA0 + (1 - e) * 16 * DEG - e * 6 * DEG;
        s.pos.addScaledVector(fr.u, (1 - e) * 1.4).addScaledVector(fr.w, (1 - e) * 0.6);
        opacity = smooth(seg(ready, 0, 0.4));
      } else if (exit <= 0) {
        theta = THETA0 + (THETA1 - THETA0) * inCubic(strike) * 0.35 + (THETA1 - THETA0) * 0.65 * outCubic(strike);
        opacity = 1;
      } else {
        theta = THETA1 + exit * 22 * DEG;
        s.pos.addScaledVector(fr.u, -exit * 0.9);
        opacity = p < b + S.cut ? 1 : 0;
      }
      katana.group.position.copy(s.pos);
      swing(katana.group.quaternion, kw, theta);
      if (strike > 0 && strike < 1) {
        const k = Math.sin(Math.PI * strike);
        ghosts.forEach((g, i) => {
          g.visible = true;
          g.position.copy(s.pos);
          swing(g.quaternion, kw, theta - (i + 1) * 3.2 * DEG);
        });
        ghostMat.opacity = 0.09 * k;
      }
      if (gl2) {
        const gt = seg(ready, 0.45, 1);
        const along = inOut(gt);
        gl2.position.set(BLADE_START + along * BLADE, 0.13 * along * along + (0.158 - 0.04 * along) / 2 - 0.012, 0.03);
        (gl2.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * gt) * (strike > 0 ? 0 : 1);
        gl2.scale.setScalar(0.6);
        gl2.visible = gt > 0 && gt < 1 && strike <= 0;
      }
    }
    katana.setOpacity(opacity);

    // ── the fire ──
    arcs.forEach((m, k) => {
      const b = B[k];
      const strike = strikeOf(k, S.swing);
      const burn = strikeOf(k, S.burn);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      if (strike <= 0 || burn >= 1) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const head = THETA0 + (THETA1 - THETA0) * Math.min(1, strike * 1.05);
      const tail = Math.max(THETA0, head - 120 * DEG);
      u.uHead.value = head + seg(p, b + S.swing[1], b + S.burn[1]) * 25 * DEG;
      u.uTail.value = Math.min(tail + burn * 60 * DEG, head);
      u.uFade.value = 1 - smooth(burn);
      u.uTime.value = tick + k * 7;
    });
    seams.forEach((m, k) => {
      const b = B[k];
      const lit = seg(p, b + S.swing[0] + 0.012, b + S.swing[1]) * (1 - seg(p, b + S.open[0] + 0.01, b + S.open[1]));
      (m.material as THREE.MeshBasicMaterial).opacity = lit;
      m.visible = lit > 0.01;
    });
    streaks.forEach((m, k) => {
      const b = B[k];
      const lay = strikeOf(k, S.streak);
      const burn = strikeOf(k, S.streakBurn);
      const on = p >= b + S.streak[0] && burn < 1 && !(blasting && blastT > 0.5);
      m.visible = on;
      if (!on) return;
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uHead.value = Math.min(1, outCubic(lay) * 1.05);
      u.uFade.value = 1 - smooth(burn);
      u.uTime.value = tick * 1.3 + k * 5;
    });
    rings.forEach((m, k) => {
      const t = strikeOf(k, S.ring);
      const on = p >= B[k] + S.ring[0] && t < 1;
      m.visible = on;
      if (!on) return;
      m.scale.setScalar(0.4 + 9 * outCubic(t));
      m.quaternion.copy(cam.quaternion);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uFade.value = 1 - t;
      u.uTime.value = tick;
    });
    blast.visible = p >= BLAST[0] && p < AFTER && blastT > 0;
    if (blast.visible) {
      blast.position.set(0, -0.3, 0.6);
      blast.scale.setScalar(0.25 + 4.1 * outCubic(blastT));
      const u = (blast.material as THREE.ShaderMaterial).uniforms;
      u.uTime.value = tick;
      u.uFade.value = 1;
    }

    // ── smoke ──
    puffSprites.forEach((sp, i) => {
      const pf = puffList[i];
      const b = B[pf.k];
      const t = seg(p, b + S.smoke[0] + pf.delay * (S.smoke[1] - S.smoke[0]), b + S.smoke[1]);
      const on = p >= b + S.smoke[0] && t < 1 && !(blasting && blastT > 0.4);
      sp.visible = on && t > 0;
      if (!sp.visible) return;
      const e = outCubic(t);
      sp.position.copy(pf.o).addScaledVector(pf.v, e * 1.6);
      sp.scale.setScalar(pf.size * (0.3 + 1.35 * e));
      sp.material.opacity = 0.92 * smooth(seg(t, 0, 0.12)) * (1 - smooth(seg(t, 0.4, 1)));
      sp.material.color.setRGB(1, 0.75 + 0.25 * t, 0.62 + 0.38 * t);
    });

    // ── rocks ──
    rockList.forEach((rk, i) => {
      s.e.set(rk.spin.x * tick * 0.15, rk.spin.y * tick * 0.15, rk.spin.z * tick * 0.15);
      s.q.setFromEuler(s.e);
      s.pos.copy(rk.p);
      s.pos.y += Math.sin(rk.bob + p * 6) * 0.25;
      // The blast pushes them back.
      s.pos.multiplyScalar(1 + blown * 0.25);
      s.sc.setScalar(rk.s * night);
      s.m.compose(s.pos, s.q, s.sc);
      rocksMesh.setMatrixAt(i, s.m);
      s.sc.multiplyScalar(1.09);
      s.m2.compose(s.pos, s.q, s.sc);
      rocksInk.setMatrixAt(i, s.m2);
    });
    rocksMesh.instanceMatrix.needsUpdate = true;
    rocksInk.instanceMatrix.needsUpdate = true;
    shardList.forEach((sh, i) => {
      const b = B[sh.k];
      const t = seg(p, b + S.burst[0], b + S.burst[0] + (S.burst[1] - S.burst[0]) * sh.life);
      const on = p >= b + S.burst[0] && t < 1;
      if (!on) {
        s.sc.setScalar(0);
      } else {
        const e = outCubic(t);
        s.pos.copy(sh.o).addScaledVector(sh.v, e * 1.15);
        s.pos.y -= 1.2 * t * t;
        s.e.set(sh.spin.x * t, sh.spin.y * t, sh.spin.z * t);
        s.q.setFromEuler(s.e);
        s.sc.copy(sh.size).multiplyScalar(1 - smooth(seg(t, 0.75, 1)));
      }
      s.m.compose(s.pos, s.q, s.sc);
      shardMesh.setMatrixAt(i, s.m);
      s.sc.multiplyScalar(1.22);
      s.m2.compose(s.pos, s.q, s.sc);
      shardInk.setMatrixAt(i, s.m2);
    });
    shardMesh.instanceMatrix.needsUpdate = true;
    shardInk.instanceMatrix.needsUpdate = true;

    // ── embers ──
    const ep = ember.g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < EMBERS; i++) {
      const y0 = ember.base[i * 3 + 1];
      const rise = ((y0 + 7 + p * 22 * ember.speed[i] + blown * 6 * ember.speed[i]) % 14) - 7;
      ep.setXYZ(
        i,
        ember.base[i * 3] + Math.sin(i + p * 9) * 0.25,
        rise,
        ember.base[i * 3 + 2] + blown * (ember.base[i * 3 + 2] > -2 ? 2 : 0)
      );
    }
    ep.needsUpdate = true;

    // ── the camera: shots, with hard cuts between them ──
    const fit = 4.5 / (2 * Math.tan(20 * DEG) * aspect);
    const d = Math.max(8.6, fit);
    let roll = 0;
    let fov = 40;
    const lookY = narrow ? -0.9 : 0;
    const P = s.pos;
    const L = s.look;
    if (p < BLADE_SHOT[0]) {
      const t = seg(p, 0, BLADE_SHOT[0]);
      P.set(d * (0.18 - 0.08 * t), 0.4, d * (1.05 - 0.1 * t));
      L.set(0, lookY * 0.6, 0);
    } else if (p < BLADE_SHOT[1]) {
      // Close on the blade, rolled: a dutch angle.
      const t = seg(p, BLADE_SHOT[0], BLADE_SHOT[1]);
      katana.group.updateMatrixWorld();
      s.a.set(BLADE_START + BLADE * (0.35 + 0.25 * t), 0.06, 0);
      katana.group.localToWorld(s.a);
      L.copy(s.a);
      P.set(s.a.x - 0.9 + 0.35 * t, s.a.y + 0.35, s.a.z + (narrow ? 3.4 : 2.5));
      roll = 0.3;
      fov = 34;
    } else if (p < AFTER) {
      const k = p < B[1] ? 0 : p < B[2] ? 1 : 2;
      const b = B[k];
      const mid = FRAMES[k].mid;
      if (blasting) {
        // Square on, pushing into the fireball.
        const t = seg(p, BLAST[0], AFTER);
        P.set(0, 0.15, d * (0.9 - 0.35 * inCubic(t)));
        L.set(0, -0.2 + lookY * 0.3, 0);
      } else if (p < b + S.cut) {
        // Before the strike: pushing in on the line it's about to cut.
        const t = inCubic(seg(p, b, b + S.cut));
        if (k === 0) {
          P.set(d * (0.32 - 0.1 * t), 0.3 - 0.15 * t, d * (0.95 - 0.25 * t));
          L.set(mid.x * 0.5, mid.y * 0.5 + lookY * 0.4, 0);
          roll = 0.04 + 0.08 * t;
        } else if (k === 1) {
          P.set(-d * (0.42 - 0.12 * t), -d * (0.5 - 0.12 * t), d * (0.78 - 0.18 * t));
          L.set(mid.x * 0.4, mid.y * 0.4 + 0.3, 0);
          roll = -0.24;
        } else {
          const z = narrow ? 5.2 : 3.4;
          P.set(mid.x + 1.25 - 0.45 * t, mid.y + 0.55 - 0.25 * t, z - 0.9 * t);
          L.set(mid.x, mid.y, 0);
          roll = 0.16;
          fov = 36;
        }
      } else {
        // After the strike: a new angle, drifting.
        const next = k < 2 ? B[k + 1] : BLAST[0];
        const t = seg(p, b + S.cut, next);
        if (k === 0) {
          P.set(d * (0.8 - 0.12 * t), -0.75 + 0.2 * t, d * (0.55 + 0.05 * t));
          L.set(0, -0.15 + lookY * 0.4, 0);
          roll = 0.09;
        } else if (k === 1) {
          P.set(0.6 - 0.4 * t, d * (0.78 - 0.06 * t), d * (0.5 + 0.06 * t));
          L.set(0, -0.3 + lookY * 0.3, 0);
          roll = -0.12;
        } else {
          P.set(-d * (0.64 - 0.1 * t), 0.5, d * (0.8 + 0.06 * t));
          L.set(0, -0.1 + lookY * 0.4, 0);
          roll = -0.06;
        }
      }
    } else {
      // The aftermath: wide, slow.
      const t = seg(p, AFTER, 1);
      P.set(d * (0.16 - 0.26 * t), 0.75, d * (1.3 + 0.14 * t));
      L.set(0, 0.42 + lookY, 0);
    }
    // Shake: deterministic in the scroll position.
    const shake = impact * (blasting ? 0.32 : 0.2);
    const n1 = Math.sin(p * 2711.3) * Math.sin(p * 1307.7);
    const n2 = Math.sin(p * 1999.1 + 1.3) * Math.cos(p * 2551.9);
    cam.position.copy(P);
    cam.lookAt(L);
    cam.translateX(n1 * shake);
    cam.translateY(n2 * shake);
    cam.rotateZ(roll + n1 * shake * 0.12);
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    sky.position.copy(cam.position);

    // ── focus lines ──
    const lu = (lines.material as THREE.ShaderMaterial).uniforms;
    let amt = 0;
    let focus: THREE.Vector3 | null = null;
    if (p >= BLADE_SHOT[0] && p < BLADE_SHOT[1]) amt = 0.28 * smooth(seg(p, BLADE_SHOT[0] + 0.03, BLADE_SHOT[1] - 0.02));
    B.forEach((b, k) => {
      if (p >= b && p < b + S.cut) {
        amt = 0.25 + 0.75 * inCubic(seg(p, b, b + S.swing[1]));
        focus = FRAMES[k].mid;
      }
    });
    if (blasting) amt = 0.9 * (1 - seg(p, BLAST[1] - 0.01, AFTER));
    lines.visible = amt > 0.01;
    if (lines.visible) {
      const hgt = 2 * 0.5 * Math.tan((cam.fov * DEG) / 2);
      lines.position.copy(cam.position);
      lines.quaternion.copy(cam.quaternion);
      lines.translateZ(-0.5);
      lines.scale.set(hgt * aspect, hgt, 1);
      lu.uAmt.value = amt;
      lu.uSeed.value = Math.floor(p * 520);
      lu.uAspect.value = aspect;
      lu.uInner.value = blasting ? 0.05 : 0.2;
      if (focus) {
        cg.updateMatrixWorld();
        s.v.copy(focus);
        cg.localToWorld(s.v);
        s.v.project(cam);
        lu.uFocus.value.set(clamp01(s.v.x * 0.5 + 0.5), clamp01(s.v.y * 0.5 + 0.5));
      } else {
        lu.uFocus.value.set(0.5, 0.5);
      }
    }

    // ── post: the aberration pulses on every hit ──
    if (ca.current) {
      const o = 0.0007 + impact * 0.011;
      ca.current.offset.set(o, o * 0.6);
    }

    // ── overlays: letterbox, impact frame, flash ──
    const bars = smooth(seg(p, BARS[0], BARS[1])) * (1 - smooth(seg(p, 0.95, 1)));
    const barH = (narrow ? H * 0.1 : Math.max(H * 0.06, (H - W / 2.39) / 2)) * bars;
    if (ovl.top) ovl.top.style.height = `${barH.toFixed(1)}px`;
    if (ovl.bot) ovl.bot.style.height = `${barH.toFixed(1)}px`;
    let inv = 0;
    let flash = 0;
    B.forEach((b) => {
      if (p >= b + S.invert[0] && p < b + S.invert[1]) inv = 1;
      if (p >= b + S.flash[0] && p < b + S.flash[1]) flash = Math.max(flash, 0.92 * (1 - seg(p, b + S.flash[0], b + S.flash[1])));
    });
    if (p >= BLAST[0] && p < BLAST[0] + 0.008) inv = 1;
    // The white-out: up as the fireball fills the frame, down into the aftermath.
    const white = seg(p, BLAST[1] - 0.012, BLAST[1]) * (1 - seg(p, AFTER, AFTER + 0.035));
    if (ovl.invert) ovl.invert.style.opacity = String(inv);
    if (ovl.flash) {
      const f = Math.max(flash, white);
      ovl.flash.style.opacity = f.toFixed(3);
      ovl.flash.style.background = white > flash ? "#fffaf0" : "#ffe9a8";
    }

    // ── the figures: slammed in like title cards ──
    const wide = W >= 760;
    const hide = blasting ? smooth(seg(p, BLAST[0] + 0.004, BLAST[0] + 0.02)) : 0;
    const back = smooth(seg(p, AFTER + 0.02, AFTER + 0.06));
    const SPOTS: [number, number, number][] = [
      [0.775, 0.34, -3],
      [0.225, 0.5, 2.5],
      [0.765, 0.665, -2],
    ];
    CUTS.forEach((_, k) => {
      const el = dive.labels[k];
      if (!el) return;
      const b = B[k];
      const q = seg(p, b + S.title[0], b + S.title[1]);
      const landed = seg(p, b + S.title[0] + 0.012, b + S.title[1] + 0.012);
      let o = smooth(seg(q, 0, 0.25));
      if (p >= AFTER) o = back;
      else o *= 1 - hide;
      const scale = p >= AFTER ? 1 : 1 + 1.3 * (1 - outCubic(q));
      const jolt = landed > 0 && landed < 1 ? Math.sin(landed * 40) * (1 - landed) * 7 : 0;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      el.dataset.slam = q > 0 && q < 1 ? "1" : "";
      if (!wide) {
        el.style.transform = `translate(${jolt.toFixed(1)}px, ${((1 - o) * 8).toFixed(1)}px) scale(${(1 + (scale - 1) * 0.12).toFixed(3)})`;
        return;
      }
      const [fx, fy, rot] = SPOTS[k];
      el.style.transform = `translate(${(fx * W + jolt).toFixed(1)}px, ${(fy * H + jolt * 0.4).toFixed(1)}px) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${rot}deg)`;
    });
  });

  return (
    <>
      <primitive object={sky} />
      <ambientLight intensity={0.42} color="#8a96c8" />
      <directionalLight position={[-3, 4, 6]} intensity={0.85} color="#fff1e0" />
      <directionalLight position={[-5, 6, -4]} intensity={1.5} color="#7f98ff" />
      <pointLight ref={fireLight} position={[0.3, -0.2, 1.6]} intensity={0} color="#ff7a2a" decay={1.2} />
      <primitive object={rocksInk} />
      <primitive object={rocksMesh} />
      <group ref={card}>
        {parts.map((pc, i) => (
          <group
            key={i}
            ref={(g) => {
              pieceRefs.current[i] = g;
            }}
            position={[pc.centroid[0], pc.centroid[1], 0]}
          >
            <mesh geometry={geos[i]} material={mats} />
            <mesh geometry={geos[i]} material={outlineMats} scale={[1.035, 1.035, 1]} position={[0, 0, -0.006]} />
          </group>
        ))}
        {seams.map((m, k) => (
          <primitive key={`seam${k}`} object={m} />
        ))}
        {rings.map((m, k) => (
          <primitive key={`ring${k}`} object={m} />
        ))}
        {streaks.map((m, k) => (
          <primitive key={`streak${k}`} object={m} />
        ))}
        {arcs.map((m, k) => (
          <primitive key={`arc${k}`} object={m} />
        ))}
        {ghosts.map((g, k) => (
          <primitive key={`ghost${k}`} object={g} />
        ))}
        <primitive object={katana.group}>
          <sprite ref={glint} scale={[0.6, 0.6, 0.6]} visible={false}>
            <spriteMaterial map={glintTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} color={new THREE.Color(2.4, 2.2, 1.9)} />
          </sprite>
        </primitive>
        <primitive object={shardInk} />
        <primitive object={shardMesh} />
        {puffSprites.map((sp, i) => (
          <primitive key={`puff${i}`} object={sp} />
        ))}
        <primitive object={blast} />
      </group>
      <points geometry={ember.g} frustumCulled={false}>
        <pointsMaterial size={phone ? 0.09 : 0.065} map={dotTex} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
      <primitive object={lines} />
      <EffectComposer multisampling={phone ? 0 : 4} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={phone ? 1.0 : 1.3} luminanceThreshold={1.35} luminanceSmoothing={0.1} radius={0.72} levels={phone ? 5 : 7} />
        <ChromaticAberration ref={ca} offset={new THREE.Vector2(0.0007, 0.0004)} radialModulation modulationOffset={0.2} blendFunction={BlendFunction.NORMAL} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <HueSaturation saturation={0.14} />
        <BrightnessContrast contrast={0.1} />
        <Vignette offset={0.28} darkness={0.72} />
        <Noise opacity={0.06} premultiply />
      </EffectComposer>
    </>
  );
}

export default function CutScene({ theme }: { theme: Theme }) {
  const ovl = useRef<Overlays>({ top: null, bot: null, invert: null, flash: null }).current;
  const phone = useMemo(
    () => window.innerWidth < 760 || window.matchMedia("(pointer: coarse)").matches,
    []
  );
  return (
    <>
      <Canvas
        frameloop="demand"
        dpr={phone ? [1, 1.5] : [1, 1.75]}
        camera={{ fov: 40, near: 0.1, far: 150, position: [1.5, 0.5, 9] }}
        gl={{ antialias: false, powerPreference: "high-performance" }}
      >
        <Director theme={theme} ovl={ovl} phone={phone} />
      </Canvas>
      <i className="m-bar is-top" ref={(el) => void (ovl.top = el)} />
      <i className="m-bar is-bot" ref={(el) => void (ovl.bot = el)} />
      <i className="m-invert" ref={(el) => void (ovl.invert = el)} />
      <i className="m-flash" ref={(el) => void (ovl.flash = el)} />
    </>
  );
}
