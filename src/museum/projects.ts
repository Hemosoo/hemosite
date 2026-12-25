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
    lead: "Seven rooms of working machines, built with React, React Three Fiber and three.js. This one takes a frame of it apart.",
    notes: [
      // art/kit.py (bake), src/stage/surface.ts
      { key: "Light", text: "The sun is live, with real shadows. Everything it bounces off is path traced in Blender beforehand and stored in lightmaps." },
      // src/museum/rooms/*
      { key: "Machines", text: "Nothing is a recorded animation. The stones, balls, blades and rods are moved by the clock, by springs and by your pointer." },
      // these plates: src/museum/rooms/projects.ts, `?pass=` in src/stage/surface.ts
      { key: "These plates", text: "Six stages of one real frame, captured from this site: geometry, colour, bounced light, sun, contact, and the finished picture." },
      // src/museum/nav.ts, script.ts, Plan.tsx
      { key: "Route", text: "One clock runs the visit. Every stop has its own link, and the floor plan is drawn from the rooms themselves." },
    ],
    tools: ["TypeScript", "React", "React Three Fiber", "three.js", "Blender", "Vite"],
    source: "https://github.com/Hemosoo/hemosite",
  },
];
