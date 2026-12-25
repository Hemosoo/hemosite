/** Everything that moves, place by place. */
import type * as THREE from "three";
import type { Model } from "../model";
import type { Eye, Hour } from "../route";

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
  /** Also drawn in the model on the bench and the workshop around us. */
  everywhere?: boolean;
  update(b: Beat): void;
  /** A last say over the camera. */
  camera?(e: Eye, seated: number, t: number): void;
  dispose?(): void;
}
export interface Kit {
  model: Model;
  scene: THREE.Scene;
  spot: THREE.SpotLight;
  gl: THREE.WebGLRenderer;
  small: boolean;
}
export async function lives(k: Kit): Promise<Life[]> {
  void k;
  return [];
}
