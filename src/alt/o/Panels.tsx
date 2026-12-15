/**
 * What each checkpoint says: the page's real content (content/copy.ts and
 * content/profile.ts), one panel per set piece on the plane's path. The
 * words are the same as every other alternative's; only the headings are
 * new, and they only name things.
 *
 * A panel never scrolls inside itself. Its body is a list of blocks (a
 * paragraph, a bullet, a photo) that the journey measures and deals into
 * pages that fit, and the stop's hold pages through them as the reader
 * scrolls. Blocks belong to groups that never share a page: Amazon's three
 * summers are three groups, so they come one at a time, oldest first.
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

/** One block of a panel's body: the unit the pages are dealt from. */
function B({ g = 0, children, className = "" }: { g?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`o-blk ${className}`} data-group={g}>
      {children}
    </div>
  );
}

function Photo({ name, focus = "50% 35%" }: { name: keyof typeof PHOTO_ALT; focus?: string }) {
  return (
    <figure className="m-photo">
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
    </figure>
  );
}

/** A work entry as blocks, all in group g. */
function entry(w: Work, g: number, head: ReactNode) {
  return [
    <B g={g} key={`${w.id}-h`}>
      {head}
    </B>,
    <B g={g} key={`${w.id}-w`}>
      <p className="m-what">{w.what}</p>
    </B>,
    ...w.did.map((d, i) => (
      <B g={g} key={`${w.id}-d${i}`} className="o-bullet">
        <p>{emph(d)}</p>
      </B>
    )),
    <B g={g} key={`${w.id}-t`}>
      <p className="m-tools">With {list(w.tools)}.</p>
    </B>,
  ];
}

interface Body {
  title: string;
  when?: string;
  /** A line under the title on every page. */
  sub?: string;
  blocks: ReactNode[];
}

function panelBody(id: string, onPoker: () => void, copy: () => void, copied: boolean): Body {
  const sentence = ABOUT[1];
  switch (id) {
    case "about":
      return {
        title: "Penn",
        when: EDUCATION.school,
        blocks: [
          <B key="ph">
            <Photo name="heyday" focus="50% 30%" />
          </B>,
          <B key="l">
            <p className="m-lead">{runs(ABOUT[0])}</p>
          </B>,
          ...EDUCATION.degrees.map((d) => (
            <B key={d.degree} className="o-degree">
              <p>
                <span className="o-deg">{d.degree}</span>
                <span className="m-mono">{d.period}</span>
              </p>
              <p className="m-note">{d.note}</p>
            </B>
          )),
        ],
      };
    case "work": {
      // Oldest first: the summers come one at a time.
      const summers = AMAZON.work.slice().reverse();
      return {
        title: AMAZON.employer,
        when: AMAZON.span,
        sub: `${AMAZON.role}, ${AMAZON.place}.`,
        blocks: summers.flatMap((w, g) =>
          entry(
            w,
            g,
            <div id={w.id} className="o-summer-head">
              <p className="o-year">
                <span className="o-chip" aria-hidden />
                {w.year}
                <span className="m-mono">{w.period}</span>
              </p>
              <p className="m-sub">
                <span>{w.name}</span>
                {w.team && <span className="m-team">{w.team}</span>}
              </p>
            </div>
          )
        ),
      };
    }
    case "earlier":
      return {
        title: EARLIER.employer,
        when: EARLIER.span,
        sub: `${EARLIER.role}, ${EARLIER.place}.`,
        blocks: entry(
          EARLIER.work,
          0,
          <p className="m-sub">
            <span>{EARLIER.work.name}</span>
          </p>
        ),
      };
    case "acapella":
      return {
        title: "A cappella",
        blocks: [
          <B key="ph">
            <Photo name="acapella" focus="50% 40%" />
          </B>,
          <B key="l">
            <p className="m-lead">
              {typeof sentence[0] === "string" ? sentence[0] : ""}
              <strong>a cappella</strong>.
            </p>
          </B>,
        ],
      };
    case "basketball": {
      const dunk = sentence.find((r) => typeof r !== "string" && r.photo === "dunking");
      const href = typeof dunk === "object" && dunk.href ? dunk.href : PERSON.links.instagram;
      return {
        title: "Basketball",
        blocks: [
          <B key="ph">
            <Photo name="dunking" focus="50% 30%" />
          </B>,
          <B key="l">
            <p className="m-lead">
              I spend an unreasonable amount of time trying to{" "}
              <a href={href} target="_blank" rel="noreferrer">
                dunk
              </a>
              .
            </p>
          </B>,
          <B key="ig">
            <p className="m-tools">
              <a href={href} target="_blank" rel="noreferrer">
                The attempts, on Instagram
              </a>
            </p>
          </B>,
        ],
      };
    }
    case "poker": {
      const table = PROJECTS.find((p) => p.id === "hemosoo")!.notes[1];
      const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
      return {
        title: "Poker",
        blocks: [
          <B key="ph">
            <Photo name="poker" focus="18% 22%" />
          </B>,
          <B key="l">
            <p className="m-lead">{table}</p>
            <p>
              <button type="button" className="m-btn" onClick={onPoker}>
                Sit down
              </button>
            </p>
          </B>,
          <B key="m">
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
          </B>,
        ],
      };
    }
    default:
      return {
        title: "Contact",
        blocks: [
          <B key="l">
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
          </B>,
          <B key="x">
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
          </B>,
        ],
      };
  }
}

const indexLabel = (k: number) => `${String(k + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;

/** One checkpoint's panel. Always in the document; the journey sets how visible it is and which page shows. */
export default function Panel({
  k,
  onPoker,
  copy,
  copied,
  setRef,
  onFocusIn,
}: {
  k: number;
  onPoker: () => void;
  copy: () => void;
  copied: boolean;
  setRef: (el: HTMLElement | null) => void;
  onFocusIn: (panel: HTMLElement, target: HTMLElement) => void;
}) {
  const c = CHECKPOINTS[k];
  const { title, when, sub, blocks } = panelBody(c.id, onPoker, copy, copied);
  return (
    <article
      id={c.id}
      className={`m-panel o-panel is-${c.id}`}
      aria-labelledby={`h-${c.id}`}
      ref={setRef}
      onFocus={(e) => onFocusIn(e.currentTarget, e.target as HTMLElement)}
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
        {sub && <p className="m-role">{sub}</p>}
      </header>
      <div className="o-body">{blocks}</div>
      <div className="o-pager" aria-hidden />
    </article>
  );
}
