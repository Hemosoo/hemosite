/** Each room is its own chunk, loaded when it's next. */
import type { LoadPlace } from "../../stage/types";

export const PLACES: LoadPlace[] = [
  (gl) => import("./penn").then((m) => m.load(gl)),
  (gl) => import("./amazon").then((m) => m.load(gl)),
  (gl) => import("./projects").then((m) => m.load(gl)),
  (gl) => import("./pennsori").then((m) => m.load(gl)),
  (gl) => import("./dunking").then((m) => m.load(gl)),
  (gl) => import("./poker").then((m) => m.load(gl)),
  (gl) => import("./contact").then((m) => m.load(gl)),
];
