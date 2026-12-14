/**
 * Alternative G (paper) and H (dark): the site cut the way the reel cuts a
 * landing page. The name as wide as the window with the portrait in front of
 * it; a liquid trail under the pointer that shows the stage underneath; a
 * loading screen dealt on felt; and one scrolled set piece, where the card
 * folds into the paper plane and flies down onto the poker table.
 *
 * The words are content/copy.ts, the same as every alternative. The theme
 * comes from the page's <html data-look> (not data-theme, which hosts such as the artifact viewer set to their own light/dark).
 */
import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Loader from "./Loader";
import Hero, { PORTRAIT_CUT, STAGE } from "./Hero";
import Dive from "./Dive";
import Peek from "./Peek";
import { loadScene, reducedMotion, webglOK, type SceneLoader } from "./store";
import { ABOUT, AMAZON, CONTACT, EARLIER, PROJECTS, type Run, type Work } from "../../content/copy";
import { PERSON } from "../../content/profile";

const PokerTable = lazy(() => import("../../components/PokerTable"));

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Results set a step heavier than the sentence around them. */
const RESULT = /(\d[\d,]*\+|\b1st\b|\b3rd\b|first developer)/gi;
const emph = (text: string) =>
  text.split(RESULT).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));

const decode = (src: string) => () => {
  const i = new Image();
  i.src = src;
  return i.decode();
};

/** What the loading screen waits for. */
const tasksFor = (scene: SceneLoader) => [
  () => document.fonts?.ready ?? Promise.resolve(),
  decode(PORTRAIT_CUT),
  decode(STAGE),
  () => (webglOK() ? scene() : Promise.resolve()),
];

function Entry({ w }: { w: Work }) {
  return (
    <article className="g-entry" id={w.id} tabIndex={-1}>
      <header>
        <h4>
          {w.name}
          {w.team && <span className="g-team">{w.team}</span>}
        </h4>
        <span className="g-date">{w.period}</span>
      </header>
      <p className="g-what">{w.what}</p>
      <ul className="g-did">
        {w.did.map((d) => (
          <li key={d}>{emph(d)}</li>
        ))}
      </ul>
      <p className="g-tools">With {list(w.tools)}.</p>
    </article>
  );
}

export interface AppProps {
  /** The first screen. G and H use the name-and-portrait hero; I, J and K bring their own. */
  hero?: (entered: boolean) => ReactNode;
  /** How the loading screen leaves: wiped up (default), or faded, for a hero that continues it. */
  loaderExit?: "wipe" | "fade";
  /** Extra images or code the first screen needs before it's shown. */
  preload?: (() => Promise<unknown>)[];
  /** The scrolled set piece; the paper plane and the card table by default. */
  scene?: SceneLoader;
}

