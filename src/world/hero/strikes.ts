/** Along the way: one thing in each room that has to be cut to get on. */
import * as THREE from "three";
import { Chips, Sparks, Wave } from "../../blade/bits";
import { Cleave } from "../../blade/cleave";
import { plain as flat } from "../../blade/slice";
import { ease, span } from "../../stage/shot";
import type { Kit } from "../life";
import { add, at, dice as chance, page, plain, stuff, tweak } from "../life/parts";
import { film } from "../script";
import { Since, type Barrier } from "./barriers";
import { Cords } from "./cords";
import { CUT, HIT } from "./score";

const floor = (z: number) => new THREE.Plane(new THREE.Vector3(0, 1, 0), -z), wall = (n: [number, number, number], d: number) => new THREE.Plane(new THREE.Vector3(...n), d);
const shade = (c: Cleave) => c.meshes.forEach((m) => (m.castShadow = m.receiveShadow = true));
const side = (p: THREE.Plane, v: THREE.Vector3) => Math.sign(p.distanceToPoint(v)) || 1;

/** The steam tunnel, shuttered. */
export function shutter(k: Kit): Barrier {
  const root = new THREE.Group(), O = at([-24, -0.5, -3.8]), W = 3.04, H = 3.3, g = new THREE.BoxGeometry(W, H, 0.045, 1, 88, 1), p = g.attributes.position;
  // rolled slats, the same on both faces
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.028 * Math.abs(Math.sin(((p.getY(i) + H / 2) / H) * 22 * Math.PI)));
  g.computeVertexNormals();
  const c = document.createElement("canvas"), x = c.getContext("2d")!, r = chance(8);
  c.width = c.height = 512;
  x.fillStyle = "#56675c";
  x.fillRect(0, 0, 512, 512);
  x.fillStyle = "#b9ab88";
  x.fillRect(0, 330, 512, 96);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = r() < 0.5 ? `rgba(40,30,22,${0.05 + r() * 0.2})` : `rgba(180,170,150,${0.03 + r() * 0.1})`;
    const y = r() * 512;
    x.fillRect(r() * 512, y, 1 + r() * 5, 3 + r() * 46 * (y / 512));
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const skin = plain(k, "works", [1, 1, 1], 0.46, { metal: 0.35 }), hot = plain(k, "works", [0.5, 0.5, 0.52], 0.35, { metal: 0.9, emit: [1, 1, 1] });
  skin.map = map;
  const A = CUT.shutter.plane, B = CUT.shutter2.plane, cl = new Cleave(flat(g), [skin, hot], { planes: [A.clone(), B.clone()], at: O, floors: [floor(-5.39), wall([1, 0, 0], 25.44), wall([-1, 0, 0], -22.56)], seconds: 3, bounce: 0.2, rub: 0.4, push: (q) => {
    const dx = q.x - O.x, dy = q.y - (O.y - 0.35);
    return { v: new THREE.Vector3(dx * 1.6, 0.8 + Math.max(0, dy) * 1.2, -7.2 - Math.abs(dx) * 1.4), w: new THREE.Vector3(-1.7 + dy * 0.4, dx * 1.5, -dx * 0.8) };
  } });
  shade(cl);
  root.add(cl.group);
  const sparks = new Sparks(120, 6, [7, 4.4, 2], 7, { from: at([-25.2, -0.5, -2.7]), to: at([-22.8, -0.5, -5.0]), dur: 0.08 }, new THREE.Vector3(0, 0.6, -2));
  root.add(sparks.mesh);
  // the first line opens a hair and waits for the second
  const s0 = new Since(HIT.shutter2), home = cl.meshes.map((m) => m.position.clone()), which = cl.meshes.map((m) => side(A, m.position));
  return {
    root, on: [8.6, 14.2],
    update(t, dt) {
      const c2 = s0.step(t, dt);
      cl.at(c2);
      if (c2 <= 0) cl.meshes.forEach((m, i) => m.position.copy(home[i]).addScaledVector(A.normal, which[i] * 0.02 * ease((t - HIT.shutter) * 14)));
      const h = t < HIT.shutter ? 0 : Math.exp(-(t - HIT.shutter) * 1.4);
      hot.emissive.setRGB(9 * h, 3 * h * h, 0.8 * h * h * h);
      sparks.at(c2 > 0 ? c2 : t > HIT.shutter ? (t - HIT.shutter) * 1.6 : -1);
    },
  };
}

