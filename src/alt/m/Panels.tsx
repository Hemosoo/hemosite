/**
 * What each checkpoint says: the page's real content (content/copy.ts and
 * content/profile.ts), one panel per stop on the trail. The words are the
 * same as every other alternative's; only the headings are new, and they
 * only name things.
 */
import { Fragment, type ReactNode } from "react";
import { ABOUT, AMAZON, CONTACT, EARLIER, PHOTO_ALT, PROJECTS, type Run, type Work } from "../../content/copy";
import { EDUCATION, PERSON, photo } from "../../content/profile";
import { CHECKPOINTS, N } from "./journey";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Results set a step heavier than the sentence around them. */
const RESULT = /(\d[\d,]*\+|\b1st\b|\b3rd\b|first developer)/gi;
const emph = (text: string) =>
  text.split(RESULT).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));

/** An About paragraph as plain text, its links kept. */
function runs(para: Run[]) {
  return para.map((r, i) => {
    if (typeof r === "string") return <Fragment key={i}>{r}</Fragment>;
    if (r.href)
      return (
        <a key={i} href={r.href} target="_blank" rel="noreferrer">
          {r.text}
        </a>
      );
    return <strong key={i}>{r.text}</strong>;
  });
}

function Entry({ w, when }: { w: Work; when?: string }) {
  return (
    <>
      <p className="m-sub">
        <span>{w.name}</span>
        {w.team && <span className="m-team">{w.team}</span>}
      </p>
      {when && <p className="m-mono m-period">{when}</p>}
      <p className="m-what">{w.what}</p>
      <ul className="m-did">
        {w.did.map((d) => (
          <li key={d}>{emph(d)}</li>
        ))}
      </ul>
      <p className="m-tools">With {list(w.tools)}.</p>
    </>
  );
}

function Photo({ name, focus = "50% 35%" }: { name: keyof typeof PHOTO_ALT; focus?: string }) {
  return (
    <figure className="m-photo">
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
    </figure>
  );
}

function panelBody(id: string, onPoker: () => void, copy: () => void, copied: boolean): { title: string; when?: string; body: ReactNode } {
  switch (id) {
    case "about":
      return {
        title: "Penn",
        when: EDUCATION.school,
        body: (
          <>
            <Photo name="heyday" focus="50% 30%" />
            <p className="m-lead">{runs(ABOUT[0])}</p>
            <ul className="m-degrees">
              {EDUCATION.degrees.map((d) => (
                <li key={d.degree}>
                  <span>{d.degree}</span>
                  <span className="m-mono">{d.period}</span>
                  <span className="m-note">{d.note}</span>
                </li>
              ))}
            </ul>
          </>
        ),
      };
    case "work": {
      // All three summers, oldest first, as three cards that come up one after another.
      const years = [...AMAZON.work].sort((x, y) => Number(x.year) - Number(y.year));
      return {
        title: AMAZON.employer,
        when: AMAZON.span,
        body: (
          <>
            <p className="m-role">
              {AMAZON.role}, {AMAZON.place}.
            </p>
            <ol
              className="m-amz"
              data-page="0"
              onScroll={(e) => {
                const el = e.currentTarget;
                el.dataset.page = String(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
              }}
            >
              {years.map((w, i) => (
                <li key={w.id} id={w.id} className="m-amz-card" style={{ ["--i" as string]: i }}>
                  <p className="m-amz-year" aria-hidden>
                    {w.year}
                  </p>
                  <Entry w={w} when={w.period} />
                </li>
              ))}
            </ol>
            <p className="m-amz-dots" aria-hidden>
              {years.map((w) => (
                <span key={w.id}>{w.year}</span>
              ))}
            </p>
          </>
        ),
      };
    }
    case "poker": {
      const table = PROJECTS.find((p) => p.id === "hemosoo")!.notes[1];
      const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
      return {
        title: "Poker",
        body: (
          <>
            <Photo name="poker" focus="18% 22%" />
            <p className="m-lead">{table}</p>
            <p>
              <button type="button" className="m-btn" onClick={onPoker}>
                Sit down
              </button>
            </p>
            <p className="m-sub">
              <a href={mpn.live ?? mpn.source} target="_blank" rel="noreferrer">
                {mpn.name}
              </a>
            </p>
            <p className="m-what">{mpn.what}</p>
            <p className="m-tools">
              In {list(mpn.tools)}.{" "}
              <a href={mpn.source} target="_blank" rel="noreferrer">
                Source on GitHub
              </a>
            </p>
          </>
        ),
      };
    }
    case "offclock":
      return {
        title: "Off the clock",
        body: (
          <>
            <div className="m-pair">
              <Photo name="acapella" focus="50% 40%" />
              <Photo name="dunking" focus="50% 30%" />
            </div>
            <p className="m-lead">{runs(ABOUT[1])}</p>
          </>
        ),
      };
    case "earlier":
      return {
        title: EARLIER.employer,
        when: EARLIER.span,
        body: (
          <>
            <p className="m-role">
              {EARLIER.role}, {EARLIER.place}.
            </p>
            <Entry w={EARLIER.work} />
          </>
        ),
      };
    case "projects": {
      const p = PROJECTS.find((x) => x.id === "hemosoo")!;
      return {
        title: p.name,
        body: (
          <>
            <p className="m-lead">{p.what}</p>
            <ul className="m-did">
              {p.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            <p className="m-tools">
              With {list(p.tools)}.{" "}
              <a href={p.source} target="_blank" rel="noreferrer">
                Source
              </a>
            </p>
          </>
        ),
      };
    }
    default:
      return {
        title: "Contact",
        body: (
          <>
            <p className="m-lead">{CONTACT.lead}</p>
            <p className="m-mail">
              <a href={`mailto:${PERSON.email}`}>
                {PERSON.email.split("@")[0]}@<wbr />
                {PERSON.email.split("@")[1]}
              </a>
            </p>
            <p>
              <button type="button" className="m-btn" onClick={copy}>
                {copied ? "Copied" : "Copy address"}
              </button>
            </p>
            <p className="m-links">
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
          </>
        ),
      };
  }
}

const indexLabel = (k: number) => `${String(k + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;

/** One checkpoint's panel. Always in the document; the journey sets how visible it is. */
export default function Panel({
  k,
  onPoker,
  copy,
  copied,
  setRef,
  onFocusHidden,
}: {
  k: number;
  onPoker: () => void;
  copy: () => void;
  copied: boolean;
  setRef: (el: HTMLElement | null) => void;
  onFocusHidden: (el: HTMLElement) => void;
}) {
  const c = CHECKPOINTS[k];
  const { title, when, body } = panelBody(c.id, onPoker, copy, copied);
  return (
    <article
      id={c.id}
      className={`m-panel is-${c.id}`}
      aria-labelledby={`h-${c.id}`}
      ref={setRef}
      onFocus={(e) => onFocusHidden(e.currentTarget)}
    >
      <header className="m-panel-head">
        <span className="m-index" aria-hidden>
          {indexLabel(k)}
        </span>
        <h2 id={`h-${c.id}`}>
          <span className="m-stroke" aria-hidden />
          <span className="m-title">{title}</span>
        </h2>
        {when && <p className="m-when">{when}</p>}
      </header>
      <div className="m-panel-body">{body}</div>
    </article>
  );
}
