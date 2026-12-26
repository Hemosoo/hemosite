/** Everything that moves, place by place. */
import type * as THREE from "three";
import type { Model } from "../model";
import type { Eye, Hour } from "../route";
import { clock, crumbs, fallen, tram, trolley } from "./campus";
import { lift, table } from "./den";
import { court, curtain } from "./hall";
import { lantern, planes } from "./roof";
import { thread } from "./route";
import { exchange, press, sorting } from "./works";

export interface Beat {
  /** Where on the route, in seconds; and real seconds, always running. */
  t: number;
  time: number;
  dt: number;
  cam: THREE.PerspectiveCamera;
  eye: Eye;
  gl: THREE.WebGLRenderer;
  mx: number;
  my: number;
  /** A mouse has moved (not a finger). */
  has: boolean;
  clicks: number;
  moving: boolean;
  /** From the eye through the pointer; and the same ray inside the model on the bench. */
  ray: THREE.Raycaster;
  rayIn: THREE.Raycaster | null;
  seated: number;
  hour: Hour;
}
export interface Life {
  root: THREE.Object3D;
  /** The stretch of the route it can be seen from. */
  on: [number, number];
  /** And again at the very end, when the town is open. */
  also?: [number, number];
  /** Flies free of the town: the last cut doesn't go through it. */
  loose?: boolean;
  /** Also drawn in the model on the bench and the workshop around us. */
  everywhere?: boolean;
  /** How much of it to draw, 0..1, in the pass about to start. */
  detail?(f: number): void;
  update(b: Beat): void;
  /** A last say over the camera. */
  camera?(e: Eye, seated: number, t: number): void;
  dispose?(): void;
}
/** Whether something is about at this point of the route. */
export const about = (l: Life, t: number) => (t >= l.on[0] && t <= l.on[1]) || (!!l.also && t >= l.also[0] && t <= l.also[1]);
export interface Kit {
  model: Model;
  scene: THREE.Scene;
  spot: THREE.SpotLight;
  gl: THREE.WebGLRenderer;
  small: boolean;
}
export async function lives(k: Kit): Promise<Life[]> {
  // `court` takes the ball out of the model, and `table` keeps a copy of it
  return [crumbs(k), thread(k), tram(k), fallen(k), clock(k), trolley(k), sorting(k), exchange(k), press(k), curtain(k), await table(k), court(k), lift(k), lantern(k), planes(k)];
}
