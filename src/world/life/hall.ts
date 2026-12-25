/**
 * The theatre and the gym are one long room with a curtain across it. From
 * the seats you see a stage; as you walk down the aisle the back curtain
 * parts and the stage turns out to run on into a basketball court. The ball
 * is simulated: what goes through the ring goes through the floor as well.
 */
import * as THREE from "three";
import { contact, Hoop } from "../../stage/ball";
import { damp, ease } from "../../stage/shot";
import { sky } from "../model";
import { film } from "../script";
import { add, at, plain, stuff, tweak } from "./parts";
import type { Beat, Kit, Life } from "./index";

const F = 1.12;
export function curtain(k: Kit): Life {
  const root = new THREE.Group(), HALF = 5.55, TALL = 5.75;
  const u = { uOpen: { value: 0 }, uClock: sky.uTime, uTap: { value: new THREE.Vector3(0, 0, -99) } };
  const cloth = (side: number) => {
    const g = new THREE.PlaneGeometry(1, 1, k.small ? 180 : 320, 28), p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    // x: 0 at the wing, 1 at the middle; y: metres above the boards
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + 0.5, (p.getY(i) + 0.5) * TALL, 0);
      uv.setXY(i, uv.getX(i) * HALF * 1.6, uv.getY(i) * TALL);
    }
    const m = tweak(stuff(k, "theatre", "velvet", { color: [0.3, 0.02, 0.022], two: true }), `drape${side}`, u, {
      head: `uniform float uOpen, uClock; uniform vec3 uTap;
vec3 drape(vec2 q){
  float u = q.x, down = 1. - q.y / ${TALL.toFixed(2)}, w = ${HALF.toFixed(2)} * mix(1., .15, uOpen);
  // the leading edge trails behind the track, more towards the hem
  float lag = uOpen * (1. - uOpen) * 4. * down * down * .5;
  float x = -${HALF.toFixed(2)} + u * (w + lag * u);
  float ph = u * 92. + .8 * sin(u * 17.) + .25 * sin(uClock * .5 + u * 7.) * down;
  float amp = mix(.1, .19, uOpen) * (.55 + .45 * smoothstep(0., .5, down)) * (.8 + .35 * sin(u * 23. + 1.));
  float z = amp * (sin(ph) + .22 * sin(ph * 2.)) + down * down * .05 * sin(uClock * .7 + u * 5.);
  // a hand run along the cloth
  float d = distance(vec2(x, q.y), uTap.xy), age = uClock - uTap.z;
  z += .16 * exp(-abs(d - age * 3.4) * 2.6) * exp(-age * 1.1) * step(0., age) * sin((d - age * 3.4) * 5.);
  return vec3(x, q.y - .02 * down, z);
}`,
      normal: "{ vec2 q = position.xy; vec3 a = drape(q + vec2(.0009, 0.)) - drape(q - vec2(.0009, 0.)), b = drape(q + vec2(0., .06)) - drape(q - vec2(0., .06)); objectNormal = normalize(cross(a, b)); }",
      vertex: "transformed = drape(position.xy);",
    });
    const o = add(root, g, m);
    o.position.set(31, F, -6.26);
    o.scale.x = side;
    o.frustumCulled = false;
    return o;
  };
  cloth(1);
  // the halves overlap a little in the middle
  cloth(-1).position.z -= 0.09;
  const hit = new THREE.Vector3(), wall = new THREE.Plane(new THREE.Vector3(0, 0, -1), -6.3), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -F), to = at([30.1, 11, 2.2]), want = to.clone();
  let clicks = -1, bright = 0;
  return {
    root, on: [43.4, 53],
    update(b: Beat) {
      u.uOpen.value = ease((b.t - 47.35) / 2.35);
      const shut = u.uOpen.value < 0.5, near = b.t > 45.4 && b.t < 50.4;
      // the follow-spot goes where you look; left alone it stays on the microphone
      want.copy(at([30.1, 11, 2.2], hit));
      if (b.has && near) {
        const onWall = b.ray.ray.intersectPlane(wall, hit);
        if (onWall && hit.y > F && shut) want.copy(hit);
        else if (b.ray.ray.intersectPlane(floor, hit)) want.copy(hit);
        want.x = Math.max(26, Math.min(36, want.x));
        want.y = Math.max(F, Math.min(6.4, want.y));
        want.z = Math.max(-14.4, Math.min(-4, want.z));
      }
      to.x = damp(to.x, want.x, 3.4, b.dt);
      to.y = damp(to.y, want.y, 3.4, b.dt);
      to.z = damp(to.z, want.z, 3.4, b.dt);
      bright = damp(bright, b.t > 45 && b.t < 50.6 ? 1 : 0, 2.2, b.dt);
      const s = k.spot;
      if (bright > 0.004 && b.t < 52) {
        s.color.set("#ffe3bd");
        s.intensity = 1150 * bright;
        s.angle = 0.105;
        s.penumbra = 0.32;
        s.distance = 46;
        at([26.5, 27, 9.1], s.position);
        s.target.position.copy(to);
        s.shadow.camera.near = 6;
        s.shadow.camera.far = 34;
      }
      if (clicks < 0) clicks = b.clicks;
      if (b.clicks !== clicks) {
        clicks = b.clicks;
        if (shut && b.ray.ray.intersectPlane(wall, hit)) {
          const x = hit.x - 31;
          u.uTap.value.set(-Math.abs(x), hit.y - F, sky.uTime.value);
        }
      }
    },
  };
}

export function court(k: Kit): Life {
  const root = new THREE.Group(), hall = new THREE.Group(), ball = k.model.parts.ball;
  ball.removeFromParent();
  ball.position.set(0, 0, 0);
  // small and always moving, so it takes a little more of the room's light than a wall would
  ball.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).envMapIntensity = 2.6; });
  const hoop = new Hoop(ball, 4, plain(k, "gym", [0.8, 0.79, 0.75], 0.9), { glass: -0.379, x: [-9, 9], z: [-1.5, 26.5], hole: 1.05 });
  const dark = contact(hoop.balls, 12, 14, 0, 5.4);
  hall.add(hoop.group, dark.mesh);
  at([31, -20.42, F], hall.position);
  // the ring faces north, up the room
  hall.rotation.y = Math.PI;
  root.add(hall);
  const from = new THREE.Vector3(), v = new THREE.Vector3();
  let clicks = -1, idle = 1.4, streak = 0;
  return {
    root, on: [49, 60],
    update(b: Beat) {
      if (clicks < 0) clicks = b.clicks;
      idle -= b.dt;
      const here = b.t > 52.6 && b.t < 56.4, press = b.clicks !== clicks && here && !b.moving;
      clicks = b.clicks;
      if (press || (idle < 0 && here)) {
        // from beside you, or from somebody out on the wing
        if (press) hall.worldToLocal(from.copy(b.cam.position).add(v.set(0.25 + b.mx * 0.4, 0.2, -0.5).applyQuaternion(b.cam.quaternion)));
        else from.set((streak++ % 2 ? -1 : 1) * (2.4 + Math.random() * 2.2), 2.1, 4.4 + Math.random() * 2.4);
        hoop.shoot(from, press ? 54 : 50 + Math.random() * 8, press ? (Math.random() < 0.8 ? 0 : 0.7) : Math.random() < 0.72 ? 0 : 0.9);
        idle = press ? 6 : 4.2 + Math.random() * 3;
      }
      hoop.step(b.dt, Math.sin(b.time * 0.8) * 0.05);
      for (const x of hoop.balls) if (x.made && x.p.y < -4) film.made = true;
      dark.update();
    },
  };
}
