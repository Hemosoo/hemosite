/**
 * The picture. One model, drawn up to three times a frame at three sizes: the
 * workshop around us, the world we're in, and the model on its bench. Scaling
 * the eye and its near and far planes together leaves every depth value
 * unchanged, so the three share one depth buffer and meet without a seam.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Mirror } from "../stage/mirror";
import { quality } from "../stage/place";
import { Film, look } from "../stage/post";
import { damp, ease, span } from "../stage/shot";
import { firstTier, governor, pinned, remember, small, TIERS, type Tier } from "../stage/tier";
import { hero, type Hero, type Pass } from "./hero";
import { PrintPass, printOn } from "./hero/print";
import { about, lives, type Beat, type Life } from "./life";
import { loadModel, SETS, sky, type Model, type SetName } from "./model";
import { eyeAt, hourAt, into, K, newEye, newHour, outOf, SWITCH } from "./route";
import { CHECKPOINTS, film } from "./script";

const NEAR = 0.045, FAR = 1100;
/** Which sets can be seen from here. */
function seen(t: number): SetName[] {
  if (t < 9.8) return ["ground", "campus", "city", "tower", "works", "studio", "theatre"];
  if (t < 13.1) return ["works", "ground"];
  if (t < 29.4) return ["ground", "campus", "city", "tower", "works", "studio", "theatre"];
  if (t < 45.4) return ["ground", "campus", "city", "tower", "works", "studio", "theatre", "gym"];
  if (t < 56) return ["theatre", "gym"];
  if (t < 58.8) return ["theatre", "gym", "den"];
  if (t < 67.4) return ["den"];
  if (t < 69.2) return ["den", "tower", "ground", "city"];
  return ["ground", "campus", "city", "tower", "works", "studio", "theatre", "gym"];
}
const AROUND: SetName[] = ["studio", "city"], AROUND_NEAR: SetName[] = ["studio", "city", "campus", "tower", "works", "ground"];
/** The air is as thick as the size we are. It thickens as we shrink onto the bench, and thins again over the rooftops. */
const thick = (t: number) => (t < SWITCH ? 1 : Math.exp(-Math.log(K) * (1 - ease(span(t, SWITCH, 42.9))) - 2.1 * ease(span(t, 75.4, 79))));
/** What the eye settles to, room by room: seconds, stops of light, contrast, colour. */
const EXPOSE: [number, number, number, number][] = [
  [0, 1.28, 1.14, 1.14], [6.5, 1.24, 1.14, 1.12], [8.8, 1.15, 1.12, 1.05], [10, 1.9, 1.14, 0.95], [13, 1.7, 1.12, 0.95], [16, 1.15, 1.1, 0.98], [28, 1.05, 1.1, 1.0], [31, 1.5, 1.08, 0.98], [36, 1.5, 1.08, 0.98], [40, 1.35, 1.1, 1.0],
  [43, 1.2, 1.12, 1.0], [46, 2.2, 1.12, 1.0], [50, 1.95, 1.12, 1.0], [53, 1.7, 1.1, 1.0], [57, 1.55, 1.1, 1.0], [60, 1.5, 1.14, 0.95], [67, 1.5, 1.14, 0.95], [70, 1.6, 1.12, 1.0], [79, 1.6, 1.12, 1.0], [83, 1.75, 1.1, 1.0],
];
const expose = (t: number) => {
  let i = 0;
  while (i < EXPOSE.length - 2 && t > EXPOSE[i + 1][0]) i++;
  const a = EXPOSE[i], b = EXPOSE[i + 1], k = ease(span(t, a[0], b[0]));
  return [1, 2, 3].map((j) => a[j] + (b[j] - a[j]) * k);
};

