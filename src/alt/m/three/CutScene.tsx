/**
 * Alternative M's dive: three cuts. Scrolled, not played.
 *
 * The printed card hangs in the air while the paper page darkens to ink.
 * A sword comes in, a light runs down its edge, and it strikes: the blade
 * swings through the card in a plane square to it, leaving a gold arc, and
 * the card parts along the line it cut, the two sides sliding apart with
 * sparks and paper fibre in the gap. Three strikes, and in each gap one of
 * the three figures. At the end the pieces hang apart in the dark, turning.
 *
 * Everything on screen is a pure function of the scroll position (eased a
 * little), so scrolling back plays it backwards: the card closes up whole.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { dive, GROUND, type Theme } from "../../g/store";
import { cardBack, cardFace } from "../../g/three/textures";
import { CUTS, pieceGeometry, pieces, rng, segment, side, T, type V2 } from "./cuts";
import { BLADE, BLADE_START, glintTexture, makeKatana, TIP } from "./katana";

// ── timing ─────────────────────────────────────────────────────────────────
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DEG = Math.PI / 180;

/** When each strike begins, as a fraction of the section's scroll. */
const AT = [0.1, 0.34, 0.58];
/** Within a strike: */
const READY: [number, number] = [0, 0.07];
const STRIKE: [number, number] = [0.07, 0.1];
const EXIT: [number, number] = [0.1, 0.14];
const OPEN: [number, number] = [0.115, 0.2];
const LABEL: [number, number] = [0.15, 0.205];
/** The pieces drift apart and turn. */
const FREE: [number, number] = [0.8, 1];

/** The swing: the hands are this far in front of the card. */
const REACH = 2.4;
const THETA0 = 12 * DEG;
const THETA1 = 168 * DEG;
/** How far each side of a cut moves: across it, and along it. */
const GAP = 0.36;
const SLIP = 0.13;

const INK = new THREE.Color("#0d0c0b");

/**
 * Which side of each cut the hands are on (relative to the cut's n): all
 * three strikes come up from below.
 */
const HANDS = [1, 1, -1];
/** How steeply the swing crosses the card: 90° would be square to it, seen edge-on. */
const PITCH = 38 * DEG;

/**
 * A cut's swing, in card space. The blade swings in a plane that contains
 * the cut line, so wherever it crosses the card it crosses on that line; the
 * plane leans toward the viewer so the arc reads as a crescent, not a sliver.
 * u runs along the swing (back along the cut), w out from the line to the hands.
 */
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

/** The sword's orientation at swing angle theta: blade along b, edge leading. */
function swing(out: THREE.Quaternion, k: number, theta: number) {
  const { u, w } = FRAMES[k];
  const X = new THREE.Vector3().copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(w, -Math.sin(theta));
  const Y = new THREE.Vector3().copy(u).multiplyScalar(Math.sin(theta)).addScaledVector(w, Math.cos(theta));
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}

// ── the arc ────────────────────────────────────────────────────────────────
const ARC_VERT = `
attribute float aAng;
attribute float aRad;
varying float vAng;
varying float vRad;
void main() {
  vAng = aAng;
  vRad = aRad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ARC_FRAG = `
