/**
 * Alternative N, "Card first": there's no hero above the dive. The page opens
 * on the dive's own card, large (see the "hero" opening in
 * ../g/three/DiveScene.tsx): a paper plane glides in out of the paper, opens
 * into the card and rests there, leaning toward the pointer. Scrolling folds
 * that same card back into the plane and the dive goes on from there.
 *
 * This is only what sits over it: the nav, the name (as the page's heading;
 * the card shows it), the intro and the links, fixed over the card and gone
 * as soon as the scroll begins. Without WebGL or with reduced motion there is
 * no scene, so this draws the card itself, flat, as the first screen.
 */
import { useEffect, useRef, useState } from "react";
import { INTRO } from "../../content/copy";
import { PERSON } from "../../content/profile";
import { dive, webglOK } from "../g/store";

const PORTRAIT = `${import.meta.env.BASE_URL}about/portrait.jpg`;

function Nav() {
  return (
    <nav className="g-nav n-nav" aria-label="Sections">
      <a className="g-mark" href="#top">
        Hemosoo Woo
      </a>
      <span className="g-nav-links">
        <a href="#about">About</a>
        <a href="#work">Work</a>
        <a href="#projects">Projects</a>
        <a href="#contact">Contact</a>
      </span>
      <a className="g-btn" href={`mailto:${PERSON.email}`}>
        Email me
      </a>
    </nav>
  );
}

function Links() {
  return (
    <p className="n-links">
      <a href={PERSON.links.resume} target="_blank" rel="noreferrer">
        Résumé
      </a>
      <a href={PERSON.links.github} target="_blank" rel="noreferrer">
        GitHub
      </a>
      <a href={PERSON.links.linkedin} target="_blank" rel="noreferrer">
        LinkedIn
      </a>
    </p>
  );
}

export default function CardIntro({ entered }: { entered: boolean }) {
  const [scene] = useState(webglOK);
  const over = useRef<HTMLElement>(null);

  // The scene's card waits for the loading screen to leave.
  useEffect(() => {
    if (!entered) return;
    dive.entered = true;
    dive.wake?.();
  }, [entered]);

  // Gone as the scroll begins: the card is about to fold.
  useEffect(() => {
    const el = over.current;
    if (!scene || !el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const k = Math.min(1, window.scrollY / (window.innerHeight * 0.14));
      el.style.setProperty("--gone", k.toFixed(3));
      el.dataset.gone = k >= 1 ? "1" : "";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [scene]);

  if (!scene) {
    return (
      <header className="n-still">
        <Nav />
        <div className="n-still-card" aria-hidden>
          <div className="n-still-inner">
            <div className="n-still-photo">
              <img src={PORTRAIT} alt="" />
            </div>
            <p className="n-still-name">Hemosoo Woo</p>
            <p className="n-still-meta">Penn ’27</p>
          </div>
        </div>
        <div className="n-foot is-static">
          <h1 className="n-h1">{PERSON.name}</h1>
          <p className="n-intro">{INTRO}</p>
          <Links />
        </div>
      </header>
    );
  }

  return (
    <header ref={over} className={`n-over${entered ? " is-in" : ""}`}>
      <Nav />
      <div className="n-foot">
        <div>
          <h1 className="n-h1">{PERSON.name}</h1>
          <p className="n-intro">{INTRO}</p>
        </div>
        <Links />
      </div>
      <p className="n-cue" aria-hidden>
        <span>Scroll</span>
        <i />
      </p>
    </header>
  );
}
