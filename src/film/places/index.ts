import type { LoadPlace } from "../../stage/types";

/** One loader per stop, in order; each brings its own code and files. */
export const PLACES: LoadPlace[] = [
  async (gl) => (await import("./penn")).load(gl),
  async (gl) => (await import("./amazon")).load(gl),
  async (gl) => (await import("./projects")).load(gl),
  async (gl) => (await import("./pennsori")).load(gl),
  async (gl) => (await import("./dunking")).load(gl),
  async (gl) => (await import("./poker")).load(gl),
  async (gl) => (await import("./contact")).load(gl),
];
