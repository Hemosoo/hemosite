/**
 * The set pieces the line passes through, one per stop, lit and finished
 * like objects rather than drawings: stone, cardboard and tape, glass, steel,
 * felt. Each is built in its own frame, with the line running along local +z
 * through the origin, then placed at its station facing along the path.
 *
 * The cut: every piece is drawn twice, each copy clipped to one side of a
 * plane that contains the line, with the inside of the clipped surface lit
 * as a glowing cut face. Before the line arrives the two copies meet exactly
 * and read as one object; after, they slide apart along the plane's normal.
 */
import * as THREE from "three";
import { cardBack } from "../../g/three/textures";
import { CARD, GROUND_Y, rng } from "./world";

const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
};
const tex = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
};
function noiseFill(x: CanvasRenderingContext2D, w: number, h: number, base: string, amt: number, seed: number) {
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < (w * h) / 18; i++) {
    const v = (r() - 0.5) * amt;
    x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    x.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
  }
}

const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};

export interface Piece {
  group: THREE.Group;
  /** Points to pin labels to, in the piece's frame. */
  anchors: THREE.Vector3[];
  /** Lights that belong to the piece (kept out of the cut copies). */
  lights: THREE.Light[];
  /**
   * Per-frame life. The piece is drawn as two cut copies, so the tick finds
   * its moving parts by name in both (`find`) rather than holding them.
   */
  tick?: (time: number, find: (name: string) => THREE.Object3D[]) => void;
  /** Ground offset in the piece's frame, if it stands on the ground. */
  ground?: number;
  /**
   * Parts that are never cut (drawn once, outside the cut copies): placed at
   * the station with the piece, shown and hidden with it.
   */
  loose?: THREE.Object3D;
  /** Driven by the stop's state each frame, after its lights are set (the Projects stack). */
  drive?: (state: StopState, find: (name: string) => THREE.Object3D[]) => void;
  /** Frees what the piece made beyond its meshes (textures it owns). */
  dispose?: () => void;
}

/** What a stop's own animation needs to know each frame. */
export interface StopState {
  time: number;
  /** 0..1: how far it has built itself as the sword neared. */
  build: number;
  /** 0..1: how far the slashes have collapsed the stack into one finished frame. */
  collapse: number;
  /** Per slash: a pulse as it lands (0..1, decaying). */
  pulses: number[];
  /** 0..1: the render complete (the warm light comes up). */
  complete: number;
  /** 0..1 through the hold, while this stop holds; 0 before, 1 after. */
  hold: number;
  /** Whether it is the current stop. */
  current: boolean;
}

// ── Penn ───────────────────────────────────────────────────────────────────
function banner(text: string, colour: string) {
  const [c, x] = canvas(256, 768);
  noiseFill(x, 256, 768, colour, 0.12, text.length * 7);
  x.fillStyle = "rgba(255,255,255,0.92)";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = '700 120px "Schibsted Grotesk Variable", system-ui, sans-serif';
  const chars = text.split("");
  chars.forEach((ch, i) => x.fillText(ch, 128, 140 + i * ((768 - 280) / Math.max(1, chars.length - 1))));
  x.strokeStyle = "rgba(255,255,255,0.35)";
  x.lineWidth = 6;
  x.strokeRect(18, 18, 220, 732);
  return tex(c);
}

export function arch(): Piece {
  const g = new THREE.Group();
  const [sc, sx] = canvas(512, 512);
  noiseFill(sx, 512, 512, "#8c857b", 0.22, 4);
  const stoneMap = tex(sc, [1, 2]);
  const stone = new THREE.MeshStandardMaterial({ color: "#a39a8e", map: stoneMap, roughness: 0.88, metalness: 0 });
  g.add(box(0.62, 3.7, 0.62, stone, -1.35, 0.15, 0));
  g.add(box(0.62, 3.7, 0.62, stone, 1.35, 0.15, 0));
  g.add(box(0.8, 0.22, 0.8, stone, -1.35, -1.8, 0));
  g.add(box(0.8, 0.22, 0.8, stone, 1.35, -1.8, 0));
  g.add(box(3.6, 0.46, 0.78, stone, 0, 2.2, 0));
  g.add(box(3.9, 0.12, 0.86, stone, 0, 2.48, 0));
  // Each banner is two single-sided faces back to back, so it reads the
  // right way round from either side.
  const bannerGeo = new THREE.PlaneGeometry(0.62, 2.1, 1, 8);
  bannerGeo.translate(0, -1.05, 0);
  const makeBanner = (text: string, colour: string, glow: number) => {
    const map = banner(text, colour);
    const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: new THREE.Color("#ffffff"), emissiveIntensity: glow, roughness: 0.8 });
    mat.userData.noInner = true;
    const b = new THREE.Group();
    const front = new THREE.Mesh(bannerGeo, mat);
    const back = new THREE.Mesh(bannerGeo, mat);
    back.rotation.y = Math.PI;
    back.position.z = -0.004;
    b.add(front, back);
    return b;
  };
  // The name itself is in the scene as 3D letters; the banners carry the degree and the year.
  const b1 = makeBanner("BSE", "#990000", 0.35);
  b1.name = "b1";
  b1.position.set(0.72, 1.96, -0.44);
  const b2 = makeBanner("’27", "#011F5B", 0.45);
  b2.name = "b2";
  b2.position.set(-0.72, 1.96, -0.44);
  g.add(b1, b2);
  return {
    group: g,
    anchors: [new THREE.Vector3(0, 2.6, 0)],
    lights: [],
    tick: (t, find) => {
      find("b1").forEach((o) => (o.rotation.x = Math.sin(t * 0.9) * 0.07));
      find("b2").forEach((o) => (o.rotation.x = Math.sin(t * 0.8 + 1) * 0.07));
    },
  };
}

