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
    lead: "Everywhere you've been is on this bench. The rest of the route is too: built with React, React Three Fiber and three.js.",
    notes: [
      // src/world/Stage.tsx (pass), route.ts (into, outOf)
      { key: "Scale", text: "It's one model, drawn at three sizes in the same frame. The sky outside is this room, and this bench stands in the model." },
      // src/world/route.ts, nav.ts
      { key: "Route", text: "A single camera path runs from the first shot to the last, with no cuts. Scrolling moves you along it, forwards or back." },
      // art/world.py, src/world/model.ts
      { key: "Light", text: "Daylight and lamplight are path traced separately in Blender, then mixed as the day goes on. The sun is live." },
    ],
    tools: ["TypeScript", "React", "React Three Fiber", "three.js", "Blender", "Vite"],
    source: "https://github.com/Hemosoo/hemosite",
  },
];
