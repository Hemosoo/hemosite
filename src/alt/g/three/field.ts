/**
 * The field the plane flies through: playing cards and chips hanging in the
 * dark along its flight path, and dust in the air. Seeded, so it's the same
 * field on every visit and at every scroll position.
 *
 * Each object keeps clear of a tube around the path (so the camera, which
 * flies close behind the plane, doesn't go through one), but some sit just
 * outside it: those are the near passes that blur across the lens.
 */
import * as THREE from "three";

export interface Floater {
  pos: THREE.Vector3;
  axis: THREE.Vector3;
  /** Base angle, and turn per unit of scroll. */
  rot: number;
  spin: number;
  /** Drift per unit of scroll. */
  drift: THREE.Vector3;
  scale: number;
}

export interface Field {
  cards: Floater[];
  chips: Floater[][];
  /** Three cards pinned by the path, for the three systems' names. */
  tagged: Floater[];
  /** Where along the path each tagged card sits. */
  taggedAt: number[];
  dust: Float32Array;
}

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function buildField(path: THREE.Curve<THREE.Vector3>, opts: { cards: number; chips: number; dust: number }): Field {
  const r = rng(20261215);
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const around = (u: number, radius: number, angle: number) => {
    const p = path.getPointAt(u);
    path.getTangentAt(u, tan);
    side.crossVectors(tan, UP).normalize();
    up.crossVectors(side, tan).normalize();
    return p.addScaledVector(side, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
  };
  const floater = (pos: THREE.Vector3, scale: number): Floater => ({
    // Never below the room's floor.
    pos: pos.y < 1.2 ? pos.setY(1.2 + (1.2 - pos.y) * 0.3) : pos,
    axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    rot: r() * Math.PI * 2,
    spin: (r() - 0.5) * 9,
    drift: new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).multiplyScalar(0.9),
    scale,
  });
  /** Near passes 1 in 5; otherwise further out. */
  const radius = () => (r() < 0.2 ? 0.85 + r() * 0.4 : 1.4 + Math.pow(r(), 1.5) * 4.2);

  const cards: Floater[] = [];
  for (let i = 0; i < opts.cards; i++) {
    const u = 0.08 + r() * 0.64;
    cards.push(floater(around(u, radius(), r() * Math.PI * 2), 0.8 + r() * 0.5));
  }
  const chips: Floater[][] = [[], [], []];
  for (let i = 0; i < opts.chips; i++) {
    const u = 0.08 + r() * 0.64;
    chips[i % 3].push(floater(around(u, radius(), r() * Math.PI * 2), 0.8 + r() * 0.6));
  }
  // The tagged cards: off to alternate sides, close enough to read as the
  // camera passes them.
  const taggedAt = [0.3, 0.47, 0.63];
  const tagged = taggedAt.map((u, i) => {
    const f = floater(around(u, 1.15, i % 2 ? 0.5 : Math.PI - 0.5), 1.25);
    f.spin *= 0.25;
    f.drift.multiplyScalar(0.3);
    return f;
  });

  const dust = new Float32Array(opts.dust * 3);
  for (let i = 0; i < opts.dust; i++) {
    const u = r();
    const p = around(u, Math.pow(r(), 0.7) * 5, r() * Math.PI * 2);
    dust[i * 3] = p.x;
    dust[i * 3 + 1] = p.y;
    dust[i * 3 + 2] = p.z;
  }
  return { cards, chips, tagged, taggedAt, dust };
}

/** A soft round dot, for dust. */
export function dustTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
