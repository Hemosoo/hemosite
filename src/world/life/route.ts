/**
 * The way you've come, pinned to the model: a brass pin on the roof of each
 * stop and a red thread from one to the next. Down in the street the thread
 * is a red cable high overhead, and the pins are as tall as a person. At the
 * bench it makes sense. There, pointing at a building names it, and a press
 * goes there.
 */
import * as THREE from "three";
import { film, STOPS } from "../script";
import { add, at, box, plain, Spring, stuff } from "./parts";
import type { Beat, Kit, Life } from "./index";

/** Where each stop's pin goes in, and the block a pointer can find it by. */
const AT: { pin: [number, number]; hit: number[] }[] = [
  { pin: [-48.6, -9.2], hit: [-53, -22, -20, -2, 0, 22] },
  { pin: [-22.4, 9.4], hit: [-41.4, -16.6, 8, 20.4, 0, 19] },
  { pin: [9.4, 11.6], hit: [-6.4, 12.4, 10, 24.4, 0, 10] },
  { pin: [31, 29.4], hit: [21.6, 40.4, 6.2, 36.4, 0, 13] },
  { pin: [31, -2.2], hit: [21.6, 40.4, -13, 6.2, 0, 13] },
  { pin: [31, -20.4], hit: [21.6, 40.4, -22.4, -13, 0, 13] },
  { pin: [7.4, -7.0], hit: [-4.4, 11.4, -18.4, -5.6, 0, 48] },
];
export function thread(k: Kit): Life {
  const root = new THREE.Group(), red = plain(k, "city", [0.6, 0.045, 0.018], 0.85), brass = stuff(k, "city", "brass"), enamel = plain(k, "city", [0.58, 0.04, 0.016], 0.22);
  // stand each pin on whatever roof is there
  const down = new THREE.Raycaster(), T: THREE.Vector3[] = [], sets = k.model.group.children.filter((c) => /^lm_(campus|works|studio|theatre|gym|tower)$/.test(c.name));
  k.model.group.updateMatrixWorld(true);
  const pins = AT.map(({ pin }, i) => {
    down.set(at([pin[0], pin[1], 60]), new THREE.Vector3(0, -1, 0));
    const y = down.intersectObjects(sets, true)[0]?.point.y ?? [17, 17, 8, 12, 12, 12, 47][i];
    const g = new THREE.Group(), lean = (i * 37) % 7;
    add(g, new THREE.CylinderGeometry(0.035, 0.03, 2.3, 10), brass).position.y = 0.95;
    const head = add(g, new THREE.SphereGeometry(0.27, 26, 18), enamel);
    head.position.y = 2.2;
    add(g, new THREE.CylinderGeometry(0.1, 0.055, 0.12, 14), brass).position.y = 1.93;
    // the thread's turns round the shaft
    for (let j = 0; j < 4; j++) add(g, new THREE.TorusGeometry(0.062, 0.03, 6, 18).rotateX(Math.PI / 2 + ((j % 2) - 0.5) * 0.3), red).position.y = 1.32 + j * 0.052;
    g.position.set(pin[0], y, -pin[1]);
    g.rotation.set((lean - 3) * 0.035, 0, (3 - ((i * 23) % 7)) * 0.035);
    root.add(g);
    g.updateMatrixWorld(true);
    T.push(g.localToWorld(new THREE.Vector3(0, 1.4, 0)));
    return { g, head, s: new Spring() };
  });
  // tied to the gate, then pin to pin
  const tie = at([-52, -21.6, 3.35]), stops = [tie, ...T];
  for (let j = 0; j < 3; j++) add(root, new THREE.TorusGeometry(0.98, 0.034, 6, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4), red).position.set(tie.x, tie.y - 0.05 + j * 0.07, tie.z);
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i], sag = a.distanceTo(b) * 0.028, P = Array.from({ length: 25 }, (_, j) => {
      const s = j / 24, p = new THREE.Vector3().lerpVectors(a, b, s);
      p.y -= 4 * sag * s * (1 - s);
      return p;
    });
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, 0.036, 6), red);
  }
  const blocks = AT.map(({ hit: [x0, x1, y0, y1, z0, z1] }) => new THREE.Box3(new THREE.Vector3(x0, z0, -y1), new THREE.Vector3(x1, z1, -y0)));
  const v = new THREE.Vector3(), ball = new THREE.Sphere();
  // what's under the pointer, drawn round on the cutting mat side: a fine brass frame at the building's foot
  const frame = new THREE.Group(), bars = [0, 1, 2, 3].map(() => add(frame, box(1, 1, 0.12), brass));
  frame.visible = false;
  root.add(frame);
  let over = -1, clicks = -1;
  const label = (i: number) => (STOPS[i].id === "projects" ? "You're standing in it" : STOPS[i].label);
  return {
    root, on: [-9, 99], everywhere: true,
    update(b: Beat) {
      const open = !!b.rayIn && b.has && !film.locked && Math.abs(b.t - 34.5) < 1.6;
      let now = -1, near = 1e9;
      if (open) {
        pins.forEach((p, i) => {
          ball.set(p.head.getWorldPosition(v), 0.75);
          if (b.rayIn!.ray.intersectSphere(ball, v)) [now, near] = [i, -1];
        });
        if (near > 0)
          blocks.forEach((x, i) => {
            const h = b.rayIn!.ray.intersectBox(x, v), d = h ? h.distanceTo(b.rayIn!.ray.origin) : 1e9;
            if (d < near) [now, near] = [i, d];
          });
      }
      if (clicks < 0 || !open) clicks = b.clicks;
      if (b.clicks !== clicks) {
        clicks = b.clicks;
        if (now >= 0 && STOPS[now].id !== "projects") window.dispatchEvent(new CustomEvent("world:go", { detail: now }));
      }
      if (now !== over) {
        document.body.style.cursor = now >= 0 && STOPS[now].id !== "projects" ? "pointer" : "";
        if (film.tip && now >= 0) film.tip.textContent = label(now);
        if (now >= 0) {
          const { min, max } = blocks[now], w = max.x - min.x + 1.2, d = max.z - min.z + 1.2, x = (min.x + max.x) / 2, z = (min.z + max.z) / 2;
          bars.forEach((m, i) => {
            m.scale.set(i < 2 ? w : 0.16, 1, i < 2 ? 0.16 : d);
            m.position.set(x + (i < 2 ? 0 : ((i - 2.5) * 2 * w) / 2), 0.16, z + (i < 2 ? ((i - 0.5) * 2 * d) / 2 : 0));
          });
        }
        over = now;
      }
      frame.visible = now >= 0;
      pins.forEach((p, i) => {
        const s = p.s.step(i === now ? 1 : 0, 220, 14, b.dt);
        p.head.scale.setScalar(1 + s * 0.75);
        p.head.position.y = 2.2 + s * 0.25;
      });
      if (film.tip) {
        film.tip.style.opacity = now >= 0 ? "1" : "0";
        if (now >= 0) {
          const { x, y } = film.mouse;
          film.tip.style.transform = `translate(${((x + 1) / 2) * innerWidth + 16}px, ${((1 - y) / 2) * innerHeight - 38}px)`;
        }
      }
    },
    dispose() {
      document.body.style.cursor = "";
    },
  };
}
