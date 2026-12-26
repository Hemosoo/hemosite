/** Something cut into pieces, and what the pieces do next: worked out once, then played at any speed, either way. */
import * as THREE from "three";
import { hullOf, simulate, type Track } from "./sim";
import { dice } from "./slice";

export interface CleaveDef {
  planes: THREE.Plane[];
  /** Where it stands. */
  at?: THREE.Vector3;
  /** Floors and walls the pieces meet, in the place's own metres. */
  floors: THREE.Plane[];
  /** How each piece leaves: its middle, and the side of every plane it's on. */
  push(c: THREE.Vector3, i: number, n: number): { v?: THREE.Vector3; w?: THREE.Vector3; wait?: number };
  seconds: number;
  g?: number;
  bounce?: number;
  rub?: number;
}
export class Cleave {
  group = new THREE.Group();
  meshes: THREE.Mesh[] = [];
  private rest: THREE.Vector3[] = [];
  private tracks: Track[];
  constructor(g: THREE.BufferGeometry, mats: THREE.Material[], d: CleaveDef) {
    const O = d.at ?? new THREE.Vector3(), local = d.planes.map((p) => p.clone().translate(O.clone().negate())), parts = dice(g, local);
    const bodies = parts.map(({ g: q }, i) => {
      const { centre, hull } = hullOf(q);
      q.translate(-centre.x, -centre.y, -centre.z);
      const m = new THREE.Mesh(q, mats), p = centre.clone().add(O);
      m.position.copy(p);
      this.rest.push(p);
      this.meshes.push(m);
      this.group.add(m);
      return { hull, p, ...d.push(p, i, parts.length) };
    });
    this.tracks = simulate(bodies, { seconds: d.seconds, planes: d.floors, g: d.g, bounce: d.bounce, rub: d.rub });
  }
  /** Seconds since the cut; before it, whole. */
  at(t: number) {
    this.meshes.forEach((m, i) => (t <= 0 ? (m.position.copy(this.rest[i]), m.quaternion.identity()) : this.tracks[i].at(t, m)));
  }
}
