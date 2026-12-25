import type * as THREE from "three";
import type { Place } from "./place";
import type { Look } from "./post";
import type { Shot } from "./shot";

export interface Ctx {
  /** The place's own clock, in seconds: where in the take we are. */
  u: number;
  /** Real seconds, always running: idle life. */
  time: number;
  dt: number;
  cam: THREE.PerspectiveCamera;
  gl: THREE.WebGLRenderer;
  /** The pointer, eased, −1..1; `has` once it has moved. */
  mx: number;
  my: number;
  has: boolean;
  /** Rises by one with each click or tap on the picture. */
  clicks: number;
  moving: boolean;
  /** A ray from the eye through the pointer. */
  ray: THREE.Raycaster;
  seated: number;
}
export interface PlaceScene {
  scene: THREE.Scene;
  place: Place;
  look: Look;
  /** Height of the polished floor, and what not to draw in it. */
  mirror?: { y: number; hide: THREE.Object3D[]; on?: () => boolean };
  shot(u: number, out: Shot): Shot;
  update(c: Ctx): void;
  /** How far the pointer moves the eye, metres. */
  sway?: number;
  dispose?(): void;
}
export type LoadPlace = (gl: THREE.WebGLRenderer) => Promise<PlaceScene>;
