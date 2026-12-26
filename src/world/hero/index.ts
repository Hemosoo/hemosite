/** The swordsman, the sword, and everything they do to the world on the way through it. */
import * as THREE from "three";
import { damp } from "../../stage/shot";
import { kata, newPose, type Kata, type Pose } from "../../blade/kata";
import { Body, drawnFrom, palm } from "../../blade/man";
import { Aura, Trail } from "../../blade/trail";
import type { Beat, Kit, Life } from "../life";
import { sky } from "../model";
import { into, K, outOf, SWITCH } from "../route";
import { film, LENGTH } from "../script";
import { block, gate, type Barrier } from "./barriers";
import { deck, lines, misfit, plunge, sheet, shutter, tether } from "./strikes";
import { cast } from "./cast";
import { Finale, MAKER } from "./finale";
import { Parry } from "./parry";
import { newPrint, type PrintState } from "./print";
import { ground, HIT, HITS, KEYS, LAMPS, LEAP, moves, P3, RIDE, ROOF, slowAt, stature } from "./score";

/** The workshop round us, here, or the bench. Once the town is open, here is what's left standing, then its top, then what the cut never touched. */
export type Pass = "out" | "here" | "in" | "low" | "lid" | "loose";
export interface Hero extends Life {
  /** Which picture is about to be drawn. */
  pass(w: Pass): void;
  /** Where he is, so the picture can keep hold of him. */
  where(o: THREE.Vector3): THREE.Vector3;
  finale: Finale;
  parry: Parry;
  print: PrintState;
}
const clamp = THREE.MathUtils.clamp;
export async function hero(k: Kit): Promise<Hero> {
  const barriers: Barrier[] = [...(await Promise.all([block(k), deck(k)])), gate(k), shutter(k), misfit(k), lines(k), sheet(k), plunge(), tether(k)];
  const C = await cast(k.model), { man, sword, dress, lit: L } = C, root = new THREE.Group(), fx = new THREE.Group();
  const fin = new Finale(k), parry = new Parry(k), a0 = new THREE.Raycaster(), a1 = new THREE.Raycaster();
  root.add(C.root, fx, fin.root, parry.root);
  barriers.forEach((b) => fx.add(b.root));
  const body = new Body(man, KEYS, ground), seq = moves(body).map((m) => ({ on: m.on, k: kata(m.items) as Kata }));
  const arc = new Trail(), wake = new Trail({ wake: true }), aura = new Aura();
  // these live in his own metres too
  C.root.add(arc.mesh, wake.mesh, aura.mesh);
  const P = newPose(), Was = newPose(), vel = new THREE.Vector3(), wind = new THREE.Vector3(), home = new THREE.Vector3(), v = new THREE.Vector3(), cam = new THREE.PerspectiveCamera();
  const ball = k.model.parts.ball.clone(), hand = new THREE.Matrix4(), hold = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  ball.rotation.set(0.4, 0, 0.3);
  fx.add(ball);
  let wasT = 99, now = 0, still = 0, wasMoving = false;
  const lit = { k: new THREE.Vector3(), kc: new THREE.Vector3(), r: new THREE.Vector3(), rc: new THREE.Vector3() }, edge = new THREE.Vector3(...P3(...ROOF));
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
  /** The ball he brings out from behind the curtain: down to the floor and back up to the hand, until it goes in. */
  const R = 0.1195, SHOT = new THREE.Vector3(31.02, 4.36, 20.4), a = new THREE.Vector3(), c2 = new THREE.Vector3();
  const dribble = (t: number, time: number, hands: boolean) => {
    const r = man.bones.pelvis.matrix.elements, y0 = body.feet, f = body.yaw, fx1 = Math.sin(f), fz1 = Math.cos(f), at = (side: number, h: number, on: number, o: THREE.Vector3) => o.set(r[12] + fz1 * side + fx1 * on, y0 + h, r[14] - fx1 * side + fz1 * on);
    ahead.set(fx1, 0, fz1);
    // the hand meets it on the way up, rides over the top and sends it back
    const u = (time * 1.42 + t * 0.9) % 1, k1 = Math.min(1, 4 * u * (1 - u) * 1.22), low = R + (0.78 - R) * k1, cock = THREE.MathUtils.smoothstep(t, 55.35, 55.75), jump = THREE.MathUtils.smoothstep(t, 56.02, 56.34), slam = clamp((t - 56.36) / (HIT.dunk - 56.36), 0, 1);
    at(-0.36, low, 0.26, hold);
    hold.lerp(at(-0.18, 1.05, 0.34, a), cock);
    hold.lerp(at(-0.3, 2.12 + (r[13] - y0 - 0.9), -0.12, a), jump);
    hold.lerp(SHOT, slam * slam);
    ball.visible = t < HIT.dunk;
    ball.position.copy(hold);
    ball.rotation.x += 0.03;
    up.set(0, 1, 0).lerp(c2.set(-fz1 * 0.5, -0.1, fx1 * 0.5).addScaledVector(ahead, -0.75), cock * (1 - jump)).lerp(c2.set(0, 0.6, 0).addScaledVector(ahead, -0.8), jump).lerp(c2.set(0, 1, 0).addScaledVector(ahead, -0.25), slam);
    // the palm waits at the top of the bounce for it
    if (cock <= 0) hold.y = Math.max(hold.y, y0 + 0.66);
    if (t >= HIT.dunk) {
      // and he hangs there a moment
      const go = THREE.MathUtils.smoothstep(t, 56.9, 57.08);
      hold.set(31.02, 4.3, 20.18).lerp(at(-0.25, 1.9, 0.1, a), go);
      ahead.set(0, -0.5, 1);
      up.set(0, 1, -0.1);
    }
    if (hands) body.reach(palm(hold, up, ahead, t >= HIT.dunk ? 0.012 : R, hand));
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
  const ink = (t: number, v1: number, c: THREE.Camera) => {
    Object.assign(print, { k: 0, key: 0, lines: 0, bars: 0, smear: 0 });
    print.shake.set(0, 0);
    // the visitor's own: one drawing of it, no more
    const s = parry.since;
    if (s >= 0 && s < 0.13) {
      onScreen(P.p.clone().applyMatrix4(C.root.matrixWorld), c);
      Object.assign(print, { k: s < 0.1 ? 1 : 1 - (s - 0.1) / 0.03, key: s < 0.035 ? 1 : 0, lines: 0.7 * (1 - s / 0.13), seed: 5 });
      print.shake.set(Math.sin(Math.floor(s * 40) * 12.9898) * 0.004, Math.sin(Math.floor(s * 40) * 78.233) * 0.004);
    }
    if (v1 < -0.05) return;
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
    root, on: [-9, 99], print, finale: fin, parry,
    where: (o) => (now > 75.78 ? into(o.copy(MAKER)).setY(28) : o.setFromMatrixPosition(man.bones.pelvis.matrix).multiplyScalar(size).add(home)),
    pass(w) {
      const here = w === "here" || w === "lid", giant = w === "out" && now > 75.78;
      root.visible = w !== "in" || !film.seated;
      C.root.visible = here || w === "in" || giant;
      fx.visible = w === "here";
      fin.root.visible = parry.root.visible = w === "here" || w === "loose";
      sky.uBodyK.value = here ? 1 : 0;
      sky.uCutS.value = w === "low" ? -1 : w === "lid" ? 1 : 0;
      sky.uCutK.value = w === "out" || w === "in" ? 0 : fin.glow;
      C.root.rotation.y = 0;
      if (giant) {
        // the one at the bench does whatever he does, the other way round
        C.root.rotation.y = Math.PI;
        C.root.position.set(MAKER.x + edge.x, MAKER.y - edge.y, MAKER.z + edge.z);
        C.root.scale.setScalar(1);
        L.uKey.value.set(...P3(4.1, 16.7, 1.5));
        L.uKeyC.value.set(1.5, 0.98, 0.52);
        L.uRim.value.set(...P3(9, 20.5, 4.6));
        L.uRimC.value.set(0.75, 0.95, 1.35);
      } else if (w === "in") {
        // on the roof of the tower on the bench there's somebody the size of a thumbnail
        v.setFromMatrixPosition(man.bones.pelvis.matrix);
        C.root.position.set(3.4 - v.x, 46.0 + 0.9 - v.y, 13.9 - v.z);
        C.root.scale.setScalar(1);
      } else {
        C.root.position.copy(home);
        C.root.scale.setScalar(size);
      }
      if (!giant && w !== "out") {
        L.uKey.value.copy(lit.k);
        L.uKeyC.value.copy(lit.kc);
        L.uRim.value.copy(lit.r);
        L.uRimC.value.copy(lit.rc);
      }
      C.root.updateMatrixWorld(true);
    },
    update(b: Beat) {
      // asked to, he'll do the last part over
      const { time, dt } = b, over = fin.clock(b.t, dt), t = over?.t ?? b.t, v1 = over?.v ?? film.v, slow = v1 < 0 ? 1 : slowAt(t);
      now = t;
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
      parry.tick(dt, body);
      body.stand(t, time);
      still = damp(still, b.moving || over ? 0 : 1, b.moving ? 9 : 1.6, dt);
      // standing about: his weight goes from one foot to the other
      if (still > 0.01) body.ease({ side: 0.028 * still * Math.sin(time * 0.52), turn: 0.035 * still * Math.sin(time * 0.37 + 1), low: 0.012 * still * (1 - Math.cos(time * 0.52 * 2)) });
      parry.sway(body);
      let out = drawn(t, P);
      if (!out) {
        P.p.copy(body.saya.p);
        P.q.copy(body.saya.q);
        P.draw = 0;
        // and now and then the thumb pushes the guard clear, for the look of it
        const c = time % 11, up = c < 0.12 ? c / 0.12 : c < 1.5 ? 1 : c < 1.64 ? 1 - (c - 1.5) / 0.14 : 0;
        if (still > 0.9 && t > 0 && up > 0) drawnFrom(body.saya, 0.075 * up, P);
      }
      out = parry.lay(P) || out;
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
      if (t > 49.4 && t < 57.1) dribble(t, time, !parry.on);
      else ball.visible = false;
      if (wasT < HIT.dunk && t >= HIT.dunk && t - wasT < 0.6) film.dunk++;
      wasT = t;
      sword.sword.position.copy(P.p);
      sword.sword.quaternion.copy(P.q);
      sword.saya.position.copy(body.saya.p);
      sword.saya.quaternion.copy(body.saya.q);
      C.root.position.copy(home);
      C.root.scale.setScalar(size);
      C.root.updateMatrixWorld(true);

      // ── cloth ──
      const inside = t > 56.6 && t < 58.4 ? 0.2 : t > 9.4 && t < 13.2 ? 0.25 : t > 13.4 && t < 39 ? 0.45 : t > 44 && t < 67.8 ? 0.3 : 1, gust = 0.6 + 0.4 * Math.sin(time * 0.7) * Math.sin(time * 0.31 + 1);
      wind.set(3.6, 0.35, -2.2).multiplyScalar(inside * gust);
      if (t > 68.4 && t < 73.6) wind.set(0.4, -7, 0.4);
      // going up, over the top, and down
      if (air) wind.set(...((t < 39.8 ? [2, -7, 1] : t < 40.3 ? [5, -1, -1] : [8, 3, -2]) as [number, number, number]));
      dress.update(man, dt * (0.25 + 0.75 * slow), time, wind, air ? -99 : Math.min(man.bones.ol.matrix.elements[13], man.bones.or.matrix.elements[13]) - 0.11);

      // ── strokes the visitor has drawn ──
      for (const s of film.cuts.splice(0)) {
        if (b.moving || film.seated) continue;
        if (b.t >= LENGTH - 0.02) {
          a0.setFromCamera(new THREE.Vector2(s.x0, s.y0), b.cam);
          a1.setFromCamera(new THREE.Vector2(s.x1, s.y1), b.cam);
          fin.again(a0.ray, a1.ray, b.cam.position);
        } else parry.ask(t, (s.x1 - s.x0) * b.cam.aspect, s.y1 - s.y0, body, b.cam, P, out);
      }
      if (b.moving && !wasMoving) parry.clear();
      wasMoving = b.moving;
      fin.update(t, dt * slow);

      for (const x of barriers) {
        x.root.visible = t >= x.on[0] && t <= x.on[1];
        if (x.root.visible) x.update(t, dt * slow, time);
      }
      // nobody in the block until it's open; and a scabbard is no use without anyone to wear it
      man.group.visible = sword.saya.visible = t > HIT.block;
      dress.meshes.forEach((m) => (m.visible = t > HIT.block));
      sword.group.visible = t > -5.7;

      // ── the air round the sword ──
      const last = past[(head = (head + 1) % past.length)], rate = Math.max(0, v1);
      last.t = time;
      last.p.p.copy(P.p);
      last.p.q.copy(P.q);
      vel.copy(P.p).sub(Was.p).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 9);
      Was.p.copy(P.p);
      cam.position.copy(b.cam.position).sub(home).divideScalar(size);
      arc.span = 0.17;
      arc.k = out ? 1 : 0;
      arc.update((ago, o) => parry.at(ago, o) || (!parry.on && drawn(t - ago, o)), cam);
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
      lit.k.copy(L.uKey.value);
      lit.kc.copy(L.uKeyC.value);
      lit.r.copy(L.uRim.value);
      lit.rc.copy(L.uRimC.value);
      balls();
      ink(t, v1, b.cam);
    },
    dispose() {
      C.dispose();
      fin.dispose();
    },
  };
}