/** 2026. The one card that doesn't fit, and it's coming off the belt at him. */
export function misfit(k: Kit): Barrier {
  const root = new THREE.Group(), W = 1.36, H = 2.1, O = at([-26.0, 12.7, 1.72]), s = new THREE.Shape();
  s.moveTo(-W / 2, -H / 2).lineTo(W / 2, -H / 2).lineTo(W / 2, H / 2 - 0.26).lineTo(W / 2 - 0.26, H / 2).lineTo(-W / 2, H / 2).closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015);
  g.clearGroups();
  const c = document.createElement("canvas"), x = c.getContext("2d")!, r = chance(3);
  c.width = 680;
  c.height = 1050;
  x.fillStyle = "#d9c79a";
  x.fillRect(0, 0, 680, 1050);
  x.fillStyle = "#a3301c";
  x.fillRect(0, 0, 680, 112);
  x.fillStyle = "rgba(70,86,110,.5)";
  for (let y = 170; y < 1010; y += 38) x.fillRect(38, y, 604, 2);
  // punched where nothing on this machine is looking
  x.fillStyle = "#2a231a";
  for (let j = 0; j < 22; j++) for (let i = 0; i < 24; i++) if (r() < 0.34) x.fillRect(46 + i * 25, 179 + j * 38, 11, 22);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const f = flat(g), p = f.attributes.position, uv = f.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
  f.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  const skin = plain(k, "works", [1, 1, 1], 0.86), pulp = plain(k, "works", [0.78, 0.7, 0.55], 0.9);
  skin.map = map;
  const P = CUT.card.plane, cl = new Cleave(f, [skin, pulp], { planes: [P.clone()], at: O, floors: [floor(0.615)], seconds: 4, bounce: 0.16, rub: 0.6, push: (q) => {
    const z = Math.sign(q.z - O.z) || 1;
    return { v: new THREE.Vector3(3.1, 0.9, z * 1.7), w: new THREE.Vector3(z * 1.1, -z * 2.6, -1.2) };
  } });
  shade(cl);
  root.add(cl.group);
  const chips = new Chips({ n: 60, size: [0.006, 0.02], colours: ["#d9c79a", "#a3301c"], floor: 0.62, ambient: 0.5, drag: 1.4, g: 6, each: (_i, q, a, v) => {
    a.set(O.x, 0.8 + q() * 2, O.z + (q() - 0.5) * 0.1);
    v.set(1 + q() * 3, q() * 2.4, (q() - 0.5) * 3.4);
  } });
  root.add(chips.mesh);
  const s0 = new Since(HIT.card), q = new THREE.Quaternion(), e = new THREE.Euler(), from = at([-31.6, 12.5, 2.7]), d = new THREE.Vector3();
  return {
    root, on: [14.35, 23],
    update(t, dt) {
      const c2 = s0.step(t, dt), G = cl.group;
      cl.at(c2);
      chips.at(c2 > 0 ? c2 : -1);
      if (c2 > 0) {
        G.position.set(0, 0, 0);
        G.quaternion.identity();
        G.scale.setScalar(1);
        return;
      }
      // off the end of the belt, end over end, square on by the time it matters
      const u = span(t, 14.42, HIT.card), n = 1 - u;
      q.setFromEuler(e.set(n * 2.2, n * 1.5, -n * 6.6));
      d.lerpVectors(from, O, u);
      d.y += 1.5 * u * n;
      const z = 0.25 + 0.75 * ease(u * 3);
      G.scale.setScalar(z);
      G.quaternion.copy(q);
      G.position.copy(d).sub(O.clone().multiplyScalar(z).applyQuaternion(q));
    },
  };
}

