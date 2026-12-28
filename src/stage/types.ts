import type * as THREE from "three";
import type { Place } from "./place";
import type { Look } from "./post";
import type { Shot } from "./shot";
import type { Act } from "../museum/rig";
import type { Strip } from "../museum/strip";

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
  /** The pointer itself, un-eased. */
  px: number;
  py: number;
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
  /** Seen only in the glass: set each frame by whoever needs it. */
  only?: THREE.Object3D[];
  /** A material that draws nothing in front of you but everything in the glass. */
  shy?: THREE.Material;
  /** How bright this place's reflections are on steel. */
  steel?: number;
  /** Light the sword and its silks carry with them, where the room keeps none. */
  fill?: number;
  /** The light along the edge of him: colour, then where it comes from. */
  rim?: number[];
  /** Things in the place that its act needs to reach. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  bits?: Record<string, any>;
  /** What the sword does here. */
  act?: Act;
  /** The frame divided into drawings, for as long as a strike lasts. */
/** Something in the room still has to finish moving. */
  busy?(): boolean;
  strip?(u: number): Strip | null;
  shot(u: number, out: Shot): Shot;
  update(c: Ctx): void;
  /** How far the pointer moves the eye, metres. */
  sway?: number;
  dispose?(): void;
}
export type LoadPlace = (gl: THREE.WebGLRenderer) => Promise<PlaceScene>;
