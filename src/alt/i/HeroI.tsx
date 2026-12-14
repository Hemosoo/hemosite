/**
 * Alternative I, "Your hand": the first screen is the card table.
 *
 * It continues straight out of the loading screen. That screen fades rather
 * than wipes, and this felt and these five board cards are drawn exactly
 * where it drew its own, so the board simply stays on the table as the room
 * comes up around it: the name printed along the betting line the way a card
 * room prints its own, the intro inside the line, the rail along the near
 * edge with the links on it, and two hole cards dealt in front of you,
 * face down. Point at one to squeeze a corner up; click to turn it over.
 *
 * Placement is worked out from the board's real box and the window, so the
 * table holds together from a phone to a wide screen.
 */
import { useLayoutEffect, useRef, useState } from "react";
import HoleCard from "./HoleCard";
import { INTRO, PHOTO_ALT } from "../../content/copy";
import { PERSON, photo } from "../../content/profile";
import { reducedMotion } from "../g/store";

const BOARD = ["A", "K", "Q", "J", "10"];

interface Layout {
  W: number;
  H: number;
  /** The betting line. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** The intro's box, inside the line above the board. */
  introTop: number;
  introW: number;
  introSize: number;
  /** The hole cards. */
  cw: number;
  ch: number;
  holeTop: number;
  gap: number;
  /** The rail's top, at its middle. */
  rail: number;
  nameSize: number;
  narrow: boolean;
}

/** Four corner indices, since a squeeze can lift any corner. */
function Corners({ rank }: { rank: string }) {
  return (
    <>
      {(["tl", "tr", "bl", "br"] as const).map((k) => (
        <span className={`i-index is-${k}`} key={k}>
          {rank}
          <i>♠</i>
        </span>
      ))}
    </>
  );
}

function Back() {
  return <span className="i-cardback" />;
}

function PortraitFace() {
  return (
    <span className="i-face">
      <Corners rank="H" />
      <span className="i-window">
        <img src={photo("portrait")} alt="" style={{ objectPosition: "50% 28%" }} draggable={false} />
      </span>
      <span className="i-print">
        <b>{PERSON.name}</b>
        <span>Penn ’27</span>
      </span>
    </span>
  );
}

function StageFace() {
  return (
    <span className="i-face">
      <Corners rank="W" />
      <span className="i-window is-dark">
        <img src={photo("acapella")} alt="" style={{ objectPosition: "53% 30%" }} draggable={false} />
      </span>
      <span className="i-print">
        <b>A cappella</b>
        <span>On stage</span>
      </span>
    </span>
  );
}