// ── Amazon ─────────────────────────────────────────────────────────────────
function parcelTex() {
  const [c, x] = canvas(256, 256);
  noiseFill(x, 256, 256, "#232f3e", 0.1, 21);
  x.fillStyle = "#ff9900";
  x.fillRect(112, 0, 32, 256);
  // Generic handling arrows, not a mark.
  x.strokeStyle = "rgba(255,153,0,0.85)";
  x.lineWidth = 6;
  for (const ox of [36, 64]) {
    x.beginPath();
    x.moveTo(ox, 210);
    x.lineTo(ox, 160);
    x.moveTo(ox - 12, 174);
    x.lineTo(ox, 160);
    x.lineTo(ox + 12, 174);
    x.stroke();
  }
  return tex(c);
}

export function parcels(): Piece {
  const g = new THREE.Group();
  const map = parcelTex();
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: new THREE.Color("#ff9900"), emissiveIntensity: 0.0, roughness: 0.72 });
  // The glow lives only in the tape: a second, emissive-only skin would double
  // the geometry, so the tape is lit through the emissive map at low intensity.
  mat.emissiveIntensity = 0.55;
  const r = rng(33);
  const anchors: THREE.Vector3[] = [];
  let y = -2.3;
  const layers = [
    [1.15, 2],
    [1.0, 2],
    [0.95, 2],
    [0.9, 1],
    [0.8, 2],
    [0.7, 1],
  ];
  layers.forEach(([s, n], li) => {
    for (let k = 0; k < n; k++) {
      const w = s * (0.9 + r() * 0.2);
      const h = s * (0.75 + r() * 0.15);
      const m = box(w, h, s * (0.85 + r() * 0.2), mat, (k - (n - 1) / 2) * w * 0.95 + (r() - 0.5) * 0.15, y + h / 2, (r() - 0.5) * 0.3);
      m.rotation.y = (r() - 0.5) * 0.5;
      g.add(m);
      if ((li === 1 && k === 0) || (li === 3 && k === 0) || (li === 5 && k === 0)) anchors.push(m.position.clone().add(new THREE.Vector3(w * 0.5, h * 0.3, 0)));
    }
    y += s * 0.82;
  });
  const lamp = new THREE.PointLight("#ff9a2a", 18, 9, 2);
  lamp.position.set(0, 0.2, -1.4);
  // Loose parcels drifting round the tower.
  for (let k = 0; k < 7; k++) {
    const s = 0.25 + r() * 0.3;
    const m = box(s, s * 0.8, s, mat, Math.cos(k * 0.9) * (2.4 + r()), -1 + r() * 3.4, Math.sin(k * 0.9) * (2.4 + r()));
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    m.name = "loose";
    m.userData = { k, y: m.position.y, rx: m.rotation.x, ry: m.rotation.y };
    g.add(m);
  }
  return {
    group: g,
    anchors,
    lights: [lamp],
    tick: (t, find) => {
      find("loose").forEach((m) => {
        const d = m.userData as { k: number; y: number; rx: number; ry: number };
        m.rotation.x = d.rx + t * (0.12 + d.k * 0.02);
        m.rotation.y = d.ry + t * 0.18;
        m.position.y = d.y + Math.sin(t * 0.6 + d.k) * 0.12;
      });
    },
  };
}

