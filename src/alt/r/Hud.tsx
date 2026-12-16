/**
 * What's printed over the film, in the site's own type: the wordmark and the
 * card's "Penn ’27" top-left, mail and résumé top-right; while the page
 * opens, the intro under the card; a title card that lands with every cut,
 * set in the site's wide display face with a rule in the stop's colour; and
 * along the bottom, the chapter strip: every stop, numbered, filling in its
 * own colour as it plays. The scene drives all of it (pj), so nothing here
 * re-renders per frame.
 */
import { INTRO as OPENING_LINE } from "../../content/copy";
import { pj, STOPS } from "./script";
import { PERSON } from "../../content/profile";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Hud({ go, entered }: { go: (k: number) => void; entered: boolean }) {
  return (
    <div className={`p-hud${entered ? " is-in" : ""}`}>
      <header className="p-top">
        <a className="p-mark" href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0 }))}>
          <b>{PERSON.name}</b>
          <span>Penn ’27</span>
        </a>
        <nav className="p-top-links" aria-label="Elsewhere">
          <a href={`mailto:${PERSON.email}`}>Email</a>
          <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
            Résumé
          </a>
        </nav>
      </header>

      <div className="p-intro" ref={(el) => void (pj.intro = el)}>
        <p>{OPENING_LINE}</p>
        <p className="p-intro-links">
          <a href={PERSON.links.github} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </p>
        <p className="p-cue" aria-hidden>
          <i /> Scroll
        </p>
      </div>

      <div className="p-title" ref={(el) => void (pj.title = el)} aria-hidden>
        <span className="p-title-n" ref={(el) => void (pj.titleIndex = el)} />
        <span className="p-title-t" ref={(el) => void (pj.titleText = el)} />
        <i />
      </div>

      <nav className="p-strip" aria-label="Stops">
        <ol>
          {STOPS.map((s, k) => (
            <li key={s.id} ref={(el) => void (pj.chapters[k] = el)} style={{ ["--c" as string]: s.sword[0] }}>
              <button type="button" onClick={() => go(k)}>
                <span className="p-strip-n">{pad(k + 1)}</span>
                <span className="p-strip-l">{s.label}</span>
              </button>
              <span className="p-strip-bar" aria-hidden>
                <span ref={(el) => void (pj.fills[k] = el)} />
              </span>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
