/**
 * Projects: the site's own card as its render pipeline, exploded. Five panes
 * float in a staircase along the sword's line, each the same card at one
 * stage of being drawn:
 *
 *   01 geometry   the card as wireframe: its triangles and vertices
 *   02 normals    which way every point of its surface faces, as colour
 *   03 albedo     its colour alone, unlit
 *   04 lighting   lit grey clay: the light with no colour
 *   05 composite  the finished card
 *
 * Labels name each stage; strips of glyph-light flow between them and
 * packets of light run along the node lines that join them, like data moving
 * down the pipeline. A cloud of luminous voxels orbits the stack and a build
 * plate glows on the ground beneath it.
 *
 * The strike locks the layers: each slash collapses the stack further, until
 * on the last the panes slam together into one finished card, its earlier
 * stages left only as shimmering rims behind it.
 */
import * as THREE from "three";
import { CARD, GROUND_Y, rng } from "./world";
import { cardFaceR, type Piece, type StopState } from "./pieces";
import { cardBack } from "../../g/three/textures";

const PW = CARD.w * 1.2;
const PH = CARD.h * 1.2;
/** Where the stack's middle stands above the station. */
const MID_Y = 0.42;
const LABELS = ["01  geometry", "02  normals", "03  albedo", "04  lighting", "05  composite"];
const CYAN = new THREE.Color("#5fdcff");

const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/** A rounded card outline, with UVs over the card (0..1), for every pane. */
function paneGeometry() {
  const r = 0.12;
  const w = PW / 2;
  const h = PH / 2;
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  const g = new THREE.ShapeGeometry(s, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w) / PW, (p.getY(i) + h) / PH);
  return { geo: g, outline: s.getPoints(8) };
}