// ── Voice of Calling: a glass hand over a sensor bar ──────────────────────
export function hand(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#d8fff0",
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: new THREE.Color("#33ff99"),
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.95, 0.24, 3, 3, 1), glass);
  palm.position.set(0, 0.05, 0);
  g.add(palm);
  const finger = (x: number, len: number, rz: number, y = 0.55) => {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, len, 6, 12), glass);
    f.position.set(x, y + len / 2 + 0.08, 0);
    f.rotation.z = rz;
    g.add(f);
  };
  finger(-0.3, 0.42, 0.06);
  finger(-0.1, 0.52, 0.02);
  finger(0.1, 0.5, -0.02);
  finger(0.3, 0.4, -0.06);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 6, 12), glass);
  thumb.position.set(0.58, -0.05, 0);
  thumb.rotation.z = -0.9;
  g.add(thumb);
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.5, 20), glass);
  wrist.position.set(0, -0.62, 0);
  g.add(wrist);

  const dark = new THREE.MeshStandardMaterial({ color: "#0d0f0e", roughness: 0.25, metalness: 0.6 });
  const barY = ground + 0.95;
  g.add(box(2.3, 0.12, 0.5, dark, 0, barY, 0));
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, barY - ground, 20), dark);
  ped.position.set(0, ground + (barY - ground) / 2, 0);
  g.add(ped);
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 3, 1.2), toneMapped: false });
  for (const x of [-0.6, 0, 0.6]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), led);
    d.position.set(x, barY + 0.07, 0.18);
    g.add(d);
  }
  // The sensor's field, rising to the hand.
  const coneH = 0.0 - barY - 0.6;
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.25, coneH, 32, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader:
        "varying vec2 vUv; uniform float uTime; void main(){ float a = (1.0 - vUv.y) * 0.05 + vUv.y * 0.22; a *= 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 3.0); gl_FragColor = vec4(vec3(0.3, 1.0, 0.6) * a, a); }",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  cone.position.set(0, barY + 0.06 + coneH / 2, 0);
  cone.name = "cone";
  g.add(cone);
  const light = new THREE.PointLight("#5dffb0", 10, 6, 2);
  light.position.set(0, barY + 0.4, 0.6);
  return {
    group: g,
    anchors: [new THREE.Vector3(0.45, 1.1, 0)],
    lights: [light],
    ground,
    tick: (t, find) => {
      find("cone").forEach((o) => (((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uTime.value = t));
    },
  };
}

// ── A cappella: a microphone on a stand under a spotlight ──────────────────
function grilleTex() {
  const [c, x] = canvas(256, 256);
  x.fillStyle = "#9aa0a6";
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = "rgba(20,22,25,0.85)";
  x.lineWidth = 3;
  for (let i = -256; i < 512; i += 12) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 256, 256);
    x.moveTo(i + 256, 0);
    x.lineTo(i, 256);
    x.stroke();
  }
  return tex(c, [3, 2]);
}

