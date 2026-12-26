/**
 * Poker: a panelled back room and one low lamp. The dealer keeps dealing the
 * turn and the river; your two cards lift to show you their faces as the
 * pointer comes near, and a press tosses a chip in. Sitting down leans the
 * camera over this same felt, and the real game is dealt onto it.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { damp, ease, newShot, path, setups, span } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

const CARDS = ["Ah", "Kd", "10s", "9c", "7d", "6h", "2c", "back"];
const FELT = 0.7605;

/**
 * The cloth. The lamp is so warm that plain navy goes brown under it, so this
 * one is dyed bluer. And the bake holds the shadows of the hand in play: when
 * that's cleared for the real game its shadows have to go too. The lamp is
 * round, so the bare cloth is the same bake read at the same distance from the
 * middle, all the way round, keeping the brightest.
 */
function cloth(baked: THREE.Mesh[]) {
  const bare = { value: 0 }, disc = { value: new THREE.Matrix3() };
  const mesh = baked.find((o) => (o.material as THREE.Material).name === "felt")!, m = mesh.material as THREE.MeshStandardMaterial;
  m.color.setRGB(0.014, 0.08, 0.9);
  m.envMapIntensity = 0.12;
  // where on the lightmap a point of the cloth is: read off its largest level triangle
  const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv1, ix = g.index!, P = [0, 1, 2].map(() => new THREE.Vector3());
  let best = 0;
  for (let i = 0; i < ix.count; i += 3) {
    const v = [0, 1, 2].map((j) => ix.getX(i + j));
    v.forEach((k, j) => P[j].fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld));
    const area = Math.abs((P[1].x - P[0].x) * (P[2].z - P[0].z) - (P[2].x - P[0].x) * (P[1].z - P[0].z));
    if (area <= best || Math.abs(P[0].y - P[1].y) + Math.abs(P[0].y - P[2].y) > 1e-3) continue;
    best = area;
    const w = new THREE.Matrix3().set(P[0].x, P[1].x, P[2].x, P[0].z, P[1].z, P[2].z, 1, 1, 1).invert();
    disc.value.set(uv.getX(v[0]), uv.getX(v[1]), uv.getX(v[2]), uv.getY(v[0]), uv.getY(v[1]), uv.getY(v[2]), 0, 0, 1).multiply(w);
  }
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}cloth`;
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    Object.assign(s.uniforms, { uBare: bare, uDisc: disc });
    s.fragmentShader = s.fragmentShader
      .replace("varying vec3 vWP;", "varying vec3 vWP; uniform float uBare; uniform mat3 uDisc;")
      .replace("reflectedLight.directDiffuse *= uLive;", "reflectedLight.directDiffuse *= uLive; reflectedLight.directSpecular *= .12;")
      .replace(" float relief = 1.;", ` if (uBare > 0.) { vec3 most = lmL;
   for (int i = 1; i < 14; i++) { float a = float(i) * .4488; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vWP.xz;
     most = max(most, texture2D(lightMap, (uDisc * vec3(q, 1.)).xy).rgb * uRange * uLight); }
   lmL = mix(lmL, most, uBare * (1. - smoothstep(.58, .66, length(vWP.xz)))); }
 float relief = 1.;`);
  };
  return bare;
}

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "poker", box: [[-3.1, -3, 0], [3.1, 2.9, 2.95]], macro: { panel: 0.3, felt: 0.12, walnut: 0.2, leatherc: 0.3, railpad: 0.3, cardm: 0, chipm: 0 }, keys: [[0, 0, 1.66, 1.4], [0.25, 2.75, 1.9, 0.3], [-2.35, 2.75, 1.9, 0.3], [2.95, 1.3, 1.9, 0.3]] }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  const play = place.group.children.find((c) => c.name === "lm_play")!;

  // the lamp, for the things that move
  const lamp = new THREE.SpotLight("#ffc587", 9.5, 4, 1.05, 0.5, 2);
  lamp.position.set(0, 1.68, 0);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 2;
  lamp.shadow.radius = 6;
  lamp.shadow.bias = -0.0004;
  scene.add(lamp, lamp.target);
  const bare = cloth(place.baked);
  const felt = new THREE.Mesh(new THREE.CircleGeometry(0.76, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.62, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  felt.position.y = FELT - 0.0003;
  felt.receiveShadow = true;
  scene.add(felt);

  const meshOf = (o: THREE.Object3D) => {
    let m: THREE.Mesh | null = null;
    o.traverse((x) => void ((x as THREE.Mesh).isMesh && (m ??= x as THREE.Mesh)));
    return m! as THREE.Mesh;
  };
  const backM = meshOf(place.parts.mycards), chipM = meshOf(place.parts.chip);
  for (const n of ["mycards", "chip", "face"]) place.parts[n]?.removeFromParent();
  /** A two-sided card: its back up, face `c` underneath, pivot at its middle. */
  const card = (c: string) => {
    const g = new THREE.Group(), up = new THREE.Mesh(backM.geometry, backM.material), dn = new THREE.Mesh(backM.geometry.clone(), backM.material);
    const uv = dn.geometry.attributes.uv.clone() as THREE.BufferAttribute, i = CARDS.indexOf(c);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + ((i % 4) - 3) / 4, uv.getY(k) + (Math.floor(i / 4) - 1) / 2);
    dn.geometry.setAttribute("uv", uv);
    dn.rotation.z = Math.PI;
    dn.position.y = -0.0002;
    up.castShadow = dn.castShadow = true;
    g.add(up, dn);
    g.scale.copy(place.parts.mycards.scale);
    return g;
  };

  // ── your two ──
  const mine = ["9c", "6h"].map((c, i) => {
    const pivot = new THREE.Group(), k = card(c);
    // hinged on the far edge, so they lift towards you
    pivot.position.set((i ? 0.024 : -0.022) - 0.19, FELT + 0.0008 + i * 0.0006, 0.525);
    pivot.rotation.y = i ? -0.13 : 0.1;
    k.position.z = 0.044;
    const hinge = new THREE.Group();
    hinge.add(k);
    pivot.add(hinge);
    scene.add(pivot);
    return hinge;
  });
  const mineAt = new THREE.Vector3(-0.19, FELT, 0.55);

  // ── the turn and the river, over and over ──
  const deck = new THREE.Vector3(0.2, FELT + 0.0072, -0.1), slots = [new THREE.Vector3(0.076, FELT + 0.0006, -0.1), new THREE.Vector3(0.138, FELT + 0.0006, -0.1)], muck = new THREE.Vector3(0.36, FELT + 0.004, -0.2);
  const dealt = ["2c", "Kd"].map((c) => {
    const k = card(c);
    k.position.copy(deck);
    k.visible = false;
    scene.add(k);
    return k;
  });
  // the river lies where the deck was: the stub sits further out
  slots[1].set(0.076, FELT + 0.0006, -0.005);
  const LOOP = 13, a = new THREE.Vector3();
  const slide = (k: THREE.Group, t: number, i: number) => {
    const go = span(t, 0, 0.62), e = 1 - Math.pow(1 - go, 3), flip = ease(span(t, 0.85, 1.35)), out = ease(span(t, i ? 6.4 : 9.6, i ? 7.1 : 10.3));
    k.visible = t > 0 && out < 1;
    k.position.lerpVectors(deck, slots[i], e);
    k.position.y += Math.sin(go * Math.PI) * 0.006 + Math.sin(flip * Math.PI) * 0.036;
    k.rotation.set(0, (1 - e) * 1.1 + (i ? 0.03 : -0.02), flip * Math.PI);
    if (flip === 1) k.position.y += 0.0006;
    if (out > 0) {
      k.position.lerp(a.copy(muck), out);
      k.position.y += Math.sin(out * Math.PI) * 0.01;
      k.rotation.y += out * 1.7;
    }
  };

  // ── chips: tossed, bounced, spun flat ──
  interface Chip { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; t: number; spin: number; tilt: number; ax: number; rest: number }
  const chips: Chip[] = [], tossed = new THREE.Group();
  scene.add(tossed);
  const toss = (from: THREE.Vector3) => {
    let c = chips.length < 14 ? null : chips.shift()!;
    if (!c) c = { m: new THREE.Mesh(chipM.geometry, chipM.material), p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, spin: 0, tilt: 0, ax: 0, rest: 0 };
    c.m.scale.copy(place.parts.chip.scale);
    c.m.castShadow = c.m.receiveShadow = true;
    const th = Math.random() * 6.28, r = 0.115 + Math.random() * 0.06, T = 0.52;
    a.set(Math.cos(th) * r * 1.25, FELT, 0.06 + Math.sin(th) * r * 0.8);
    if (a.z < -0.04) a.z = 0.16;
    c.p.copy(from);
    c.v.set((a.x - from.x) / T, (a.y - from.y) / T + 4.9 * T, (a.z - from.z) / T).multiplyScalar(0.94);
    Object.assign(c, { t: 0, spin: 9 + Math.random() * 6, tilt: 0.5 + Math.random() * 0.4, ax: Math.random() * 6.28, rest: 0 });
    tossed.add(c.m);
    chips.push(c);
  };
  const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);

  const rest = STOPS[5].rests[0];
  const base = setups(
    [0, path([
      { t: 0, pos: [0, -0.012, 1.565], at: [0, 0, 0.76], mm: 17, ap: 0.1 },
      { t: 1.1, pos: [0.0, -0.06, 1.5], at: [0, 0.02, 0.76], mm: 20, ap: 0.15 },
      { t: 3.1, pos: [0.36, -0.74, 1.02], at: [-0.05, 0.1, 0.78], mm: 34, ap: 0.75, focus: 0.72 },
      { t: rest, pos: [-0.42, -1.86, 1.5], at: [0.04, 0.3, 0.86], mm: 25, ap: 0.16, focus: 1.9, rest: true },
      { t: 6.3, pos: [-0.36, -1.95, 1.3], at: [0.04, 0.3, 1.14], mm: 25, ap: 0.16, focus: 1.6 },
      { t: 6.92, pos: [-0.2, -2.0, 1.2], at: [0.04, 0.3, 1.3], mm: 25, ap: 0.14, focus: 1.4 },
      { t: 7.25, pos: [-0.16, -1.9, 1.22], at: [0.04, 0.3, 1.32], mm: 25, ap: 0.16, focus: 1.2 },
      { t: STOPS[5].end, pos: [0.02, -1.036, 1.36], at: [0.02, -0.98, 1.36], mm: 34, ap: 0.12, focus: 0.056, rest: true },
    ])],
  );
  const seatShot = { ...newShot(), pos: at([0, -0.03, 1.575]), at: at([0, 0, 0.76]), fov: 62, roll: 0, focus: 0.8, ap: 0.03 };
  const L = look({ exposure: 1.95, contrast: 1.14, saturation: 1.0, shadows: [0.002, 0.0, 0.0], highlights: [0.004, 0.002, -0.004], bloom: 0.07, vignette: 0.34 });
  let peek = 0, seen = -1, sit = 0, clock = 0, idle = 5;
  const hit = new THREE.Vector3(), table = new THREE.Plane(Y, -FELT);
  return {
    scene,
    place,
    look: L,
    sway: 0.06,
    rim: [1.6, 1.0, 0.5, 0, 0.8, -0.5],
    bits: { card, felt: FELT },
    shot(u, out) {
      base(u, out);
      if (sit > 0.001) {
        const k = ease(sit);
        out.pos.lerp(seatShot.pos, k);
        out.pos.y += Math.sin(k * Math.PI) * 0.03;
        out.at.lerp(seatShot.at, k);
        out.fov += (seatShot.fov - out.fov) * k;
        out.focus += (seatShot.focus - out.focus) * k;
        out.ap *= 1 - k * 0.9;
      }
      return out;
    },
    update(c: Ctx) {
      sit = c.seated;
      const clear = sit > 0.55;
      play.visible = !clear;
      bare.value = clear ? 1 : 0;
      tossed.visible = !clear;
      const near = c.has && c.ray.ray.intersectPlane(table, hit) ? Math.max(0, 1 - hit.distanceTo(mineAt) / 0.5) : 0;
      // with nobody pointing, you check them yourself now and then
      const self = Math.max(0, Math.sin(c.time * 0.45 - 0.6) - 0.82) * 5;
      peek = damp(peek, Math.min(1, Math.max(near * 1.6, self)) * (sit > 0.05 ? 0 : 1), 5, c.dt);
      mine.forEach((h, i) => {
        h.rotation.x = -peek * (1.12 + i * 0.05) - Math.sin(c.time * 1.3 + i) * 0.012 * peek;
        h.parent!.position.x = (i ? 0.024 + 0.022 * peek : -0.022 - 0.012 * peek) - 0.19;
        h.parent!.visible = !clear;
      });
      clock += c.dt;
      const t = clock % LOOP;
      dealt.forEach((k, i) => {
        slide(k, t - 1 - i * 3.2, i);
        if (clear) k.visible = false;
      });
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen && sit < 0.1) {
        seen = c.clicks;
        toss(new THREE.Vector3(0.1 + c.mx * 0.4, 0.95, 0.95));
        idle = 7;
      }
      // someone across the table calls
      idle -= c.dt;
      if (idle < 0 && !clear) {
        idle = 5 + Math.random() * 4;
        const th = [0.45, 1.35, 2.2, 3.6][Math.floor(Math.random() * 4)];
        toss(new THREE.Vector3(Math.cos(th) * 0.7, 0.9, -Math.sin(th) * 0.7));
      }
      for (const k of chips) {
        k.t += c.dt;
        if (!k.rest) {
          k.v.y -= 9.81 * c.dt;
          k.p.addScaledVector(k.v, c.dt);
          if (k.p.y < FELT + 0.004) {
            k.p.y = FELT + 0.004;
            if (Math.abs(k.v.y) < 0.35) k.rest = k.t;
            k.v.y *= -0.28;
            k.v.x *= 0.35;
            k.v.z *= 0.35;
          }
        }
        // rolls round its edge as it dies
        const s = k.rest ? Math.max(0, 1 - (k.t - k.rest) / 0.7) : 1, tl = k.tilt * s * s * 0.5;
        k.ax += c.dt * k.spin * (1 + (1 - s) * 2.5) * (s > 0 ? 1 : 0);
        q.setFromAxisAngle(hit.set(Math.cos(k.ax), 0, Math.sin(k.ax)), tl);
        k.m.quaternion.copy(q);
        k.m.position.copy(k.p);
        k.m.position.y = k.rest ? FELT + Math.sin(tl) * 0.0195 : k.p.y;
      }
    },
  };
};
