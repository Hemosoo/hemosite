/**
 * Amazon, one floor for each summer.
 *
 * 2026  the sorting floor: 5,200 cards, one for each routing configuration.
 *       Nothing reaches them except along one belt, through a gauge; what
 *       doesn't fit is swept down the chute. A carriage does the filing.
 * 2025  the exchange: a lamp for every call in progress. Where the network is
 *       poor they flutter; a call that is lost to it turns red and stays red,
 *       and a flag goes up on the desk that missed it.
 * 2024  the press: titles in, pages out. The type is blank; the real titles
 *       aren't mine to show. The pages ride the belt out to the workshop.
 */
import * as THREE from "three";
import { damp, ease, span } from "../../stage/shot";
import { AIR, sky } from "../model";
import { add, at, box, dice, Line, many, page, plain, Spring, stuff, tweak } from "./parts";
import type { Beat, Kit, Life } from "./index";

const TINT: [number, number, number][] = [[0.44, 0.06, 0.03], [0.08, 0.15, 0.3], [0.1, 0.2, 0.09], [0.48, 0.3, 0.07]];

export function sorting(k: Kit): Life {
  const root = new THREE.Group(), r = dice(9), NX = 104, NZ = 50, W = 19.2, H = 3.9, X0 = -36.2, Z0 = 0.96, cw = W / NX, ch = H / NZ, Y = 19.75;
  const u = { uHand: { value: new THREE.Vector3(0, -99, 0) }, uHandK: { value: 0 }, uPick: { value: new THREE.Vector3(0, -99, 0) }, uOut: { value: 0 }, uGone: { value: new THREE.Vector3(0, -99, 0) }, uT: sky.uTime };
  const paper = tweak(plain(k, "works", [1, 1, 1], 0.82), "cards", u, {
    head: "uniform vec3 uHand, uPick, uGone; uniform float uHandK, uOut, uT;",
    vertex: `#ifdef USE_INSTANCING
 vec3 c0 = instanceMatrix[3].xyz; float d0 = distance(c0.xy, uHand.xy), ph = fract(sin(dot(c0.xy, vec2(41.3, 89.1))) * 4375.5);
 float w0 = exp(-d0 * d0 * 2.2) * uHandK; w0 *= .55 + .45 * sin(ph * 6.28 + uT * 2.);
 float sweep0 = c0.x + 36.2 - mod(uT * 1.3, 26.) + 2.; w0 = max(w0, exp(-sweep0 * sweep0 * 1.6) * .3 * ph);
 transformed.z += w0 * .24;
 if (distance(c0, uPick) < .03) transformed.z += uOut;
 if (distance(c0, uGone) < .03) transformed *= 0.;
#endif`,
  });
  const cards = many(root, box(cw * 0.86, 0.3, 1), paper, NX * NZ), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
  const cell = (i: number, j: number, h: number, o: THREE.Vector3) => at([X0 + (i + 0.5) * cw, Y, Z0 + j * ch + 0.006 + h / 2], o);
  const hs: number[] = [];
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const h = 0.022 + r() * 0.034, n = j * NX + i;
      hs.push(h);
      cards.setMatrixAt(n, M.compose(cell(i, j, h, v), q, s.set(1, h, 0.93 + r() * 0.12)));
      const l = 0.4 + r() * 0.3, t = r() < 0.085 ? TINT[Math.floor(r() * 4)] : null;
      cards.setColorAt(n, t ? c.setRGB(t[0], t[1], t[2]) : c.setRGB(l * 1.02, l * 0.94, l * 0.76));
    }

  // ── the carriage ──
  const brass = stuff(k, "works", "brass"), black = stuff(k, "works", "black"), red = stuff(k, "works", "red");
  const car = new THREE.Group(), head = new THREE.Group(), arm = new THREE.Group();
  add(car, box(0.13, 0.12, 4.35), black, [0, 0, 3.12]);
  for (const z of [1.1, 5.15]) {
    add(car, box(0.62, 0.2, 0.2), brass, [0, 0, z]);
    for (const x of [-0.2, 0.2]) add(car, new THREE.CylinderGeometry(0.075, 0.075, 0.06, 18).rotateX(Math.PI / 2), black, [x, -0.12, z]);
  }
  add(head, box(0.52, 0.34, 0.2), brass, [0, -0.02, 0]);
  add(head, box(0.44, 0.3, 0.02), black, [0, 0, 0.115]);
  add(arm, box(0.05, 0.9, 0.03), stuff(k, "works", "steel"), [0, -0.12, 0]);
  add(arm, box(0.15, 0.03, 0.07), red, [0, 0.33, 0]);
  const held = add(arm, box(cw * 0.86, 0.3, 0.04), red, [0, 0.5, 0.0]);
  head.add(arm);
  car.add(head);
  root.add(car);
  at([-30, 18.7, 0], car.position);
  let from = { i: 60, j: 20 }, to = { i: 18, j: 33 }, phase = 0, clockP = 0, x0 = -30, z0 = 2;
  const cellX = (i: number) => X0 + (i + 0.5) * cw, cellZ = (j: number) => Z0 + (j + 0.5) * ch;

  // ── the one way in ──
  const N = 6, slips = many(root, box(0.62, 0.42, 0.03), plain(k, "works", [1, 1, 1], 0.8), N, true), tabs = many(root, box(0.14, 0.42, 0.034), plain(k, "works", [1, 1, 1], 0.6), N);
  const path = new Line([[-34.95, 12.6, 1.66], [-27.55, 12.6, 1.66], [-27.4, 12.6, 1.6], [-27.36, 12.6, 1.05]]), drop = new Line([[-30.15, 12.6, 1.66], [-29.45, 11.95, 1.66], [-29.22, 11.62, 1.4], [-29.1, 11.3, 1.0], [-29.1, 11.1, 0.86]]);
  const paddle = new THREE.Group(), knock = new Spring(), lamp = plain(k, "works", [0.2, 0.18, 0.14], 0.4, { emit: [1, 1, 1] });
  add(paddle, box(0.66, 0.05, 0.2), red, [0.33, 0, 0.11]);
  add(paddle, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 14), brass, [0, 0, 0.1]);
  at([-30.42, 13.02, 1.64], paddle.position);
  root.add(paddle);
  add(root, new THREE.SphereGeometry(0.095, 18, 12), lamp, [-30.6, 12.6, 2.95]);
  const say = new THREE.Color(), hit = new THREE.Vector3(), front = new THREE.Plane(new THREE.Vector3(0, 0, 1), 19.57), a = new THREE.Vector3(), e = new THREE.Euler();
  const bad = (n: number) => (n * 7 + 3) % 4 === 1;
  return {
    root, on: [13, 23.4], also: [77, 99],
    update(b: Beat) {
      const on = b.has && b.ray.ray.intersectPlane(front, hit);
      if (on) u.uHand.value.copy(hit);
      u.uHandK.value = damp(u.uHandK.value, on ? 1 : 0, 4, b.dt);

      // fetch, carry, file
      clockP += b.dt;
      const T = [1.5, 0.42, 0.42, 1.5, 0.42, 0.42][phase], f = ease(clockP / T), A = phase < 3 ? from : to;
      if (phase === 0 || phase === 3) {
        car.position.x = x0 + (cellX(A.i) - x0) * f;
        head.position.y = z0 + (cellZ(A.j) - z0) * f;
        arm.position.z = 0;
        held.visible = phase === 3;
      } else {
        car.position.x = cellX(A.i);
        head.position.y = cellZ(A.j);
        const inn = phase === 1 || phase === 4 ? f : 1 - f;
        arm.position.z = -inn * 0.24;
        held.visible = phase === 2 || phase === 4;
      }
      if (clockP >= T) {
        clockP = 0;
        phase = (phase + 1) % 6;
        x0 = car.position.x;
        z0 = head.position.y;
        if (phase === 2) cell(from.i, from.j, hs[from.j * NX + from.i], u.uGone.value);
        if (phase === 0) {
          from = { i: Math.floor(Math.random() * NX), j: 4 + Math.floor(Math.random() * 42) };
          to = { i: Math.max(0, Math.min(NX - 1, from.i + Math.round((Math.random() - 0.5) * 70))), j: 4 + Math.floor(Math.random() * 42) };
          u.uGone.value.set(0, -99, 0);
        }
      }

      // the belt
      const SP = 1.62, V = 0.62, roll = b.time * V;
      let sweep = 0, light = 0;
      for (let i = 0; i < N; i++) {
        const n = Math.floor(roll / SP) - i, d = roll - n * SP, x = -34.95 + d, no = bad(n), past = x + 30.15;
        let yaw = 0, pitch = 0, size = 1;
        if (no && past > 0) {
          drop.at(past * 1.35, a);
          yaw = Math.min(1, past * 1.6) * 0.72;
          pitch = ease((past * 1.35 - 0.95) / 0.5) * 0.95;
          size = 1 - ease((past * 1.35 - 1.55) / 0.3);
        } else {
          path.at(d, a);
          pitch = ease((d - 7.4) / 0.4) * 1.4;
          size = 1 - ease((d - 7.75) / 0.25);
        }
        if (d < 0.25) size *= d / 0.25;
        q.setFromEuler(e.set(0, yaw, -pitch, "YXZ"));
        slips.setMatrixAt(i, M.compose(a, q, s.setScalar(Math.max(1e-4, size))));
        slips.setColorAt(i, c.setRGB(0.74, 0.69, 0.56));
        a.add(v.set(0.2, 0.001, 0).applyQuaternion(q));
        tabs.setMatrixAt(i, M.compose(a, q, s.setScalar(Math.max(1e-4, size))));
        tabs.setColorAt(i, c.setRGB(...(no ? TINT[0] : TINT[2])));
        if (no && past > -0.5 && past < 0.55) sweep = 1;
        if (Math.abs(x + 30.6) < 0.5) light = no ? 2 : 1;
      }
      for (const o of [slips, tabs]) {
        o.instanceMatrix.needsUpdate = true;
        o.instanceColor!.needsUpdate = true;
      }
      paddle.rotation.y = -0.1 - knock.step(sweep, 190, 15, b.dt) * 0.85;
      say.setRGB(...((light === 2 ? [5, 0.35, 0.12] : light ? [1.5, 2.6, 0.9] : [0.5, 0.34, 0.16]) as [number, number, number]));
      lamp.emissive.lerp(say, 1 - Math.exp(-14 * b.dt));
    },
  };
}

