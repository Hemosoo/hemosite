/**
 * The follow-spot. One WebGL quad draws the whole stage: the photograph,
 * almost black where the light isn't (only the edges of things catch a
 * little), lit warm inside an elliptical pool with a soft edge, a hot centre
 * and the faint bright rim a real follow-spot has; a beam of haze coming down
 * to the pool, with dust turning in it; and film grain over everything.
 *
 * The pool moves on a spring, so it has weight: it lags the pointer and
 * overshoots a touch. When the pointer has been still for a while, or there
 * is no pointer, the operator takes over: a slow look around the stage, then
 * back onto him, where it holds.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform vec2 uRes;
uniform vec4 uRect;
uniform vec2 uTexel;
uniform vec3 uSpot;
uniform float uLight;
uniform float uHouse;
uniform float uTime;
uniform float uMotion;
uniform float uReady;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 img(vec2 px) {
  vec2 u = (px - uRect.xy) / (uRect.zw - uRect.xy);
  if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return vec3(0.0);
  return texture2D(uImg, u).rgb * uReady;
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec2 px = vUv * uRes;
  vec3 c = img(px);

  // Only the edges of things, in the dark.
  vec2 st = uTexel * (uRect.zw - uRect.xy) * 1.5;
  float gx = lum(img(px + vec2(st.x, 0.0))) - lum(img(px - vec2(st.x, 0.0)));
  float gy = lum(img(px + vec2(0.0, st.y))) - lum(img(px - vec2(0.0, st.y)));
  float edge = smoothstep(0.1, 0.45, length(vec2(gx, gy)));

  // The pool: a little taller than wide, its edge breathing.
  vec2 d = (px - uSpot.xy) / vec2(uSpot.z, uSpot.z * 1.1);
  float r = length(d) + uMotion * 0.025 * (noise(d * 2.5 + uTime * 0.5) - 0.5);
  // A follow-spot has a defined edge with a little halo spilling past it.
  float pool = smoothstep(1.0, 0.9, r);
  float halo = exp(-max(0.0, r - 0.92) * 6.0) * (1.0 - pool);
  float core = exp(-r * r * 1.7);
  float rim = smoothstep(0.8, 0.95, r) * smoothstep(1.03, 0.95, r);
  float L = uLight * (pool * (0.62 + 0.55 * core) + rim * 0.1 + halo * 0.16);

  vec3 warm = vec3(1.0, 0.89, 0.74);
  // The light itself on the dark drapes behind him, so the pool reads
  // as a pool even where the photograph is black.
  float drape = 0.55 + 0.45 * noise(vec2(px.x * 0.02, px.y * 0.0015));
  vec3 col = c * (0.03 + 0.5 * uHouse)
           + c * warm * L * 1.4
           + warm * uLight * ((pool * (0.035 + 0.05 * core) + halo * 0.02) * drape + rim * 0.05)
           + edge * vec3(0.036, 0.031, 0.026) * (1.0 - min(1.0, L)) * (1.0 - uHouse);

  // The beam, from the lighting position high above the house.
  vec2 S = vec2(uRes.x * 0.5, -uRes.y * 0.7);
  vec2 sp = uSpot.xy - S;
  float len = length(sp);
  vec2 dir = sp / len;
  vec2 rel = px - S;
  float t = dot(rel, dir);
  float perp = abs(dot(rel, vec2(-dir.y, dir.x)));
  float w = uSpot.z * clamp(t / len, 0.0, 1.2);
  float along = smoothstep(0.0, len, t) * (1.0 - smoothstep(len * 0.97, len * 1.06, t));
  float beam = step(0.0, t) * smoothstep(w, w * 0.15, perp) * along;
  float hz = noise(px * 0.005 + vec2(uTime * 0.03, -uTime * 0.05)) * 0.6
           + noise(px * 0.015 - uTime * 0.04) * 0.4;
  col += warm * beam * (0.028 + 0.075 * hz) * uLight * (1.0 - uHouse);

  // Dust, turning in the light.
  vec2 g = px / 24.0 + vec2(uTime * 0.07, uTime * 0.2) * uMotion;
  vec2 id = floor(g);
  vec2 f = fract(g);
  vec2 mp = vec2(hash(id), hash(id + 7.3));
  float mote = smoothstep(0.07, 0.0, length(f - mp)) * step(0.82, hash(id + 3.1));
  col += warm * mote * (beam + pool * 0.6) * 0.35 * uLight * (1.0 - uHouse);

  col += (hash(px + fract(uTime * 7.0) * 91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(col, 1.0);
}`;

/** Where things are on the stage, in CSS pixels; updated by the hero on layout. */
export interface StageLayout {
  /** The photograph's box. */
  rect: [number, number, number, number];
  /** Him: where the spot rests, and how big it is. */
  him: { x: number; y: number; r: number };
  /** Natural size of the photograph. */
  natural: [number, number];
}

