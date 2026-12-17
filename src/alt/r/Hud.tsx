/**
 * What's printed over the film, in the site's own type: the wordmark and the
 * card's "Penn ’27" top-left, mail and résumé top-right; while the page
 * opens, the intro under the card; (the stops' names are
 * in the film itself, as 3D letters); and
 * along the bottom, the chapter strip: every stop, numbered, filling in its
 * own colour as it plays; and at each checkpoint, a small cue and counter. The scene drives all of it (pj), so nothing here
 * re-renders per frame.
 */
import { INTRO as OPENING_LINE } from "../../content/copy";
import { pj, STOPS } from "./script";
import { PERSON } from "../../content/profile";

const pad = (n: number) => String(n).padStart(2, "0");

export default function Hud({ go, home, entered }: { go: (k: number) => void; home: () => void; entered: boolean }) {
  return (
    <div className={`p-hud${entered ? " is-in" : ""}`}>
      <header className="p-top">
        <a className="p-mark" href="#top" onClick={(e) => (e.preventDefault(), home())}>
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

      {/* At every checkpoint: a cue that the next step is a scroll away, and where we are. */}
      <p className="r-cue" ref={(el) => void (pj.cue = el)} aria-hidden>
        <i />
        <span ref={(el) => void (pj.counter = el)} />
      </p>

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