function Director({ tier, onTier, onFirst, onLoad }: { tier: Tier; onTier: (t: Tier) => void; onFirst: () => void; onLoad: (f: number) => void }) {
  const gl = useThree((s) => s.gl), size = useThree((s) => s.size), T = TIERS[tier];
  const post = useMemo(() => new Film(T.msaa, T.taps), [T]);
  useEffect(() => () => post.dispose(), [post]);
  const press = useMemo(() => new PrintPass(), []);
  useEffect(() => () => press.dispose(), [press]);
  const mirror = useMemo(() => new Mirror(1.125, T.mirror), [T]);
  useEffect(() => () => mirror.dispose(), [mirror]);
  const S = useRef<null | {
    model: Model; scene: THREE.Scene; life: Life[]; him: Hero; sun: THREE.DirectionalLight; shadows: THREE.DirectionalLight["shadow"][]; spot: THREE.SpotLight; dome: THREE.Mesh;
  }>(null);
  const R = useRef({
    eye: newEye(), hour: newHour(), cams: [0, 1, 2].map(() => new THREE.PerspectiveCamera()), ray: new THREE.Raycaster(), rayIn: new THREE.Raycaster(), lid: Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }), pan: 0, mx: 0, my: 0, seated: 0, lastT: -9, dirty: 9, beat: 0, gov: governor(), first: false, focus: 5,
    look: look({ bloom: 0.05, vignette: 0.2 }), v: new THREE.Vector3(),
  });

  useEffect(() => {
    let dead = false;
    const sm = small();
    quality.maxTex = sm ? 512 : 1024;
    quality.aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    void (async () => {
      const model = await loadModel(gl, sm ? { lamp: 2048, day: 1024 } : { lamp: 4096, day: 2048 }, onLoad);
      const scene = new THREE.Scene();
      scene.add(model.group);
      const sun = new THREE.DirectionalLight("#fff", 0), twin = new THREE.DirectionalLight();
      sun.castShadow = true;
      const shadows = [sun.shadow, twin.shadow];
      for (const s of shadows) {
        s.mapSize.set(TIERS[firstTier()].shadow, TIERS[firstTier()].shadow);
        s.autoUpdate = false;
        s.bias = -0.0006;
        s.normalBias = 0.035;
        s.radius = 2.2;
      }
      const spot = new THREE.SpotLight("#fff", 0, 60, 0.3, 0.6, 1.6);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.radius = 5;
      spot.shadow.bias = -0.0008;
      spot.shadow.camera.near = 0.3;
      scene.add(sun, sun.target, spot, spot.target);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: { uAir: sky.uAir, uDay: sky.uDay, uGlow: sky.uGlow, uSunDir: sky.uSunDir },
        vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * .05 + cameraPosition, 1.); gl_Position = p.xyww; }",
        fragmentShader: "varying vec3 d; uniform vec3 uAir, uDay, uGlow, uSunDir; void main(){ vec3 n = normalize(d); gl_FragColor = vec4(mix(uAir * 1.25, uDay * vec3(.62, .8, 1.1), smoothstep(-.05, .8, n.y)) + uGlow * pow(max(0., dot(n, uSunDir)), 5.), 1.); }",
      }));
      dome.renderOrder = -10;
      dome.frustumCulled = false;
      scene.add(dome);
      const kit = { model, scene, spot, gl, small: sm }, [life, him] = await Promise.all([lives(kit), hero(kit)]);
      life.push(him);
      if (dead) return model.dispose();
      S.current = { model, scene, life, him, sun, shadows, spot, dome };
      if (import.meta.env.DEV) Object.assign(window, { __world: { model, scene, life, him, THREE, gl } });
      life.forEach((l) => scene.add(l.root));
      // the faces of the last cut are drawn on their own layer; the same lights, so nothing has to be compiled again
      scene.traverse((o) => (o as THREE.Light).isLight && o.layers.enable(3));
      // every program compiled before the first frame shows
      gl.setRenderTarget(post.scene);
      const c = gl.compileAsync(scene, R.current.cams[1]);
      gl.setRenderTarget(null);
      await c;
      if (!dead) R.current.first = true;
    })().catch((e) => console.error("world", e));
    return () => {
      dead = true;
      S.current?.life.forEach((l) => l.dispose?.());
      S.current?.model.dispose();
      S.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);

  useFrame((state, raw) => {
    const w = S.current, r = R.current;
    if (film.paused || !w || !r.first) return;
    const dt = Math.min(0.05, raw), time = state.clock.elapsedTime, t = film.t, m = film.mouse, { model, scene, sun } = w;
    r.mx = damp(r.mx, m.has && !m.touch ? m.x : 0, 2.4, dt);
    r.my = damp(r.my, m.has && !m.touch ? m.y : 0, 2.4, dt);
    r.seated = damp(r.seated, film.seated ? 1 : 0, 2.4, dt);

    // ── the eye ──
    const e = eyeAt(t, r.eye), [cOut, cam, cIn] = r.cams, a = size.width / size.height, narrow = Math.max(0, Math.min(1, (1.5 - a) / 0.95));
    // DEV: a camera put somewhere by hand
    const by = import.meta.env.DEV ? (window as { __eye?: number[] }).__eye : undefined;
    if (by) {
      e.pos.set(by[0], by[2], -by[1]);
      e.at.set(by[3], by[5], -by[4]);
      e.fov = by[6] ?? e.fov;
    }
    for (const l of w.life) if (l.camera && about(l, t)) l.camera(e, r.seated, t);
    cam.fov = (2 * Math.atan(Math.tan((e.fov * Math.PI) / 360) * (a < 1.5 ? Math.pow(1.5 / a, 0.62) : 1)) * 180) / Math.PI;
    cam.aspect = a;
    cam.position.copy(e.pos);
    cam.up.set(Math.abs(e.pos.x - e.at.x) + Math.abs(e.pos.z - e.at.z) < 0.6 ? 0.001 : 0, 1, 0);
    // straight down, "up" is the way we were heading
    const down = Math.min(1, Math.max(0, (Math.abs(r.v.copy(e.at).sub(e.pos).normalize().y) - 0.93) / 0.06));
    if (down > 0) cam.up.set(0, 1 - down, down).normalize();
    cam.lookAt(e.at);
    // a held camera breathes, and leans with the pointer, by the size of what it looks at
    const far = Math.min(14, e.focus), sway = 0.018 * far * (1 - r.seated * 0.8);
    cam.translateX(r.mx * sway + Math.sin(time * 0.31) * 0.0016 * far);
    cam.translateY(r.my * sway * 0.45 + Math.sin(time * 0.41 + 2) * 0.0011 * far);
    cam.lookAt(e.at);
    if (e.roll) cam.rotateZ(e.roll);
    // a tall window is a narrow slice of the picture: slide it along so he stays inside
    if (narrow > 0) {
      cam.updateMatrixWorld();
      const p = w.him.where(r.v).applyMatrix4(cam.matrixWorldInverse), x = p.z < -0.5 ? p.x / -p.z / (Math.tan((cam.fov * Math.PI) / 360) * a) : 0, over = Math.max(0, Math.min(0.9, Math.abs(x) - 0.52)) * Math.sign(x);
      r.pan = damp(r.pan, over * 0.5, film.moving ? 2 : 4, dt);
      cam.setViewOffset(size.width, size.height, r.pan * size.width * narrow, size.height * 0.15 * narrow, size.width, size.height);
    }
    else cam.clearViewOffset();
    const lens = (c: THREE.PerspectiveCamera, k: number) => {
      if (c !== cam) {
        c.fov = cam.fov;
        c.aspect = cam.aspect;
        c.quaternion.copy(cam.quaternion);
        c.view = cam.view;
        c.position.copy(cam.position);
        if (k < 1) outOf(c.position);
        else into(c.position);
      }
      c.near = NEAR * k;
      c.far = FAR * k;
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
    };
    lens(cam, 1);
    lens(cOut, 1 / K);
    const onBench = e.f === 0 && t > 29.6 && t < 41;
    if (onBench) lens(cIn, K);
    r.v.set(m.x, m.y, 0);
    r.ray.setFromCamera(new THREE.Vector2(m.x, m.y), cam);
    if (onBench) r.rayIn.setFromCamera(new THREE.Vector2(m.x, m.y), cIn);

    // ── the hour ──
    const h = hourAt(t, r.hour), show = seen(t);
    sky.uDay.value.copy(h.day);
    sky.uAir.value.copy(h.air);
    sky.uGlow.value.copy(h.glow).multiplyScalar(h.sunK);
    sky.uSunDir.value.copy(h.sun);
    const air = thick(t);
    sky.uAirK.value = h.airK * air;
    sky.uTime.value = time;
    sun.color.setRGB(h.sunC.x, h.sunC.y, h.sunC.z);
    // no daylight reaches the tunnel
    sun.intensity = 4.2 * h.sunK * (1 - ease(span(t, 9.3, 10)) * (1 - ease(span(t, 13, 13.8))));
    const lampsIn: Partial<Record<SetName, number>> = { works: 1, studio: 0.25 + 0.75 * h.lamps, theatre: t < 44 ? h.lamps : 1, gym: t < 44 ? h.lamps : 1, den: 1 };
    for (const s of SETS) {
      const u = model.sets[s].u, inside = s in lampsIn;
      u.uLamp.value = lampsIn[s] ?? h.lamps;
      u.uEnv.value = inside ? 1 : Math.max(0.12, (h.day.x + h.day.y + h.day.z) / 2.6);
    }
    const [ex, con, sat] = expose(t);
    r.look.exposure = ex;
    r.look.contrast = con;
    r.look.saturation = sat;
    r.look.bloom = 0.045 + 0.025 * h.lamps;

    // ── what lives here ──
    const beat: Beat = { t, time, dt, cam, eye: e, gl, mx: r.mx, my: r.my, has: m.has && !m.touch, clicks: m.down, moving: film.moving, ray: r.ray, rayIn: onBench ? r.rayIn : null, seated: r.seated, hour: h };
    w.spot.intensity = 0;
    for (const l of w.life) {
      const on = about(l, t);
      l.root.visible = on;
      if (on) l.update(beat);
    }

    // ── draw ──
    const dpr = Math.min(window.devicePixelRatio, T.dpr), W = Math.round(size.width * dpr), H = Math.round(size.height * dpr);
    post.setSize(W, H);
    sky.uRes.value.set(W, H);
    // the sun's shadows only change while something moves it
    if (Math.abs(t - r.lastT) > 0.004) r.dirty = 2;
    // or while the tram and the trees move in it, if there's time to spare
    else if (tier <= 1 && h.sunK > 0.02 && ++r.beat % 3 === 0) r.dirty = 1;
    r.lastT = t;
    const shadow = (i: number, x: number, y: number, z: number, rad: number) => {
      const s = w.shadows[i];
      sun.shadow = s;
      // whole texels, so edges don't crawl
      const q = (rad * 2) / s.mapSize.x, snap = (v: number) => Math.round(v / q) * q;
      s.normalBias = Math.max(0.035, q * 1.7);
      sun.target.position.set(snap(x), snap(y), snap(z));
      sun.position.copy(sun.target.position).addScaledVector(h.sun, 160);
      sun.target.updateMatrixWorld();
      sun.updateMatrixWorld();
      const c = s.camera;
      if (c.right !== rad) {
        Object.assign(c, { left: -rad, right: rad, top: rad, bottom: -rad, near: 20, far: 320 });
        c.updateProjectionMatrix();
      }
      // drawn once even at night: a shadow sampler with no map behind it stops every draw
      if (!s.map || (r.dirty > 0 && h.sunK > 0)) s.needsUpdate = true;
    };
    const pass = (c: THREE.PerspectiveCamera, scale: number, live: number, gain: number, sets: SetName[], who: Pass, dome: boolean, detail = 1) => {
      for (const s of SETS) model.sets[s].root.visible = sets.includes(s);
      for (const l of w.life) l.root.visible = about(l, t) && (who === "here" || (who === "loose" ? !!l.loose : who === "low" || who === "lid" ? !l.loose : !!l.everywhere));
      w.him.pass(who);
      for (const l of w.life) l.detail?.(detail * [1, 1, 0.8, 0.55][tier]);
      w.dome.visible = dome;
      sky.uScale.value = scale;
      sky.uLive.value = live;
      sky.uGain.value = gain;
      gl.render(scene, c);
    };
    const inHall = t > 45.6 && t < 58.6, sealed = t > 58.9 && t < 67.4;
    model.sets.gym.u.uMirrorK.value = model.sets.theatre.u.uMirrorK.value = inHall ? 0.9 : 0;
    const f = r.v.copy(e.at).sub(e.pos).setY(0).normalize(), box = onBench ? 15 : t < 13 ? 46 : 34;
    shadow(0, onBench ? 3 : e.pos.x + f.x * box * 0.62, onBench ? 2 : 2, onBench ? -17 : e.pos.z + f.z * box * 0.62, e.f ? 74 : box);
    gl.autoClear = false;
    if (inHall) {
      sky.uMirror.value = null;
      for (const s of SETS) model.sets[s].root.visible = show.includes(s);
      model.sets.gym.u.uMirrorK.value = model.sets.theatre.u.uMirrorK.value = 0;
      sky.uScale.value = sky.uGain.value = sky.uLive.value = 1;
      w.him.pass("here");
      mirror.render(gl, scene, cam, W, H, [w.dome]);
      sky.uMirror.value = mirror.target.texture;
      model.sets.gym.u.uMirrorK.value = model.sets.theatre.u.uMirrorK.value = 0.9;
    }
    gl.setRenderTarget(post.scene);
    gl.clear();
    // the workshop
    if (!sealed) {
      pass(cOut, K, 0, 1 + 0.5 * (1 - Math.log(1 / Math.max(air, 1 / K)) / Math.log(K)), t > SWITCH && t < 41.6 ? AROUND_NEAR : AROUND, "out", true, 0.5);
    }
    // here
    const fin = w.him.finale;
    if (!fin.open) pass(cam, 1, 1, 1, show, "here", false);
    else {
      // cut through: the town, then the faces of the cut, filled in from the backs of what's behind them
      const half = (c: THREE.PerspectiveCamera, who: Pass) => {
        pass(c, 1, 1, 1, show, who, false);
        c.layers.set(3);
        scene.overrideMaterial = fin.section;
        gl.render(scene, c);
        scene.overrideMaterial = null;
        c.layers.set(0);
      };
      half(cam, "low");
      // the top slides away: which is to say, it's drawn from where the eye would be if the eye had slid
      if (!fin.over) {
        const c = r.lid;
        c.matrixWorld.copy(fin.lid).invert().multiply(cam.matrixWorld);
        c.matrixWorldInverse.copy(c.matrixWorld).invert();
        c.projectionMatrix.copy(cam.projectionMatrix);
        c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
        half(c, "lid");
      }
      pass(cam, 1, 1, 1, [], "loose", false);
    }
    // and on the bench
    if (onBench) {
      shadow(1, -3, 0, 0, 74);
      pass(cIn, 1 / K, 1, 1, ["ground", "campus", "city", "tower", "works", "studio", "theatre", "gym"], "in", false, 0.45);
    }
    r.dirty--;
    gl.autoClear = true;
    r.focus = Math.exp(damp(Math.log(r.focus), Math.log(e.focus), film.moving ? 14 : 8, dt));
    if (Math.abs(Math.log(r.focus / e.focus)) > 1.2) r.focus = e.focus;
    post.finish(gl, cam, r.look, { focus: r.focus, ap: e.ap, fade: 1 - film.dip * film.dip * (3 - 2 * film.dip), time, last: printOn(w.him.print) ? (src, depth) => press.render(gl, src, depth, cam, W, H, w.him.print) : undefined });
    film.place(t);

    // ── words ──
    for (let i = 0; i < CHECKPOINTS.length; i++) {
      const el = film.words[i];
      if (!el) continue;
      const d = t - CHECKPOINTS[i].t;
      let v = Math.max(0, Math.min(1, d < 0 ? 1 + d / 0.95 : 1 - d / 0.8)) * (1 - film.dip) * (1 - r.seated);
      v = v * v * (3 - 2 * v);
      const on = v > 0.001;
      if (el.style.visibility !== (on ? "visible" : "hidden")) el.style.visibility = on ? "visible" : "hidden";
      el.inert = v < 0.6;
      if (on) {
        el.style.opacity = String(v);
        el.style.setProperty("--in", String(v));
        el.style.setProperty("--d", String(Math.max(-1, Math.min(1, d))));
      }
    }
    if (film.first) {
      film.first = false;
      onFirst();
    }
    const n = r.gov(performance.now(), pinned() === null && !film.moving && document.visibilityState === "visible", tier);
    if (n !== tier) onTier(n);
  }, 1);
  return null;
}

export default function Stage({ onFirst, onLoad }: { onFirst: () => void; onLoad: (f: number) => void }) {
  const [tier, setTier] = useState<Tier>(firstTier);
  const down = (t: Tier) => {
    remember(t);
    setTier(t);
  };
  return (
    <Canvas gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, depth: false }} dpr={[1, TIERS[tier].dpr]} flat onCreated={({ gl }) => {
      gl.shadowMap.enabled = true;
      gl.shadowMap.type = THREE.PCFShadowMap;
      gl.toneMapping = THREE.NoToneMapping;
      gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    }}>
      <Director tier={tier} onTier={down} onFirst={onFirst} onLoad={onLoad} />
    </Canvas>
  );
}
