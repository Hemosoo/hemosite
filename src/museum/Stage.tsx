/**
 * The stage: one canvas, one place drawn at a time. Reads the visit's clock,
 * asks the place for its camera, draws (the floor's mirror first), focuses
 * and prints. The neighbours of the current place load quietly behind it.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Mirror } from "../stage/mirror";
import { only } from "../stage/surface";
import { at as model } from "../stage/screens";
import { quality } from "../stage/place";
import { Film, look } from "../stage/post";
import { damp, mmToFov, newShot } from "../stage/shot";
import { detail, firstTier, governor, pinned, remember, small, TIERS, type Tier } from "../stage/tier";
import type { Ctx, PlaceScene } from "../stage/types";
import { newInk, type InkState } from "../blade/ink";
import { invite } from "./invite";
import { Rig } from "./rig";
import { PLACES } from "./rooms";
import { asideAt, CHECKPOINTS, film, N, slideAt, STARTS, where } from "./script";
import { inkStrip, StripPass } from "./strip";

// ?pass=n: one stage of the picture, still, on black (see surface.ts)
const PASS = new URLSearchParams(location.search).get("pass");
if (PASS) only.pass = Number(PASS);
const PLAIN = look({ exposure: 1.1, contrast: 1, saturation: 1, bloom: 0, vignette: 0 });

/** The drawing of the visitor's own stroke: how long it is on the slowed clock, and how long it's held on the screen, seconds. */
const YOURS = 0.05, HELD = 0.4;

const resetInk = (i: InkState) => {
  i.page = i.invert = i.lines = i.straight = i.smear = i.bars = i.gutter = 0;
  i.shake.set(0, 0);
  i.c.set(0.5, 0.5);
  // what stays coloured on an inked page: vermilion
  i.hue = 0.035;
  return i;
};
const FADE = { in: 0.75, out: 0.6 };
/** The far side of the table, and how long it is still drawn once the view has settled over it. */
const FAR = new THREE.Vector3(0, 0, -1), STILL = 0.5;