export default function App({ hero, loaderExit = "wipe", preload = [], scene = loadScene }: AppProps) {
  const [tasks] = useState(() => [...tasksFor(scene), ...preload]);
  const [loading, setLoading] = useState(true);
  const [entered, setEntered] = useState(false);
  const [poker, setPoker] = useState(false);
  const [copied, setCopied] = useState(false);
  const marked = useRef<HTMLElement | null>(null);

  useEffect(() => {
    document.documentElement.style.overflow = poker || loading ? "hidden" : "";
  }, [poker, loading]);

  /** A figure in the dive: go to its entry and mark it for a moment. */
  const goTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    el.focus({ preventScroll: true });
    marked.current?.classList.remove("is-marked");
    void el.offsetWidth;
    el.classList.add("is-marked");
    marked.current = el;
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PERSON.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* the address is selectable text */
    }
  };

  const run = (r: Run, i: number) => {
    if (typeof r === "string") return <Fragment key={i}>{r}</Fragment>;
    const tap = !r.poker && !r.href;
    const inner = r.poker ? (
      <button type="button" className="g-word is-action" onClick={() => setPoker(true)}>
        {r.text}
      </button>
    ) : r.href ? (
      <a className="g-word is-action" href={r.href} target="_blank" rel="noreferrer">
        {r.text}
      </a>
    ) : (
      <span className="g-word" tabIndex={0}>
        {r.text}
      </span>
    );
    return r.photo ? (
      <Peek key={i} name={r.photo} tap={tap}>
        {inner}
      </Peek>
    ) : (
      <Fragment key={i}>{inner}</Fragment>
    );
  };

  const [featured, ...others] = PROJECTS;

  return (
    <div className="g-site" id="top">
      {loading && <Loader tasks={tasks} exit={loaderExit} onReveal={() => setEntered(true)} onGone={() => setLoading(false)} />}
      <a className="g-skip" href="#about">
        Skip to content
      </a>

      <div inert={loading && !entered ? true : undefined}>
        {hero ? hero(entered) : <Hero entered={entered} />}

        <main>
          <Dive onFigure={goTo} scene={scene} />

          <section className="g-section g-about" id="about" aria-label="About">
            <div className="g-about-text" data-measure>
              {ABOUT.map((para, i) => (
                <p key={i}>{para.map(run)}</p>
              ))}
            </div>
          </section>

          <section className="g-section" id="work" aria-labelledby="h-work">
            <h2 className="g-h" id="h-work">
              Work
            </h2>
            <div className="g-col">
              <div className="g-employer">
                <h3>{AMAZON.employer}</h3>
                <p>
                  {AMAZON.role}, {AMAZON.place}. <span className="g-date">{AMAZON.span}</span>
                </p>
              </div>
              {AMAZON.work.map((w) => (
                <Entry key={w.id} w={w} />
              ))}
              <div className="g-employer is-later">
                <h3>{EARLIER.employer}</h3>
                <p>
                  {EARLIER.role}, {EARLIER.place}.
                </p>
              </div>
              <Entry w={EARLIER.work} />
            </div>
          </section>

          <section className="g-section" id="projects" aria-labelledby="h-projects">
            <h2 className="g-h" id="h-projects">
              Projects
            </h2>
            <div className="g-col">
              <article className="g-project">
                <h3>
                  <a href={featured.live ?? featured.source} target="_blank" rel="noreferrer">
                    {featured.name}
                  </a>
                </h3>
                <p className="g-what">{featured.what}</p>
                {featured.why && <p>{featured.why}</p>}
                <p className="g-tools">
                  In {list(featured.tools)}.{" "}
                  <a className="g-link" href={featured.source} target="_blank" rel="noreferrer">
                    Source on GitHub
                  </a>
                </p>
              </article>
              {others.map((p) => (
                <article className="g-project" key={p.id}>
                  <h3>
                    <a href={p.live ?? p.source} target="_blank" rel="noreferrer">
                      {p.name}
                    </a>
                  </h3>
                  <p className="g-what">{p.what}</p>
                  {p.notes.length > 0 && (
                    <ul className="g-did">
                      {p.notes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                  {p.id === "hemosoo" && (
                    <figure className="g-shot">
                      <img
                        src={`${import.meta.env.BASE_URL}projects/c-poker-table.jpg`}
                        alt="The poker table on this site at the end of a hand: five board cards, and the hand won with a pair of tens"
                        width={1600}
                        height={1000}
                        loading="lazy"
                      />
                      <figcaption>
                        The poker table, at the end of a hand.{" "}
                        <button type="button" className="g-link" onClick={() => setPoker(true)}>
                          Sit down
                        </button>
                      </figcaption>
                    </figure>
                  )}
                  <p className="g-tools">
                    With {list(p.tools)}.{" "}
                    <a className="g-link" href={p.source} target="_blank" rel="noreferrer">
                      Source
                    </a>
                  </p>
                </article>
              ))}
            </div>
          </section>
        </main>

        <footer className="g-foot" id="contact" aria-labelledby="h-contact">
          <h2 className="g-h" id="h-contact">
            {CONTACT.lead}
          </h2>
          <p className="g-mail">
            <a href={`mailto:${PERSON.email}`}>
              {PERSON.email.split("@")[0]}@<wbr />
              {PERSON.email.split("@")[1]}
            </a>
            <button type="button" className="g-copy" onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </p>
          <p className="g-elsewhere">
            <a href={PERSON.links.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <a href={PERSON.links.instagram} target="_blank" rel="noreferrer">
              Instagram
            </a>
            <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
              Résumé
            </a>
          </p>
        </footer>
      </div>

      {poker && (
        <Suspense fallback={null}>
          <PokerTable onClose={() => setPoker(false)} />
        </Suspense>
      )}
    </div>
  );
}
