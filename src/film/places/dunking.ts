/**
 * Dunking: a school gym late in the day, after the one in Hemosoo's own photo.
 * Shots keep coming while you read; press anywhere and it's yours. The ball,
 * the ring and the net are simulated (stage/ball.ts), so no two are the same.
 */
import * as THREE from "three";
import { contact, Hoop } from "../../stage/ball";
import { loadPlace } from "../../stage/place";
import { look } from "../../stage/post";
import { path, setups } from "../../stage/shot";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "dunking", mirrored: { maple: 0.92, navyp: 0.92, linew: 0.8, lineg: 0.8 }, macro: { maple: 0.16, navyp: 0.1, block: 0.14, blockn: 0.1 }, keys: [[-0.5, 1, 6.9, 1], [-0.5, -3.4, 6.9, 1], [-14, 6, 9, 0.7], [5, -3.4, 6.9, 0.6]] }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  const proto = place.parts.ball;
  proto.removeFromParent();
  const cord = place.live({ color: [0.78, 0.76, 0.71], rough: 0.85 });
  cord.envMapIntensity = 1.5;
  const hoop = new Hoop(proto, 3, cord, { glass: -0.405, x: [-9.9, 9.9], z: [-3.3, 30] });
  scene.add(hoop.group);
  const under = contact(hoop.balls, 22, 24, 0, 8);
  scene.add(under.mesh);

  // late sky, outside the high windows
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.)).xyww; }", fragmentShader: "varying vec3 d; void main(){ vec3 n = normalize(d); float w = max(0., dot(n, normalize(vec3(-.8, .3, -.45)))); gl_FragColor = vec4(mix(vec3(.95, .78, .62), vec3(.34, .5, .78), smoothstep(-.05, .62, n.y)) * 1.15 + vec3(1., .62, .3) * pow(w, 5.) * 1.4, 1.); }" }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  // the moving things take the nearest lamp and the low sun directly
  const lamp = new THREE.SpotLight("#ffe9cf", 26, 14, 1.0, 0.8, 1.6);
  lamp.position.set(-0.5, 6.8, 1.2);
  lamp.target.position.set(0, 0, 0.4);
  const sun = new THREE.DirectionalLight("#ffb87a", 0.9);
  sun.position.set(-6.5, 5.2, -3);
  scene.add(lamp, lamp.target, sun);

  const end = STOPS[4].end, rest = STOPS[4].rests[0];
  const shot = setups(
    [0, path([
      { t: 0, pos: [-1.6, -11.5, 0.3], at: [0.3, -0.5, 1.5], mm: 26, ap: 0.25, focus: 8 },
      { t: 2.6, pos: [-2.5, -8.6, 0.42], at: [-0.7, 0, 2.2], mm: 26, ap: 0.18 },
      { t: rest, pos: [-2.7, -5.9, 0.62], at: [-1.45, 0.3, 2.06], mm: 25, ap: 0.1, rest: true },
      { t: 6.0, pos: [-2.6, -6.3, 0.5], at: [-0.9, 0.3, 2.2], mm: 24, ap: 0.1 },
      { t: 6.6, pos: [-2.0, -6.2, 0.45], at: [0.0, 0.3, 2.5], mm: 24, ap: 0.1 },
      { t: 6.98, pos: [-1.8, -5.9, 0.5], at: [0.05, 0.2, 2.6], mm: 24, ap: 0.1 },
      { t: 7.14, pos: [-1.75, -5.7, 0.55], at: [0.05, 0.2, 2.7], mm: 24, ap: 0.1 },
    ])],
    // up at the rim, and into the ball
    [7.14, path([
      { t: 7.14, pos: [-0.62, -1.75, 3.2], at: [0.02, -0.62, 3.49], mm: 34, ap: 0.35, focus: 1.3 },
      { t: end, pos: [0.0, -0.806, 3.53], at: [0.02, -0.62, 3.5], mm: 26, ap: 0.1, focus: 0.12, rest: true },
    ])],
  );
  const from = new THREE.Vector3(), dir = new THREE.Vector3();
  let prev = 0, seen = -1, next = 3, turn = 0;
  const SPOTS = [[-3.6, 2.15, 5.6], [2.9, 2.2, 6.2], [0.6, 2.15, 6.9], [-5.4, 2.2, 3.4], [4.6, 2.2, 3.9]];
  const auto = (i: number, miss = 0) => hoop.shoot(from.fromArray(SPOTS[i % SPOTS.length]), 50 + (i % 3) * 3, miss);
  return {
    scene,
    place,
    look: look({ exposure: 1.5, contrast: 1.12, saturation: 1.04, shadows: [-0.003, 0.0, 0.006], highlights: [0.006, 0.002, -0.004], bloom: 0.05, vignette: 0.24 }),
    sway: 0.14,
    mirror: { y: 0, hide: [under.mesh] },
    rim: [1.6, 1.15, 0.7, -0.5, 0.7, -0.6],
    shot,
    update(c: Ctx) {
      const cross = (t: number) => prev < t && c.u >= t && c.u - prev < 0.6;
      if (cross(1.5) || cross(0.9)) auto(0);
      if (!c.moving && Math.abs(c.u - rest) < 0.4) {
        next -= c.dt;
        if (next < 0) {
          turn++;
          // most drop; now and then one rattles out
          auto(turn, turn % 5 === 3 ? 1 : 0);
          next = 5.2 + (turn % 3) * 1.1;
        }
      }
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen) {
        seen = c.clicks;
        // from your hands, just under the frame, on the side you pointed at
        dir.copy(c.ray.ray.direction);
        from.copy(c.cam.position).addScaledVector(dir, 0.9).add(dir.set(0, -0.35, 0));
        from.y = Math.max(1.1, from.y);
        hoop.shoot(from, 55, 0);
        next = 6;
      }
      prev = c.u;
      hoop.step(c.dt, Math.sin(c.time * 0.7) * 0.5);
      under.update();
    },
  };
};