export function mic(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const steel = new THREE.MeshStandardMaterial({ color: "#1b1c1f", roughness: 0.35, metalness: 0.85 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 40), steel);
  base.position.y = ground + 0.03;
  const poleTop = -1.2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, poleTop - ground, 16), steel);
  pole.position.y = ground + (poleTop - ground) / 2;
  g.add(base, pole);
  const head = new THREE.Group();
  const grille = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 48, 36),
    new THREE.MeshStandardMaterial({ map: grilleTex(), color: "#c9ced4", roughness: 0.35, metalness: 0.9 })
  );
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.09, 40), new THREE.MeshStandardMaterial({ color: "#c8a35a", roughness: 0.3, metalness: 1 }));
  band.position.y = -0.27;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.11, 0.95, 40), new THREE.MeshStandardMaterial({ color: "#121316", roughness: 0.4, metalness: 0.6 }));
  handle.position.y = -0.78;
  const clip = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 10, 24), new THREE.MeshStandardMaterial({ color: "#2a2b2f", roughness: 0.4, metalness: 0.8 }));
  clip.position.y = -1.05;
  clip.rotation.x = Math.PI / 2;
  head.add(clip);
  head.add(grille, band, handle);
  head.rotation.x = 0.28;
  head.name = "head";
  g.add(head);
  // The spot: a light, and the beam you can see in the haze.
  const spot = new THREE.SpotLight("#ffd9cf", 40, 12, 0.32, 0.6, 1.5);
  spot.position.set(0, 4.5, 0.4);
  spot.target.position.set(0, 0, 0);
  g.add(spot.target);
  const beamH = 4.7 - ground;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 1.6, beamH, 40, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader:
        "varying vec2 vUv; uniform float uTime; void main(){ float a = mix(0.02, 0.13, vUv.y) * (0.85 + 0.15 * sin(uTime*0.7 + vUv.x*12.0)); gl_FragColor = vec4(vec3(1.0, 0.85, 0.8) * a, a); }",
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  beam.position.set(0, 4.7 - beamH / 2, 0.3);
  beam.name = "beam";
  g.add(beam);
  return {
    group: g,
    anchors: [new THREE.Vector3(0.4, 0.4, 0)],
    lights: [spot],
    ground,
    tick: (t, find) => {
      find("beam").forEach((o) => (((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uTime.value = t));
      find("head").forEach((o) => (o.rotation.z = Math.sin(t * 0.5) * 0.03));
    },
  };
}

// ── Basketball: a hoop and ball ────────────────────────────────────────────
function ballTex() {
  const [c, x] = canvas(512, 256);
  noiseFill(x, 512, 256, "#d4651f", 0.14, 8);
  x.strokeStyle = "#1b0e08";
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(0, 128);
  x.lineTo(512, 128);
  for (const cx of [128, 384]) {
    x.moveTo(cx, 0);
    x.lineTo(cx, 256);
  }
  x.stroke();
  x.beginPath();
  x.ellipse(256, 128, 70, 128, 0, 0, Math.PI * 2);
  x.stroke();
  return tex(c);
}

export function hoop(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 40, 30), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.62 }));
  ball.name = "ball";
  g.add(ball);
  const rimY = -0.38;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 12, 48), new THREE.MeshStandardMaterial({ color: "#e0541c", roughness: 0.35, metalness: 0.7 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, rimY, -0.05);
  g.add(rim);
  // The net: cords from the rim, narrowing.
  const netPts: number[] = [];
  const rows = 5;
  const cols = 16;
  const ring = (k: number) => 0.46 * (1 - k * 0.09);
  for (let k = 0; k < rows; k++) {
    for (let j = 0; j < cols; j++) {
      const a = (j / cols) * Math.PI * 2;
      const a2 = ((j + 0.5) / cols) * Math.PI * 2;
      const y1 = rimY - k * 0.15;
      const y2 = rimY - (k + 1) * 0.15;
      netPts.push(Math.cos(a) * ring(k), y1, Math.sin(a) * ring(k) - 0.05, Math.cos(a2) * ring(k + 1), y2, Math.sin(a2) * ring(k + 1) - 0.05);
      netPts.push(Math.cos(a2 + Math.PI / cols) * ring(k), y1, Math.sin(a2 + Math.PI / cols) * ring(k) - 0.05, Math.cos(a2) * ring(k + 1), y2, Math.sin(a2) * ring(k + 1) - 0.05);
    }
  }
  const netGeo = new THREE.BufferGeometry();
  netGeo.setAttribute("position", new THREE.Float32BufferAttribute(netPts, 3));
  const net = new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: "#e9e7e2", transparent: true, opacity: 0.85 }));
  g.add(net);
  const [bc, bx] = canvas(512, 300);
  bx.fillStyle = "rgba(200,220,235,0.18)";
  bx.fillRect(0, 0, 512, 300);
  bx.strokeStyle = "rgba(255,255,255,0.95)";
  bx.lineWidth = 12;
  bx.strokeRect(8, 8, 496, 284);
  bx.lineWidth = 9;
  bx.strokeRect(180, 120, 152, 120);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.12, 0.05),
    new THREE.MeshPhysicalMaterial({ map: tex(bc), transparent: true, roughness: 0.05, metalness: 0, clearcoat: 1, opacity: 0.9 })
  );
  board.position.set(0, rimY + 0.48, 0.62);
  g.add(board);
  const steel = new THREE.MeshStandardMaterial({ color: "#20252b", roughness: 0.4, metalness: 0.7 });
  const poleH = rimY + 0.4 - ground;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, poleH, 16), steel);
  pole.position.set(0, ground + poleH / 2, 1.5);
  g.add(pole);
  g.add(box(0.12, 0.12, 0.9, steel, 0, rimY + 0.4, 1.06));
  const light = new THREE.PointLight("#9fd0ff", 9, 7, 2);
  light.position.set(-1.2, 1.2, -1.2);
  return {
    group: g,
    anchors: [new THREE.Vector3(0.28, 0.2, 0)],
    lights: [light],
    ground,
    tick: (t, find) => {
      find("ball").forEach((o) => {
        o.rotation.y = t * 0.4;
        o.position.y = Math.sin(t * 1.3) * 0.03;
      });
    },
  };
}

