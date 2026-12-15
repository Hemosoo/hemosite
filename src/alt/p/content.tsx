/**
 * What each stop says. The statements are trimmed from the site's own
 * sentences (content/copy.ts); the panels carry the rest of the real copy,
 * as a list of blocks the panel pages through so it never has to scroll.
 */
import { Fragment, type ReactNode } from "react";
import { AMAZON, CONTACT, EARLIER, INTRO, PHOTO_ALT, PROJECTS, type Work } from "../../content/copy";
import { EDUCATION, PERSON, photo } from "../../content/profile";
import { LINKS } from "../../data";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const RESULT = /(\d[\d,]*\+|\b1st\b|\b3rd\b|first developer)/gi;
const emph = (text: string) =>
  text.split(RESULT).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));

/** The big line over the scene, per stop. All trimmed from the site's sentences. */
export const OPENING_LINE = `Hemosoo Woo — ${INTRO.charAt(0).toLowerCase()}${INTRO.slice(1)}`;
export const STATEMENTS = [
  "Studying computer science at Penn.", // ABOUT: "I'm studying computer science at Penn"
  "Three summers at Amazon.", // ABOUT: "I've spent the past three summers at Amazon"
  "A 3D rehabilitation platform for patients with ataxia.", // EARLIER.work.what
  "Outside of work, I sing a cappella.", // ABOUT[1]
  "An unreasonable amount of time trying to dunk.", // ABOUT[1]
  "And I play poker.", // ABOUT[1]: "play poker"
  CONTACT.lead,
];

/** Small labels pinned to the set pieces. */
export const LABELS: { stop: number; text: string }[] = [
  { stop: 0, text: EDUCATION.school },
  { stop: 1, text: `2024 · ${AMAZON.work.find((w) => w.year === "2024")!.name}` },
  { stop: 1, text: `2025 · ${AMAZON.work.find((w) => w.year === "2025")!.name}` },
  { stop: 1, text: `2026 · ${AMAZON.work.find((w) => w.year === "2026")!.name}` },
  { stop: 2, text: `${EARLIER.work.name} · ${list(EARLIER.work.tools)}` },
  { stop: 3, text: "A cappella" },
  { stop: 4, text: "Dunk" },
  { stop: 5, text: "No-limit Hold'em · five bots" },
  { stop: 6, text: PERSON.email },
];

export interface PanelDef {
  title: string;
  when?: string;
  blocks: ReactNode[];
}

function photoFig(name: keyof typeof PHOTO_ALT, focus = "50% 35%", key = "ph") {
  return (
    <figure className="p-photo" key={key}>
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
      <figcaption>{PHOTO_ALT[name]}</figcaption>
    </figure>
  );
}

/** One internship (or AtaxiaV) as blocks: what it is, then each thing done, then tools. */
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
    ...w.did.map((d) => (
      <p className="p-did" key={d}>
        {emph(d)}
      </p>
    )),
    <p className="p-tools" key="t">
      With {list(w.tools)}.
    </p>,
  ];
}

export function panels(onPoker: () => void, copy: () => void, copied: boolean): PanelDef[] {
  const years = [...AMAZON.work].sort((x, y) => Number(x.year) - Number(y.year));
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
      when: `${AMAZON.role}, ${AMAZON.place} · ${AMAZON.span}`,
      blocks: years.flatMap((w) => workBlocks(w, w.year)),
    },
    {
      title: EARLIER.employer,
      when: `${EARLIER.role}, ${EARLIER.place} · ${EARLIER.span}`,
      blocks: workBlocks(EARLIER.work),
    },
    {
      title: "A cappella",
      blocks: [
        photoFig("acapella", "50% 40%"),
        <p className="p-lead" key="l">
          Outside of work, I sing <strong>a cappella</strong>.
        </p>,
      ],
    },
    {
      title: "Basketball",
      blocks: [
        photoFig("dunking", "50% 30%"),
        <p className="p-lead" key="l">
          I spend an unreasonable amount of time trying to{" "}
          <a href={LINKS.dunks} target="_blank" rel="noreferrer">
            dunk
          </a>
          .
        </p>,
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
