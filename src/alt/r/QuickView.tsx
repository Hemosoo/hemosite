/**
 * Quick view: the same content as the film, as a plain, fast, accessible
 * page, for visitors who just want the professional facts. No 3D: while it's
 * open the scene is paused (pj.paused) and hidden, and "Back to the
 * experience" returns to exactly the checkpoint the visitor left.
 *
 * Everything comes from the plain data (content/copy.ts, content/profile.ts),
 * the two lines the user wrote for PennSori and Dunking (content.tsx), and
 * the Projects chapter's notes on how this site is built (projects.ts).
 */
import { useEffect, useRef } from "react";
import { AMAZON, CONTACT, PROJECTS, type Work } from "../../content/copy";
import { EDUCATION, PERSON, photo } from "../../content/profile";
import { emph, PERSONAL } from "./content";
import { R_PROJECTS } from "./projects";
import "./quick.css";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function Internship({ w }: { w: Work }) {
  return (
    <article className="qv-job">
      <header>
        <span className="qv-year">{w.year}</span>
        <h4>
          {w.name}
          {w.team && <span> · {w.team}</span>}
        </h4>
        <p className="qv-meta">{w.period}</p>
      </header>
      <p className="qv-what">{w.what}</p>
      <ul>
        {w.did.map((d) => (
          <li key={d}>{emph(d)}</li>
        ))}
      </ul>
      <p className="qv-tools">With {list(w.tools)}.</p>
    </article>
  );
}

export default function QuickView({
  onClose,
  onPoker,
  copy,
  copied,
}: {
  onClose: () => void;
  onPoker: () => void;
  copy: () => void;
  copied: boolean;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  const years = [...AMAZON.work].sort((x, y) => Number(y.year) - Number(x.year));
  const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
  const site = PROJECTS.find((p) => p.id === "hemosoo")!;
  const table = site.notes[1];

  useEffect(() => {
    head.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="qv" role="dialog" aria-modal="true" aria-labelledby="qv-name">
      <div className="qv-page">
        <nav className="qv-top" aria-label="Quick view">
          <button type="button" className="qv-back" onClick={onClose}>
            <span aria-hidden>←</span> Back to the experience
          </button>
          <span className="qv-tag">Quick view</span>
        </nav>

        <header className="qv-hero">
          <img className="qv-face" src={photo("portrait")} alt="" width={72} height={72} />
          <div>
            <h1 id="qv-name" ref={head} tabIndex={-1}>
              {PERSON.name}
            </h1>
            <p className="qv-intro">Computer science at Penn. Three summers at Amazon.</p>
            <p className="qv-links">
              <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
              <a href={PERSON.links.github} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
                LinkedIn
              </a>
              <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
                Résumé
              </a>
            </p>
          </div>
        </header>

        <section className="qv-sec" aria-labelledby="qv-edu">
          <h2 id="qv-edu">Education</h2>
          <h3>{EDUCATION.school}</h3>
          {EDUCATION.degrees.map((d) => (
            <div className="qv-row" key={d.degree}>
              <p className="qv-strong">{d.degree}</p>
              <p className="qv-meta">
                {d.period} · {d.note}
              </p>
            </div>
          ))}
        </section>

        <section className="qv-sec" aria-labelledby="qv-exp">
          <h2 id="qv-exp">Experience</h2>
          <h3>{AMAZON.employer}</h3>
          <p className="qv-meta qv-role">
            {AMAZON.role} · {AMAZON.place} · {AMAZON.span}
          </p>
          {years.map((w) => (
            <Internship key={w.id} w={w} />
          ))}
        </section>

        <section className="qv-sec" aria-labelledby="qv-proj">
          <h2 id="qv-proj">Projects</h2>
          {/* The film's Projects chapter: this site, and how it's built (projects.ts). */}
          {R_PROJECTS.map((p) => (
            <article className="qv-row" key={p.slug}>
              <p className="qv-strong">
                {p.name} <span className="qv-meta">· {p.tag}</span>
              </p>
              <p className="qv-what">{p.lead}</p>
              <ul className="qv-notes">
                {p.notes.map((x) => (
                  <li key={x.key}>
                    <b>{x.key}.</b> {x.text}
                  </li>
                ))}
              </ul>
              <p className="qv-tools">
                {list(p.tools)} ·{" "}
                <a href={p.source} target="_blank" rel="noreferrer">
                  Source
                </a>
              </p>
            </article>
          ))}
          {[mpn].map((p) => (
            <article className="qv-row" key={p.id}>
              <p className="qv-strong">
                <a href={p.live ?? p.source} target="_blank" rel="noreferrer">
                  {p.name}
                </a>
              </p>
              <p className="qv-what">{p.what}</p>
              <p className="qv-tools">
                {list(p.tools)} ·{" "}
                <a href={p.source} target="_blank" rel="noreferrer">
                  Source
                </a>
              </p>
            </article>
          ))}
        </section>

        <section className="qv-sec" aria-labelledby="qv-life">
          <h2 id="qv-life">Outside of work</h2>
          <div className="qv-row">
            <p className="qv-strong">PennSori</p>
            <p className="qv-what">{PERSONAL.pennsori}</p>
          </div>
          <div className="qv-row">
            <p className="qv-strong">Dunking</p>
            <p className="qv-what">
              {PERSONAL.dunking}{" "}
              <a href={PERSON.links.instagram} target="_blank" rel="noreferrer">
                {PERSONAL.dunkingLink}
              </a>
            </p>
          </div>
          <div className="qv-row">
            <p className="qv-strong">Poker</p>
            <p className="qv-what">
              {table}{" "}
              <button type="button" className="qv-inline" onClick={onPoker}>
                Sit down
              </button>
            </p>
          </div>
        </section>

        <section className="qv-sec" aria-labelledby="qv-contact">
          <h2 id="qv-contact">Contact</h2>
          <p className="qv-what">{CONTACT.lead}</p>
          <p className="qv-mail">
            <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
            <button type="button" className="qv-copy" onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </p>
        </section>

        <footer className="qv-foot">
          <button type="button" className="qv-back" onClick={onClose}>
            <span aria-hidden>←</span> Back to the experience
          </button>
        </footer>
      </div>
    </div>
  );
}
