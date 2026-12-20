/**
 * What each stop says: the site's real copy (content/copy.ts, profile.ts),
 * plus the two lines the user wrote for PennSori and Dunking. Each panel
 * shows all of it on one screen; when space is short it drops the secondary
 * lines (Panel.tsx), never pages or scrolls. Amazon's three summers, newest
 * first, are cross-faded by the scene as its year rolls over.
 */
import { Fragment, type ReactNode } from "react";
import { AMAZON, CONTACT, PHOTO_ALT, PROJECTS, type Work } from "../../content/copy";
import { EDUCATION, PERSON, photo } from "../../content/profile";
import { LINKS } from "../../data";
import { R_PROJECTS, type Project } from "./projects";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const RESULT = /(\d[\d,]*\+|\b1st\b|\b3rd\b|first developer)/gi;
const emph = (text: string) =>
  text.split(RESULT).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));

/** The user's own lines for the personal chapters (shared with Quick View). */
export const PERSONAL = {
  pennsori: "Penn's premier K-pop fusion a cappella group. I'm president and sing bass.",
  dunking: "I'm on the road to dunking.",
  dunkingLink: "Follow along on Instagram",
};

/** Results set a step brighter than the sentence around them (shared with Quick View). */
export { emph };

export interface PanelDef {
  title: string;
  when?: string;
  blocks: ReactNode[];
  /** Amazon: its summers, newest first, shown one at a time in the same place. */
  years?: { year: string; blocks: ReactNode[] }[];
  /** Any other stop with more than one page (Projects, once it has several): the same, keyed by page. */
  pages?: { key: string; blocks: ReactNode[] }[];
}

/**
 * One project as blocks: what it is, its technical notes (ranked: a short
 * screen drops the last ones first), then tools and source.
 */
function projectBlocks(pr: Project): ReactNode[] {
  return [
    <p className="p-lead" key="l">
      {pr.lead}
    </p>,
    <ul className="p-notes" key="n">
      {pr.notes.map((x, i) => (
        // Ranked by order: a short screen drops them from the end (p.css).
        <li className="p-note-t" data-rank={i} key={x.key}>
          <span className="p-key">{x.key}</span>
          {x.text}
        </li>
      ))}
    </ul>,
    <p className="p-src" key="t">
      <a href={pr.source} target="_blank" rel="noreferrer">
        Source on GitHub
      </a>
      <span className="p-tools">{pr.tools.join(" · ")}</span>
    </p>,
  ];
}

function photoFig(name: keyof typeof PHOTO_ALT, focus = "50% 35%", key = "ph") {
  return (
    <figure className="p-photo" key={key}>
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
      <figcaption>{PHOTO_ALT[name]}</figcaption>
    </figure>
  );
}

/** One internship as blocks: what it is, then each thing done (ranked, so the panel can drop the last ones when short), then tools. */
function workBlocks(w: Work, year?: string): ReactNode[] {
  return [
    <div className="p-work-head" key="h">
      {year && <span className="p-year">{year}</span>}
      <p className="p-sub">
        {w.name}
        {w.team && <span className="p-team"> · {w.team}</span>}
      </p>
      <p className="p-mono">{w.period}</p>
      <p className="p-what">{w.what}</p>
    </div>,
    ...w.did.map((d, i) => (
      <p className="p-did" data-rank={i} key={d}>
        {emph(d)}
      </p>
    )),
    <p className="p-tools" key="t">
      With {list(w.tools)}.
    </p>,
  ];
}

export function panels(onPoker: () => void, copy: () => void, copied: boolean): PanelDef[] {
  const years = [...AMAZON.work].sort((x, y) => Number(y.year) - Number(x.year));
  const table = PROJECTS.find((p) => p.id === "hemosoo")!.notes[1];
  const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
  const user = PERSON.email.split("@");
  return [
    {
      title: "Penn",
      when: EDUCATION.school,
      blocks: [
        photoFig("heyday", "50% 30%"),
        <p className="p-lead" key="l">
          I'm studying computer science at <strong>Penn</strong>, where I'm also working toward my master's in CIS.
        </p>,
        ...EDUCATION.degrees.map((d) => (
          <div className="p-degree" key={d.degree}>
            <p className="p-sub">{d.degree}</p>
            <p className="p-mono">{d.period}</p>
            <p className="p-note">{d.note}</p>
          </div>
        )),
      ],
    },
    {
      title: AMAZON.employer,
      when: `${AMAZON.role} · ${AMAZON.place} · ${AMAZON.span}`,
      blocks: [],
      years: years.map((w) => ({ year: w.year, blocks: workBlocks(w, w.year) })),
    },
    // Projects: one page per project (projects.ts), each its own checkpoint.
    R_PROJECTS.length === 1
      ? { title: R_PROJECTS[0].name, when: R_PROJECTS[0].tag, blocks: projectBlocks(R_PROJECTS[0]) }
      : { title: "Projects", blocks: [], pages: R_PROJECTS.map((pr) => ({ key: pr.slug, blocks: projectBlocks(pr) })) },
    {
      title: "PennSori",
      blocks: [
        photoFig("acapella", "50% 40%"),
        <p className="p-lead" key="l">
          Penn's premier K-pop fusion <strong>a cappella</strong> group. I'm <strong>president</strong> and sing bass.
        </p>,
      ],
    },
    {
      title: "Dunking",
      blocks: [
        photoFig("dunking", "50% 30%"),
        <div key="l">
          <p className="p-lead">{PERSONAL.dunking}</p>
          <p className="p-actions">
            <a className="p-btn" href={LINKS.dunks} target="_blank" rel="noreferrer">
              {PERSONAL.dunkingLink}
            </a>
          </p>
        </div>,
      ],
    },
    {
      title: "Poker",
      blocks: [
        photoFig("poker", "18% 22%"),
        <div key="t">
          <p className="p-lead">{table}</p>
          <p className="p-actions">
            <button type="button" className="p-btn" onClick={onPoker}>
              Sit down
            </button>
          </p>
        </div>,
        <div key="m">
          <p className="p-sub">
            <a href={mpn.live ?? mpn.source} target="_blank" rel="noreferrer">
              {mpn.name}
            </a>
          </p>
          <p className="p-what">{mpn.what}</p>
          <p className="p-tools">
            In {list(mpn.tools)}.{" "}
            <a href={mpn.source} target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
          </p>
        </div>,
      ],
    },
    {
      title: "Contact",
      blocks: [
        <div key="m">
          <p className="p-lead">{CONTACT.lead}</p>
          <p className="p-mail">
            <a href={`mailto:${PERSON.email}`}>
              {user[0]}@<wbr />
              {user[1]}
            </a>
          </p>
          <p className="p-actions">
            <button type="button" className="p-btn" onClick={copy}>
              {copied ? "Copied" : "Copy address"}
            </button>
          </p>
        </div>,
        <p className="p-links" key="l">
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
    },
  ];
}
