/**
 * What each checkpoint says: the page's real content (content/copy.ts and
 * content/profile.ts), one panel per stop on the trail. The words are the
 * same as every other alternative's; only the headings are new, and they
 * only name things.
 *
 * A panel never scrolls: its body is a column of blocks that pager.ts packs
 * into pages that fit, turned by the scroll.
 */
import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import { ABOUT, AMAZON, CONTACT, EARLIER, PHOTO_ALT, PROJECTS, type Run, type Work } from "../../content/copy";
import { EDUCATION, PERSON, photo } from "../../content/profile";
import { CHECKPOINTS, N } from "./journey";
import { paginate } from "./pager";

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

/** The dunk link, from the About copy itself. */
const DUNKS = ABOUT.flat().find((r): r is Exclude<Run, string> => typeof r !== "string" && r.photo === "dunking" && !!r.href)?.href ?? PERSON.links.instagram;

function Photo({ name, focus = "50% 35%" }: { name: keyof typeof PHOTO_ALT; focus?: string }) {
  return (
    <figure className="m-pg m-photo">
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
    </figure>
  );
}

/** One piece of work as blocks: its label, what it is, each result, the tools. */
function entry(w: Work, opts: { year?: boolean; brk?: boolean; when?: boolean } = {}) {
  return [
    <div key={`${w.id}-l`} id={w.id} className="m-pg m-sec" data-break={opts.brk ? "" : undefined}>
      {opts.year && (
        <p className="m-amz-year" aria-hidden>
          {w.year}
        </p>
      )}
      <p className="m-sub">
        <span>{w.name}</span>
        {w.team && <span className="m-team">{w.team}</span>}
      </p>
      {opts.when && <p className="m-mono m-period">{w.period}</p>}
    </div>,
    <p key={`${w.id}-w`} className="m-pg m-what">
      {w.what}
    </p>,
    ...w.did.map((d, i) => (
      <p key={`${w.id}-d${i}`} className="m-pg m-bullet">
        {emph(d)}
      </p>
    )),
    <p key={`${w.id}-t`} className="m-pg m-tools">
      With {list(w.tools)}.
    </p>,
  ];
}

interface Body {
  title: string;
  when?: string;
  /** A line that stays on every page, under the title. */
  role?: string;
  blocks: ReactNode[];
}