/** 2025. Every line in the exchange, in one knot. */
export function lines(k: Kit): Barrier {
  const root = new THREE.Group(), r = chance(21), n = 17, order = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5), D: [number, number, number][] = [[0.6, 0.05, 0.02], [0.72, 0.66, 0.52], [0.05, 0.05, 0.055], [0.12, 0.2, 0.26]];
  const cords = new Cords(order.map((j, i) => ({
    a: at([-35.4 + (i / (n - 1)) * 4.2, 10.75 + r() * 0.9, 10.45]), b: at([-35.0 + (j / (n - 1)) * 3.4, 10.85 + r() * 0.5, 5.95]),
    slack: 0.015 + r() * 0.05, r: 0.011 + r() * 0.007, colour: D[i % 5 === 4 ? 0 : i % 4],
  })), CUT.line.plane, plain(k, "works", [1, 1, 1], 0.5), { seconds: 3.5, floor: 5.9 });
  root.add(cords.mesh);
  // the knot itself: a few turns round the lot
  const turns = new THREE.Group(), red = plain(k, "works", [0.6, 0.05, 0.02], 0.5);
  for (let i = 0; i < 5; i++) {
    const o = add(turns, new THREE.TorusGeometry(0.34 + r() * 0.2, 0.013, 6, 34).rotateX(Math.PI / 2 + (r() - 0.5) * 0.9).rotateZ((r() - 0.5) * 0.5), red);
    o.scale.z = 0.55;
    o.position.set((r() - 0.5) * 0.5, (r() - 0.5) * 0.3, (r() - 0.5) * 0.1);
  }
  const mid = at([-33.35, 11.05, 8.55]);
  root.add(turns);
  const wave = new Wave();
  root.add(wave.mesh);
  const s0 = new Since(HIT.line), O = at([-33.1, 9.95, 7.95]), F = new THREE.Vector3(-0.25, 0.1, -1).normalize(), N = CUT.line.plane.normal;
  return {
    root, on: [15, 26],
    update(t, dt, time) {
      const c = s0.step(t, dt);
      cords.at(c, time);
      turns.position.copy(mid);
      turns.position.y = Math.max(5.95, mid.y - 4.9 * c * c);
      turns.rotation.z = Math.min(1.2, c * 2);
      turns.scale.y = 1 - 0.8 * span(c, 0.5, 0.8);
      // the wind of it goes on across the room
      wave.set(O, F, N, 1.1 + c * 13, c > 0 ? 0.9 * Math.exp(-c * 3.4) : 0, 0.24, 1.0);
      if (c > 0 && c < 0.05 && !film.rung) {
        film.rung = true;
        film.mouse.down++;
      }
      if (t < HIT.line - 1) film.rung = false;
    },
  };
}

