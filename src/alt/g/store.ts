import type React from "react";
/**
 * State shared between the page and the lazily loaded 3D scene, kept outside
 * React so the scene can read it every frame without re-rendering anything.
 */
export type Theme = "paper" | "dark";

export const theme = (): Theme =>
  document.documentElement.dataset.look === "dark" ? "dark" : "paper";

/** The page's ground, per theme; the scene starts on it and leaves it. */
export const GROUND: Record<Theme, string> = { paper: "#ece8df", dark: "#0c0c0c" };

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Whether the dive can be drawn in 3D at all. Decided once, on load. */
export function webglOK() {
  if (reducedMotion()) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The dive's scroll progress: 0 when its section reaches the top of the
 * window, 1 when it lets go. `wake` is set by the scene to redraw on demand.
 */
export const dive = {
  p: 0,
  wake: null as null | (() => void),
  /** The stat labels, positioned by the scene under their chip stacks. */
  labels: [] as (HTMLElement | null)[],
  /**
   * Where the dive begins. "page": below a hero, the card small on the paper
   * (G to M). "hero": the dive is the first screen, opening on the card large
   * (N); the card arrives once `entered` is set, then follows the pointer.
   */
  opening: "page" as "page" | "hero",
  /** Set when the loading screen leaves; the "hero" opening waits for it. */
  entered: false,
};

/** A dive scene: a canvas that reads `dive.p` and places `dive.labels`. */
export type SceneModule = { default: React.ComponentType<{ theme: Theme }> };
export type SceneLoader = () => Promise<SceneModule>;

/** The paper plane and the card table: the default dive. */
export const loadScene: SceneLoader = () => import("./three/DiveScene");
