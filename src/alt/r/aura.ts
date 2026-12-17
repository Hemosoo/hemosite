/**
 * The cursor's aura: a soft glowing comet that follows the pointer, in the
 * current stop's two colours (pj.ink), drawn on a full-screen canvas that
 * never takes a click. It fades with age, so a still pointer leaves only a
 * faint glow, and it draws nothing once everything has faded. Off for touch
 * and coarse pointers, and for reduced motion.
 */
import { pj } from "./script";

interface Pt {
  x: number;
  y: number;
  t: number;
}

const LIFE = 520;

export function startAura(): () => void {
  if (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const c = document.createElement("canvas");
  c.className = "r-aura";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const x = c.getContext("2d")!;
  let dpr = 1;
  const fit = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(window.innerWidth * dpr);
    c.height = Math.round(window.innerHeight * dpr);
  };
  fit();

  const pts: Pt[] = [];
  // The head eases after the pointer, so even a jerky mouse draws a smooth line.
  const head = { x: -1, y: -1, tx: -1, ty: -1, on: false, last: 0 };
  let raf = 0;
  let prev = performance.now();

  const rgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(64, now - prev);
    prev = now;
    if (head.on) {
      const k = 1 - Math.exp(-dt / 38);
      head.x += (head.tx - head.x) * k;
      head.y += (head.ty - head.y) * k;
      const lp = pts[pts.length - 1];
      if (!lp || Math.hypot(lp.x - head.x, lp.y - head.y) > 1.5) pts.push({ x: head.x, y: head.y, t: now });
    }
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "lighter";
    const [a, b] = pj.ink;
    const A = rgb(a);
    const B = rgb(b);
    // The ribbon: segment by segment, wider and brighter toward the head.
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const age = (now - p1.t) / LIFE;
      const f = Math.max(0, 1 - age);
      const m = i / pts.length;
      const col = [A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m, A[2] + (B[2] - A[2]) * m].map(Math.round);
      x.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.44 * f * f).toFixed(3)})`;
      x.lineWidth = 2 + 11 * f * m;
      x.lineCap = "round";
      x.beginPath();
      x.moveTo(p0.x, p0.y);
      x.lineTo(p1.x, p1.y);
      x.stroke();
    }
    // The head: a soft halo that dims once the pointer rests.
    const rest = head.on ? Math.max(0.25, 1 - (now - head.last) / 1600) : 0;
    if (head.on && rest > 0) {
      const g = x.createRadialGradient(head.x, head.y, 0, head.x, head.y, 32);
      g.addColorStop(0, `rgba(${B[0]},${B[1]},${B[2]},${(0.4 * rest).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(${A[0]},${A[1]},${A[2]},${(0.14 * rest).toFixed(3)})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g;
      x.beginPath();
      x.arc(head.x, head.y, 32, 0, Math.PI * 2);
      x.fill();
    }
    x.globalCompositeOperation = "source-over";
    // Keep drawing while there's a tail or the head is still easing in; then rest.
    const moving = head.on && Math.hypot(head.tx - head.x, head.ty - head.y) > 0.3;
    if (pts.length > 1 || moving || (head.on && now - head.last < 1700)) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    head.tx = e.clientX;
    head.ty = e.clientY;
    if (!head.on) {
      head.x = head.tx;
      head.y = head.ty;
      head.on = true;
    }
    head.last = performance.now();
    kick();
  };
  const onLeave = () => {
    head.on = false;
    kick();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", fit);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("resize", fit);
    c.remove();
  };
}
