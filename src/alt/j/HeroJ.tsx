/**
 * Alternative J, "Unfolded": the first screen is a sheet of card stock lying
 * on the paper page, and it arrives as a paper plane.
 *
 * When the loading screen leaves, a plane glides in from the top left and
 * unfolds along its real creases (the dart in geometry.ts, the same one the
 * card folds along in the dive) until it lies flat as the hero: the portrait,
 * the name and the intro printed on it. The creases never quite go away: each
 * facet is its own plane in CSS 3D, sitting a degree or two off flat, and the
 * pointer lifts them along their creases while the light catches each one.
 * Scrolling creases it back toward a plane as the dive takes over.
 *
 * The print is drawn once per facet (each copy clipped to its facet), so the
 * copies are decoration: the name and intro are also in the document as text,
 * and the links live on the page around the sheet, not on it.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { INTRO } from "../../content/copy";
import { PERSON } from "../../content/profile";
import { pattern, poly, type Crease, type Half, type Pattern, type Pt } from "./geometry";

const PORTRAIT = `${import.meta.env.BASE_URL}about/portrait.jpg`;

/** Full-fold angles, as in the dive: nose folds stop short of flat, the body closes to ~77°. */
const FLAT = Math.PI * 0.965;
const HALF_CLOSE = 1.35;
const WING_BACK = 1.35;
/** Which way the halves fold: away from the viewer, so the print is on the outside and it lands face up. */
const K = -1;
/** The entrance, in seconds. */
const DUR = 3.1;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DEG = 180 / Math.PI;

/** Rotation about a crease line, as a matrix in sheet px. */
function about(c: Crease, angle: number) {
  return new DOMMatrix()
    .translateSelf(c.at[0], c.at[1], 0)
    .rotateAxisAngleSelf(c.dir[0], c.dir[1], 0, angle * DEG)
    .translateSelf(-c.at[0], -c.at[1], 0);
}

/**
 * The light (CSS axes: y down, z toward the viewer), set square to the centre
 * crease so the two halves always catch it equally: the light never splits
 * the print along the crease, which on a phone runs straight through the face.
 * It comes from the left on a landscape sheet and from above on a portrait one.
 */
const norm = (v: number[]) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n) as [number, number, number];
};
const LIGHT_LAND = norm([-0.6, 0, 1]);
const LIGHT_PORT = norm([0, -0.6, 1]);
let LIGHT = LIGHT_LAND;

/** Darken or lighten a facet by how its normal meets the light, relative to lying flat. */
function shade(el: HTMLElement | null, m: DOMMatrix, back: boolean) {
  if (!el) return;
  const p = m.transformPoint(new DOMPoint(0, 0, back ? -1 : 1, 0));
  const len = Math.hypot(p.x, p.y, p.z) || 1;
  let nx = p.x / len;
  let ny = p.y / len;
  let nz = p.z / len;
  if (nz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] - LIGHT[2];
  if (d >= 0) {
    el.style.background = "#fffdf7";
    el.style.opacity = Math.min(0.34, d * 1.5).toFixed(3);
  } else {
    el.style.background = "#1b1712";
    el.style.opacity = Math.min(0.5, -d * 1.6).toFixed(3);
  }
}

/** The print: what's on the sheet. Drawn once per facet. */
function Print({ pat }: { pat: Pattern }) {
  return (
    <div className={`j-print ${pat.landscape ? "is-land" : "is-port"}`} style={{ fontSize: pat.w / 100 }}>
      <div className="j-rule" />
      <span className="j-pip">♠</span>
      <div className="j-photo">
        <img src={PORTRAIT} alt="" draggable={false} />
      </div>
      <div className="j-col">
        <p className="j-year">Penn ’27</p>
        <p className="j-name">
          <span>Hemosoo</span> <span>Woo</span>
        </p>
        <div className="j-lower">
          <p className="j-intro">{INTRO}</p>
          <p className="j-facts">{PERSON.facts.join("  ·  ")}</p>
        </div>
      </div>
      <svg className="j-creases" width={pat.w} height={pat.h} viewBox={`0 0 ${pat.w} ${pat.h}`}>
        {pat.lines.map(([a, b], i) => (
          <g key={i}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="rgba(30,24,16,0.085)" strokeWidth={1.1} />
            <line x1={a[0] + 0.9} y1={a[1] + 0.9} x2={b[0] + 0.9} y2={b[1] + 0.9} stroke="rgba(255,253,247,0.34)" strokeWidth={1} />
          </g>
        ))}
      </svg>
    </div>
  );
}