/** 2024. A page the width of the press, straight across the way down. */
export function sheet(k: Kit): Barrier {
  const root = new THREE.Group(), W = 3.5, H = 3.05, O = at([-25.0, 12.86, 13.02]), uCurl = { value: 0 }, uT = { value: 0 };
  const g = flat(new THREE.BoxGeometry(W, H, 0.006, 26, 22, 1)), uv = g.attributes.uv as THREE.BufferAttribute;
  g.clearGroups();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.72);
  const m = tweak(plain(k, "works", [0.95, 0.94, 0.9], 0.88), "flutter", { uCurl, uT }, {
    head: "uniform float uCurl, uT;",
    vertex: "{ float ph = dot(modelMatrix[3].xyz, vec3(1.7, .0, .9)); float w = position.x * 3.1 + position.y * 1.7 + ph * 3.; transformed.z += uCurl * (.075 * sin(w + uT * 5.) + .16 * position.x * position.x + .05 * sin(position.y * 6. - uT * 7. + ph)); }",
  });
  m.map = page(5);
  const planes = [CUT.web1, CUT.web2, CUT.web3], r = chance(77), cl = new Cleave(g, [m, m], { planes: planes.map((c) => c.plane.clone()), at: O, floors: [floor(11.24)], seconds: 6, g: 1.7, bounce: 0.02, rub: 0.95, push: (q) => ({
    v: new THREE.Vector3((q.x - O.x) * 0.5 + (r() - 0.5) * 0.8, 0.35 + r() * 0.8, -0.5 - r() * 1.1), w: new THREE.Vector3(-1.1 - r() * 1.3, (r() - 0.5) * 1.6, (r() - 0.5) * 1.5), wait: r() * 0.12,
  }) });
  shade(cl);
  root.add(cl.group);
  const rail = add(root, new THREE.CylinderGeometry(0.045, 0.045, W + 0.5, 14).rotateZ(Math.PI / 2), stuff(k, "works", "walnut"), [-25, 12.86, 14.6]);
  rail.castShadow = false;
  const s0 = new Since(CUT.web3.impact), home = cl.meshes.map((q) => q.position.clone()), sides = cl.meshes.map((q) => planes.map((c) => side(c.plane, q.position)));
  return {
    root, on: [18, 34],
    update(t, dt, time) {
      const c = s0.step(t, dt);
      cl.at(c);
      if (c <= 0) cl.meshes.forEach((q, i) => {
        q.position.copy(home[i]);
        planes.forEach((s, j) => q.position.addScaledVector(s.plane.normal, sides[i][j] * 0.014 * ease((t - s.impact) * 12)));
      });
      const down = span(c, 1.4, 2.6);
      uCurl.value = c <= 0 ? 0.12 : 0.12 + 0.88 * ease(c * 2.5) * (1 - 0.72 * down);
      uT.value = c <= 0 ? time * 0.25 : c * (1 - down * 0.5);
    },
  };
}

