/**
 * The dive's section: tall, with a window-sized stage pinned inside it while
 * it scrolls past. The stage holds the 3D scene (loaded on demand) and the
 * three figures, which the scene positions beside their chip stacks.
 *
 * Without WebGL, or with reduced motion, the section is the felt and the
 * figures, still.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { dive, loadScene, theme, webglOK, type SceneLoader } from "./store";

/** One lazy component per loader, made once. */
const lazies = new Map<SceneLoader, ReturnType<typeof lazy>>();
const sceneFor = (l: SceneLoader) => {
  if (!lazies.has(l)) lazies.set(l, lazy(l));
  return lazies.get(l)! as React.LazyExoticComponent<React.ComponentType<{ theme: ReturnType<typeof theme> }>>;
};

const FIGURES = [
  { n: "5,200+", label: "routing configurations moved off unvalidated write paths", go: "entryid" },
  { n: "10,000+", label: "customer queries given generated titles", go: "gateway" },
  { n: "1st", label: "developer on Network Health Service", go: "nhs" },
];

export default function Dive({ onFigure, scene: load = loadScene }: { onFigure: (id: string) => void; scene?: SceneLoader }) {
  const DiveScene = sceneFor(load);
  const [scene] = useState(webglOK);
  const [near, setNear] = useState(false);
  const section = useRef<HTMLElement>(null);

  // Only mount the scene when the section is close, and keep it after.
  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: "100% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [scene]);

  // Scroll progress through the pinned part.
  useEffect(() => {
    const el = section.current;
    if (!scene || !el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const run = r.height - window.innerHeight;
      dive.p = Math.min(1, Math.max(0, -r.top / Math.max(1, run)));
      dive.wake?.();
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [scene]);

  const figures = (
    <ul className="g-figures">
      {FIGURES.map((f, i) => (
        <li
          key={f.go}
          ref={(el) => {
            dive.labels[i] = el;
          }}
        >
          <button type="button" onClick={() => onFigure(f.go)}>
            <span className="g-fig-n">{f.n}</span>
            <span className="g-fig-l">{f.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  if (!scene) {
    return (
      <section className="g-dive is-still" aria-label="Three figures from Amazon">
        <div className="g-dive-felt">{figures}</div>
      </section>
    );
  }

  return (
    <section ref={section} className="g-dive" data-dive={load === loadScene ? "plane" : "custom"} aria-label="Three figures from Amazon">
      <div className="g-dive-stage">
        <div className="g-dive-canvas" aria-hidden>
          {near && (
            <Suspense fallback={null}>
              <DiveScene theme={theme()} />
            </Suspense>
          )}
        </div>
        {figures}
      </div>
    </section>
  );
}