// ── Poker: a felt table with chips and cards ───────────────────────────────
function feltTex() {
  const [c, x] = canvas(512, 512);
  const grd = x.createRadialGradient(256, 256, 0, 256, 256, 280);
  grd.addColorStop(0, "#1f6a47");
  grd.addColorStop(1, "#0e3a26");
  x.fillStyle = grd;
  x.fillRect(0, 0, 512, 512);
  const r = rng(77);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.07})`;
    x.fillRect(r() * 512, r() * 512, 1.5, 1.5);
  }
  x.strokeStyle = "rgba(236,232,223,0.18)";
  x.lineWidth = 4;
  x.beginPath();
  x.arc(256, 256, 190, 0, Math.PI * 2);
  x.stroke();
  return tex(c);
}

function faceCard(rank: string) {
  const [c, x] = canvas(250, 350);
  x.fillStyle = "#f3efe6";
  x.fillRect(0, 0, 250, 350);
  x.fillStyle = "#141414";
  x.font = '700 64px "Schibsted Grotesk Variable", system-ui, sans-serif';
  x.fillText(rank, 22, 78);
  x.font = '120px system-ui, sans-serif';
  x.textAlign = "center";
  x.fillText("♠", 125, 230);
  return tex(c);
}

export function table(stationY: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const topY = -0.52;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.1, 64), [
    new THREE.MeshStandardMaterial({ color: "#123a28", roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ map: feltTex(), roughness: 1 }),
    new THREE.MeshStandardMaterial({ color: "#0b1f15", roughness: 1 }),
  ]);
  top.position.y = topY;
  const rail = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.11, 16, 72), new THREE.MeshStandardMaterial({ color: "#1d1512", roughness: 0.45, metalness: 0.1 }));
  rail.rotation.x = Math.PI / 2;
  rail.position.y = topY + 0.05;
  const pedH = topY - ground;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.6, pedH, 24), new THREE.MeshStandardMaterial({ color: "#151110", roughness: 0.6, metalness: 0.3 }));
  ped.position.y = ground + pedH / 2;
  g.add(top, rail, ped);
  // Chips: one tall tower where the line goes through, and stacks around it.
  const chipGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.03, 28);
  const chipMats = ["#151515", "#efe9dc", "#b8955a", "#8c1d1d"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.05 }));
  const r = rng(51);
  const stack = (x: number, z: number, n: number, m: number) => {
    for (let k = 0; k < n; k++) {
      const chip = new THREE.Mesh(chipGeo, chipMats[(m + (k % 3 === 2 ? 1 : 0)) % chipMats.length]);
      chip.position.set(x + (r() - 0.5) * 0.012, topY + 0.065 + k * 0.031, z + (r() - 0.5) * 0.012);
      chip.rotation.y = r() * 6;
      g.add(chip);
    }
  };
  stack(0, 0, 26, 2);
  stack(0.42, 0.25, 9, 0);
  stack(-0.46, 0.3, 12, 1);
  stack(0.3, -0.55, 7, 3);
  stack(-0.7, -0.35, 5, 0);
  const back = cardBack();
  const cardGeo = new THREE.PlaneGeometry(0.36, 0.5);
  const card = (m: THREE.Material, x: number, z: number, rz: number) => {
    const c = new THREE.Mesh(cardGeo, m);
    c.rotation.set(-Math.PI / 2, 0, rz);
    c.position.set(x, topY + 0.056, z);
    g.add(c);
  };
  const backMat = new THREE.MeshStandardMaterial({ map: back, roughness: 0.6 });
  card(backMat, -1.05, 0.55, 0.2);
  card(backMat, -0.9, 0.6, -0.1);
  card(new THREE.MeshStandardMaterial({ map: faceCard("A"), roughness: 0.6 }), 0.95, 0.6, -0.15);
  card(new THREE.MeshStandardMaterial({ map: faceCard("K"), roughness: 0.6 }), 1.2, 0.5, 0.12);
  // The lamp over the table.
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.6, 0.45, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: "#14100c", roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })
  );
  shade.position.set(0, 2.7, 0);
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.8), toneMapped: false }));
  bulb.position.set(0, 2.5, 0);
  g.add(bulb);
  const lamp = new THREE.PointLight("#ffd9a0", 26, 9, 1.6);
  lamp.position.set(0, 2.35, 0);
  return { group: g, anchors: [new THREE.Vector3(1.3, topY + 0.2, 0.3)], lights: [lamp], ground };
}

// ── the card ───────────────────────────────────────────────────────────────
const CARD_SANS = '"Schibsted Grotesk Variable", system-ui, sans-serif';

/**
 * The card's face, printed for the landing: the portrait in its window, the
 * name set firm and dark, and "Penn ’27" big and dark enough to read at a
 * glance (the shared face prints it small and grey, which the light washed
 * out). Corners are cut with alpha; the material alpha-tests them.
 */
export function cardFaceR(portraitUrl: string) {
  const W = 1000;
  const H = 1400;
  const [c, x] = canvas(W, H);
  const img = new Image();
  img.decoding = "async";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const draw = () => {
    x.clearRect(0, 0, W, H);
    x.save();
    x.beginPath();
    x.roundRect(0, 0, W, H, 54);
    x.clip();
    // Warm stock, a touch darker than paper-white so the light can model it.
    x.fillStyle = "#ece6da";
    x.fillRect(0, 0, W, H);
    const id = x.getImageData(0, 0, W, H);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 7;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    x.putImageData(id, 0, 0);
    x.strokeStyle = "rgba(20,18,14,0.26)";
    x.lineWidth = 4;
    x.beginPath();
    x.roundRect(30, 30, W - 60, H - 60, 32);
    x.stroke();
    const p = { l: 70, t: 70, w: W - 140, h: 1000 };
    x.save();
    x.beginPath();
    x.roundRect(p.l, p.t, p.w, p.h, 18);
    x.clip();
    x.fillStyle = "#2a2723";
    x.fillRect(p.l, p.t, p.w, p.h);
    if (img.complete && img.naturalWidth) {
      const sc = Math.max(p.w / img.naturalWidth, p.h / img.naturalHeight);
      const dw = img.naturalWidth * sc;
      const dh = img.naturalHeight * sc;
      x.drawImage(img, p.l + (p.w - dw) * 0.5, p.t + (p.h - dh) * 0.3, dw, dh);
    }
    // A faint inner shadow: the photo sits into the card.
    const sh = x.createLinearGradient(0, p.t, 0, p.t + 60);
    sh.addColorStop(0, "rgba(0,0,0,0.28)");
    sh.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = sh;
    x.fillRect(p.l, p.t, p.w, 60);
    x.restore();
    x.fillStyle = "#14120f";
    x.textBaseline = "alphabetic";
    x.font = `680 84px ${CARD_SANS}`;
    x.fillText("Hemosoo Woo", 72, 1196);
    x.fillStyle = "#3a362f";
    x.font = `560 54px ${CARD_SANS}`;
    x.fillText("Penn \u201927", 74, 1276);
    // The suit pip, in the site's gold, bottom right.
    x.fillStyle = "#a8823f";
    x.font = `600 64px ${CARD_SANS}`;
    x.textAlign = "right";
    x.fillText("\u2660", W - 76, 1272);
    x.restore();
    t.needsUpdate = true;
  };
  draw();
  img.onload = () => (document.fonts ? document.fonts.ready.then(draw) : draw());
  img.src = portraitUrl;
  document.fonts?.ready.then(draw);
  return t;
}

export function card(portraitUrl: string) {
  const g = new THREE.Group();
  const face = cardFaceR(portraitUrl);
  const back = cardBack();
  const geo = new THREE.PlaneGeometry(CARD.w, CARD.h);
  // Lit, not glowing: a hint of self-light keeps it from going muddy in the
  // grove's dark, but the light that models it is the card's own key (see
  // PScene). Kept under the bloom threshold so the portrait and print stay crisp.
  const front = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.07, roughness: 0.62, alphaTest: 0.5, toneMapped: false })
  );
  const rear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: back, roughness: 0.7, side: THREE.BackSide }));
  // Flat: when the opening cuts it, its back is its other face, not an inside.
  (front.material as THREE.Material).userData.noInner = true;
  (rear.material as THREE.Material).userData.noInner = true;
  g.add(front, rear);
  return { group: g, dispose: () => (geo.dispose(), face.dispose(), back.dispose()) };
}

// ── the cut ────────────────────────────────────────────────────────────────
/**
 * The inside of a cut: the clipped surface's back faces, dark, with a hot
 * rim where they meet the cut plane, so the cut reads as a glowing edge
 * rather than a flat colour.
 */
const INNER_VERT = /* glsl */ `
#include <clipping_planes_pars_vertex>
varying vec3 vW;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  #include <clipping_planes_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;
const INNER_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform vec4 uPlane;
uniform vec3 uColor;
uniform float uGlow;
varying vec3 vW;
void main() {
  #include <clipping_planes_fragment>
  float d = abs(dot(uPlane.xyz, vW) + uPlane.w);
  float rim = exp(-d * 10.0);
  gl_FragColor = vec4(vec3(0.014, 0.01, 0.01) + uColor * uGlow * rim, 1.0);
}`;

export interface Cut {
  root: THREE.Group;
  halves: { group: THREE.Group; plane: THREE.Plane; base: number; sign: number }[];
  normal: THREE.Vector3;
  set(open: number, glow: number): void;
  glowMats: THREE.ShaderMaterial[];
}

/**
 * Two clipped copies of `src` (already placed in the world). Their cut faces
 * glow `colour` while `glow` > 0; `open` slides them apart (world units).
 */
export function makeCut(src: THREE.Group, normal: THREE.Vector3, point: THREE.Vector3, colour: THREE.Color): Cut {
  const root = new THREE.Group();
  const glowMats: THREE.ShaderMaterial[] = [];
  src.updateMatrixWorld(true);
  const halves = [1, -1].map((sign) => {
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal.clone().multiplyScalar(sign), point);
    const half = new THREE.Group();
    const copy = src.clone(true);
    // Collected first: the glowing insides are added as children as we go.
    // Every drawn thing is clipped: meshes, lines and points alike (a copy
    // left unclipped would be drawn once per region, on top of itself).
    const drawn: (THREE.Mesh | THREE.Line | THREE.Points)[] = [];
    copy.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) drawn.push(o as THREE.Mesh);
    });
    drawn.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clipped = mats.map((mm) => {
        const c = (mm as THREE.Material).clone();
        c.clippingPlanes = [plane];
        c.clipShadows = true;
        return c;
      });
      m.material = Array.isArray(m.material) ? clipped : clipped[0];
      // Effects (light beams, glass, the net) get no inside.
      // Nor do flat, two-sided things (banners): their back is their other face.
      const solid =
        (m as THREE.Mesh).isMesh &&
        mats.every((mm) => {
          const x = mm as THREE.Material;
          return !(x as THREE.ShaderMaterial).isShaderMaterial && !x.transparent && x.side !== THREE.DoubleSide && !x.userData.noInner;
        });
      if (solid) {
        const gm = new THREE.ShaderMaterial({
          vertexShader: INNER_VERT,
          fragmentShader: INNER_FRAG,
          uniforms: { uPlane: { value: new THREE.Vector4() }, uColor: { value: colour.clone() }, uGlow: { value: 0 } },
          side: THREE.BackSide,
          clipping: true,
          clippingPlanes: [plane],
          toneMapped: false,
        });
        gm.userData.plane = plane;
        glowMats.push(gm);
        const inner = new THREE.Mesh((m as THREE.Mesh).geometry, gm);
        m.add(inner);
      }
    });
    half.add(copy);
    root.add(half);
    return { group: half, plane, base: plane.constant, sign };
  });
  return {
    root,
    halves,
    normal: normal.clone(),
    glowMats,
    set(open, glow) {
      for (const h of halves) {
        h.group.position.copy(normal).multiplyScalar(h.sign * open);
        h.plane.constant = h.base - open;
      }
      for (const m of glowMats) {
        const pl = m.userData.plane as THREE.Plane;
        (m.uniforms.uPlane.value as THREE.Vector4).set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
        m.uniforms.uGlow.value = glow;
      }
    },
  };
}

/** A burst of sparks where the line cuts, driven by one value (0 hidden, 0..1 burst). */
export function sparks(point: THREE.Vector3, colour: THREE.Color, map: THREE.Texture, count = 140) {
  const r = rng(Math.round(point.z * 100));
  const dir = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).normalize().multiplyScalar(0.6 + r() * 2.2);
    dir.set([v.x, v.y, v.z], i * 3);
    seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uC: { value: point.clone() }, uMap: { value: map }, uColor: { value: colour.clone().multiplyScalar(3) } },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute float aSeed; uniform float uT; uniform vec3 uC; varying float vA;
      void main(){
        float t = uT * (0.6 + aSeed * 0.6);
        vec3 p = uC + aDir * t * 1.6 + vec3(0.0, -1.2, 0.0) * t * t;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aSeed * 4.0) * (14.0 / -mv.z);
        vA = uT > 0.001 ? (1.0 - uT) * (0.5 + aSeed * 0.5) : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor; varying float vA;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * vA; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { points: pts, set: (t: number) => (mat.uniforms.uT.value = t) };
}

// ── the split: one to three cuts ───────────────────────────────────────────
const SPLIT_FRAG = /* glsl */ `
#include <clipping_planes_pars_fragment>
uniform vec4 uPlanes[3];
uniform int uCount;
uniform vec3 uColor;
uniform float uGlow;
varying vec3 vW;
void main() {
  #include <clipping_planes_fragment>
  float rim = 0.0;
  for (int i = 0; i < 3; i++) {
    if (i >= uCount) break;
    float d = abs(dot(uPlanes[i].xyz, vW) + uPlanes[i].w);
    rim = max(rim, exp(-d * 10.0));
  }
  gl_FragColor = vec4(vec3(0.014, 0.01, 0.01) + uColor * uGlow * rim, 1.0);
}`;

export interface Region {
  /** The region's copy; its matrix is set by place(). */
  group: THREE.Group;
  /** Which side of each cut it is on (+1 / −1). */
  signs: number[];
  /** Its clipping planes, as cut (the region at rest), and as drawn now. */
  base: THREE.Plane[];
  planes: THREE.Plane[];
}

export interface Split {
  root: THREE.Group;
  regions: Region[];
  /** The cuts, as planes through the piece at rest (normals unit, world space). */
  cuts: THREE.Plane[];
  /** The region a world point (at rest) falls in. */
  regionOf(p: THREE.Vector3): number;
  /** Place region i (world matrix, relative to rest): its planes and glowing insides follow. */
  place(i: number, m: THREE.Matrix4): void;
  /** The cut faces' glow, for every region. */
  glow(v: number): void;
}

/**
 * `src` (already placed in the world) split by every one of `cuts`: one
 * clipped copy per side combination, 2^n of them, each kept by the
 * intersection of its half-spaces. Their insides glow `colour` along every
 * cut. Each region can then be moved rigidly (place()), its clipping planes
 * moving with it, so the pieces can part, tumble and fall.
 */
export function makeSplit(src: THREE.Group, cuts: THREE.Plane[], colour: THREE.Color): Split {
  const root = new THREE.Group();
  src.updateMatrixWorld(true);
  const n = cuts.length;
  const glowMats: { mat: THREE.ShaderMaterial; region: number }[] = [];
  const regions: Region[] = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    const signs = cuts.map((_, j) => ((mask >> j) & 1 ? -1 : 1));
    const base = cuts.map((c, j) => new THREE.Plane(c.normal.clone().multiplyScalar(signs[j]), c.constant * signs[j]));
    const planes = base.map((b) => b.clone());
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    const copy = src.clone(true);
    // Every drawn thing is clipped: meshes, lines and points alike (a copy
    // left unclipped would be drawn once per region, on top of itself).
    const drawn: (THREE.Mesh | THREE.Line | THREE.Points)[] = [];
    copy.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints) drawn.push(o as THREE.Mesh);
    });
    drawn.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const clipped = mats.map((mm) => {
        const c = (mm as THREE.Material).clone();
        c.clippingPlanes = planes;
        c.clipShadows = true;
        return c;
      });
      m.material = Array.isArray(m.material) ? clipped : clipped[0];
      const solid =
        (m as THREE.Mesh).isMesh &&
        mats.every((mm) => {
          const x = mm as THREE.Material;
          return !(x as THREE.ShaderMaterial).isShaderMaterial && !x.transparent && x.side !== THREE.DoubleSide && !x.userData.noInner;
        });
      if (solid && n > 0) {
        const gm = new THREE.ShaderMaterial({
          vertexShader: INNER_VERT,
          fragmentShader: SPLIT_FRAG,
          uniforms: {
            uPlanes: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
            uCount: { value: n },
            uColor: { value: colour.clone() },
            uGlow: { value: 0 },
          },
          side: THREE.BackSide,
          clipping: true,
          clippingPlanes: planes,
          toneMapped: false,
        });
        glowMats.push({ mat: gm, region: regions.length });
        m.add(new THREE.Mesh((m as THREE.Mesh).geometry, gm));
      }
    });
    group.add(copy);
    root.add(group);
    regions.push({ group, signs, base, planes });
  }
  const setUniforms = (i: number) => {
    const r = regions[i];
    for (const g of glowMats) {
      if (g.region !== i) continue;
      const arr = g.mat.uniforms.uPlanes.value as THREE.Vector4[];
      r.planes.forEach((pl, j) => arr[j].set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant));
    }
  };
  regions.forEach((_, i) => setUniforms(i));
  return {
    root,
    regions,
    cuts,
    regionOf(p) {
      let mask = 0;
      cuts.forEach((c, j) => {
        if (c.distanceToPoint(p) < 0) mask |= 1 << j;
      });
      return mask;
    },
    place(i, m) {
      const r = regions[i];
      r.group.matrix.copy(m);
      r.group.matrixWorldNeedsUpdate = true;
      r.base.forEach((b, j) => r.planes[j].copy(b).applyMatrix4(m));
      setUniforms(i);
    },
    glow(v) {
      for (const g of glowMats) g.mat.uniforms.uGlow.value = v;
    },
  };
}