function labelTexture(text: string) {
  const [c, x] = canvas(512, 72);
  x.font = `600 34px ${MONO}`;
  x.textBaseline = "middle";
  x.fillStyle = "rgba(150,232,255,0.95)";
  x.fillText(text.toUpperCase().split("").join("\u200a"), 8, 38);
  x.fillStyle = "rgba(150,232,255,0.5)";
  x.fillRect(8, 64, 160, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Columns of glyph-light: not code to read, the texture of code moving. */
function glyphTexture() {
  const [c, x] = canvas(256, 1024);
  const r = rng(77);
  const tokens = ["vec3", "uv", "mix", "fract", "dot", "0x3f", "=>", "{", "}", "[]", "fn", "pos", "nrm", "rgb", "a", "∂", "Σ", "··", "0.5", "1.0", "tex", "dpr"];
  x.font = `500 22px ${MONO}`;
  x.textBaseline = "top";
  for (let row = 0; row < 40; row++) {
    let px = 6 + r() * 20;
    while (px < 240) {
      const tk = tokens[Math.floor(r() * tokens.length)];
      const a = 0.25 + r() * 0.75;
      x.fillStyle = `rgba(${120 + r() * 60},${210 + r() * 40},255,${a})`;
      x.fillText(tk, px, row * 25.6 + 2);
      px += x.measureText(tk).width + 12 + r() * 30;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dotTexture() {
  const [c, x] = canvas(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(180,240,255,0.8)");
  g.addColorStop(1, "rgba(120,220,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Pane i's place, exploded (a staircase down the line) and collapsed (one card, the stages behind it). */
function exploded(i: number, out: THREE.Vector3) {
  const t = i - 2;
  return out.set(0.95 * t, MID_Y + 0.32 * t, 1.15 * t);
}
/** Collapsed: one card, facing `turn` round from straight back down the line, its earlier stages stacked behind it. */
function collapsed(i: number, turn: number, out: THREE.Vector3) {
  const back = i === 4 ? -0.04 : 0.06 * (4 - i);
  return out.set(Math.sin(turn) * back, MID_Y, Math.cos(turn) * back);
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const outBack = (t: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export function forge(stationY: number, portraitUrl: string, turn: number): Piece {
  const g = new THREE.Group();
  const ground = GROUND_Y - stationY;
  const face = cardFaceR(portraitUrl);
  const back = cardBack();
  const { geo, outline } = paneGeometry();
  // The panes face back along the line, toward the sword (and the camera) as they come.
  const facing = (o: THREE.Object3D) => (o.rotation.y = Math.PI);

  const frameGeo = new THREE.BufferGeometry().setFromPoints(outline.map((p) => new THREE.Vector3(p.x, p.y, 0)));
  const panes: THREE.Group[] = [];
  const addPane = (i: number, body: THREE.Object3D[]) => {
    const pane = new THREE.Group();
    pane.name = `pane${i}`;
    body.forEach((b) => pane.add(b));
    // Its frame: a hairline of line-light that pulses as its layer locks.
    const frame = new THREE.LineLoop(frameGeo, new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    frame.name = `frame${i}`;
    frame.position.z = 0.004;
    pane.add(frame);
    // Its label, above its corner.
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 0.176),
      new THREE.MeshBasicMaterial({ map: labelTexture(LABELS[i]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    label.name = `label${i}`;
    label.position.set(-PW / 2 + 0.62, PH / 2 + 0.17, 0.01);
    pane.add(label);
    facing(pane);
    exploded(i, pane.position);
    pane.rotation.y += -0.08 * (i - 2);
    panes.push(pane);
    g.add(pane);
  };
  const flat = (m: THREE.Material) => ((m.userData.noInner = true), m);

  // 01 geometry: the card's own mesh, as wire, and its vertices.
  {
    const grid = new THREE.PlaneGeometry(PW * 0.985, PH * 0.985, 9, 13);
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(grid),
      new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    wire.name = "wire";
    const verts = new THREE.Points(
      grid,
      new THREE.PointsMaterial({ color: "#d8f7ff", size: 0.032, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    );
    // A faint dark glass behind the wires, so they read against the grove.
    const glass = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#020611", transparent: true, opacity: 0.55, depthWrite: false }));
    glass.position.z = -0.01;
    addPane(0, [glass, wire, verts]);
  }
  // 02 normals: the surface's facing, the portrait's relief read from its light and dark.
  addPane(1, [new THREE.Mesh(geo, flat(new THREE.MeshNormalMaterial({ bumpMap: face, bumpScale: 2.2 })))]);
  // 03 albedo: colour alone.
  addPane(2, [new THREE.Mesh(geo, flat(new THREE.MeshBasicMaterial({ map: face, alphaTest: 0.5, toneMapped: false })))]);
  // 04 lighting: grey clay, lit, with the same relief.
  addPane(3, [new THREE.Mesh(geo, flat(new THREE.MeshStandardMaterial({ color: "#b9c2cd", roughness: 0.5, metalness: 0.05, bumpMap: face, bumpScale: 2.2 })))]);
  // 05 composite: the finished card, both faces.
  {
    const front = new THREE.Mesh(geo, flat(new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.08, roughness: 0.6, alphaTest: 0.5, toneMapped: false })));
    const rear = new THREE.Mesh(geo, flat(new THREE.MeshStandardMaterial({ map: back, roughness: 0.7, side: THREE.BackSide })));
    front.name = "composite";
    addPane(4, [front, rear]);
  }

  // Glyph-light strips between the stages, and the node lines with packets running down them.
  const glyphs = glyphTexture();
  const strips: THREE.Mesh[] = [];
  [
    [-PW * 0.95, 0.15, -1.5, 0.55],
    [PW * 0.98, 0.6, 0.4, 0.5],
    [0.2, -PH * 0.62, 1.4, 0.42],
  ].forEach(([x, y, z, w], i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, i === 2 ? 0.34 : PH * 0.95),
      new THREE.MeshBasicMaterial({ map: glyphs, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide })
    );
    if (i === 2) m.rotation.z = Math.PI / 2;
    m.position.set(x, MID_Y + y, z);
    facing(m);
    m.name = "strip";
    strips.push(m);
    g.add(m);
  });

  // Node lines: from each stage's corner to the next's, re-laid every frame as the panes move.
  const NODE_SEG = 12;
  const nodePos = new Float32Array(4 * NODE_SEG * 2 * 3);
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodePos, 3));
  const nodes = new THREE.LineSegments(nodeGeo, new THREE.LineBasicMaterial({ color: "#3fb8ff", transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  nodes.name = "nodes";
  nodes.frustumCulled = false;
  g.add(nodes);
  const PACKETS = 36;
  const packPos = new Float32Array(PACKETS * 3);
  const packGeo = new THREE.BufferGeometry();
  packGeo.setAttribute("position", new THREE.BufferAttribute(packPos, 3));
  const packets = new THREE.Points(packGeo, new THREE.PointsMaterial({ color: "#e8fbff", size: 0.09, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  packets.name = "packets";
  packets.frustumCulled = false;
  g.add(packets);

  // ── never cut: the voxel cloud and the build plate ──
  const loose = new THREE.Group();
  const VOX = 280;
  const vox = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#7fe0ff", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), VOX);
  vox.frustumCulled = false;
  const vr = rng(19);
  const voxSeed = Array.from({ length: VOX }, () => ({ a: vr() * Math.PI * 2, r: 1.9 + vr() * 1.8, y: (vr() - 0.5) * 4.2, s: 0.025 + vr() * 0.05, sp: 0.15 + vr() * 0.35, z: (vr() - 0.5) * 3.6, edge: vr() }));
  loose.add(vox);
  const plate = new THREE.Group();
  const plateMat = new THREE.LineBasicMaterial({ color: "#2fa8ff", transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let ring = 1; ring <= 5; ring++) {
    const pts: THREE.Vector3[] = [];
    for (let a = 0; a <= 96; a++) pts.push(new THREE.Vector3(Math.cos((a / 96) * Math.PI * 2) * ring * 0.62, 0, Math.sin((a / 96) * Math.PI * 2) * ring * 0.62));
    plate.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), plateMat));
  }
  for (let sp = 0; sp < 12; sp++) {
    const a = (sp / 12) * Math.PI * 2;
    plate.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), new THREE.Vector3(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2)]), plateMat));
  }
  plate.position.y = ground + 0.03;
  loose.add(plate);

  // The light: a cool key on the stack, and a warm one that comes up as the render completes.
  const cool = new THREE.PointLight("#8fdcff", 16, 10, 1.6);
  cool.position.set(-1.8, MID_Y + 1.8, -3.0);
  const warm = new THREE.PointLight("#ffc68a", 0, 9, 1.6);
  warm.position.set(1.4, MID_Y + 0.4, -2.6);
  const WARM = 22;

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const corner = (i: number, side: number, out: THREE.Vector3) => {
    // A pane's corner in the piece's frame (it faces back down the line: x is mirrored).
    const pane = panes[i];
    return out.set(side * (PW / 2) * -1, PH / 2 - 0.25, 0).applyEuler(pane.rotation).add(pane.position);
  };
  const dummy = new THREE.Object3D();
  const v = new THREE.Vector3();

  const drive = (st: StopState, find: (name: string) => THREE.Object3D[]) => {
    const C = st.collapse;
    const t = st.time;
    // The panes: down the staircase, each locking in turn, the last a slam.
    for (let i = 0; i < 5; i++) {
      const ci = clamp01(C * 1.18 - 0.045 * (4 - i));
      const e = ci < 1 ? outBack(smooth(ci)) : 1;
      exploded(i, tmpA);
      collapsed(i, turn, tmpB);
      const bob = (1 - e) * 0.06 * Math.sin(t * 0.7 + i * 1.3);
      const rest = e * 0.012 * Math.sin(t * 0.5 + i);
      const sc = 1 + e * 0.014 * (4 - i) + (i === 0 ? e * 0.05 : 0);
      // Building as the sword nears: each pane flies in from above and aside, in pipeline order.
      const eb = smooth(clamp01((st.build - i * 0.1) / 0.55));
      const fly = 4.5 * (1 - eb) * (1 - eb);
      for (const o of find(`pane${i}`)) {
        o.visible = eb > 0.001;
        o.position.lerpVectors(tmpA, tmpB, e);
        o.position.y += bob + fly * 0.75;
        o.position.z += rest - fly * 0.35;
        o.position.x += fly * (i - 2) * 0.4;
        // Set whole: a clone's rotation comes back from its quaternion as (π, ·, π) for turns past a right angle.
        o.rotation.set(0.04 * Math.sin(t * 0.33 + i * 0.7) * (1 - e), Math.PI + (-0.08 * (i - 2) + 0.05 * Math.sin(t * 0.4 + i)) * (1 - e) + turn * e, 0);
        o.scale.setScalar(sc * (0.25 + 0.75 * eb));
      }
      // The frames: a hairline, flaring as a slash locks their layer; collapsed, a shimmer at the rims.
      const np = st.pulses.length;
      const pulse = np ? st.pulses[Math.min(np - 1, Math.floor((i * np) / 5))] : 0;
      const shimmer = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7);
      const fo = (0.4 + 0.6 * pulse) * (1 - e) + e * (i === 4 ? 0.12 : 0.18 + 0.3 * shimmer);
      for (const o of find(`frame${i}`)) ((o as THREE.LineLoop).material as THREE.LineBasicMaterial).opacity = fo;
      for (const o of find(`label${i}`)) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - smooth(clamp01(C * 1.6))) * 0.95;
    }
    for (const o of find("wire")) ((o as THREE.LineSegments).material as THREE.LineBasicMaterial).opacity = 0.8 - 0.45 * smooth(C) + 0.15 * Math.sin(t * 3.1);
    // Glyph-light (flowing in tick) dims as the stack collapses, a trace remaining.
    for (const o of find("strip")) ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - 0.45 * smooth(C)) * st.build;
    // The node lines and their packets, from each stage to the next.
    let n = 0;
    let pk = 0;
    for (let i = 0; i < 4; i++) {
      corner(i, 1, tmpA);
      corner(i + 1, -1, tmpB);
      for (let sgi = 0; sgi < NODE_SEG; sgi++) {
        for (const f of [sgi / NODE_SEG, (sgi + 1) / NODE_SEG]) {
          v.lerpVectors(tmpA, tmpB, f);
          v.y += Math.sin(Math.PI * f) * 0.35;
          nodePos[n++] = v.x;
          nodePos[n++] = v.y;
          nodePos[n++] = v.z;
        }
      }
      for (let q = 0; q < PACKETS / 4; q++) {
        const f = (t * (0.35 + 0.1 * i) + q / (PACKETS / 4)) % 1;
        v.lerpVectors(tmpA, tmpB, f);
        v.y += Math.sin(Math.PI * f) * 0.35;
        packPos[pk++] = v.x;
        packPos[pk++] = v.y;
        packPos[pk++] = v.z;
      }
    }
    nodeGeo.attributes.position.needsUpdate = true;
    packGeo.attributes.position.needsUpdate = true;
    const lineFade = (1 - smooth(clamp01(C * 1.4))) * st.build;
    for (const o of find("nodes")) ((o as THREE.LineSegments).material as THREE.LineBasicMaterial).opacity = 0.45 * lineFade;
    for (const o of find("packets")) ((o as THREE.Points).material as THREE.PointsMaterial).opacity = lineFade;

    // The voxels: a cloud orbiting the stack; collapsing, they stream into the card's edge, then settle into a slow halo.
    for (let i = 0; i < VOX; i++) {
      const sd = voxSeed[i];
      const a = sd.a + t * sd.sp * (1 - 0.6 * C);
      const rr = sd.r * (1 - 0.55 * smooth(C)) + 0.15 * Math.sin(t + i);
      const orbit = v.set(Math.cos(a) * rr, MID_Y + sd.y * (1 - 0.35 * C), Math.sin(a) * rr * 0.7 + sd.z * (1 - C));
      // On the card's rim, collapsed.
      const ea = sd.edge * Math.PI * 2;
      tmpA.set(Math.cos(ea) * PW * 0.62, MID_Y + Math.sin(ea) * PH * 0.6, -0.2);
      const pull = smooth(clamp01((C - 0.55) / 0.35)) * (1 - 0.4 * st.hold);
      dummy.position.copy(orbit).lerp(tmpA, pull);
      dummy.rotation.set(t * sd.sp * 2 + i, t * sd.sp + i * 0.3, 0);
      dummy.scale.setScalar(sd.s * st.build * (0.6 + 0.4 * Math.sin(t * 2 + i * 0.7) ** 2));
      dummy.updateMatrix();
      vox.setMatrixAt(i, dummy.matrix);
    }
    vox.instanceMatrix.needsUpdate = true;
    plateMat.opacity = (0.35 + 0.15 * Math.sin(t * 1.3)) * st.build * (1 - 0.5 * st.complete);
    // The render completes: the warm light comes up on the finished card.
    warm.intensity = WARM * st.complete * st.build;
    cool.intensity *= 1 - 0.35 * st.complete;
  };

  return {
    group: g,
    anchors: [new THREE.Vector3(0, MID_Y, 0)],
    lights: [cool, warm],
    ground,
    loose,
    drive,
    tick: (t) => {
      glyphs.offset.y = (t * 0.06) % 1;
    },
    dispose: () => {
      face.dispose();
      back.dispose();
      glyphs.dispose();
      frameGeo.dispose();
      nodeGeo.dispose();
      packGeo.dispose();
      vox.geometry.dispose();
      (vox.material as THREE.Material).dispose();
      plate.children.forEach((c) => (c as THREE.Line).geometry.dispose());
      plateMat.dispose();
    },
  };
}
