/** The swordsman, the sword, and everything they do to the world on the way through it. */
import * as THREE from "three";
import { damp } from "../../stage/shot";
import { kata, newPose, type Kata, type Pose } from "../../blade/kata";
import { Body } from "../../blade/man";
import { Aura, Trail } from "../../blade/trail";
import type { Beat, Kit, Life } from "../life";
import { sky } from "../model";
import { K, outOf, SWITCH } from "../route";
import { film } from "../script";
import { block, gate, type Barrier } from "./barriers";
import { cast } from "./cast";
import { newPrint, type PrintState } from "./print";
import { ground, HIT, HITS, KEYS, LAMPS, LEAP, moves, RIDE, slowAt, stature } from "./score";

export interface Hero extends Life {
  /** Which picture is about to be drawn: the workshop round us, here, or the bench. */
  pass(w: "out" | "here" | "in" | "none"): void;
  print: PrintState;
}
const clamp = THREE.MathUtils.clamp;
export async function hero(k: Kit): Promise<Hero> {
  const barriers: Barrier[] = [await block(k), gate(k)];
  const C = await cast(k.model), { man, sword, dress, lit: L } = C, root = new THREE.Group(), fx = new THREE.Group();
  root.add(C.root, fx);
  barriers.forEach((b) => fx.add(b.root));
  const body = new Body(man, KEYS, ground), seq = moves(body).map((m) => ({ on: m.on, k: kata(m.items) as Kata }));
  const arc = new Trail(), wake = new Trail({ wake: true }), aura = new Aura();
  // these live in his own metres too
  C.root.add(arc.mesh, wake.mesh, aura.mesh);
  const P = newPose(), Was = newPose(), vel = new THREE.Vector3(), wind = new THREE.Vector3(), home = new THREE.Vector3(), v = new THREE.Vector3(), cam = new THREE.PerspectiveCamera();
  let size = 1, lift = 0, look = 0, nod = 0, shadeK = 0;
  const past: { t: number; p: Pose }[] = Array.from({ length: 40 }, () => ({ t: -99, p: newPose() }));
  let head = 0;
  /** The sword at a moment, if it's his to swing then. */
  const drawn = (t: number, out: Pose) => {
    for (const s of seq) if (t >= s.on[0] && t <= s.on[1]) return s.k.at(t, out), true;
    return false;
  };
  const lamps = (t: number) => {
    let i = 0;
    while (i < LAMPS.length - 2 && t >= LAMPS[i + 1].t) i++;
    const a = LAMPS[i], b = LAMPS[i + 1], u = clamp((t - a.t) / (b.t - a.t), 0, 1), e = u * u * (3 - 2 * u), S = u < 0.5 ? a.set : b.set, mix = (x: readonly number[], y: readonly number[], o: THREE.Vector3) => o.set(x[0] + (y[0] - x[0]) * e, x[1] + (y[1] - x[1]) * e, x[2] + (y[2] - x[2]) * e);
    mix(a.key, b.key, v);
    L.uKey.value.set(v.x, v.z, -v.y);
    mix(a.keyC, b.keyC, L.uKeyC.value);
    mix(a.rim, b.rim, v);
    L.uRim.value.set(v.x, v.z, -v.y);
    mix(a.rimC, b.rimC, L.uRimC.value);
    C.into(S, (a.env + (b.env - a.env) * e) * k.model.sets[S].u.uEnv.value);
    shadeK = a.shade + (b.shade - a.shade) * e;
  };
  const balls = () => {
    const B = man.bones, S = sky.uBody.value, m = C.root.matrixWorld, put = (i: number, b: THREE.Matrix4, x: number, y: number, z: number, r: number) => {
      v.set(x, y, z).applyMatrix4(b).applyMatrix4(m);
      S[i].set(v.x, v.y, v.z, r * size);
    };
    put(0, B.pelvis.matrix, 0, 0.02, 0, 0.19);
    put(1, B.chest.matrix, 0, 0.2, 0, 0.23);
    put(2, B.ol.matrix, 0, -0.03, 0.06, 0.1);
    put(3, B.or.matrix, 0, -0.03, 0.06, 0.1);
    put(4, B.sl.matrix, 0, -0.1, 0, 0.1);
    put(5, B.sr.matrix, 0, -0.1, 0, 0.1);
    sky.uBodyL.value.set(L.uKey.value.x, L.uKey.value.y, L.uKey.value.z, shadeK);
  };
  const print = newPrint(), onScreen = (p: THREE.Vector3, c: THREE.Camera) => (v.copy(p).project(c), print.c.set(clamp(v.x * 0.5 + 0.5, -0.2, 1.2), clamp(v.y * 0.5 + 0.5, -0.2, 1.2)));
  /** What the picture does about a strike. */
  const ink = (t: number, c: THREE.Camera) => {
    Object.assign(print, { k: 0, key: 0, lines: 0, bars: 0, smear: 0 });
    print.shake.set(0, 0);
    if (film.v < -0.05) return;
    for (const h of HITS) {
      const d = t - h.t, end = h.w[1] * 0.62;
      if (d < -h.w[0] || d > end * 1.5) continue;
      const near = clamp(1 + d / h.w[0], 0, 1);
      print.bars = Math.max(print.bars, 0.07 * (d < 0 ? near : 1 - clamp((d - end) / (end * 0.5), 0, 1)));
      onScreen(P.p.clone().applyMatrix4(C.root.matrixWorld), c);
      if (d < 0) {
        print.lines = Math.max(print.lines, 0.55 * near * near);
        print.smear = Math.max(print.smear, 0.05 * near * near);
        continue;
      }
      if (d > end) continue;
      const u = d / end;
      print.k = h.print * (u < 0.62 ? 1 : 1 - (u - 0.62) / 0.38);
      print.key = u < 0.16 ? 1 : 0;
      print.lines = u < 0.7 ? 1 - u : 0;
      print.seed = Math.floor(u * 7) + 3;
      const f = Math.floor(u * 9), s = Math.exp(-u * 5) * 0.011;
      print.shake.set(Math.sin(f * 12.9898) * s, Math.sin(f * 78.233 + 1) * s);
    }
  };
  return {
    root, on: [-9, 99], print,
    pass(w) {
      root.visible = w === "here" || (w === "in" && !film.seated);
      fx.visible = w === "here";
      sky.uBodyK.value = w === "here" ? 1 : 0;
      if (w === "in") {
        // on the roof of the tower on the bench there's somebody the size of a thumbnail
        v.setFromMatrixPosition(man.bones.pelvis.matrix);
        C.root.position.set(3.4 - v.x, 46.0 + 0.9 - v.y, 13.9 - v.z);
        C.root.scale.setScalar(1);
      } else {
        C.root.position.copy(home);
        C.root.scale.setScalar(size);
      }
      C.root.updateMatrixWorld(true);
    },
    update(b: Beat) {
      const { t, time, dt } = b, slow = film.v < 0 ? 1 : slowAt(t);
      // ── standing ──
      const air = t >= LEAP[0] && t < LEAP[1];
      lift = t >= 68.3 && t < 73.8 ? clamp(b.eye.pos.y - 1.66, RIDE, 46) - RIDE : 0;
      if (air) {
        size = stature(t, home);
        if (t < SWITCH) {
          outOf(home);
          size /= K;
        }
      } else {
        size = 1;
        home.set(0, lift, 0);
      }
      body.stand(t, time);
      const out = drawn(t, P);
      if (!out) {
        P.p.copy(body.saya.p);
        P.q.copy(body.saya.q);
        P.draw = 0;
      }
      // he has an eye on the pointer
      if (!b.moving && b.has) {
        v.setFromMatrixPosition(man.bones.head.matrix).applyMatrix4(C.root.matrixWorld);
        const d = v.distanceTo(b.cam.position), h = b.ray.ray.at(d, new THREE.Vector3()).sub(v), f = Math.atan2(h.x, h.z) - body.yaw;
        look = damp(look, clamp(Math.atan2(Math.sin(f), Math.cos(f)), -0.7, 0.7) * 0.6, 3, dt);
        nod = damp(nod, clamp(-h.y / Math.max(0.6, Math.hypot(h.x, h.z)), -0.4, 0.4) * 0.6, 3, dt);
      } else {
        look = damp(look, 0, 4, dt);
        nod = damp(nod, 0, 4, dt);
      }
      body.glance(look, nod);
      body.hold(P);
      sword.sword.position.copy(P.p);
      sword.sword.quaternion.copy(P.q);
      sword.saya.position.copy(body.saya.p);
      sword.saya.quaternion.copy(body.saya.q);
      C.root.position.copy(home);
      C.root.scale.setScalar(size);
      C.root.updateMatrixWorld(true);

      // ── cloth ──
      const inside = t > 9.4 && t < 13.2 ? 0.25 : t > 13.4 && t < 39 ? 0.45 : t > 44 && t < 67.8 ? 0.3 : 1, gust = 0.6 + 0.4 * Math.sin(time * 0.7) * Math.sin(time * 0.31 + 1);
      wind.set(3.6, 0.35, -2.2).multiplyScalar(inside * gust);
      if (t > 68.4 && t < 73.6) wind.set(0.4, -7, 0.4);
      if (air) wind.set(-2, 9 * (t < 39.8 ? -1 : 1), 2);
      dress.update(man, dt * (0.25 + 0.75 * slow), time, wind, air ? -99 : Math.min(man.bones.ol.matrix.elements[13], man.bones.or.matrix.elements[13]) - 0.11);

      for (const x of barriers) {
        x.root.visible = t >= x.on[0] && t <= x.on[1];
        if (x.root.visible) x.update(t, dt * slow, time);
      }
      // nobody in the block until it's open; and a scabbard is no use without anyone to wear it
      man.group.visible = sword.saya.visible = t > HIT.block;
      dress.meshes.forEach((m) => (m.visible = t > HIT.block));
      sword.group.visible = t > -5.7;

      // ── the air round the sword ──
      const now = past[(head = (head + 1) % past.length)], rate = Math.max(0, film.v);
      now.t = time;
      now.p.p.copy(P.p);
      now.p.q.copy(P.q);
      vel.copy(P.p).sub(Was.p).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 9);
      Was.p.copy(P.p);
      cam.position.copy(b.cam.position).sub(home).divideScalar(size);
      arc.span = 0.17;
      arc.k = out ? 1 : 0;
      arc.update((ago, o) => drawn(t - ago, o), cam);
      wake.span = 0.5;
      wake.k = damp(wake.k, out || rate > 1.2 ? 0.9 : 0, 5, dt);
      wake.update((ago, o) => {
        // from what was actually shown: he walks as well as swings
        let i = head;
        for (let n = 0; n < past.length - 1; n++) {
          const j = (i + past.length - 1) % past.length, A = past[i], B = past[j];
          if (B.t < time - 1.2 || B.t > A.t) return false;
          if (time - B.t >= ago) {
            const f = clamp((time - ago - B.t) / Math.max(1e-4, A.t - B.t), 0, 1);
            o.p.lerpVectors(B.p.p, A.p.p, f);
            o.q.slerpQuaternions(B.p.q, A.p.q, f);
            return true;
          }
          i = j;
        }
        return false;
      }, cam);
      const blaze = out ? clamp(P.p.distanceTo(body.saya.p) * 3, 0, 1) : 0;
      aura.update(P, vel, blaze * (0.34 + 0.5 * (1 - slow)), time, cam);
      sword.u.uTime.value = time;
      sword.u.uHeat.value = blaze * (0.1 + 0.4 * (1 - slow));
      sword.u.uGlint.value = (time * 0.35) % 3.2 - 0.3;
      lamps(t);
      balls();
      ink(t, b.cam);
    },
    dispose: () => C.dispose(),
  };
}