interface FaceRefs {
  front: HTMLDivElement | null;
  back: HTMLDivElement | null;
}

/**
 * One facet: the print clipped to it, and plain stock on its back. Each is
 * only as big as its own polygon's box, so no facet's layer overlaps
 * another's: a full-sheet layer per facet left the browser's 3D sorting
 * dropping whichever half tilted behind the other.
 */
function Face({ pts, pat, refs }: { pts: Pt[]; pat: Pattern; refs: FaceRefs }) {
  const box = useMemo(() => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x = Math.floor(Math.min(...xs)) - 1;
    const y = Math.floor(Math.min(...ys)) - 1;
    const w = Math.ceil(Math.max(...xs)) + 1 - x;
    const h = Math.ceil(Math.max(...ys)) + 1 - y;
    return { x, y, w, h };
  }, [pts]);
  const local = useMemo(() => pts.map(([px, py]) => [px - box.x, py - box.y] as Pt), [pts, box]);
  const mirrored = useMemo(() => local.map(([x, y]) => [box.w - x, y] as Pt), [local, box.w]);
  const backM = useMemo(
    () => new DOMMatrix().translateSelf(box.w / 2, 0, -0.6).rotateAxisAngleSelf(0, 1, 0, 180).translateSelf(-box.w / 2, 0, 0).toString(),
    [box.w]
  );
  const place = { left: box.x, top: box.y, width: box.w, height: box.h };
  return (
    <>
      <div className="j-face" style={{ ...place, clipPath: poly(local) }}>
        <div className="j-print-at" style={{ left: -box.x, top: -box.y, width: pat.w, height: pat.h }}>
          <Print pat={pat} />
        </div>
        <div className="j-shade" ref={(el) => void (refs.front = el)} />
      </div>
      <div className="j-face is-back" style={{ ...place, clipPath: poly(mirrored), transform: backM }}>
        <div className="j-shade" ref={(el) => void (refs.back = el)} />
      </div>
    </>
  );
}

interface HalfRefs {
  half: HTMLDivElement | null;
  wing: HTMLDivElement | null;
  nose: HTMLDivElement | null;
  body: FaceRefs;
  wingFace: FaceRefs;
  noseFace: FaceRefs;
}
const mkHalf = (): HalfRefs => ({
  half: null,
  wing: null,
  nose: null,
  body: { front: null, back: null },
  wingFace: { front: null, back: null },
  noseFace: { front: null, back: null },
});

function HalfSheet({ h, pat, refs }: { h: Half; pat: Pattern; refs: HalfRefs }) {
  return (
    <div className="j-g" ref={(el) => void (refs.half = el)}>
      <Face pts={h.body} pat={pat} refs={refs.body} />
      <div className="j-g" ref={(el) => void (refs.wing = el)}>
        <Face pts={h.wing} pat={pat} refs={refs.wingFace} />
        <div className="j-g" ref={(el) => void (refs.nose = el)}>
          <Face pts={h.nose} pat={pat} refs={refs.noseFace} />
        </div>
      </div>
    </div>
  );
}

/** How big the sheet is, and which way it lies, for the stage it's on. */
function fit(sw: number, sh: number): Pattern {
  const landscape = sw >= sh * 1.05;
  if (landscape) {
    const w = Math.round(Math.min(sw - 96, (sh - 36) * 1.5, 1180));
    return pattern(w, Math.round(w / 1.5));
  }
  const phone = sw < 560;
  const ratio = 1.42;
  const w0 = sw - (phone ? 32 : 112);
  const h0 = sh - (phone ? 24 : 40);
  const w = Math.round(Math.min(w0, h0 / ratio, 680));
  return pattern(w, Math.round(w * ratio));
}

