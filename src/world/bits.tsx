/** The few repeated pieces of setting: an outside link, a photograph, one summer at Amazon. */
import type { ReactNode } from "react";
import { AMAZON, PHOTO_ALT, type Work } from "../content/copy";
import { photo } from "../content/profile";

export const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);
export function Print({ name, focus = "50% 35%" }: { name: keyof typeof PHOTO_ALT; focus?: string }) {
  return (
    <figure className="c-print">
      <img src={photo(name)} alt={PHOTO_ALT[name]} loading="lazy" style={{ objectPosition: focus }} />
    </figure>
  );
}
export function Summer({ w, first }: { w: Work; first: boolean }) {
  return (
    <>
      <div className="c-head">
        <h2 id={`h-amazon-${w.year}`} tabIndex={-1}>
          {w.name}
        </h2>
        <p className="c-meta">
          {AMAZON.employer}, {w.team}. {w.period}
          {first && <span className="c-role">{AMAZON.role}, {AMAZON.place}</span>}
        </p>
      </div>
      <div className="c-body">
        <p className="c-lead">{w.what}</p>
        <ul>
          {w.did.map((d, i) => (
            <li key={d} data-rank={i}>
              {d}
            </li>
          ))}
        </ul>
        <p className="c-tools">{w.tools.join(", ")}</p>
      </div>
    </>
  );
}
