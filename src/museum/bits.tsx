/** The few repeated pieces of setting: an outside link, a photograph, one summer at Amazon, the strip that asks to be cut. */
import type { ReactNode } from "react";
import { AMAZON, PHOTO_ALT, type Work } from "../content/copy";
import { photo } from "../content/profile";
import { film } from "./script";

export const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);
export function Print({ name, focus = "50% 35%" }: { name: keyof typeof PHOTO_ALT; focus?: string }) {
  return (
    <figure className="f-print">
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
    </figure>
  );
}
export function Summer({ w, first }: { w: Work; first: boolean }) {
  return (
    <>
      <div className="f-head">
        <h2 id={`h-amazon-${w.year}`} tabIndex={-1}>
          {w.name}
        </h2>
        <p className="f-meta">
          {AMAZON.employer}, {w.team}. {w.period}
          {first && <span className="f-role">{AMAZON.role}, {AMAZON.place}</span>}
        </p>
      </div>
      <div className="f-body">
        <p className="f-lead">{w.what}</p>
        <ul>
          {w.did.map((d, i) => (
            <li key={d} data-rank={i}>
              {d}
            </li>
          ))}
        </ul>
        <p className="f-tools">{w.tools.join(", ")}</p>
      </div>
      {first && <Print name="amazon" focus="50% 87%" />}
    </>
  );
}
/** A strip of paper in two halves, stuck to the exhibit by invite.ts. `drag`: where a press already does something else. */
export function Asks({ drag }: { drag: boolean }) {
  const touch = matchMedia("(hover: none)").matches;
  return (
    <div className="m-ask" aria-hidden ref={(el) => void (film.invite = el)}>
      <p>
        <span>{drag ? (touch ? "Swipe to" : "Drag to") : touch ? "Tap to" : "Click to"}</span>
        <i />
        <span>slash</span>
      </p>
    </div>
  );
}
