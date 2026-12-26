/**
 * The stage: one canvas, one place drawn at a time. Reads the film's clock,
 * asks the place for its camera, draws (the floor's mirror first), focuses
 * and prints. The neighbours of the current place load quietly behind it.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Mirror } from "../stage/mirror";
import { quality } from "../stage/place";
import { Film } from "../stage/post";
import { damp, newShot } from "../stage/shot";
import { firstTier, governor, pinned, remember, small, TIERS, type Tier } from "../stage/tier";
import type { Ctx, PlaceScene } from "../stage/types";
import { WorldCut } from "../blade/worldcut";
import { newInk, type InkState } from "../blade/ink";
import type { WorldStrike } from "./cuts";
import { ACTS } from "./acts";
import { impact, shake } from "./acts/kit";
import { Opening, SPLIT } from "./opening";
import { Rig } from "./rig";
import { PLACES } from "./places";
import { CHECKPOINTS, film, N, STARTS, STOPS, where } from "./script";

const resetInk = (i: InkState) => {
  i.page = i.invert = i.lines = i.straight = i.smear = i.bars = 0;
  i.shake.set(0, 0);
  i.c.set(0.5, 0.5);
  i.hue = 0.61;
  return i;
};
const FADE = { in: 0.75, out: 0.6 };

function Director({ tier, onTier, onFirst }: { tier: Tier; onTier: (t: Tier) => void; onFirst: () => void }) {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const T = TIERS[tier];
  const post = useMemo(() => new Film(T.msaa, T.taps), [T]);
  useEffect(() => () => post.dispose(), [post]);
  // one each for the place that is going and the place that is coming
  const mirrors = useMemo(() => [new Mirror(0, T.mirror), new Mirror(0, T.mirror)], [T]);
  useEffect(() => () => mirrors.forEach((m) => m.dispose()), [mirrors]);
  const S = useRef({
    got: new Array<PlaceScene | null>(N).fill(null),
    asked: new Set<number>(),
    cam: new THREE.PerspectiveCamera(40, 1, 0.05, 900),
    shot: newShot(),
    ray: new THREE.Raycaster(),
    mx: 0,
    my: 0,
    seated: 0,
    ap: 0,
    focus: 5,
    k: -1,
    first: false,
    wait: 0,
    gov: governor(),
    camA: new THREE.PerspectiveCamera(40, 1, 0.05, 900),
    shotA: newShot(),
    cuts: new Array<WorldCut | null>(N).fill(null),
    strikes: new Array<WorldStrike | null>(N).fill(null),
    ink: newInk(),
    rig: null as Rig | null,
    was: -1,
    /** Seconds of idle life. A slow machine sees it slower, never out of step with itself. */
    clock: 0,
    open: null as Opening | null,
    last: new THREE.Vector3(),
  });

  useEffect(() => {
    const s = S.current;
    let dead = false;
    quality.maxTex = small() ? 512 : 1024;
    quality.aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const rig = Rig.load().then(async (r) => {
      if (dead) return r.dispose(), r;
      if (film.t < 0) {
        // the sword is all the opening needs: it can start before Penn has arrived
        const o = new Opening(gl);
        r.enter(o.p);
        gl.setRenderTarget(post.scene);
        const c = gl.compileAsync(o.scene, o.cam);
        gl.setRenderTarget(null);
        await c;
        s.open = o;
      }
      s.rig = r;
      return r;
    });
    const load = async (k: number) => {
      if (k < 0 || k >= N || s.asked.has(k)) return;
      s.asked.add(k);
      try {
        const [p, r] = await Promise.all([PLACES[k](gl), rig]);
        if (dead) return p.dispose?.();
        p.act = ACTS[k](p, r.man);
        // every program ready before its cut
        gl.setRenderTarget(post.scene);
        r.warm(p.scene);
        const c = gl.compileAsync(p.scene, s.cam);
        r.cool();
        gl.setRenderTarget(null);
        await c;
        if (k < N - 1) {
          s.strikes[k + 1] = p.act!.leave!;
          s.cuts[k] = new WorldCut(p.scene);
          gl.setRenderTarget(post.overTarget());
          const w = s.cuts[k]!.warm(gl, s.cam);
          gl.setRenderTarget(null);
          await w;
        }
        s.got[k] = p;
      } catch (e) {
        console.error(`place ${k}`, e);
        s.asked.delete(k);
      }
    };
    let chain = Promise.resolve();
    film.ready = (k) => !!s.got[k];
    film.want = (k) => {
      void load(k);
    };
    // the first one first, then the rest in order of travel
    const k0 = where(film.t).k;
    chain = load(k0);
    void (async () => {
      await chain;
      for (let d = 1; d < N && !dead; d++) await load((k0 + d) % N);
    })();
    const got = s.got;
    if (import.meta.env.DEV) Object.assign(film, { got, stage: s });
    return () => {
      dead = true;
      s.asked.clear();
      got.forEach((p, i) => ((got[i] = null), p?.place.dispose(), p?.dispose?.()));
      s.open?.dispose();
      s.open = null;
      s.rig?.dispose();
      s.rig = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  useFrame((_, dtRaw) => {
    if (film.paused) return;
    const s = S.current, dt = film.step || Math.min(0.06, dtRaw), time = (s.clock += dt);
    film.frames++;
    const { k, u } = where(film.t);
    const p = s.got[k];
    if (film.wait) film.wait.classList.toggle("is-on", !p && s.first);
    if (!p) return;
    if (!s.first) {
      s.first = true;
      onFirst();
    }
    s.mx = damp(s.mx, film.mouse.has && !film.mouse.touch ? film.mouse.x : 0, 2.6, dt);
    s.my = damp(s.my, film.mouse.has && !film.mouse.touch ? film.mouse.y : 0, 2.6, dt);
    s.seated = damp(s.seated, film.seated ? 1 : 0, 2.4, dt);

    // ── camera ──
    const a = size.width / size.height, eye = (cam: THREE.PerspectiveCamera, p: PlaceScene, u: number, into: typeof s.shot) => {
      const sh = p.shot(u, into);
    // a narrow window keeps the width of the shot, as a taller frame
    const narrow = Math.max(0, Math.min(1, (1.5 - a) / 0.95));
    cam.fov = (2 * Math.atan(Math.tan((sh.fov * Math.PI) / 360) * (a < 1.5 ? Math.pow(1.5 / a, 0.62) : 1)) * 180) / Math.PI;
    cam.aspect = a;
    cam.position.copy(sh.pos);
    cam.up.set(Math.sin(sh.roll), Math.cos(sh.roll), 0);
    cam.lookAt(sh.at);
    const amt = p.sway ?? 0.12;
    // a held camera breathes; the pointer leans it
    cam.translateX(s.mx * amt + Math.sin(time * 0.31) * 0.012 + Math.sin(time * 0.83 + 1) * 0.004);
    cam.translateY(s.my * amt * 0.45 + Math.sin(time * 0.41 + 2) * 0.008);
    cam.lookAt(sh.at);
    cam.near = Math.min(0.05, Math.max(0.012, (sh.focus || 1) * 0.35));
    cam.far = 900;
    if (narrow > 0) cam.setViewOffset(size.width, size.height, 0, size.height * 0.15 * narrow, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      return sh;
    };
    const cam = s.cam, sh = eye(cam, p, u, s.shot);
    s.ray.setFromCamera(new THREE.Vector2(film.mouse.x, film.mouse.y), cam);

    const c: Ctx = { u, time, dt, cam, gl, mx: s.mx, my: s.my, px: film.mouse.x, py: film.mouse.y, has: film.mouse.has && !film.mouse.touch, clicks: film.mouse.down, taps: film.mouse.taps, moving: film.moving, ray: s.ray, seated: s.seated };
    p.place.u.uTime.value = time;
    p.update(c);
    const ink = resetInk(s.ink);
    const op = film.t < 0 ? s.open : null, dark = !!op && u < SPLIT;
    if (op && s.rig) {
      op.set(u, a, s.shotA);
      s.rig.frame({ ...c, cam: op.cam }, op.p.act!, op.p, film.t, 0);
      op.ink(u, ink);
    } else if (s.rig && p.act) {
      s.rig.frame(c, p.act, p, film.t, STARTS[k]);
      p.act.ink?.(u, ink);
      const d = time - s.rig.lands;
      if (d > -0.1 && d < 0.6) {
        shake(ink, d, s.rig.threw ? 0.008 : 0.004);
        if (s.rig.threw) impact(ink, d, { len: 0.055, first: 0.03 });
      }
    }

    // ── draw ──
    const dpr = Math.min(window.devicePixelRatio, T.dpr), w = Math.round(size.width * dpr), h = Math.round(size.height * dpr);
    post.setSize(w, h);
    p.place.u.uRes.value.set(w, h);
    const reflect = (p: PlaceScene, cam: THREE.PerspectiveCamera, m: Mirror) => {
      if (!p.mirror || !(p.mirror.on?.() ?? true)) return;
      m.y = p.mirror.y;
      p.place.u.uMirror.value = null;
      if (p.shy) p.shy.colorWrite = p.shy.depthWrite = true;
      m.render(gl, p.scene, cam, w, h, p.mirror.hide, p.only);
      if (p.shy) p.shy.colorWrite = p.shy.depthWrite = false;
      p.place.u.uMirror.value = m.target.texture;
    };
    if (!dark) reflect(p, cam, mirrors[k % 2]);
    gl.setRenderTarget(post.scene);
    gl.clear();
    if (dark) gl.render(op.scene, op.cam);
    else gl.render(p.scene, cam);
    if (op && !dark) {
      gl.setRenderTarget(post.overTarget());
      gl.setClearColor(0, 0);
      gl.clear();
      gl.render(op.scene, op.cam);
      gl.setClearColor(0, 1);
    }
    // the place just cut, coming apart in front of this one
    const st = k ? s.strikes[k] : null, q = st && u < st.over ? s.got[k - 1] : null;
    if (st && q && s.cuts[k - 1]) {
      const uA = STOPS[k - 1].end + u;
      eye(s.camA, q, uA, s.shotA);
      q.place.u.uTime.value = time;
      q.place.u.uRes.value.set(w, h);
      q.update({ ...c, u: uA, cam: s.camA, moving: true, seated: 0 });
      q.act?.update?.(uA, c);
      q.act?.ink?.(uA, ink);
      // its floor keeps the last thing it saw
      if (s.was !== k - 1 && s.was !== k) reflect(q, s.camA, mirrors[(k - 1) % 2]);
      gl.setRenderTarget(post.overTarget());
      gl.setClearColor(0, 0);
      gl.clear();
      gl.autoClear = false;
      s.cuts[k - 1]!.render(gl, s.camA, st.planes, st.pieces(u), st.heat(u));
      gl.autoClear = true;
      gl.setClearColor(0, 1);
    }
    const aim = sh.focus || cam.position.distanceTo(sh.at);
    const jump = s.last.distanceToSquared(sh.pos) > 0.6;
    s.last.copy(sh.pos);
    s.focus = k === s.k && !jump ? damp(s.focus, aim, 9, dt) : aim;
    s.k = s.was = k;
    if (dark) {
      post.finish(gl, op.cam, op.p.look, { focus: s.shotA.focus, ap: s.shotA.ap, keep: 0, fade: 1, time, ink: s.ink });
    } else post.finish(gl, cam, p.look, { focus: s.focus, ap: sh.ap, keep: s.rig?.keep ?? 0, fade: 1 - film.dip * film.dip * (3 - 2 * film.dip), time, over: q ? { exposure: q.look.exposure } : op ? { exposure: op.p.look.exposure } : undefined, ink: s.ink });

    // ── words ──
    for (let i = 0; i < CHECKPOINTS.length; i++) {
      const el = film.words[i];
      if (!el) continue;
      const d = film.t - CHECKPOINTS[i].t;
      let v = d < 0 ? 1 + d / FADE.in : 1 - d / FADE.out;
      v = Math.max(0, Math.min(1, v)) * (1 - film.dip) * (1 - s.seated);
      v = v * v * (3 - 2 * v);
      const on = v > 0.001;
      if (el.style.visibility !== (on ? "visible" : "hidden")) el.style.visibility = on ? "visible" : "hidden";
      el.inert = v < 0.6;
      if (on) {
        el.style.opacity = String(v);
        el.style.setProperty("--in", String(v));
      }
    }
    film.marks.forEach((m, i) => {
      if (!m) return;
      const a0 = STARTS[i], a1 = STARTS[i + 1] ?? a0 + 6;
      m.style.transform = `scaleX(${Math.max(0, Math.min(1, (film.t - a0) / (a1 - a0)))})`;
    });

    if (pinned() === null && !film.moving && document.visibilityState === "visible") {
      const n = s.gov(performance.now(), true, tier);
      if (n !== tier) onTier(n);
    } else s.gov(performance.now(), false, tier);
  }, 1);
  return null;
}

export default function Stage({ onFirst }: { onFirst: () => void }) {
  const [tier, setTier] = useState<Tier>(firstTier);
  const down = (t: Tier) => {
    remember(t);
    setTier(t);
  };
  return (
    <Canvas gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false }} dpr={[1, TIERS[tier].dpr]} flat onCreated={({ gl }) => {
      gl.autoClear = true;
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.toneMapping = THREE.NoToneMapping;
      gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    }}>
      <Director tier={tier} onTier={down} onFirst={onFirst} />
    </Canvas>
  );
}
