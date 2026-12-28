/**
 * The wall labels, one arrangement to a room (museum.css, .w-<slug>), set
 * straight on the wall the shot leaves empty. One title is painted on the
 * building instead: the address in the last room. All facts come from src/content.
 */
import { Fragment, type ReactNode } from "react";
import { AMAZON, CONTACT, PROJECTS } from "../content/copy";
import { EDUCATION, PERSON } from "../content/profile";
import { LINKS } from "../data";
import { Out, Print, Summer } from "./bits";
import { PERSONAL } from "./personal";
import { F_PROJECTS } from "./projects";
import { film } from "./script";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export interface Words {
  key: string;
  cls: string;
  label: string;
  body: ReactNode;
}
export function words(o: { onPoker(): void; copy(): void; copied: boolean }): Words[] {
  const years = [...AMAZON.work].sort((a, b) => Number(b.year) - Number(a.year));
  const site = F_PROJECTS[0];
  const table = "A working no-limit Hold'em table: five bots with their own playing styles.";
  const mpn = PROJECTS.find((p) => p.id === "mypokernow")!;
  return [
    {
      key: "title", cls: "w-title", label: PERSON.name,
      body: (
        <>
          <p className="f-name" aria-hidden>
            {PERSON.name}
          </p>
          <p className="f-lead">
            Computer science at Penn.
            <br />
            Three summers at Amazon.
          </p>
        </>
      ),
    },
    {
      key: "penn", cls: "w-penn", label: "Penn",
      body: (
        <>
          <h2 id="h-about" tabIndex={-1}>
            Penn
          </h2>
          <div className="f-body">
            <p className="f-lead">I'm studying computer science at Penn, where I'm also working toward my master's in CIS.</p>
            {EDUCATION.degrees.map((d) => (
              <p className="f-degree" key={d.degree}>
                <b>{d.degree}</b>
                <span>
                  {d.period}. {d.note}
                </span>
              </p>
            ))}
          </div>
          <Print name="heyday" focus="50% 30%" />
        </>
      ),
    },
    ...years.map((w, i) => ({ key: `amazon-${w.year}`, cls: `w-amazon w-amazon-${i}`, label: `Amazon, ${w.year}`, body: <Summer w={w} first={i === 0} /> })),
    {
      key: "projects", cls: "w-projects", label: "Projects",
      body: (
        <>
          <div className="f-head">
            <h2 id="h-projects" tabIndex={-1}>
              {site.name}
            </h2>
            <p className="f-lead">{site.lead}</p>
            <p className="f-links">
              <Out href={site.source}>Source on GitHub</Out>
            </p>
          </div>
          <dl className="f-notes">
            {site.notes.map((n, i) => (
              <div key={n.key} data-rank={i}>
                <dt>{n.key}</dt>
                <dd>{n.text}</dd>
              </div>
            ))}
          </dl>
        </>
      ),
    },
    {
      key: "pennsori", cls: "w-pennsori", label: "PennSori",
      body: (
        <>
          <h2 id="h-pennsori" tabIndex={-1}>
            PennSori
          </h2>
          <p className="f-lead">{PERSONAL.pennsori}</p>
          <Print name="acapella" focus="50% 40%" />
        </>
      ),
    },
    {
      key: "dunking", cls: "w-dunking", label: "Dunking",
      body: (
        <>
          <h2 id="h-dunking" tabIndex={-1}>
            {PERSONAL.dunking}
          </h2>
          <p className="f-lead">{PERSONAL.dunkingMore}</p>
          <Print name="dunking" focus="50% 30%" />
          <p className="f-links">
            <Out href={LINKS.dunks}>{PERSONAL.dunkingLink}</Out>
          </p>
        </>
      ),
    },
    {
      key: "poker", cls: "w-poker", label: "Poker",
      body: (
        <>
          <div className="f-head">
            <h2 id="h-poker" tabIndex={-1}>
              Poker
            </h2>
            <p className="f-lead">{table}</p>
            <button type="button" className="f-act" onClick={o.onPoker}>
              Sit down
            </button>
          </div>
          <div className="f-side">
            <Print name="poker" focus="18% 22%" />
            <p>
              <Out href={mpn.live ?? mpn.source}>{mpn.name}</Out> {mpn.what} In {list(mpn.tools)}.
            </p>
          </div>
        </>
      ),
    },
    {
      key: "contact", cls: "w-contact", label: "Contact",
      body: (
        <>
          <h2 id="h-contact" tabIndex={-1}>
            <a className="m-painted" draggable={false} href={`mailto:${PERSON.email}`} aria-label={`Email ${PERSON.email}`} ref={(el) => void (film.painted = el)} />
          </h2>
          <p className="f-lead">{CONTACT.lead}</p>
          <p className="f-links">
            <button type="button" className="f-act" onClick={o.copy} aria-live="polite">
              {o.copied ? "Copied" : "Copy address"}
            </button>
            <Out href={PERSON.links.github}>GitHub</Out>
            <Out href={PERSON.links.linkedin}>LinkedIn</Out>
            <Out href={PERSON.links.instagram}>Instagram</Out>
            <Out href={PERSON.links.resume}>Résumé</Out>
          </p>
        </>
      ),
    },
  ].map((w) => ({ ...w, body: <Fragment>{w.body}</Fragment> }));
}