export interface Spot {
  /** Begin the show: the spot strikes on him. */
  strike(): void;
  /** 0 dark, 1 house lights up. */
  house(v: number): void;
  dispose(): void;
}

/** Called with the spot's position every frame it moves (for the programme's glow). */
type OnMove = (x: number, y: number, r: number) => void;

export function startSpot(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  url: string,
  layout: StageLayout,
  opts: { still: boolean; onMove?: OnMove }
): Spot | null {
  const ctx = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!ctx) return null;
  const gl: WebGLRenderingContext = ctx;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    res: U("uRes"),
    rect: U("uRect"),
    texel: U("uTexel"),
    spot: U("uSpot"),
    light: U("uLight"),
    house: U("uHouse"),
    time: U("uTime"),
    motion: U("uMotion"),
    ready: U("uReady"),
  };
  gl.uniform1i(U("uImg"), 0);
  gl.uniform1f(u.motion, opts.still ? 0 : 1);
  gl.uniform1f(u.ready, 0);

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(u.ready, 1);
    gl.uniform2f(u.texel, 1 / img.naturalWidth, 1 / img.naturalHeight);
    draw();
  };
  img.src = url;

  let W = 1;
  let H = 1;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, W, H);
  };
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    draw();
  });
  ro.observe(canvas);

  // ── the operator ─────────────────────────────────────────────────────────
  const pos = { x: layout.him.x, y: layout.him.y };
  const vel = { x: 0, y: 0 };
  const target = { x: layout.him.x, y: layout.him.y };
  let radius = layout.him.r;
  let lastPointer = -1e9;
  let struck = -1;
  let house = 0;
  /** The operator's own route when nobody is steering: waypoints and when it started. */
  let route: { pts: { x: number; y: number }[]; t0: number } | null = null;
  let swept = false;
  let idleDone = true;
  const hover = window.matchMedia("(hover: hover)").matches;
  const IDLE = 2600;
  const LEG = 1700;

  const lookAround = (now: number) => {
    const h = layout.him;
    route = {
      t0: now,
      pts: [
        { x: pos.x, y: pos.y },
        { x: W * 0.2, y: H * 0.5 },
        { x: W * 0.84, y: H * 0.42 },
        { x: h.x, y: h.y },
      ],
    };
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect();
    target.x = e.clientX - r.left;
    target.y = e.clientY - r.top;
    lastPointer = performance.now();
    idleDone = false;
    swept = true;
    route = null;
    kick();
  };
  // On a touch screen, a tap sends the light there for a moment.
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "touch") return;
    const r = canvas.getBoundingClientRect();
    target.x = e.clientX - r.left;
    target.y = e.clientY - r.top;
    lastPointer = performance.now();
    idleDone = false;
    swept = true;
    route = null;
    kick();
  };
  if (!opts.still) {
    stage.addEventListener("pointermove", onMove, { passive: true });
    stage.addEventListener("pointerdown", onDown, { passive: true });
  }

  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  /** The strike: dark, then a stutter as the lamp catches, then full. */
  const strikeLevel = (now: number) => {
    if (struck < 0) return 0;
    const t = (now - struck) / 1000;
    if (t < 0) return 0;
    if (opts.still) return 1;
    const steps = [0.0, 0.75, 0.15, 0.9, 0.45, 1.0];
    if (t < 0.36) return steps[Math.min(steps.length - 1, Math.floor(t / 0.06))];
    return 1;
  };

  const t0 = performance.now();
  let prev = t0;
  let raf = 0;
  let running = false;
  let visible = true;

  function draw(now = performance.now()) {
    gl.uniform4f(u.rect, layout.rect[0], layout.rect[1], layout.rect[2], layout.rect[3]);
    gl.uniform3f(u.spot, pos.x, pos.y, radius);
    gl.uniform1f(u.light, strikeLevel(now));
    gl.uniform1f(u.house, house);
    gl.uniform1f(u.time, (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    opts.onMove?.(pos.x, pos.y, radius);
  }

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    const h = layout.him;

    // Nobody steering: the operator looks around, then finds him. Once on
    // its own shortly after the strike, and again whenever the visitor lets go.
    if (struck >= 0 && !route) {
      if (!swept && lastPointer < 0 && now - struck > 2200) {
        swept = true;
        lookAround(now);
      } else if (lastPointer > 0 && !idleDone && now - lastPointer > IDLE) {
        idleDone = true;
        if (hover) lookAround(now);
      }
    }
    if (route) {
      const legs = route.pts.length - 1;
      const k = (now - route.t0) / LEG;
      const i = Math.min(legs - 1, Math.floor(k));
      const f = ease(Math.min(1, k - i));
      const a = route.pts[i];
      const b = i === legs - 1 ? h : route.pts[i + 1];
      target.x = a.x + (b.x - a.x) * f;
      target.y = a.y + (b.y - a.y) * f;
      if (k >= legs) route = null;
    } else if (lastPointer < 0 || now - lastPointer > IDLE) {
      target.x = h.x;
      target.y = h.y;
    }

    // A spring with a little give: weight, lag, a touch of overshoot.
    const K = 38;
    const C = 9.5;
    vel.x += (target.x - pos.x) * K * dt;
    vel.y += (target.y - pos.y) * K * dt;
    const damp = Math.exp(-C * dt);
    vel.x *= damp;
    vel.y *= damp;
    pos.x += vel.x * dt;
    pos.y += vel.y * dt;
    // Wider on him, a little tighter roaming.
    const onHim = Math.max(0, 1 - Math.hypot(pos.x - h.x, pos.y - h.y) / (h.r * 2));
    const want = h.r * (0.82 + 0.18 * onHim);
    radius += (want - radius) * (1 - Math.exp(-4 * dt));

    draw(now);
    if (visible) raf = requestAnimationFrame(frame);
    else running = false;
  };

  function kick() {
    if (opts.still) {
      draw();
      return;
    }
    if (running || !visible) return;
    running = true;
    prev = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // Only animate while the stage is on screen and the tab is showing.
  const io = new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting) && !document.hidden;
    if (visible) kick();
  });
  io.observe(canvas);
  const onVis = () => {
    visible = !document.hidden;
    if (visible) kick();
  };
  document.addEventListener("visibilitychange", onVis);

  draw();

  return {
    strike() {
      if (struck >= 0) return;
      // It strikes on him; if someone is already steering, it then goes to them.
      pos.x = layout.him.x;
      pos.y = layout.him.y;
      if (lastPointer < 0) {
        target.x = pos.x;
        target.y = pos.y;
      }
      radius = layout.him.r;
      struck = performance.now() + (opts.still ? 0 : 450);
      if (opts.still) {
        draw();
        // Once more after the photo has had a chance to arrive.
        setTimeout(() => draw(), 400);
      } else kick();
    },
    house(v: number) {
      house = v;
      if (opts.still || !running) draw();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onDown);
      // Not loseContext(): the canvas outlives this (React mounts effects
      // twice in development), and a lost context can't be started again.
      gl.deleteProgram(prog);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
    },
  };
}