function Director({ tier, onTier, onFirst }: { tier: Tier; onTier: (t: Tier) => void; onFirst: () => void }) {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const T = TIERS[tier];
  const post = useMemo(() => new Film(T.msaa, T.taps), [T]);
  useEffect(() => () => post.dispose(), [post]);
  const mirror = useMemo(() => new Mirror(0, T.mirror), [T]);
  useEffect(() => () => mirror.dispose(), [mirror]);
  useEffect(() => void (detail.grass = T.grass), [T]);
  const strips = useMemo(() => new StripPass(Math.min(T.msaa, 2)), [T]);
  useEffect(() => () => strips.dispose(), [strips]);
  const S = useRef({
    got: new Array<PlaceScene | null>(N).fill(null),
    asked: new Set<number>(),
    cam: new THREE.PerspectiveCamera(40, 1, 0.05, 900),
    shot: newShot(),
    ray: new THREE.Raycaster(),
    mx: 0,
    my: 0,
    seated: 0,
    /** Seconds the table has been still under a game, and the window it was drawn for. */
    rest: 0,
    wide: 0,
    tall: 0,
    ap: 0,
    focus: 5,
    k: -1,
    room: -1,
    first: false,
    wait: 0,
    gov: governor(),
    ink: newInk(),
    rig: null as Rig | null,
    /** Seconds of idle life. A slow machine sees it slower, never out of step with itself. */
    clock: 0,
    last: new THREE.Vector3(),
  });

  useEffect(() => {
    const s = S.current;
    let dead = false;
    quality.maxTex = small() ? 512 : 1024;
    quality.aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const rig = Rig.load().then((r) => {
      if (dead) r.dispose();
      else s.rig = r;
      return r;
    });
    const load = async (k: number) => {
      if (k < 0 || k >= N || s.asked.has(k)) return;
      s.asked.add(k);
      try {
        const [p, r] = await Promise.all([PLACES[k](gl), rig]);
        if (dead) return p.dispose?.();
        // every program ready before its cut
        gl.setRenderTarget(post.scene);
        r.warm(p.scene);
        const c = gl.compileAsync(p.scene, s.cam);
        r.cool();
        gl.setRenderTarget(null);
        await c;
        s.got[k] = p;
      } catch (e) {
        console.error(`place ${k}`, e);
        s.asked.delete(k);
      }
    };
    let chain = Promise.resolve();
    film.ready = (k) => !!s.got[k];
    film.holds = (k) => s.got[k]?.act?.holds ?? [];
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
      s.rig?.dispose();
      s.rig = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  useFrame((_, dtRaw) => {
    if (film.paused) return;
    const s = S.current, mine = s.clock - (s.rig?.lands ?? -9);
    // a blow is held: the sword, its trail and what it cut all wait with the take
    const dt = (film.step || Math.min(0.06, dtRaw)) * (film.moving ? film.rate : mine > -0.02 && mine < YOURS ? (YOURS + 0.02) / HELD : 1), time = PASS ? 3 : (s.clock += dt);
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
    s.seated = damp(s.seated, film.seated ? 1 : 0, 2.4, film.step || Math.min(0.25, dtRaw));
    // at the table nothing moves but the game: once it has settled the picture is kept, not redrawn
    if (film.seated && s.seated > 0.998 && !film.moving) {
      s.seated = 1;
      if (dtRaw > 1 || s.wide !== size.width || s.tall !== size.height) s.rest = Math.min(s.rest, STILL - 0.2);
      s.wide = size.width;
      s.tall = size.height;
      s.rest = p.busy?.() ? 0 : s.rest + dt;
      if (s.rest > STILL) return void s.gov(performance.now(), false, tier);
    } else s.rest = 0;

    // ── camera ──
    const cam = s.cam, sh = p.shot(u, s.shot), a = size.width / size.height;
    if (film.eye) {
      model(film.eye.pos, sh.pos);
      model(film.eye.at, sh.at);
      Object.assign(sh, { fov: mmToFov(film.eye.mm), ap: 0, focus: 0 });
      p.scene.background = null;
      p.scene.traverse((o) => void (film.eye!.hide.includes(o.name) && (o.visible = false)));
      for (const m of p.place.baked) m.visible = !film.eye.hide.includes((m.material as THREE.Material).name);
    }
    // a narrow window keeps the width of the shot, as a taller frame
    const narrow = Math.max(0, Math.min(1, (1.5 - a) / 0.95));
    cam.fov = (2 * Math.atan(Math.tan((sh.fov * Math.PI) / 360) * (a < 1.5 ? Math.pow(1.5 / a, 0.62) : 1)) * 180) / Math.PI;
    cam.aspect = a;
    cam.position.copy(sh.pos);
    cam.up.set(Math.sin(sh.roll), Math.cos(sh.roll), 0);
    // from right above the table "up" is its far side, or the least movement would turn the whole view
    const sat = s.seated * s.seated * (3 - 2 * s.seated), free = 1 - sat;
    if (sat > 0) cam.up.lerp(FAR, sat).normalize();
    cam.lookAt(sh.at);
    const amt = (p.sway ?? 0.12) * free;
    // a held camera breathes; the pointer leans it
    if (!film.eye) {
      cam.translateX(s.mx * amt + (Math.sin(time * 0.31) * 0.012 + Math.sin(time * 0.83 + 1) * 0.004) * free);
      cam.translateY(s.my * amt * 0.45 + Math.sin(time * 0.41 + 2) * 0.008 * free);
    }
    cam.lookAt(sh.at);
    cam.near = 0.03;
    cam.far = 900;
    // and in a wide one the exhibit makes room for the photograph
    const x = (film.eye || PASS ? 0 : slideAt(k, u) * free * Math.max(0, 1 - narrow * 2.2)) - asideAt(k, u) * narrow;
    if (narrow > 0 || x) cam.setViewOffset(size.width, size.height, size.width * x, size.height * 0.15 * narrow, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    s.ray.setFromCamera(new THREE.Vector2(film.mouse.x, film.mouse.y), cam);

    const c: Ctx = { u, time, dt, cam, gl, mx: s.mx, my: s.my, px: film.mouse.x, py: film.mouse.y, has: film.mouse.has && !film.mouse.touch, clicks: film.mouse.down, moving: film.moving, ray: s.ray, seated: s.seated };
    p.place.u.uTime.value = time;
    p.update(c);
    const ink = resetInk(s.ink);
    if (s.rig && p.act && !film.eye && !PASS) {
      s.rig.frame(c, p.act, p, film.t, STARTS[k]);
      p.act.ink?.(u, ink);
      // the visitor's own stroke: a drawing in black and white, held a moment, and a jolt
      const d = time - s.rig.lands;
      if (d > -0.02 && d < 0.4) {
        const f = Math.floor(d / 0.034), q = Math.exp(-d * 9) * 0.006;
        ink.shake.set(Math.sin(f * 12.9898) * q, Math.sin(f * 78.233 + 1) * q);
        if (d < YOURS) {
          ink.page = 1;
          ink.invert = d < 0.02 ? 1 : 0;
        }
      }
    }
    const strip = !film.eye && !PASS ? p.strip?.(u) ?? null : null;
    inkStrip(ink, strip);
    if (s.room !== k) film.room((s.room = k));
    // where that is on the floor plan
    film.dot(k, sh.pos.x, -sh.pos.z, Math.atan2(sh.at.x - sh.pos.x, -(sh.at.z - sh.pos.z)));

    // ── draw ──
    const dpr = Math.min(window.devicePixelRatio, T.dpr), w = Math.round(size.width * dpr), h = Math.round(size.height * dpr);
    post.setSize(w, h);
    p.place.u.uRes.value.set(w, h);
    if (p.mirror && (p.mirror.on?.() ?? true)) {
      mirror.y = p.mirror.y;
      p.place.u.uMirror.value = null;
      mirror.render(gl, p.scene, cam, w, h, p.mirror.hide);
      p.place.u.uMirror.value = mirror.target.texture;
    }
    if (strip) strips.render(gl, p.scene, strip, w, h, post.scene, () => {});
    else {
      gl.setRenderTarget(post.scene);
      gl.clear();
      gl.render(p.scene, cam);
    }
    const aim = sh.focus || cam.position.distanceTo(sh.at);
    const jump = s.last.distanceToSquared(sh.pos) > 0.6;
    s.last.copy(sh.pos);
    s.focus = k === s.k && !jump ? damp(s.focus, aim, 9, dt) : aim;
    s.k = k;
    post.finish(gl, cam, PASS && PASS !== "5" ? { ...PLAIN, ao: PASS === "4" ? 1.9 : 0, aoR: 0.34 } : film.eye ? { ...p.look, vignette: 0, bloom: 0 } : p.look, { focus: s.focus, ap: strip ? 0 : sh.ap, keep: s.rig?.keep ?? 0, fade: 1 - film.dip * film.dip * (3 - 2 * film.dip), time, ink });

    // ── words ──
    const stop = CHECKPOINTS.findIndex((x) => x.k === k && Math.abs(x.t - film.t) < 0.01);
    invite(p.act?.invites?.[CHECKPOINTS[stop]?.page], film.words[stop] ?? null, cam, size.width, size.height);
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
