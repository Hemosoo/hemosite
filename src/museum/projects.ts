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
    lead: "Seven rooms of working machines and one sword, built with React, React Three Fiber and three.js. This one takes a frame of it apart.",
    notes: [
      // art/kit.py (bake), src/stage/surface.ts
      { key: "Light", text: "The sun is live, with real shadows. Everything it bounces off is path traced in Blender beforehand and stored in lightmaps." },
      // src/blade/slice.ts, src/museum/cuts.ts, src/museum/gold.ts
      { key: "Cuts", text: "The sword divides the real meshes, wherever you drag it. Each new face is capped, laid with gold leaf, and closes on a gold seam." },
      // src/blade/kata.ts, src/museum/rooms/*
      { key: "Motion", text: "Nothing is a recorded animation. The katana, its trail and the machines are moved by the clock, by springs and by your pointer." },
      // these plates: src/museum/rooms/projects.ts, `?pass=` in src/stage/surface.ts
      { key: "These plates", text: "Six stages of one real frame, captured from this site: geometry, colour, bounced light, sun, contact, and the finished picture." },
    ],
    tools: ["TypeScript", "React", "React Three Fiber", "three.js", "Blender", "Vite"],
    source: "https://github.com/Hemosoo/hemosite",
  },
];
