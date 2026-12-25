/**
 * The Projects chapter: what is built, and how. Every note is true of the code
 * on this branch; the file it comes from is named beside it.
 */
export interface Project {
  slug: string;
  name: string;
  tag: string;
  lead: string;
  notes: { key: string; text: string }[];
  tools: string[];
  source: string;
}
export const F_PROJECTS: readonly Project[] = [
  {
    slug: "hemosoo",
    name: "This website",
    tag: "hemosoo.com",
    lead: "Seven modelled places and one camera, built with React, React Three Fiber and three.js.",
    notes: [
      // art/kit.py (bake), src/stage/surface.ts
      { key: "Light", text: "Each place is modelled from code in Blender and its bounced light is path traced into lightmaps. The browser adds the reflections." },
      // src/stage/surface.ts, mirror.ts
      { key: "Surfaces", text: "A custom shader restores relief from normal maps, corrects reflections to the room's walls, and mirrors polished floors live." },
      // src/film/places/projects.ts
      { key: "This room", text: "The scanner over the model reveals its stages: wireframe, clay, baked light, finished. It's the first scene's real geometry." },
      // src/film/nav.ts, script.ts
      { key: "Camera", text: "One clock runs the whole film. Every resting point has its own link, and each step plays the take in between." },
    ],
    tools: ["TypeScript", "React", "React Three Fiber", "three.js", "Blender", "Vite"],
    source: "https://github.com/Hemosoo/hemosite",
  },
];
