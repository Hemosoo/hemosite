/**
 * Everything printed over the film: the quiet nav, the section counter, the
 * table of contents on the right, the big statement bottom-left (each word
 * blurs in), the links bottom-right, the labels pinned to the set pieces, and
 * a ring that follows the pointer.
 *
 * The scene drives it (pj): which statement is up, the counter, the active
 * contents entry and the labels' positions, so nothing here re-renders per
 * frame; only a change of statement re-renders.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { LABELS, OPENING_LINE, STATEMENTS } from "./content";
import { N, pj, STOPS } from "./script";
import { PERSON, photo } from "../../content/profile";

const pad = (n: number) => String(n).padStart(2, "0");

function Statement({ i }: { i: number }) {
  const text = i < 0 ? OPENING_LINE : STATEMENTS[i];
  const words = text.split(" ");
  return (
    <div className="p-statement" key={i} aria-live="polite">
      <p className="p-chapter" aria-hidden>
        <span>{i < 0 ? "00" : pad(i + 1)}</span>
        <i />
        <span>{i < 0 ? "Hemosoo Woo" : STOPS[i].label}</span>
      </p>
      <p className="p-line">
        {words.map((w, n) => (
          <Fragment key={n}>
            <span style={{ transitionDelay: `${n * 55}ms` }}>{w}</span>{" "}
          </Fragment>
        ))}
      </p>
    </div>
  );
}

export default function Hud({ go, entered }: { go: (k: number) => void; entered: boolean }) {
  const [st, setSt] = useState(-1);
  const [shown, setShown] = useState(false);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Each change cancels the one before it, so a late fade-in from a stop
    // already left can never bring its line back.
    let timer = 0;
    let token = 0;
    pj.onStatement = (i) => {
      const mine = ++token;
      clearTimeout(timer);
      setShown(false);
      // Between stops the line simply goes; nothing comes in after it.
      if (i === -2) return;
      // Let the old line blur out before the new one comes in.
      timer = window.setTimeout(() => {
        if (mine !== token) return;
        setSt(i);
        requestAnimationFrame(() => requestAnimationFrame(() => mine === token && setShown(true)));
      }, 260);
    };
    return () => {
      clearTimeout(timer);
      pj.onStatement = null;
    };
  }, []);

  useEffect(() => {
    if (entered) requestAnimationFrame(() => setShown(true));
  }, [entered]);

  // The ring: follows the pointer with a little weight.
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const el = ring.current;
    if (!el) return;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let raf = 0;
    const loop = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      el.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const hover = (e: Event) => {
      const t = e.target as Element | null;
      el.classList.toggle("is-hot", !!t?.closest?.("a, button"));
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", hover, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", hover);
    };
  }, []);

  return (
    <div className={`p-hud${entered ? " is-in" : ""}`}>
      <header className="p-top">
        <a className="p-who" href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0 }))}>
          <img src={photo("portrait")} alt="" />
          <span>{PERSON.name}</span>
        </a>
        <p className="p-counter" ref={(el) => void (pj.counter = el)} aria-hidden>
          <b>00</b> <span>/ {pad(N)}</span>
        </p>
        <a className="p-mailto" href={`mailto:${PERSON.email}`}>
          Email <span aria-hidden>↗</span>
        </a>
      </header>

      <nav className="p-toc" aria-label="Stops">
        <ol>
          {STOPS.map((s, k) => (
            <li key={s.id}>
              <button type="button" ref={(el) => void (pj.toc[k] = el)} onClick={() => go(k)}>
                <span className="p-toc-n">{pad(k + 1)}</span>
                <span className="p-toc-l">{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="p-track" aria-hidden>
          <span ref={(el) => void (pj.progress = el)} />
        </div>
      </nav>

      <div className={`p-say${shown ? " is-shown" : ""}`}>
        <Statement i={st} />
      </div>

      <p className="p-out">
        <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
          Résumé <span aria-hidden>↗</span>
        </a>
        <a href={PERSON.links.github} target="_blank" rel="noreferrer">
          GitHub <span aria-hidden>↗</span>
        </a>
        <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
          LinkedIn <span aria-hidden>↗</span>
        </a>
      </p>

      <div className="p-labels" aria-hidden>
        {LABELS.map((l, n) => (
          <div className="p-label" key={n} ref={(el) => void (pj.labels[n] = el)}>
            <i />
            <span>{l.text}</span>
          </div>
        ))}
      </div>

      <div className="p-ring" ref={ring} aria-hidden>
        <i />
      </div>
    </div>
  );
}
