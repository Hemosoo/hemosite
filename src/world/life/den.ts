/**
 * Under the hoop. A hand of cards goes round the table while the fire burns;
 * if you've made a shot upstairs, the ball is down here. "Sit down" leans the
 * camera over this same cloth, which clears for the real game. Then the lift:
 * its floor, rail and lamp ride with the camera, and the counterweight passes
 * on the way up.
 */
import * as THREE from "three";
import { damp, ease, span } from "../../stage/shot";
import type { Eye } from "../route";
import { film } from "../script";
import { add, at, box, many, plain, stuff } from "./parts";
import type { Beat, Kit, Life } from "./index";

const CARDS = ["Ah", "Kd", "10s", "9c", "7d", "6h", "2c", "back"], C = [31, -20.42], FELT = -4.8145, BIG = 1.35;

export async function table(k: Kit): Promise<Life> {
  const root = new THREE.Group(), [ct, chipT] = await Promise.all([k.model.tex("cardm"), k.model.tex("chipm")]);
  const cardM = plain(k, "den", [0.9, 0.9, 0.9], 0.42), chipM = plain(k, "den", [0.95, 0.95, 0.95], 0.4);
  cardM.map = ct;
  chipM.map = chipT;
  const play = new THREE.Group();
  at([C[0], C[1], FELT], play.position);
  root.add(play);

  // ── cards: rounded, printed both sides ──
  const leaf = (c: string) => {
    const w = 0.0315 * BIG, h = 0.044 * BIG, r = 0.0036 * BIG, s = new THREE.Shape();
    s.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new THREE.ShapeGeometry(s, 4), p = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute, i = CARDS.indexOf(c);
    for (let j = 0; j < p.count; j++) uv.setXY(j, ((i % 4) + p.getX(j) / w / 2 + 0.5) / 4, 1 - (Math.floor(i / 4) + 0.5 - p.getY(j) / h / 2) / 2);
    return g;
  };
  const back = leaf("back").rotateX(-Math.PI / 2);
  const card = (c: string) => {
    const g = new THREE.Group(), up = new THREE.Mesh(back, cardM), dn = new THREE.Mesh(leaf(c).rotateX(Math.PI / 2), cardM);
    up.position.y = 0.0004;
    dn.position.y = -0.0004;
    for (const m of [up, dn]) {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    play.add(g);
    return g;
  };
  const deck = add(play, new THREE.BoxGeometry(0.063 * BIG, 0.012, 0.088 * BIG), plain(k, "den", [0.72, 0.7, 0.64], 0.8));
  deck.position.set(-0.36, 0.006, -0.3);
  deck.rotation.y = 0.5;
  const lid = new THREE.Mesh(back, cardM);
  lid.position.y = 0.0065;
  deck.add(lid);
  // six places; yours is the near one, to the camera's side
  const seats = [0, 1, 2, 3, 4, 5].map((i) => (-0.72 + i * 1.047) as number), names = ["9c", "6h", "2c", "Kd", "7d", "Ah", "10s"];
  const hands = seats.flatMap((a, i) => [0, 1].map((j) => ({ g: card(names[(i * 2 + j) % 7]), a, i, j })));
  const board = ["Ah", "10s", "6h", "Kd", "2c"].map((c, i) => ({ g: card(c), i }));

  // ── chips ──
  const disc = (n: number) => {
    const g = new THREE.CylinderGeometry(0.0195 * BIG, 0.0195 * BIG, 0.0034 * BIG, 30, 1), uv = g.attributes.uv as THREE.BufferAttribute, nn = g.attributes.normal, p = g.attributes.position, H = 576;
    for (let j = 0; j < p.count; j++)
      if (Math.abs(nn.getY(j)) > 0.5) uv.setXY(j, (n + 0.5 + (p.getX(j) / (0.0195 * BIG)) * 0.49) / 4, 1 - (256 + (p.getZ(j) / (0.0195 * BIG)) * 250) / H);
      else uv.setXY(j, (n + 0.02 + uv.getX(j) * 0.96) / 4, 1 - (516 + uv.getY(j) * 56) / H);
    return g;
  };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const rack: number[][][] = [[], [], [], []];
  let rnd = 7;
  const r = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
  seats.forEach((a) => {
    const n = 2 + Math.floor(r() * 3);
    for (let s = 0; s < n; s++) {
      const kind = Math.floor(r() * 4), tall = 2 + Math.floor(r() * 11), b = a + 0.17 + s * 0.062, d = 0.84 + (s % 2) * 0.055;
      for (let j = 0; j < tall; j++) rack[kind].push([Math.cos(b) * d + (r() - 0.5) * 0.003, (j + 0.5) * 0.0034 * BIG, -Math.sin(b) * d + (r() - 0.5) * 0.003, r() * 6]);
    }
  });
  const pot: { kind: number; to: THREE.Vector3; from: THREE.Vector3; t: number; yaw: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.1, s = seats[i % 6];
    pot.push({ kind: Math.floor(r() * 4), to: new THREE.Vector3(0.02 + Math.cos(a) * d, (i % 4) * 0.0046 + 0.0024, 0.25 + Math.sin(a) * d), from: new THREE.Vector3(Math.cos(s) * 0.72, 0.03, -Math.sin(s) * 0.72), t: 1.6 + Math.floor(i / 6) * 3.1 + (i % 6) * 0.34, yaw: r() * 6 });
  }
  const chips = rack.map((x, i) => {
    const n = x.length, o = many(play, disc(i), chipM, n + pot.filter((p) => p.kind === i).length, true);
    x.forEach(([a, b, c, y], j) => o.setMatrixAt(j, M.compose(v.set(a, b, c), q.setFromAxisAngle(up, y), one)));
    return { o, n };
  });

  // ── the fire ──
  const flame = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: "varying vec2 q; varying float s; void main(){ q = uv; s = position.z * 9.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 q; varying float s; uniform float t;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + 1.), f.x), f.y); }
void main(){ vec2 p = q; p.x += (n(vec2(p.x * 3. + s, p.y * 2.4 - t * 1.7)) - .5) * .5 * p.y; float w = n(vec2(p.x * 5. + s * 3., p.y * 3. - t * 2.6)) * .6 + n(vec2(p.x * 11. + s, p.y * 6. - t * 4.4)) * .4;
  float edge = smoothstep(0., .2, p.x) * smoothstep(1., .8, p.x), f = smoothstep(p.y * 1.05, p.y * .75 + .02, w * edge * (1.05 - p.y * .35)) * smoothstep(0., .06, p.y);
  gl_FragColor = vec4(mix(vec3(2.2, .32, .03), vec3(4.2, 1.7, .4), smoothstep(.55, 0., p.y) * f) * f, 1.); }`,
  });
  for (let i = 0; i < 4; i++) {
    const o = add(root, new THREE.PlaneGeometry(0.52, 0.5 - (i % 2) * 0.12).translate(0, 0, i * 0.13), flame, [30.8 + (i % 3) * 0.2, -24.93 + i * 0.03, -5.02 - (i % 2) * 0.06], false);
    o.position.z -= i * 0.13;
  }

  // ── the ball that came down ──
  const lost = k.model.parts.ball.clone();
  lost.position.copy(at([29.35, -18.55, -5.6 + 0.026 + 0.1195]));
  lost.rotation.set(0.7, 0.4, 1.9);
  root.add(lost);

  const LOOP = 26, seat = { pos: at([C[0], C[1] - 0.02, FELT + 1.16]), at: at([C[0], C[1], FELT]) }, a = new THREE.Vector3(), b0 = new THREE.Vector3(), e = new THREE.Euler();
  let clock = 9, peek = 0, sit = 0;
  const mine = new THREE.Vector3(), felt = new THREE.Plane(up, -FELT), hit = new THREE.Vector3();
  const from = deck.position.clone().setY(0.014);
  return {
    root, on: [55, 68],
    camera(x: Eye, seated: number) {
      sit = seated;
      if (seated < 0.001) return;
      const s = ease(seated);
      x.pos.lerp(seat.pos, s);
      x.pos.y += Math.sin(s * Math.PI) * 0.12;
      x.at.lerp(seat.at, s);
      x.fov += (62 - x.fov) * s;
      x.focus += (1.1 - x.focus) * s;
      x.ap *= 1 - s;
    },
    update(b: Beat) {
      flame.uniforms.t.value = b.time;
      lost.visible = film.made;
      play.visible = sit < 0.55;
      if (!play.visible) return;
      clock += b.dt;
      const t = clock % LOOP, gone = ease(span(t, 23.4, 24.6));
      mine.set(Math.cos(seats[0]) * 0.6, 0, -Math.sin(seats[0]) * 0.6).add(play.position);
      const near = b.has && b.ray.ray.intersectPlane(felt, hit) ? Math.max(0, 1 - hit.distanceTo(mine) / 0.55) : 0, self = Math.max(0, Math.sin(b.time * 0.42) - 0.8) * 5;
      peek = damp(peek, t > 3.4 && t < 23 ? Math.min(1, Math.max(near * 1.7, self)) : 0, 5, b.dt);
      for (const h of hands) {
        const f = span(t, 0.2 + (h.i + h.j * 6) * 0.17, 0.75 + (h.i + h.j * 6) * 0.17), s = 1 - (1 - f) ** 3, side = (h.j - 0.5) * 0.062;
        // someone folds, now and then
        const fold = h.i === 2 || h.i === 5 ? ease(span(t, 7 + h.i, 7.7 + h.i)) : 0, out = Math.max(gone, fold);
        a.set(Math.cos(h.a) * 0.6 + Math.sin(h.a) * side, 0.002 + h.j * 0.0012, -Math.sin(h.a) * 0.6 + Math.cos(h.a) * side);
        h.g.position.lerpVectors(from, a, s);
        h.g.position.y += Math.sin(f * Math.PI) * 0.012;
        if (out > 0) h.g.position.lerp(b0.set(-0.42 + h.j * 0.02, 0.004 + h.i * 0.001, 0.02 + h.i * 0.006), out);
        h.g.rotation.set(0, h.a + Math.PI / 2 + (h.j ? 0.08 : -0.06) + (1 - s) * 2 + out * 1.4, 0);
        if (h.i === 0) {
          // the near edge lifts towards you
          h.g.rotation.set(0, h.a - Math.PI / 2 + (h.j ? -0.12 : 0.1), 0);
          h.g.rotateX(-peek * 1.12);
          h.g.position.y += Math.sin(peek * 1.12) * 0.044 * BIG;
          h.g.position.x -= Math.cos(h.a) * 0.03 * peek;
        }
        h.g.visible = f > 0;
      }
      for (const c of board) {
        const t0 = [6.2, 6.4, 6.6, 11.4, 16.2][c.i], f = span(t, t0, t0 + 0.6), s = 1 - (1 - f) ** 3, flip = ease(span(t, t0 + 0.75, t0 + 1.2));
        a.set((c.i - 2) * 0.1 + 0.02, 0.002, 0.0);
        c.g.position.lerpVectors(from, a, s);
        c.g.position.y += Math.sin(flip * Math.PI) * 0.05;
        if (gone > 0) c.g.position.lerp(b0.set(-0.42, 0.006, 0.03), gone);
        c.g.quaternion.setFromEuler(e.set(0, (1 - s) * 0.9 + gone * 0.8, (flip - gone) * Math.PI));
        c.g.visible = f > 0;
      }
      const count = chips.map((c) => c.n);
      for (const p of pot) {
        const f = span(t, p.t, p.t + 0.55), won = ease(span(t, 21.4, 22.4));
        a.lerpVectors(p.from, p.to, f);
        a.y += Math.sin(f * Math.PI) * 0.1;
        // the winner rakes it in
        a.lerp(b0.set(Math.cos(seats[3]) * 0.66 + p.to.x * 0.8, p.to.y, -Math.sin(seats[3]) * 0.66 + (p.to.z - 0.25) * 0.8), won);
        q.setFromEuler(e.set((1 - f) * 5 * (f > 0 ? 1 : 0), p.yaw, 0));
        chips[p.kind].o.setMatrixAt(count[p.kind]++, M.compose(a, q, v.setScalar(f > 0 && t < 24.8 ? 1 : 1e-4)));
      }
      chips.forEach((c) => (c.o.instanceMatrix.needsUpdate = true));
    },
  };
}

export function lift(k: Kit): Life {
  const root = new THREE.Group(), car = new THREE.Group(), brass = stuff(k, "tower", "brass"), black = stuff(k, "tower", "black"), wood = stuff(k, "tower", "walnut");
  add(car, box(2.34, 2.34, 0.07), wood, [0, 0, -0.035]);
  add(car, box(2.4, 2.4, 0.1), wood, [0, 0, 2.55]);
  for (const x of [-1.13, 1.13]) for (const y of [-1.13, 1.13]) add(car, box(0.06, 0.06, 2.55), brass, [x, y, 1.27]);
  for (const [x, y, w, d] of [[0, 1.12, 2.26, 0.045], [1.12, 0, 0.045, 2.26]]) {
    add(car, box(w, d, 0.045), brass, [x, y, 0.98]);
    add(car, box(w, d, 0.16), black, [x, y, 0.1]);
  }
  // the folding gate on the landing side
  const gate = Array.from({ length: 12 }, () => add(car, box(0.018, 0.018, 2.4), brass, [-1.12, 0, 1.25]));
  const lamp = plain(k, "tower", [0.5, 0.46, 0.36], 0.4, { emit: [5.2, 3.5, 1.9] });
  add(car, new THREE.SphereGeometry(0.12, 20, 12, 0, 6.3, Math.PI / 2, Math.PI / 2), lamp, [0, 0, 2.5], false);
  const glow = new THREE.PointLight("#ffc98c", 0, 5, 2);
  at([0, 0, 2.2], glow.position);
  car.add(glow);
  root.add(car);
  // the shaft going by: guide rails on their brackets, a ladder, a line of caged bulbs
  for (const x of [-0.62, 0.62]) add(root, box(0.07, 0.09, 5.4), black, [9.7 + x, -13.27, -2.9]);
  for (let i = 0; i < 6; i++) add(root, box(1.5, 0.05, 0.07), black, [9.7, -13.24, -5.1 + i * 0.95]);
  for (const y of [-15.62, -15.2]) add(root, box(0.05, 0.04, 5.4), black, [10.94, y, -2.9]);
  for (let i = 0; i < 17; i++) add(root, box(0.03, 0.42, 0.03), black, [10.94, -15.41, -5.4 + i * 0.31]);
  add(root, box(0.03, 0.03, 5.4), brass, [11.02, -14.1, -2.9]);
  for (let i = 0; i < 4; i++) add(root, new THREE.SphereGeometry(0.055, 14, 10), lamp, [10.96, -14.1, -4.55 + i * 1.3], false);
  const cable = [-0.1, 0.1].map((x) => add(root, new THREE.CylinderGeometry(0.014, 0.014, 60, 6), black, [9.7 + x, -14.6, 0], false));
  const weight = add(root, box(1.1, 0.16, 1.7), black, [9.7, -13.42, 0]);
  return {
    root, on: [64.5, 76],
    update({ t, eye }) {
      const ride = t < 68.3 ? -5.55 : t > 73.8 ? 46 : Math.max(-5.55, Math.min(46, eye.pos.y - 1.66));
      at([9.7, -14.6, ride], car.position);
      cable.forEach((c) => (c.position.y = ride + 32.5));
      weight.position.y = 41 - ride;
      const open = Math.max(1 - ease((t - 68.2) / 0.7), ease((t - 73.2) / 0.6));
      gate.forEach((g, i) => (g.position.z = -1.1 + (i / 11) * 2.2 * (1 - open * 0.86)));
      glow.intensity = t > 67 && t < 74.6 ? 0.25 + 3.2 * (1 - ease((ride + 3.4) / 3)) : 0;
    },
  };
}