export default function HeroJ({ entered }: { entered: boolean }) {
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const halves = useRef<[HalfRefs, HalfRefs]>([mkHalf(), mkHalf()]).current;
  const [pat, setPat] = useState<Pattern | null>(null);
  const patRef = useRef<Pattern | null>(null);
  patRef.current = pat;

  // Size the sheet to the stage.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next = fit(r.width, r.height);
      setPat((p) => (p && p.w === next.w && p.h === next.h ? p : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Everything that moves, outside React.
  const st = useRef({
    started: false,
    t0: 0,
    te: 0,
    px: 0,
    py: 0,
    tx: 0,
    ty: 0,
    scroll: 0,
    raf: 0,
    still: reduced(),
    kick: () => {},
  }).current;

  useEffect(() => {
    const draw = (now: number) => {
      st.raf = 0;
      const p = patRef.current;
      const pl = plane.current;
      const hr = hero.current;
      if (!p || !pl || !hr) return;
      let more = false;
      LIGHT = p.landscape ? LIGHT_LAND : LIGHT_PORT;

      // Entrance clock.
      if (st.started && st.te < 1) {
        st.te = st.still ? 1 : clamp01((now - st.t0) / 1000 / DUR);
        more = st.te < 1;
      }
      const te = st.te;

      // Pointer, eased.
      st.px += (st.tx - st.px) * 0.08;
      st.py += (st.ty - st.py) * 0.08;
      if (Math.abs(st.tx - st.px) > 0.001 || Math.abs(st.ty - st.py) > 0.001) more = true;
      const px = st.still ? 0 : st.px;
      const py = st.still ? 0 : st.py;

      // Scroll: 0 at the top, 1 when the sticky part lets go.
      const run = Math.max(1, hr.offsetHeight - window.innerHeight);
      const sc = st.still ? 0 : clamp01(window.scrollY / run);

      // Fold fractions: the entrance plays the fold backwards; scroll plays it forwards again.
      const enterWing = 1 - inOut(seg(te, 0.4, 0.64));
      const enterHalf = 1 - inOut(seg(te, 0.42, 0.68));
      const enterNose = 1 - inOut(seg(te, 0.62, 0.86));
      const sNose = 0.92 * inOut(seg(sc, 0.0, 0.5));
      const sHalf = 0.62 * inOut(seg(sc, 0.3, 1));
      const nose = Math.max(enterNose, sNose);
      const halfF = Math.max(enterHalf, sHalf);
      const wingF = Math.max(enterWing, sHalf * 0.92);
      // Never quite flat: a resting crease, which the pointer works.
      const rest = st.still ? 0.6 : seg(te, 0.78, 1);

      // The plane's flight in, then the sheet's own small tilt.
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const fl = outCubic(seg(te, 0, 0.5));
      const land = inOut(seg(te, 0.3, 0.82));
      const tx = mix(-0.6 * vw, 0, fl);
      const ty = mix(-0.4 * vh, 0, fl) - Math.sin(Math.PI * fl) * 0.06 * vh;
      const tz = mix(-1600, 0, fl) + Math.sin(Math.PI * land) * 120 + sc * 220;
      const heading = p.landscape ? Math.atan2(0.5, 0.78) * DEG : -12;
      const rz = mix(heading, 0, land) + (p.landscape ? 0 : 0);
      const rx = mix(38, 0, land) + py * -5 + sc * 26;
      const ry = mix(-18, 0, land) + px * 7;
      const sScale = 1 - 0.16 * inOut(sc);
      const cx = p.w / 2;
      const cy = p.h / 2;
      const P = new DOMMatrix()
        .translateSelf(cx + tx, cy + ty - sc * 30, tz)
        .rotateSelf(rx, ry, rz)
        .scaleSelf(sScale, sScale, sScale)
        .translateSelf(-cx, -cy, 0);
      pl.style.transform = P.toString();
      pl.style.opacity = st.started ? "1" : "0";

      halves.forEach((r, i) => {
        const h = p.halves[i];
        const s = h.sign;
        const lean = rest * (0.045 + 0.17 * s * px + 0.08 * py);
        const halfA = K * s * (HALF_CLOSE * halfF + lean);
        const wingA = K * s * (WING_BACK * wingF - rest * (0.03 + 0.07 * py * s));
        const noseA = K * s * (FLAT * nose + rest * (0.05 + 0.18 * Math.max(0, p.landscape ? px : -py)));
        const Mh = about(h.centre, halfA);
        const Mw = about(h.wingCrease, wingA);
        const Mn = about(h.noseCrease, noseA);
        if (r.half) r.half.style.transform = Mh.toString();
        if (r.wing) r.wing.style.transform = Mw.toString();
        if (r.nose) r.nose.style.transform = Mn.toString();
        const Wh = P.multiply(Mh);
        const Ww = Wh.multiply(Mw);
        const Wn = Ww.multiply(Mn);
        shade(r.body.front, Wh, false);
        shade(r.body.back, Wh, true);
        shade(r.wingFace.front, Ww, false);
        shade(r.wingFace.back, Ww, true);
        shade(r.noseFace.front, Wn, false);
        shade(r.noseFace.back, Wn, true);
      });

      // The shadow on the page: a dart's footprint while it flies, the sheet's once it's down.
      const sh = shadow.current;
      if (sh) {
        const flat = 1 - Math.max(halfF, nose * 0.6);
        const lift = Math.max(0, tz) / 220 + (1 - fl) * 2;
        const w = mix(p.w * 0.82, p.w, flat) * sScale;
        const hgt = mix(p.h * 0.34, p.h, flat) * sScale;
        sh.style.width = `${w}px`;
        sh.style.height = `${hgt}px`;
        sh.style.borderRadius = flat > 0.9 ? "10px" : "50%";
        sh.style.transform = `translate(${cx + tx * 0.92 - w / 2 + 10 + lift * 14}px, ${cy + ty * 0.92 - hgt / 2 + 18 + lift * 22}px) rotate(${rz}deg)`;
        sh.style.filter = `blur(${(14 + lift * 16).toFixed(1)}px)`;
        sh.style.opacity = st.started ? (0.3 * fl - 0.08 * Math.min(1, lift)).toFixed(3) : "0";
      }

      if (more) st.raf = requestAnimationFrame(draw);
    };
    const kick = () => {
      if (!st.raf) st.raf = requestAnimationFrame(draw);
    };
    st.kick = kick;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || st.still) return;
      st.tx = (e.clientX / window.innerWidth) * 2 - 1;
      st.ty = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    };
    const onLeave = () => {
      st.tx = 0;
      st.ty = 0;
      kick();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    kick();
    return () => {
      cancelAnimationFrame(st.raf);
      st.raf = 0;
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
  }, [st, halves]);

  // Redraw when the sheet is re-cut for a new size.
  useEffect(() => st.kick(), [pat, st]);

  // The entrance starts once the loading screen has wiped away.
  useEffect(() => {
    if (!entered || st.started) return;
    const id = window.setTimeout(
      () => {
        st.started = true;
        st.t0 = performance.now();
        st.kick();
      },
      st.still ? 0 : 380
    );
    return () => clearTimeout(id);
  }, [entered, st]);

  return (
    <header ref={hero} className={`j-hero${entered ? " is-in" : ""}`}>
      <div className="j-sticky">
        <nav className="g-nav j-nav" aria-label="Sections">
          <a className="g-mark" href="#top">
            Hemosoo Woo
          </a>
          <span className="g-nav-links">
            <a href="#about">About</a>
            <a href="#work">Work</a>
            <a href="#projects">Projects</a>
            <a href="#contact">Contact</a>
          </span>
          <a className="g-btn" href={`mailto:${PERSON.email}`}>
            Email me
          </a>
        </nav>

        <div className="j-text">
          <h1>{PERSON.name}</h1>
          <p>{INTRO}</p>
        </div>

        <div ref={stage} className="j-stage" aria-hidden>
          {pat && (
            <div className="j-sheet" style={{ width: pat.w, height: pat.h }}>
              <div ref={shadow} className="j-shadow" />
              <div ref={plane} className="j-plane" style={{ width: pat.w, height: pat.h }}>
                <HalfSheet h={pat.halves[0]} pat={pat} refs={halves[0]} />
                <HalfSheet h={pat.halves[1]} pat={pat} refs={halves[1]} />
              </div>
            </div>
          )}
        </div>

        <div className="j-foot">
          <p className="j-links">
            <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
              Résumé
            </a>
            <a href={PERSON.links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </p>
        </div>
      </div>
    </header>
  );
}