function panelBody(id: string, onPoker: () => void, copy: () => void, copied: boolean): Body {
  switch (id) {
    case "about":
      return {
        title: "Penn",
        when: EDUCATION.school,
        blocks: [
          <Photo key="ph" name="heyday" focus="50% 30%" />,
          <p key="lead" className="m-pg m-lead">
            {runs(ABOUT[0])}
          </p>,
          ...EDUCATION.degrees.map((d) => (
            <div key={d.degree} className="m-pg m-degree">
              <span>{d.degree}</span>
              <span className="m-mono">{d.period}</span>
              <span className="m-note">{d.note}</span>
            </div>
          )),
        ],
      };
    case "work": {
      // All three summers, oldest first, each on its own page.
      const years = [...AMAZON.work].sort((x, y) => Number(x.year) - Number(y.year));
      return {
        title: AMAZON.employer,
        when: AMAZON.span,
        role: `${AMAZON.role}, ${AMAZON.place}.`,
        blocks: years.flatMap((w) => entry(w, { year: true, brk: true, when: true })),
      };
    }
    case "earlier":
      return {
        title: EARLIER.employer,
        when: EARLIER.span,
        role: `${EARLIER.role}, ${EARLIER.place}.`,
        blocks: entry(EARLIER.work),
      };
    case "acapella":
      return {
        title: "A cappella",
        blocks: [
          <Photo key="ph" name="acapella" focus="50% 40%" />,
          <p key="lead" className="m-pg m-lead">
            {runs(ABOUT[1])}
          </p>,
        ],
      };
    case "dunk":
      return {
        title: "Basketball",
        blocks: [
          <Photo key="ph" name="dunking" focus="50% 30%" />,
          <p key="cap" className="m-pg m-lead">
            {PHOTO_ALT.dunking}.
          </p>,
          <p key="ig" className="m-pg">
            <a className="m-btn m-btn-link" href={DUNKS} target="_blank" rel="noreferrer">
              Dunks on Instagram
            </a>
          </p>,
        ],
      };
    case "poker": {
      const table = PROJECTS.find((p) => p.id === "hemosoo")!.notes[1];
      const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
      return {
        title: "Poker",
        blocks: [
          <Photo key="ph" name="poker" focus="18% 22%" />,
          <p key="lead" className="m-pg m-lead">
            {table}
          </p>,
          <p key="sit" className="m-pg">
            <button type="button" className="m-btn" onClick={onPoker}>
              Sit down
            </button>
          </p>,
          <div key="mpn" id={mpn.id} className="m-pg m-sec">
            <p className="m-sub">
              <a href={mpn.live ?? mpn.source} target="_blank" rel="noreferrer">
                {mpn.name}
              </a>
            </p>
          </div>,
          <p key="what" className="m-pg m-what">
            {mpn.what}
          </p>,
          <p key="tools" className="m-pg m-tools">
            In {list(mpn.tools)}.{" "}
            <a href={mpn.source} target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
          </p>,
        ],
      };
    }
    default:
      return {
        title: "Contact",
        blocks: [
          <p key="lead" className="m-pg m-lead">
            {CONTACT.lead}
          </p>,
          <p key="mail" className="m-pg m-mail">
            <a href={`mailto:${PERSON.email}`}>
              {PERSON.email.split("@")[0]}@<wbr />
              {PERSON.email.split("@")[1]}
            </a>
          </p>,
          <p key="copy" className="m-pg">
            <button type="button" className="m-btn" onClick={copy}>
              {copied ? "Copied" : "Copy address"}
            </button>
          </p>,
          <p key="links" className="m-pg m-links">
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
          </p>,
        ],
      };
  }
}

const indexLabel = (k: number) => `${String(k + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;

/** One checkpoint's panel. Always in the document; the journey sets how visible it is, and which page. */
export default function Panel({
  k,
  paged,
  onPoker,
  copy,
  copied,
  setRef,
  onFocusHidden,
}: {
  k: number;
  /** In the journey (paginated, turned by the scroll); otherwise a plain section. */
  paged: boolean;
  onPoker: () => void;
  copy: () => void;
  copied: boolean;
  setRef: (el: HTMLElement | null) => void;
  onFocusHidden: (panel: HTMLElement, target: Element) => void;
}) {
  const c = CHECKPOINTS[k];
  const { title, when, role, blocks } = panelBody(c.id, onPoker, copy, copied);
  const el = useRef<HTMLElement | null>(null);

  // Paginate on mount, on resize and once the fonts are in.
  useLayoutEffect(() => {
    const a = el.current;
    if (!paged || !a) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => paginate(a));
    };
    paginate(a);
    window.addEventListener("resize", run);
    document.fonts?.ready.then(run);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", run);
    };
  }, [paged, copied]);

  return (
    <article
      id={c.id}
      className={`m-panel is-${c.id}${paged ? " is-paged" : ""}`}
      aria-labelledby={`h-${c.id}`}
      ref={(a) => {
        el.current = a;
        setRef(a);
      }}
      onFocus={(e) => onFocusHidden(e.currentTarget, e.target)}
    >
      <i className="m-probe" aria-hidden />
      <header className="m-panel-head">
        <span className="m-index" aria-hidden>
          {indexLabel(k)}
        </span>
        <span className="m-steps" aria-hidden hidden />
        <h2 id={`h-${c.id}`}>
          <span className="m-stroke" aria-hidden />
          <span className="m-title">{title}</span>
        </h2>
        {when && <p className="m-when">{when}</p>}
        {role && <p className="m-role">{role}</p>}
      </header>
      <div className="m-panel-body">{blocks}</div>
    </article>
  );
}
