/**
 * The liquid trail in the hero: where the pointer has been, the page peels
 * back to show the stage photograph underneath, aligned so the singer stands
 * exactly where the portrait does. It closes over again behind the pointer.
 *
 * Two layers. A small 2D canvas records the trail as soft discs that fade a
 * little every frame; a WebGL quad turns that into a liquid edge (a hard
 * threshold, wobbled by noise) and fills it with the stage photo inside the
 * portrait's box and the photo's black outside it. Nothing draws while the
 * trail is empty, so a still hero costs nothing.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uMask;
uniform sampler2D uStage;
uniform vec4 uRect;
uniform vec3 uFill;
uniform float uTime;
uniform float uAspect;
uniform float uHasStage;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 q = vec2(vUv.x * uAspect, vUv.y) * 5.0;
  vec2 wob = vec2(noise(q + uTime * 0.35), noise(q * 1.3 - uTime * 0.3 + 11.0)) - 0.5;
  float m = texture2D(uMask, vUv + wob * 0.035).a;
  float a = smoothstep(0.40, 0.52, m);
  vec2 su = (vUv - uRect.xy) / (uRect.zw - uRect.xy);
  vec3 col = uFill;
  if (uHasStage > 0.5 && su.x >= 0.0 && su.x <= 1.0 && su.y >= 0.0 && su.y <= 1.0) {
    col = texture2D(uStage, su).rgb;
  }
  gl_FragColor = vec4(col * a, a);
}`;

export interface Trail {
  /** A drawn stroke across the portrait, for screens without a pointer. */
  sweep(): void;
  dispose(): void;
}

const noop: Trail = { sweep() {}, dispose() {} };

export function startTrail(
  canvas: HTMLCanvasElement,
  hero: HTMLElement,
  figure: HTMLElement,
  stageUrl: string,
  fill: [number, number, number]
): Trail {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return noop;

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
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return noop;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uRect = U("uRect");
  const uTime = U("uTime");
  const uAspect = U("uAspect");
  const uHasStage = U("uHasStage");
  gl.uniform1i(U("uMask"), 0);
  gl.uniform1i(U("uStage"), 1);
  gl.uniform3f(U("uFill"), fill[0] / 255, fill[1] / 255, fill[2] / 255);
  gl.uniform1f(uHasStage, 0);

  const tex = (unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const maskTex = tex(0);
  const stageTex = tex(1);

  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, stageTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(uHasStage, 1);
  };
  img.src = stageUrl;

  // The trail, recorded at a quarter of the canvas's size: it's blurred and
  // thresholded anyway, and small is what keeps the per-frame upload cheap.
  const mask = document.createElement("canvas");
  const mx = mask.getContext("2d")!;
  let cssW = 1;
  let cssH = 1;
  const MASK_SCALE = 0.25;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    cssW = Math.max(1, r.width);
    cssH = Math.max(1, r.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    mask.width = Math.max(32, Math.round(cssW * MASK_SCALE));
    mask.height = Math.max(32, Math.round(cssH * MASK_SCALE));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uAspect, cssW / cssH);
  };
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    kick();
  });
  ro.observe(canvas);

  // Ink: soft discs along the segment between pointer samples, so a fast
  // flick still leaves an unbroken stroke.
  let last: { x: number; y: number; t: number } | null = null;
  let lastInk = 0;
  const dab = (x: number, y: number, r: number) => {
    const g = mx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.55, "rgba(0,0,0,0.85)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    mx.fillStyle = g;
    mx.beginPath();
    mx.arc(x, y, r, 0, Math.PI * 2);
    mx.fill();
  };
  const ink = (cx: number, cy: number, now: number) => {
    const x = cx * MASK_SCALE;
    const y = cy * MASK_SCALE;
    mx.globalCompositeOperation = "source-over";
    if (!last) {
      dab(x, y, 46 * MASK_SCALE);
    } else {
      const dx = x - last.x;
      const dy = y - last.y;
      const d = Math.hypot(dx, dy);
      const speed = d / MASK_SCALE / Math.max(1, now - last.t);
      const r = Math.min(110, 46 + speed * 22) * MASK_SCALE;
      const steps = Math.max(1, Math.ceil(d / (r * 0.35)));
      for (let i = 1; i <= steps; i++) dab(last.x + (dx * i) / steps, last.y + (dy * i) / steps, r);
    }
    last = { x, y, t: now };
    lastInk = now;
    kick();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect();
    ink(e.clientX - r.left, e.clientY - r.top, performance.now());
  };
  const onLeave = () => (last = null);
  hero.addEventListener("pointermove", onMove, { passive: true });
  hero.addEventListener("pointerleave", onLeave);

  let raf = 0;
  let running = false;
  let prev = performance.now();
  const t0 = prev;
  const frame = (now: number) => {
    const dt = Math.min(64, now - prev);
    prev = now;
    // Fade: the trail closes over about a second and a half after the pointer passes.
    mx.globalCompositeOperation = "destination-out";
    mx.fillStyle = `rgba(0,0,0,${Math.min(1, 0.045 * (dt / 16.7))})`;
    mx.fillRect(0, 0, mask.width, mask.height);

    const cr = canvas.getBoundingClientRect();
    const fr = figure.getBoundingClientRect();
    gl.uniform4f(
      uRect,
      (fr.left - cr.left) / cssW,
      (fr.top - cr.top) / cssH,
      (fr.right - cr.left) / cssW,
      (fr.bottom - cr.top) / cssH
    );
    gl.uniform1f(uTime, (now - t0) / 1000);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (now - lastInk < 2600) {
      raf = requestAnimationFrame(frame);
    } else {
      running = false;
      mx.clearRect(0, 0, mask.width, mask.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };
  function kick() {
    if (running) return;
    running = true;
    prev = performance.now();
    raf = requestAnimationFrame(frame);
  }

  let sweepRaf = 0;
  return {
    sweep() {
      // A loose figure-eight across the face and shoulders, once.
      const start = performance.now();
      const D = 1700;
      last = null;
      const step = (now: number) => {
        const u = Math.min(1, (now - start) / D);
        const fr = figure.getBoundingClientRect();
        const cr = canvas.getBoundingClientRect();
        const a = u * Math.PI * 2;
        const x = fr.left - cr.left + fr.width * (0.5 + 0.28 * Math.sin(a));
        const y = fr.top - cr.top + fr.height * (0.36 + 0.12 * Math.sin(a * 2));
        ink(x, y, now);
        if (u < 1) sweepRaf = requestAnimationFrame(step);
        else last = null;
      };
      sweepRaf = requestAnimationFrame(step);
    },
    dispose() {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(sweepRaf);
      ro.disconnect();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      // Not loseContext(): a remount (React dev mounts effects twice) gets the
      // same canvas back, and a lost context would leave the trail dead.
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
  };
}