export function exchange(k: Kit): Life {
  const root = new THREE.Group(), COLS = 68, ROWS = 12;
  const u = { ...sky, uN: { value: new THREE.Vector2(COLS, ROWS) }, uT: { value: 0 } };
  const board = add(root, new THREE.PlaneGeometry(17, 3.1), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: "varying vec2 q; varying vec3 vV; void main(){ q = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vV = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec2 q; varying vec3 vV; uniform vec2 uN; uniform float uT; ${AIR}
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
float poor(float x, float t){ return smoothstep(.6, .82, n1(vec2(x * .11 - t * .09, 3.7 + t * .05))); }
void main(){
  vec2 g = q * uN, c = floor(g), f = (fract(g) - .5) * vec2(17. / uN.x, 3.1 / uN.y);
  float r = length(f), px = fwidth(r), rim = 1. - smoothstep(.052 - px, .052 + px, r), dot0 = 1. - smoothstep(.038 - px, .038 + px, r);
  if (rim < .01) discard;
  float id = h(c + 7.), P = 9. + 15. * id, s = uT + id * 400., n = floor(s / P), a = fract(s / P), k = h(c + n * 1.7);
  float len = .35 + .55 * k, up = smoothstep(0., .015, a) * (1. - smoothstep(len, len + .012, a));
  float mid = (n + len * .6) * P - id * 400., lost = step(.55, poor(c.x, mid)) * step(k, .62) * step(len * .6, a), bad = poor(c.x, uT);
  float flut = mix(1., .25 + .75 * h(vec2(floor(uT * 13.), id * 91.)), bad);
  vec3 lit = vec3(2.3, 1.35, .5) * up * flut * (.75 + .5 * id), red = vec3(3.6, .2, .06) * lost * smoothstep(1., .96, a);
  vec3 col = mix(vec3(.05, .035, .018), vec3(.03, .022, .016) + (lost > .5 ? red : lit) * (.55 + .45 * smoothstep(.04, .0, r)), dot0);
  gl_FragColor = vec4(air(col, vV), rim);
}`,
  }), [-28, 19.68, 8.4], false);
  board.renderOrder = 2;

  // a flag on every desk
  const red = plain(k, "works", [0.62, 0.05, 0.02], 0.7, { two: true }), wire = stuff(k, "works", "brass"), r = dice(4);
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.4, 0, 0, 0.6, 0, 0.3, 0.5, 0.012], 3));
  cloth.computeVertexNormals();
  const flags = k.model.info.desks.map(([x, y]) => {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.007, 0.007, 0.6, 6), wire).position.y = 0.3;
    add(g, cloth, red);
    at([x - 0.86, y + 0.33, 6.67], g.position);
    root.add(g);
    return { g, s: new Spring(), until: 0, next: 2 + r() * 14, x };
  });
  let clicks = -1, ring = -99, hub = 0;
  return {
    root, on: [15, 28], also: [77, 99],
    update(b: Beat) {
      u.uT.value = b.time;
      if (clicks < 0) clicks = b.clicks;
      if (b.clicks !== clicks) {
        clicks = b.clicks;
        ring = b.time;
        hub = -28 + b.mx * 8;
      }
      for (const f of flags) {
        // a press sends a call round every desk
        const wave = b.time - ring - Math.abs(f.x - hub) * 0.055;
        if (wave > 0 && wave < 0.08) f.until = b.time + 1.4;
        f.next -= b.dt;
        if (f.next < 0) {
          f.next = 11 + Math.random() * 16;
          f.until = b.time + 4.5;
        }
        const up = f.s.step(b.time < f.until ? 1 : 0, 150, 9, b.dt);
        f.g.rotation.z = -1.52 * (1 - up);
        f.g.rotation.y = up * Math.sin(b.time * 2 + f.x) * 0.12;
      }
    },
  };
}

export function press(k: Kit): Life {
  const root = new THREE.Group(), rolls = k.model.info.rolls, Y = 14.8, WIDE = 2.45, V0 = 1.15;
  const print = page(5), blank = k.model.info.mats.paper.color as [number, number, number];
  const sheetM = plain(k, "works", [0.92, 0.92, 0.92], 0.86, { two: true });
  sheetM.map = print;
  // the web: over and under each roll, tangent to tangent
  const sign = rolls.map((_, i) => (i === 0 ? -1 : i > rolls.length - 3 ? (i === rolls.length - 1 ? 1 : -1) : i % 2 ? 1 : -1));
  const pts: number[][] = [], th: number[] = [];
  for (let i = 0; i < rolls.length - 1; i++) {
    const [ax, az, ar] = rolls[i], [bx, bz, br] = rolls[i + 1], dx = bx - ax, dz = bz - az;
    th.push(Math.atan2(dz, dx) - Math.asin(Math.max(-1, Math.min(1, (sign[i + 1] * br - sign[i] * ar) / Math.hypot(dx, dz)))));
  }
  const on = (i: number, t: number) => [rolls[i][0] + sign[i] * rolls[i][2] * Math.sin(t), rolls[i][1] - sign[i] * rolls[i][2] * Math.cos(t)];
  rolls.forEach((_, i) => {
    const a = i ? th[i - 1] : th[0], z = i < th.length ? th[i] : 0;
    let d = z - a;
    while (d * sign[i] < -1e-6) d += sign[i] * Math.PI * 2;
    if (Math.abs(d) > Math.PI * 1.9) d = 0;
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.12));
    for (let j = 0; j <= n; j++) pts.push(on(i, a + (d * j) / n));
  });
  pts.push([-22.0, pts[pts.length - 1][1]]);
  const g = new THREE.BufferGeometry(), P: number[] = [], U: number[] = [], I: number[] = [];
  let L = 0;
  pts.forEach((p, i) => {
    if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    for (const s of [-1, 1]) {
      P.push(p[0], p[1], -(Y + (s * WIDE) / 2));
      U.push((s + 1) * 1.5, L / 1.16);
    }
    if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  });
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const webM = plain(k, "works", [0.92, 0.92, 0.92], 0.86, { two: true }), run = print.clone();
  run.needsUpdate = true;
  webM.map = run;
  add(root, g, webM);
  const plate = page(12), typeM = plain(k, "works", [0.7, 0.62, 0.5], 0.4, { metal: 0.6 }), rubber = plain(k, "works", [0.05, 0.055, 0.065], 0.55), steel = stuff(k, "works", "steel"), stock = plain(k, "works", blank, 0.85), brass = stuff(k, "works", "brass");
  plate.repeat.set(2, 1);
  typeM.map = plate;
  const drums = rolls.map(([x, z, rad], i) => {
    const d = new THREE.Group(), body = add(d, new THREE.CylinderGeometry(rad - 0.004, rad - 0.004, 2.7, 56, 1), i === 0 ? stock : rad > 0.5 ? rubber : rad > 0.4 ? typeM : steel);
    // the printed pattern runs round the drum, not along it
    body.rotation.x = Math.PI / 2;
    if (rad > 0.3)
      for (const s of [-1, 1])
        for (let a = 0; a < 3; a++) {
          const spoke = add(d, new THREE.BoxGeometry(rad * 1.7, 0.07, 0.03), brass);
          spoke.position.z = s * 1.36;
          spoke.rotation.z = (a * Math.PI) / 3;
        }
    at([x, Y, z], d.position);
    root.add(d);
    return d;
  });
  // the pages: folded off, along the table, down through the wall
  const { a, b: end } = k.model.info.belt as { a: number[]; b: number[] };
  const way = new Line([[-22.3, 14, 12.07], [-18.1, 14, 12.07], [-16.9, 14, a[2] + 0.03], [end[0], 14, end[2] + 0.03], [-4.9, 14, 4.86], [-4.2, 14, 4.42], [-3.9, 14, 3.6]]), N = 13, GAP = way.length / N;
  const sg = new THREE.PlaneGeometry(0.62, 0.9, 6, 1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), sp = sg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) sp.setY(i, Math.pow(Math.abs(sp.getZ(i)) / 0.31, 3) * 0.035 + 0.01);
  sg.computeVertexNormals();
  const sheets = many(root, sg, sheetM, N, true), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), p2 = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  let V = V0, dist = 0, clicks = -1;
  return {
    root, on: [20.4, 34], also: [77, 99],
    update(b: Beat) {
      if (clicks < 0) clicks = b.clicks;
      // a press runs it faster for a moment
      if (b.clicks !== clicks) {
        clicks = b.clicks;
        V = 4.2;
      }
      V = damp(V, V0, 0.55, b.dt);
      dist += V * b.dt;
      run.offset.y = -((dist / 1.16) % 1);
      drums.forEach((d, i) => (d.rotation.z = (sign[i] * dist) / rolls[i][2]));
      for (let i = 0; i < N; i++) {
        const x = ((((dist * 0.8 + i * GAP) % way.length) + way.length) % way.length);
        way.at(x, p);
        way.at(Math.min(way.length, x + 0.2), p2);
        const turn = Math.sin(i * 12.9) * 0.16;
        q.setFromEuler(e.set(0, turn, x < way.length - 0.25 ? Math.atan2(p2.y - p.y, p2.x - p.x) : -1.3, "YZX"));
        s.setScalar(Math.max(1e-4, Math.min(1, span(x, 0, 0.5), 1 - span(x, way.length - 0.7, way.length - 0.1))));
        sheets.setMatrixAt(i, M.compose(p, q, s));
      }
      sheets.instanceMatrix.needsUpdate = true;
    },
  };
}
