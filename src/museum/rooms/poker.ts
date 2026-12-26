/**
 * Poker: a table that builds itself. A walnut bud rises out of a stone drum,
 * opens into nine felted petals, and nine sections of rail come up on their
 * own legs to close the circle, each already carrying its chips. The deck
 * was in the middle all along. Every hand, the cards are gathered, a wave
 * runs round the petals, and it deals again. Sit down and the real game is
 * dealt on this same felt.
 */
import * as THREE from "three";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { clamp01, damp, ease, newShot, path, span } from "../../stage/shot";
import { at } from "../../stage/screens";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";
import { firstMesh, motor, Spring, STAND, sun } from "./parts";
import { IN, page } from "../wall";

const CARDS = ["Ah", "Kd", "10s", "9c", "7d", "6h", "2c", "back"];

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "petals", macro: { walnut: 0.25, felt: 0.1, railpad: 0.3, plas: 0.1, floor: 0.2, cardm: 0, chipm: 0 }, keys: [[0, 0, 4.6, 1.4]] }, gl);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.8, 0.9, 1.05).multiplyScalar(2.6);
  scene.add(place.group);
  sun(scene, place, 13, "#ffe6c4", [0, 0, 0.8], [2.7, 2.6]);
  const N = place.info.n as number, H = place.info.H as number, r0 = place.info.r0 as number;
  const L = look({ exposure: 1.0, contrast: 1.1, saturation: 1.02, bloom: 0.035, vignette: 0.2, ao: 0.8, aoR: 0.22 });
  const steel = place.live({ color: [0.62, 0.63, 0.64], rough: 0.2, metal: 1 });

  const column = place.parts.column, hub = place.parts.hub;
  const petals = Array.from({ length: N }, (_, i) => {
    const o = place.parts[`petal${i}`], a = ((i + 0.5) / N) * Math.PI * 2, hinge = new THREE.Group();
    // hinge about the tangent at its root
    const p = o.position.clone();
    hinge.position.copy(p);
    hinge.rotation.y = a;
    o.position.set(0, 0, 0);
    o.rotation.y = -a;
    hinge.add(o);
    const carry = new THREE.Group();
    carry.position.copy(p);
    hinge.position.set(0, 0, 0);
    carry.add(hinge);
    scene.add(carry);
    return { carry, hinge, o, a, s: new Spring(), y: p.y };
  });
  const post = new THREE.CylinderGeometry(0.0085, 0.0085, 1, 14).translate(0, -0.5, 0), pad = new THREE.CylinderGeometry(0.026, 0.026, 0.008, 24);
  const chipG = [0, 1, 2, 3].map((k) => firstMesh(place.parts[k === 1 ? "chip" : `chip${k}`]));
  ["chip", "chip0", "chip2", "chip3", "mycards"].forEach((n) => place.parts[n]?.removeFromParent());
  const cs = place.parts.chip.scale.x;
  const rails = Array.from({ length: N }, (_, i) => {
    const o = place.parts[`rail${i}`], a = ((i + 0.5) / N) * Math.PI * 2, legs = [-0.2, 0.2].map((d) => {
      const m = new THREE.Mesh(post, steel), f = new THREE.Mesh(pad, steel);
      m.castShadow = true;
      f.position.set(Math.cos(a + d) * 0.93, 0.004, -Math.sin(a + d) * 0.93);
      m.position.set(f.position.x, 0, f.position.z);
      scene.add(m, f);
      return m;
    });
    // its chips stand on the walnut ledge
    const stacks = new THREE.Group();
    const seed = (x: number) => ((Math.sin(x * 91.7 + i * 13.1) * 43758.5) % 1 + 1) % 1;
    for (let s = 0; s < 5; s++) {
      if (seed(s + 9) < 0.22 && i !== 6) continue;
      const n = 3 + Math.floor(seed(s) * 13), g = chipG[Math.floor(seed(s + 3) * 4)], d = a + (s - 2) * 0.054, m = new THREE.InstancedMesh(g.geometry, g.material, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let k = 0; k < n; k++) m.setMatrixAt(k, M.compose(new THREE.Vector3(Math.cos(d) * 0.803 + (seed(k + s * 7) - 0.5) * 0.0014, k * 0.00334, -Math.sin(d) * 0.803 + (seed(k + s * 5) - 0.5) * 0.0014), q.setFromEuler(e.set(0, seed(k * 3 + s) * 6.28, 0)), new THREE.Vector3(cs, cs, cs)));
      m.castShadow = m.receiveShadow = true;
      stacks.add(m);
    }
    scene.add(stacks);
    return { o, a, legs, y: o.position.y, stacks };
  });

  // ── cards ──
  const backM = firstMesh(place.parts.mycards), ks = place.parts.mycards.scale;
  const card = (c: string) => {
    const g = new THREE.Group(), up = new THREE.Mesh(backM.geometry, backM.material), dn = new THREE.Mesh(backM.geometry.clone(), backM.material), uv = dn.geometry.attributes.uv.clone() as THREE.BufferAttribute, i = CARDS.indexOf(c);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + ((i % 4) - 3) / 4, uv.getY(k) + (Math.floor(i / 4) - 1) / 2);
    dn.geometry.setAttribute("uv", uv);
    dn.rotation.z = Math.PI;
    dn.position.y = -0.0002;
    up.castShadow = dn.castShadow = true;
    g.add(up, dn);
    g.scale.copy(ks);
    scene.add(g);
    return g;
  };
  const deck = new THREE.InstancedMesh(backM.geometry, backM.material, 24), dm = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) deck.setMatrixAt(i, dm.compose(new THREE.Vector3(Math.sin(i * 5.1) * 0.0004, i * 0.00042, Math.cos(i * 3.7) * 0.0004), new THREE.Quaternion(), ks));
  deck.castShadow = deck.receiveShadow = true;
  scene.add(deck);
  interface Dealt { k: THREE.Group; to: THREE.Vector3; ry: number; at: number; flip: number; mine: number }
  const hands: Dealt[] = [];
  const MY = 6;
  // two each, then five down the middle on the near side
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < N; i++) {
      const s = (i + MY + 1) % N, a = ((s + 0.5) / N) * Math.PI * 2, d = a + (r ? 0.032 : -0.028);
      hands.push({ k: card(s === MY ? (r ? "6h" : "9c") : "back"), to: new THREE.Vector3(Math.cos(d) * 0.63, 0, -Math.sin(d) * 0.63), ry: a - Math.PI / 2 + (r ? -0.1 : 0.07), at: 0.2 + (r * N + i) * 0.085, flip: 0, mine: s === MY ? r + 1 : 0 });
    }
  ["7d", "Ah", "10s", "2c", "Kd"].forEach((c, i) => hands.push({ k: card(c), to: new THREE.Vector3((i - 2) * 0.069, 0, 0.225), ry: Math.sin(i * 9) * 0.03, at: 2.6 + (i < 3 ? i * 0.13 : 1.5 + (i - 3) * 1.6), flip: 1, mine: 0 }));
  const LOOP = 17;

  const enter = page(scene, [0, -6.4, 0], L.exposure, "cross");
  page(scene, [0, 6.4, 0], L.exposure, "blank").at(-9);
  const rest = STOPS[5].rests[0], end = STOPS[5].end;
  const base = path([
    { t: 0, pos: [0, -6.4 - STAND, 1.5], at: [0, -2, 1.5], mm: 24, ap: 0 },
    { t: 1.4, pos: [0, -4.1, 1.2], at: [0, 0, 0.75], mm: 28, ap: 0.08 },
    { t: 4.0, pos: [1.7, -2.0, 1.25], at: [0, 0, 0.72], mm: 27, ap: 0.12 },
    { t: rest, pos: [-0.8, -2.05, 1.66], at: [-0.06, 0.0, 0.7], mm: 25, ap: 0.08, focus: 2.0, rest: true },
    { t: 7.9, pos: [-1.75, 0.6, 1.55], at: [-0.4, 4.6, 1.5], mm: 25, ap: 0.05 },
    { t: 8.7, pos: [0, 3.4, 1.5], at: [0, 8, 1.5], mm: 24, ap: 0 },
    { t: end, pos: [0, 6.4 - STAND, 1.5], at: [0, 11, 1.5], mm: 24, ap: 0 },
  ]);
  const seat = { ...newShot(), pos: at([0, -0.03, 1.72]), at: at([0, 0, H]), fov: 58, focus: 0.95, ap: 0.02 };
  let sit = 0, clock = 0, seen = -1, peek = 0;
  const top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -H), hit = new THREE.Vector3(), mineA = ((MY + 0.5) / N) * Math.PI * 2, mineP = new THREE.Vector3(Math.cos(mineA) * 0.63, H, -Math.sin(mineA) * 0.63), v = new THREE.Vector3(), tilt = new THREE.Quaternion(), ax = new THREE.Vector3();
  return {
    scene, place, look: L, sway: 0.1,
    shot(u, out) {
      base(u, out);
      if (sit > 0.001) {
        const k = ease(sit);
        out.pos.lerp(seat.pos, k);
        out.pos.y += Math.sin(k * Math.PI) * 0.05;
        out.at.lerp(seat.at, k);
        out.fov += (seat.fov - out.fov) * k;
        out.focus += (seat.focus - out.focus) * k;
      }
      return out;
    },
    update(c: Ctx) {
      const u = c.u, still = !c.moving && Math.abs(u - rest) < 0.5;
      sit = c.seated;
      const clear = sit > 0.5;
      enter.at(u - IN);
      // ── it builds ──
      const rise = motor((u - 0.9) / 1.7), turn = motor((u - 0.9) / 2.3), spin = (1 - turn) * -2.4, low = (H - 0.2) * (1 - rise);
      column.position.y = -low;
      column.rotation.y = hub.rotation.y = spin;
      hub.position.y = H - low;
      deck.position.set(0, H + 0.0006 - low, 0);
      deck.rotation.y = spin;
      clock = u < 5 ? 0 : clock + c.dt;
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen && still && !clear && clock > 6 && clock < LOOP - 3) clock = LOOP - 3;
      seen = c.clicks;
      if (clock > LOOP) clock = 0;
      // between hands a wave goes round
      const w = clock - (LOOP - 1.7);
      petals.forEach((p, i) => {
        const open = motor((u - 2.3 - i * 0.075) / 1.35), wave = w > 0 ? Math.sin(Math.PI * clamp01((w - i * 0.09) / 0.6)) * 0.16 : 0;
        const a = p.s.to((1 - open) * (Math.PI / 2 - 0.02) + wave, 160, 17, c.dt);
        p.hinge.rotation.set(0, 0, 0);
        p.hinge.quaternion.setFromAxisAngle(ax.set(0, 1, 0), p.a + spin).multiply(tilt.setFromAxisAngle(v.set(0, 0, 1), a));
        p.carry.position.set(Math.cos(p.a + spin) * r0, p.y - low, -Math.sin(p.a + spin) * r0);
      });
      rails.forEach((r, i) => {
        const e = motor((u - 3.5 - ((i * 4) % N) * 0.09) / 1.25), down = (1 - e) * (H - 0.13), push = Math.sin(Math.PI * clamp01((e - 0.82) / 0.18)) * 0.012;
        r.o.position.set(Math.cos(r.a) * (0.87 + push), r.y - down, -Math.sin(r.a) * (0.87 + push));
        r.stacks.position.y = H + 0.0102 - down;
        r.legs.forEach((m) => {
          m.position.y = H - 0.11 - down;
          m.scale.y = Math.max(0.01, H - 0.11 - down);
        });
        r.stacks.visible = !clear;
      });
      // ── it deals ──
      const near = still && c.has && c.ray.ray.intersectPlane(top, hit) ? Math.max(0, 1 - hit.distanceTo(mineP) / 0.4) : 0;
      peek = damp(peek, Math.min(1, near * 1.7 + Math.max(0, Math.sin(c.time * 0.5) - 0.86) * 5) * +(clock > 2.4 && clock < LOOP - 3.2), 5, c.dt);
      const back = span(clock, LOOP - 2.7, LOOP - 1.9);
      hands.forEach((d, i) => {
        const t = clock - d.at, go = 1 - Math.pow(1 - clamp01(t / 0.5), 3), f = d.flip ? ease(span(t, 0.5, 0.9)) : 0, home = ease(clamp01(back * 1.5 - (i / hands.length) * 0.5)), k = go * (1 - home);
        d.k.visible = u > 4.8 && clock > 0 && t > 0 && home < 1 && !clear;
        d.k.position.copy(d.to).multiplyScalar(k);
        d.k.position.y = H + 0.0009 + (d.mine === 2 ? 0.0007 : 0) + (1 - k) * 0.011 + Math.sin(f * Math.PI) * 0.036 + Math.sin(home * Math.PI) * 0.02;
        d.k.rotation.set(0, d.ry + (1 - k) * 2.2, f * (1 - home) * Math.PI);
        if (d.mine && peek > 0.001) {
          // lifted by the near edge, for you alone
          const a = peek * (1.05 + d.mine * 0.05);
          d.k.quaternion.setFromAxisAngle(ax.set(0, 1, 0), d.ry).multiply(tilt.setFromAxisAngle(v.set(1, 0, 0), -a));
          d.k.position.y += Math.sin(a) * 0.044;
          d.k.position.z -= (1 - Math.cos(a)) * 0.044;
          d.k.position.x += (d.mine === 2 ? 0.02 : -0.016) * peek;
        }
      });
      deck.visible = !clear;
    },
  };
};