export default function HeroI({ entered }: { entered: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [L, setL] = useState<Layout | null>(null);
  const [reduced] = useState(reducedMotion);

  useLayoutEffect(() => {
    const s = stage.current;
    const b = board.current;
    if (!s || !b) return;
    const measure = () => {
      const W = s.clientWidth;
      const H = s.clientHeight;
      const sr = s.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      const bt = br.top - sr.top;
      const bb = br.bottom - sr.top;
      const narrow = W < 640;
      const nav = narrow ? 56 : 64;
      const railH = Math.min(84, Math.max(60, H * 0.085));
      const rail = H - railH;
      // Hole cards: as big as the space between the board and the rail allows.
      const room = rail - 18 - (bb + (narrow ? 30 : 36));
      const cw = Math.round(Math.min(narrow ? 150 : 190, Math.max(92, W * (narrow ? 0.33 : W < 1000 ? 0.2 : 0.13)), room / 1.4));
      const ch = Math.round(cw * 1.4);
      const holeTop = rail - 18 - ch;
      // The betting line runs around the board and through the hole cards.
      const top = Math.max(nav + (narrow ? 64 : 74), bt - (narrow ? 150 : 150));
      const bottom = holeTop + ch * 0.32;
      const rx = Math.min(W / 2 - (narrow ? 22 : 40), Math.max(br.width / 2 + 60, W * 0.38));
      const ry = (bottom - top) / 2;
      const introW = Math.min(narrow ? W - 72 : 460, rx * 1.3);
      const introSize = narrow ? 15 : W < 1000 ? 16 : 17;
      setL({
        W,
        H,
        cx: W / 2,
        cy: (top + bottom) / 2,
        rx,
        ry,
        introTop: top + (narrow ? 34 : 40),
        introW,
        introSize,
        cw,
        ch,
        holeTop,
        gap: narrow ? 12 : 18,
        rail,
        nameSize: narrow ? 18 : W < 1000 ? 27 : 34,
        narrow,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(s);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  // The name sits just outside the line, over its top.
  const arc = L
    ? (() => {
        const o = L.nameSize * 0.55 + 10;
        const rx = L.rx + o;
        const ry = L.ry + o;
        return `M ${L.cx - rx},${L.cy} A ${rx},${ry} 0 0 1 ${L.cx + rx},${L.cy}`;
      })()
    : "";

  const hole = (i: number) => {
    if (!L) return undefined;
    const left = L.cx + (i === 0 ? -L.cw - L.gap / 2 : L.gap / 2);
    // Dealt from the top of the table, spinning in.
    return {
      left,
      top: L.holeTop + (i === 0 ? 4 : 0),
      rotate: i === 0 ? "-5deg" : "4deg",
      "--from-x": `${L.cx - left - L.cw / 2}px`,
      "--from-y": `${-L.holeTop - L.ch}px`,
      transitionDelay: `${380 + i * 160}ms`,
    } as React.CSSProperties;
  };

  return (
    <header className={`i-hero${entered ? " is-in" : ""}`}>
      <div ref={stage} className="i-stage">
        <div className="g-felt" aria-hidden />
        <div className="i-lamp" aria-hidden />

        <nav className="i-nav" aria-label="Sections">
          <a className="i-mark" href="#top">
            {PERSON.name}
          </a>
          <span className="i-nav-links">
            <a href="#about">About</a>
            <a href="#work">Work</a>
            <a href="#projects">Projects</a>
            <a href="#contact">Contact</a>
          </span>
          <a className="i-email" href={`mailto:${PERSON.email}`}>
            Email me
          </a>
        </nav>

        {L && (
          <svg className="i-print-layer" width={L.W} height={L.H} viewBox={`0 0 ${L.W} ${L.H}`} aria-hidden>
            <defs>
              <path id="i-arc" d={arc} />
            </defs>
            <ellipse className="i-line" cx={L.cx} cy={L.cy} rx={L.rx} ry={L.ry} />
            <text className="i-name" style={{ fontSize: L.nameSize }}>
              <textPath href="#i-arc" startOffset="50%" textAnchor="middle">
                {PERSON.name.toUpperCase()}
              </textPath>
            </text>
          </svg>
        )}

        <h1 className="i-sr">{PERSON.name}</h1>
        {L && (
          <p className="i-intro" style={{ top: L.introTop, width: L.introW, fontSize: L.introSize }}>
            {INTRO}
          </p>
        )}

        {/* The board: the loading screen's own, left where it was. */}
        <div className="i-board-wrap" aria-hidden>
          <div ref={board} className="g-board">
            {BOARD.map((r) => (
              <div className="g-lcard is-up" key={r}>
                <div className="g-lcard-back" />
                <div className="g-lcard-face">
                  <span className="g-lcard-corner">
                    {r}
                    <i>♠</i>
                  </span>
                  <span className="g-lcard-pip">♠</span>
                  <span className="g-lcard-corner is-flip">
                    {r}
                    <i>♠</i>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {L && (
          <div className="i-hand" role="group" aria-label="Your hand">
            <div className="i-hole" style={hole(0)}>
              <HoleCard
                w={L.cw}
                h={L.ch}
                reduced={reduced}
                demo={entered}
                label={{ down: "Your first card, face down. Turn it over.", up: `${PERSON.name}, Penn ’27. Turn it back over.` }}
                face={<PortraitFace />}
                back={<Back />}
              />
            </div>
            <div className="i-hole" style={hole(1)}>
              <HoleCard
                w={L.cw}
                h={L.ch}
                reduced={reduced}
                label={{ down: "Your second card, face down. Turn it over.", up: `${PHOTO_ALT.acapella}. Turn it back over.` }}
                face={<StageFace />}
                back={<Back />}
              />
            </div>
            {!L.narrow && (
              <span
                className="i-dealer"
                aria-hidden
                style={{ left: L.cx + L.cw + L.gap / 2 + 26, top: L.holeTop + L.ch * 0.18 }}
              >
                D
              </span>
            )}
          </div>
        )}

        {L && (
          <>
            <div className="i-rail" style={{ top: L.rail }} aria-hidden />
            <p className="i-rail-links" style={{ top: L.rail + (L.H - L.rail) / 2 }}>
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
          </>
        )}
      </div>
    </header>
  );
}
