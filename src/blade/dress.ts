/** The scarf's long end and the jacket's skirts, hung on him. */
import * as THREE from "three";
import { Sheet, type Limb } from "./cloth";
import { carve, type Man, type Skin } from "./man";

const v = new THREE.Vector3(), zero = new THREE.Vector3(), M = new THREE.Matrix4();
export class Dress {
  scarf: Sheet;
  skirt: Sheet;
  private limbs: Limb[] = Array.from({ length: 6 }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.1 }));
  private was = new THREE.Vector3();
  private seen = false;
  private wind = new THREE.Vector3();
  constructor(make: () => THREE.MeshStandardMaterial) {
    const cloth = (k: keyof Skin) => {
      const m = carve(make(), k, true);
      m.side = THREE.DoubleSide;
      return m;
    };
    this.scarf = new Sheet({ w: 5, h: 26, step: 0.072, span: 0.2, air: 1, heavy: 0.42 }, cloth("scarf"));
    this.skirt = new Sheet({ w: 25, h: 9, step: 0.06, span: 0.72, flare: 0.034, air: 0.5, heavy: 1 }, cloth("cloth"));
  }
  get meshes() {
    return [this.scarf.mesh, this.skirt.mesh];
  }
  drop() {
    this.scarf.drop();
    this.skirt.drop();
  }
  update(m: Man, dt: number, time: number, wind: THREE.Vector3, floor = -99) {
    const C = m.bones.chest.matrix, P = m.bones.pelvis.matrix, S = this.scarf, K = this.skirt;
    // carried off somewhere else: the cloth goes with him
    const at = v.setFromMatrixPosition(P), jump = this.seen && at.distanceTo(this.was) > 0.9;
    if (!this.seen || jump) {
      const by = this.was.clone().sub(at);
      this.was.copy(at);
      if (!this.seen) this.drop();
      else {
        S.update(0, time, by, zero, []);
        K.update(0, time, by, zero, []);
      }
      this.seen = true;
    } else this.was.copy(at);
    S.pins.forEach((p, i) => p.set(0.085 - i * 0.036, 0.41 - i * 0.012, -0.104 + Math.abs(i - 1.5) * 0.006).applyMatrix4(C));
    S.fall.forEach((f) => f.set(0.1, -0.35, -1).transformDirection(C));
    const n = K.pins.length;
    K.pins.forEach((p, i) => {
      const a = 0.30 + ((2 * Math.PI - 0.66) * i) / (n - 1), s = Math.sin(a), c = Math.cos(a);
      p.set(s * 0.155, 0.062, c * 0.119).applyMatrix4(P);
      K.fall[i].set(s * 0.34, -1, c * 0.34).transformDirection(P);
    });
    const L = this.limbs, at2 = (o: THREE.Vector3, b: THREE.Matrix4, x: number, y: number, z: number) => o.set(x, y, z).applyMatrix4(b);
    for (const [i, k] of (["l", "r"] as const).entries()) {
      const T = m.bones[`t${k}`].matrix, H = m.bones[`s${k}`].matrix;
      at2(L[i].a, T, 0, 0, 0);
      at2(L[i].b, T, 0, -0.42, 0);
      L[i].r = 0.118;
      at2(L[i + 2].a, H, 0, 0, 0);
      at2(L[i + 2].b, H, 0, -0.3, 0);
      L[i + 2].r = 0.092;
    }
    at2(L[4].a, C, 0, 0.06, -0.02);
    at2(L[4].b, C, 0, 0.3, -0.02);
    L[4].r = 0.168;
    at2(L[5].a, P, -0.05, 0, 0);
    at2(L[5].b, P, 0.05, 0, 0);
    L[5].r = 0.128;
    this.wind.copy(wind);
    S.update(dt, time, zero, this.wind, L, floor + 0.012);
    K.update(dt, time, zero, this.wind, L.slice(0, 4), floor + 0.012);
    void M;
  }
}