uniform float uHead;
uniform float uTail;
uniform float uFade;
varying float vAng;
varying float vRad;
void main() {
  if (vAng > uHead || vAng < uTail) discard;
  float t = (vAng - uTail) / max(0.0001, uHead - uTail);
  // A crescent: full width at the head, narrowing to the outer edge at the tail.
  float inner = (1.0 - t) * 0.8;
  float shape = smoothstep(inner, inner + 0.18, vRad) * smoothstep(1.0, 0.92, vRad);
  float a = pow(t, 1.5) * shape * (0.45 + 0.55 * vRad);
  a += smoothstep(0.965, 1.0, t) * shape * 0.6;
  vec3 gold = vec3(1.0, 0.74, 0.36);
  vec3 white = vec3(1.0, 0.97, 0.9);
  vec3 col = mix(gold, white, smoothstep(0.55, 1.0, vRad) * t);
  a *= uFade;
  gl_FragColor = vec4(col * a, a);
}`;

function arcGeometry(k: number) {
  const { u, w, pivot } = FRAMES[k];
  const R0 = 1.35;
  const R1 = TIP + 0.04;
  const NA = 96;
  const NR = 6;
  const pos: number[] = [];
  const ang: number[] = [];
  const rad: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const th = THETA0 + ((THETA1 + 25 * DEG - THETA0) * i) / NA;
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

// ── sparks and fibre ───────────────────────────────────────────────────────
const SPARKS = 80;
const FIBRES = 46;
interface Mote {
  o: THREE.Vector3;
  v: THREE.Vector3;
  spark: boolean;
  k: number;
  life: number;
}
function motes(): Mote[] {
  const r = rng(31);
  const out: Mote[] = [];
  CUTS.forEach((c, k) => {
    const [a, b] = segment(c);
    for (let i = 0; i < SPARKS + FIBRES; i++) {
      const spark = i < SPARKS;
      const t = 0.08 + r() * 0.84;
      const o = new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, T);
      const s = r() < 0.5 ? -1 : 1;
      const across = spark ? 0.25 + r() * 1.1 : 0.1 + r() * 0.35;
      const along = (r() - 0.5) * (spark ? 1.2 : 0.4);
      const v = new THREE.Vector3(c.n[0] * across * s + c.d[0] * along, c.n[1] * across * s + c.d[1] * along, (spark ? 0.3 : 0.1) + r() * 0.9);
      out.push({ o, v, spark, k, life: spark ? 0.5 + r() * 0.5 : 0.8 + r() * 0.6 });
    }
  });
  return out;
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

/** The ink behind it all: a warm pool of dark, never flat black. */
function inkTexture() {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(S * 0.5, S * 0.46, 0, S * 0.5, S * 0.5, S * 0.62);
  g.addColorStop(0, "#26211b");
  g.addColorStop(0.55, "#15120f");
  g.addColorStop(1, "#090807");
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  const img = x.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A soft bar of light, for the seam a cut leaves before it opens. */
function seamTexture() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(255,200,120,0)");
  g.addColorStop(0.42, "rgba(255,210,140,0.35)");
  g.addColorStop(0.5, "rgba(255,248,230,1)");
  g.addColorStop(0.58, "rgba(255,210,140,0.35)");
  g.addColorStop(1, "rgba(255,200,120,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 64);
  return new THREE.CanvasTexture(c);
}

// ── the scene ──────────────────────────────────────────────────────────────
function Director({ theme }: { theme: Theme }) {
  const { camera, scene, invalidate, size, gl } = useThree();
  const card = useRef<THREE.Group>(null);
  const pieceRefs = useRef<(THREE.Group | null)[]>([]);
  const glint = useRef<THREE.Sprite>(null);
  const backdrop = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Points>(null);

  const parts = useMemo(() => pieces(), []);
  const geos = useMemo(() => parts.map(pieceGeometry), [parts]);
  const faceTex = useMemo(() => cardFace(`${import.meta.env.BASE_URL}about/portrait.jpg`), []);
  const backTex = useMemo(() => cardBack(), []);
  const mats = useMemo(() => {
    const face = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.92, toneMapped: false, envMapIntensity: 0.35 });
    const back = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, envMapIntensity: 0.35 });
    const edge = new THREE.MeshStandardMaterial({ color: "#efe8d8", roughness: 1, envMapIntensity: 0.5 });
    return [face, back, edge];
  }, [faceTex, backTex]);

  const katana = useMemo(() => makeKatana(), []);
  const ghostMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#f6ead2",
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

  const arcs = useMemo(
    () =>
      CUTS.map((_, k) => {
        const m = new THREE.ShaderMaterial({
          vertexShader: ARC_VERT,
          fragmentShader: ARC_FRAG,
          uniforms: { uHead: { value: 0 }, uTail: { value: 0 }, uFade: { value: 0 } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          premultipliedAlpha: true,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(arcGeometry(k), m);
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
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.14), m);
        mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, T / 2 + 0.004);
        mesh.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
        mesh.visible = false;
        return mesh;
      }),
    [seamTex]
  );

  const motesList = useMemo(() => motes(), []);
  const moteGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(motesList.length * 3), 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(motesList.length * 3), 3));
    return g;
  }, [motesList]);
  const dotTex = useMemo(() => dotTexture(), []);
  const inkTex = useMemo(() => inkTexture(), []);

  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      faceTex.dispose();
      backTex.dispose();
      katana.dispose();
      ghostMat.dispose();
      glintTex.dispose();
      arcs.forEach((a) => {
        a.geometry.dispose();
        (a.material as THREE.Material).dispose();
      });
      seams.forEach((s) => {
        s.geometry.dispose();
        (s.material as THREE.Material).dispose();
      });
      seamTex.dispose();
      moteGeo.dispose();
      dotTex.dispose();
      inkTex.dispose();
    },
    [geos, mats, faceTex, backTex, katana, ghostMat, glintTex, arcs, seams, seamTex, moteGeo, dotTex, inkTex]
  );

  // Reflections for the steel: a soft studio, prefiltered once.
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.9;
    pm.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);

  const ground = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  const bg = useMemo(() => new THREE.Color(GROUND[theme]), [theme]);
  useLayoutEffect(() => {
    scene.background = bg;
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
      q2: new THREE.Quaternion(),
      e: new THREE.Euler(),
      v: new THREE.Vector3(),
      v2: new THREE.Vector3(),
      axis: new THREE.Vector3(),
      pos: new THREE.Vector3(),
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

    const dark = smooth(seg(p, 0, 0.1));
    const free = smooth(seg(p, FREE[0], FREE[1]));
    bg.copy(ground).lerp(INK, dark);
    if (backdrop.current) {
      (backdrop.current.material as THREE.MeshBasicMaterial).opacity = dark;
      backdrop.current.visible = dark > 0.01;
    }

    // How far each cut has opened.
    const open = AT.map((a) => outCubic(seg(p, a + OPEN[0], a + OPEN[1])));

    // The card: a slow breath while it hangs, a quarter turn as it comes apart.
    cg.rotation.set(0.04 * Math.sin(p * 5), 0.1 * Math.sin(p * 4) + free * 0.28, 0);

    // The pieces.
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
        // Each side tips a little away from the cut, like stock that's been sprung.
        s.axis.set(c.d[0], c.d[1], 0);
        s.q2.setFromAxisAngle(s.axis, -o * 0.1);
        s.q.multiply(s.q2);
      });
      // The tilts turn about the card's middle, not each piece's, so pieces
      // still joined across an unopened cut move as one.
      s.v2.set(pc.centroid[0], pc.centroid[1], 0).applyQuaternion(s.q);
      // Free: drifting outward, each turning about its own axis.
      ox += free * pc.centroid[0] * 0.5;
      oy += free * pc.centroid[1] * 0.18;
      oz += free * pc.spin[2] * 0.9;
      s.axis.set(pc.spin[0], pc.spin[1], pc.spin[2]);
      s.q2.setFromAxisAngle(s.axis, free * pc.spinAmount);
      s.q.multiply(s.q2);
      g.position.set(s.v2.x + ox, s.v2.y + oy, s.v2.z + oz);
      g.quaternion.copy(s.q);
    });

    // The sword: in for each strike, through, and gone.
    const kw = AT.findIndex((a) => p >= a + READY[0] && p <= a + EXIT[1]);
    let opacity = 0;
    ghosts.forEach((g) => (g.visible = false));
    if (kw >= 0) {
      const a = AT[kw];
      const fr = FRAMES[kw];
      const ready = seg(p, a + READY[0], a + READY[1]);
      const strike = seg(p, a + STRIKE[0], a + STRIKE[1]);
      const exit = seg(p, a + EXIT[0], a + EXIT[1]);
      let theta: number;
      s.pos.copy(fr.pivot);
      if (strike <= 0) {
        // Coming in, drawing back a touch.
        const e = outCubic(ready);
        theta = THETA0 + (1 - e) * 14 * DEG;
        s.pos.addScaledVector(fr.u, (1 - e) * 1.4).addScaledVector(fr.w, (1 - e) * 0.6);
        opacity = smooth(seg(ready, 0, 0.5));
      } else if (exit <= 0) {
        theta = THETA0 + (THETA1 - THETA0) * inOut(strike);
        opacity = 1;
      } else {
        theta = THETA1 + exit * 22 * DEG;
        s.pos.addScaledVector(fr.u, -exit * 0.9);
        opacity = 1 - smooth(exit);
      }
      katana.group.position.copy(s.pos);
      swing(katana.group.quaternion, kw, theta);
      // The smear: the blade where it just was.
      if (strike > 0 && strike < 1) {
        const k = Math.sin(Math.PI * strike);
        ghosts.forEach((g, i) => {
          g.visible = true;
          g.position.copy(s.pos);
          swing(g.quaternion, kw, theta - (i + 1) * 2.6 * DEG);
        });
        ghostMat.opacity = 0.075 * k;
      }
      // The light running down the edge before the strike.
      const gl2 = glint.current;
      if (gl2) {
        const gt = seg(ready, 0.35, 1);
        const sAlong = inOut(gt);
        const x = BLADE_START + sAlong * BLADE;
        gl2.position.set(x, 0.13 * sAlong * sAlong + (0.158 - 0.04 * sAlong) / 2 - 0.012, 0.03);
        (gl2.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * gt) * (strike > 0 ? 0 : 1);
        gl2.visible = gt > 0 && gt < 1 && strike <= 0;
      }
    }
    katana.setOpacity(opacity);

    // The arcs: drawn by the strike, then drawn in after it and faded.
    arcs.forEach((m, k) => {
      const a = AT[k];
      const strike = seg(p, a + STRIKE[0], a + STRIKE[1]);
      const after = seg(p, a + STRIKE[1], a + EXIT[1] + 0.01);
      const u = m.material as THREE.ShaderMaterial;
      if (strike <= 0 || after >= 1) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const head = THETA0 + (THETA1 - THETA0) * inOut(strike);
      const tail = Math.max(THETA0, head - 85 * DEG) + after * (THETA1 - THETA0) * 0.9;
      u.uniforms.uHead.value = head + after * 18 * DEG;
      u.uniforms.uTail.value = Math.min(tail, head);
      u.uniforms.uFade.value = 1 - smooth(after);
    });

    // The seam: a hairline of light where the blade passed, before it parts.
    seams.forEach((m, k) => {
      const a = AT[k];
      const lit = seg(p, a + STRIKE[0] + 0.022, a + STRIKE[1]) * (1 - seg(p, a + OPEN[0] + 0.005, a + OPEN[0] + 0.04));
      (m.material as THREE.MeshBasicMaterial).opacity = lit;
      m.visible = lit > 0.01;
    });

    // Sparks and fibre from each cut as it opens.
    const posA = moteGeo.getAttribute("position") as THREE.BufferAttribute;
    const colA = moteGeo.getAttribute("color") as THREE.BufferAttribute;
    motesList.forEach((m, i) => {
      const a = AT[m.k];
      const t = (p - (a + OPEN[0] - 0.006)) / (0.11 * m.life);
      if (t <= 0 || t >= 1) {
        posA.setXYZ(i, m.o.x, m.o.y, m.o.z);
        colA.setXYZ(i, 0, 0, 0);
        return;
      }
      const e = m.spark ? outCubic(t) : t;
      posA.setXYZ(i, m.o.x + m.v.x * e, m.o.y + m.v.y * e - (m.spark ? 0.35 * t * t : 0.12 * t), m.o.z + m.v.z * e);
      const f = Math.pow(1 - t, m.spark ? 1.4 : 1);
      if (m.spark) colA.setXYZ(i, 1.0 * f, 0.72 * f, 0.36 * f);
      else colA.setXYZ(i, 0.55 * f, 0.52 * f, 0.46 * f);
    });
    posA.needsUpdate = true;
    colA.needsUpdate = true;

    // The camera: a three-quarter view, far enough back to fit the card and
    // its spread at any shape of window, closing in a little as it goes.
    const aspect = size.width / size.height;
    const narrow = aspect < 0.8;
    const fit = 4.5 / (2 * Math.tan(20 * DEG) * aspect);
    const dist = Math.max(8.6, fit) * (1 - 0.05 * seg(p, 0, 0.8)) * (1 + 0.14 * free);
    const sideX = (0.2 - 0.32 * free) * dist;
    const look = narrow ? -1.25 : 0.05;
    camera.position.set(sideX, 0.55 + look * 0.3, dist);
    camera.lookAt(0, look, 0);
    if (backdrop.current) {
      backdrop.current.position.set(sideX * 0.4, look, -7);
      backdrop.current.scale.setScalar(dist * 4);
    }

    // The figures, each in its gap (a row of them on a narrow window).
    const wide = size.width >= 760;
    cg.updateMatrixWorld();
    CUTS.forEach((c, k) => {
      const el = dive.labels[k];
      if (!el) return;
      const a = AT[k];
      const o = smooth(seg(p, a + LABEL[0], a + LABEL[1]));
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      if (!wide) {
        el.style.transform = `translateY(${((1 - o) * 10).toFixed(1)}px)`;
        return;
      }
      // The anchor moves with every other cut that has opened, and with the drift.
      let ax = c.anchor[0];
      let ay = c.anchor[1];
      CUTS.forEach((c2, j) => {
        if (j === k) return;
        const sg = side(c2, c.anchor) > 0 ? 1 : -1;
        ax += open[j] * sg * (c2.n[0] * GAP + c2.d[0] * SLIP);
        ay += open[j] * sg * (c2.n[1] * GAP + c2.d[1] * SLIP);
      });
      ax += free * c.anchor[0] * 0.5;
      ay += free * c.anchor[1] * 0.18;
      s.v.set(ax, ay, 0.1);
      cg.localToWorld(s.v);
      s.v.project(camera);
      const x = (s.v.x * 0.5 + 0.5) * size.width;
      const y = (-s.v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(${x.toFixed(1)}px, ${(y + (1 - o) * 10).toFixed(1)}px) translate(-50%, -50%)`;
    });
  });

  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[-3, 4, 6]} intensity={1.5} />
      <directionalLight position={[2.5, 1.5, -4]} intensity={1.6} color="#f0c27a" />
      <mesh ref={backdrop} renderOrder={-1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={inkTex} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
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
          </group>
        ))}
        {seams.map((m, k) => (
          <primitive key={`seam${k}`} object={m} />
        ))}
        {arcs.map((m, k) => (
          <primitive key={`arc${k}`} object={m} />
        ))}
        {ghosts.map((g, k) => (
          <primitive key={`ghost${k}`} object={g} />
        ))}
        <primitive object={katana.group}>
          <sprite ref={glint} scale={[0.5, 0.5, 0.5]} visible={false}>
            <spriteMaterial map={glintTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        </primitive>
        <points ref={sparksRef} geometry={moteGeo} frustumCulled={false}>
          <pointsMaterial
            size={0.055}
            map={dotTex}
            vertexColors
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            sizeAttenuation
          />
        </points>
      </group>
    </>
  );
}

export default function CutScene({ theme }: { theme: Theme }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ fov: 40, near: 0.1, far: 80, position: [1.5, 0.5, 7.4] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Director theme={theme} />
    </Canvas>
  );
}
