/**
 * The Projects chapter's projects, in order. Each one is a page of the
 * chapter's panel and its own checkpoint in the hold (#projects-<slug>), so
 * adding a project is adding an entry here: script.ts takes the slugs as the
 * stop's pages, content.tsx builds the panel page, and the scene cross-fades
 * the pages as the hold moves between them (as it does Amazon's summers).
 *
 * Only what is actually built goes here. Every note below is true of this
 * site's code (src/alt/r): the file each comes from is named beside it.
 */
export interface Project {
  slug: string;
  name: string;
  /** A short line under the name (where it lives). */
  tag: string;
  /** One line: what it is. */
  lead: string;
  /** Technical notes, most important first (a short screen drops the last ones). */
  notes: { key: string; text: string }[];
  tools: string[];
  source: string;
  live?: string;
}

export const R_PROJECTS: readonly Project[] = [
  {
    slug: "hemosoo",
    name: "This website",
    tag: "hemosoo.com",
    lead: "A film you scroll through, built with React, React Three Fiber and three.js.",
    notes: [
      // three/PScene.tsx: where(p), one useFrame; the post stack at the end of the file.
      {
        key: "Rendering",
        text: "One progress value drives every frame: the camera, sword, lights and grade are computed from it, then run through bloom, depth of field, chromatic aberration and a custom grade.",
      },
      // three/pieces.ts: makeSplit, SPLIT_FRAG.
      {
        key: "Strikes",
        text: "Each slash splits the set piece with real clipping planes, one copy per side of every cut, the cut faces lit by their own shader.",
      },
      // three/compile.ts, injected through onBeforeCompile in bamboo.ts and world.ts.
      {
        key: "This chapter",
        text: "Code injected into the grove's shaders at compile time renders it in passes as the sword arrives: wireframe, albedo, normals, then lit.",
      },
      // three/letters.ts, titles.ts, dust.ts.
      {
        key: "Type",
        text: "The names are solid letters traced from the Archivo font (marching squares, then extruded) that burn into embers and re-form as the next name.",
      },
      // nav.ts: checkpoints, the time-map, hashes.
      {
        key: "Motion",
        text: "Scroll, swipe or use the keys to step between checkpoints. Each step is a directed shot that plays both ways, and each checkpoint has a link.",
      },
      // three/bamboo.ts (InstancedMesh, WIND_VERT); the near-stop rule and gl.compile in PScene.tsx.
      {
        key: "Performance",
        text: "The bamboo is instanced and sways in a vertex shader. Only the nearby chapters are drawn, and every shader compiles while the loader is up.",
      },
    ],
    tools: ["TypeScript", "React", "React Three Fiber", "three.js", "postprocessing", "Vite"],
    source: "https://github.com/Hemosoo/hemosite",
  },
];