/** Poker. The deck, thrown up at him, and every card of it cut. */
export async function deck(k: Kit): Promise<Barrier> {
  const root = new THREE.Group(), tex = await k.model.tex("cardm"), m = plain(k, "den", [0.92, 0.92, 0.92], 0.42), n = 14, w = 0.052, h = 0.0725, G = CUT.deck.plane;
  m.map = tex;
  // small and quick, so they take more of the lamp than the furniture does
  m.envMapIntensity = 3.4;
  const half = (face: number, s: number) => {
    // a slant across the card; each half has a front and a back
    const b = 0.026, q = s > 0 ? [[-w, -b], [w, b], [w, h], [-w, h]] : [[-w, -h], [w, -h], [w, b], [-w, -b]], P: number[] = [], U: number[] = [];
    for (const back of [0, 1])
      for (const t of back ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        const [x, y] = q[t], c = back ? 7 : face;
        P.push(x, y, back ? -0.0005 : 0.0005);
        U.push(((c % 4) + ((back ? -x : x) / w / 2) + 0.5) / 4, 1 - (Math.floor(c / 4) + 0.5 - y / h / 2) / 2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    g.computeVertexNormals();
    return g;
  };
  const faces = [0, 1, 4], sets = faces.flatMap((f) => [1, -1].map((s) => {
    const o = new THREE.InstancedMesh(half(f, s), m, n);
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return { o, s };
  }));
  const r = chance(61), from = at([30.62, -20.7, -4.78]), him = at([28.93, -21.72, -4.32]), F = Math.atan2(-0.45, 1), v = new THREE.Vector3(), all = Array.from({ length: n * 3 }, (_, i) => {
    const a = F + (r() - 0.5) * 1.9, d = 0.75 + r() * 0.42, p = him.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d));
    G.projectPoint(p, p);
    p.y += (r() - 0.5) * 0.04;
    const t0 = 60.32 + i * 0.006, T = HIT.deck - t0, u = p.clone().sub(from).divideScalar(T);
    u.y += 4.9 * T;
    return { p, t0, u, spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), rate: 9 + r() * 12, turn: r() * 6.3, off: new THREE.Vector3(r() - 0.5, r() * 0.8, r() - 0.5) };
  });
  const s0 = new Since(HIT.deck), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(), up = new THREE.Vector3(), lie = new THREE.Quaternion();
  return {
    root, on: [60.3, 64],
    update(t, dt) {
      const c = s0.step(t, dt);
      root.visible = !film.seated;
      sets.forEach(({ o, s }, j) => {
        for (let i = 0; i < n; i++) {
          const x = all[(j >> 1) * n + i], T = t - x.t0;
          if (c <= 0) {
            p.copy(from).addScaledVector(x.u, Math.max(0, T));
            p.y -= 4.9 * Math.max(0, T) ** 2;
            q.setFromAxisAngle(x.spin, x.turn + (t - HIT.deck) * x.rate);
          } else {
            // paper: it slows, and swings down
            const slow = (1 - Math.exp(-c * 2.4)) / 2.4;
            p.copy(x.p).addScaledVector(v.copy(x.u).setY(0), slow * 0.35).addScaledVector(x.off, slow * 1.6).addScaledVector(G.normal, s * slow * 0.7 * Math.sign(G.normal.y));
            p.y += 0.7 * slow - 1.15 * c * c * (1 / (1 + c * 0.7));
            const on = Math.hypot(p.x - 31, p.z - 20.42) < 1.12 ? -4.806 : -5.572;
            q.setFromAxisAngle(x.spin, x.turn + s * c * x.rate * 0.42);
            if (p.y < on + 0.1) {
              const f = Math.min(1, (on + 0.1 - p.y) / 0.1);
              up.set(0, 0, 1).applyQuaternion(q);
              lie.setFromUnitVectors(up, v.set(0, up.y < 0 ? -1 : 1, 0)).multiply(q);
              q.slerp(lie, f);
              p.y = Math.max(p.y, on + 0.002 + i * 0.0004);
            }
          }
          o.setMatrixAt(i, M.compose(p, q, one.setScalar(T > 0 ? 1 : 1e-4)));
        }
        o.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

/** The lift is only tied down. */
export function tether(k: Kit): Barrier {
  const root = new THREE.Group(), rope = new Cords([{ a: at([10.86, -14.98, -2.95]), b: at([10.72, -14.72, -5.5]), slack: 0, r: 0.021, colour: [0.62, 0.48, 0.29] }], CUT.rope.plane, plain(k, "tower", [1, 1, 1], 0.9), { seconds: 2.5, floor: -5.55 });
  root.add(rope.mesh);
  add(root, new THREE.TorusGeometry(0.06, 0.014, 8, 20), stuff(k, "tower", "brass"), [10.72, -14.72, -5.47]);
  const chips = new Chips({ n: 34, size: [0.003, 0.012], long: 4, colours: ["#b08a55", "#dcc08c"], floor: -5.54, ambient: 0.5, drag: 2, each: (_i, q, p, v) => {
    p.copy(at([10.78, -14.84, -4.2]));
    v.set((q() - 0.5) * 3, q() * 2.4, (q() - 0.5) * 3);
  } });
  root.add(chips.mesh);
  const s0 = new Since(HIT.rope);
  return {
    root, on: [64.5, 69.4],
    update(t, dt, time) {
      const c = s0.step(t, dt);
      rope.at(c, time * 0.3);
      chips.at(c > 0 ? c : -1);
    },
  };
}
/** Over the bench: one crescent, down through the streets he's about to be small enough to walk along. */
export function plunge(): Barrier {
  const root = new THREE.Group(), wave = new Wave(), s0 = new Since(HIT.dive), O = new THREE.Vector3(56, 24, -43), F = new THREE.Vector3(-1, -0.32, 0.22).normalize(), N = new THREE.Vector3(-0.22, 0, -1).normalize();
  root.add(wave.mesh);
  return {
    root, on: [40.3, 42],
    update(t, dt) {
      const c = s0.step(t, dt);
      wave.set(O, F, N, 14 + 130 * (1 - Math.exp(-c * 3)), c > 0 ? 1.2 * Math.exp(-c * 3.4) : 0, 0.24, 0.95);
    },
  };
}
