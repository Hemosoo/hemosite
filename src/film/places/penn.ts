/**
 * Penn: a quadrangle gate at dusk, brick and limestone, after the ones on
 * campus. Every pane is a room: a small shader draws the far wall, ceiling
 * and shelves behind the glass at their true depth. Point at a dark window
 * and somebody comes home.
 */
import * as THREE from "three";
import { loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { clamp01, path, setups } from "../../stage/shot";
import type { Ctx, LoadPlace } from "../../stage/types";
import { small } from "../../stage/tier";
import { dayFoliage, grassField, skyDome } from "../../stage/outdoors";

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "penn", bins: ["leaves"], envK: 0.9, keys: [[4.75, -8.5, 3.5, 1.2], [-4.75, -13, 3.5, 1.2], [4.75, -17.5, 3.5, 1.2], [0, -60, 40, 0.8]], mirrored: { walk: 1, pave: 1 }, wet: { walk: 1, pave: 0.8 }, macro: { brick: 0.45, lime: 0.35, walk: 0.5, soil: 0.6 } }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  const sky = await loadTexture("penn_sky.webp", true, { max: 4096 });
  scene.add(skyDome(sky, (place.info.skyRange as number) ?? 1));
  scene.fog = new THREE.FogExp2(new THREE.Color(0.155, 0.17, 0.225), 0.0042);

  const lamps = (place.info.lamps as number[][]).map(([x, y]) => new THREE.Vector3(x, 3.5, -y));
  const leaves = dayFoliage(new Int16Array(place.bins.leaves), { lamps, sky: [0.2, 0.225, 0.3], lamp: [2.7, 1.5, 0.62], tints: ["#36461b", "#48551f", "#5d5f22", "#7a6424", "#8a5a1e"], size: 0.125, n: small() ? 42000 : 96000 });
  scene.add(leaves.mesh);
  const grass = grassField({ lamps, sky: [0.2, 0.225, 0.3], lamp: [2.7, 1.5, 0.62], n: small() ? 24000 : 60000, area: (r) => {
    const s = r() < 0.5 ? -1 : 1, x = s * (4.2 + Math.pow(r(), 1.5) * 14), z = 2.4 + r() * 28;
    return [x, z];
  } });
  scene.add(grass.mesh);

  // ── rooms behind the glass ──
  const win = place.info.win as number[][];
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  const on = new Float32Array(win.map((w) => w[5]));
  const want = win.map((w) => w[5]);
  const aOn = new THREE.InstancedBufferAttribute(on, 1);
  geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(win.flatMap((w) => [w[0], w[2], -w[1]])), 3));
  geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(win.flatMap((w) => [w[3], w[4]])), 2));
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(win.map((_, i) => (i * 0.6180339) % 1)), 1));
  geo.setAttribute("aOn", aOn);
  geo.instanceCount = win.length;
  const glass = new THREE.ShaderMaterial({
    uniforms: { envMap: { value: place.env }, uTime: place.u.uTime },
    vertexShader: `attribute vec3 aPos; attribute vec2 aSize; attribute float aSeed, aOn; varying vec3 vL, vP; varying vec2 vS; varying float vSeed, vOn;
void main(){ vec3 p = vec3(position.xy * aSize, 0.); vL = p; vS = aSize; vSeed = aSeed; vOn = aOn; vP = aPos + p; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `varying vec3 vL, vP; varying vec2 vS; varying float vSeed, vOn; uniform float uTime;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)) + vSeed * 91.) * 43758.5453); }
void main(){
  vec3 d = normalize(vP - cameraPosition);
  // a room a bit wider than its window, three metres and a half deep
  vec3 lo = vec3(-vS.x * .5 - .9, -vS.y * .5 - .95, -3.6), hi = vec3(vS.x * .5 + .7 + vSeed, vS.y * .5 + .7, 0.);
  vec3 t3 = max((hi - vL) / d, (lo - vL) / d); if (d.z > -1e-3) t3.z = 1e3; float t = min(t3.x, min(t3.y, t3.z)); vec3 q = vL + d * t;
  vec3 wall = mix(vec3(.62, .5, .36), mix(vec3(.55, .56, .5), vec3(.6, .42, .34), h(vec2(3., 1.))), step(.55, h(vec2(1., 2.)))); vec3 c;
  vec3 L = vec3(mix(-.4, .5, vSeed), hi.y - .5, -1.9);
  if (t == t3.y) c = q.y > 0. ? vec3(.8, .74, .64) : vec3(.2, .12, .07);
  else { c = wall;
    if (t == t3.z) { vec2 b = vec2(q.x, q.y - lo.y); float bw = .9 + vSeed; vec2 bb = vec2(mix(-.8, .6, h(vec2(7., 3.))), 0.);
      if (abs(b.x - bb.x) < bw * .5 && b.y < 2.05) { float sh = fract(b.y / .34); float bk = floor((b.x + 9.) / .045); c = sh < .09 ? vec3(.12, .07, .04) : mix(vec3(.05), mix(vec3(.34, .09, .06), mix(vec3(.08, .14, .24), vec3(.5, .42, .28), h(vec2(bk, 2.))), h(vec2(bk, floor(b.y / .34)))) * .9, step(sh, .55 + .4 * h(vec2(bk, 8.)))); }
      else if (abs(b.x - bb.x - 1.2) < .34 && abs(b.y - 1.65) < .24) c = mix(vec3(.75, .7, .62), vec3(h(vec2(4.)), .3, .25), step(max(abs(b.x - bb.x - 1.2) / .34, abs(b.y - 1.65) / .24), .84)); }
  }
  float r2 = dot(q - L, q - L); vec3 lit = c * vec3(1.2, .72, .34) * (1.6 / (r2 + .55) + .16) * vOn;
  // curtains, drawn back unevenly, in front of all of it
  float cw = (.12 + .16 * h(vec2(5., 5.))) * vS.x, cx = min(vL.x + vS.x * .5, vS.x * .5 - vL.x + .1 * h(vec2(6., 1.)));
  if (h(vec2(9., 9.)) > .35 && cx < cw) lit = vec3(.95, .6, .3) * (.32 + .2 * sin(vL.x * 95. + sin(vL.x * 31.) * 2.)) * vOn;
  vec3 dusk = c * vec3(.012, .015, .022);
  // the evening sky in the old glass, each light set at its own slight angle
  float f = .04 + .5 * pow(1. - abs(d.z), 4.); vec2 pane = floor(vL.xy / .3); vec3 R = reflect(d, normalize(vec3((h(pane) - .5) * .06, (h(pane + 9.) - .5) * .06, 1.)));
  vec3 sky = mix(vec3(.3, .24, .22), vec3(.13, .17, .28), smoothstep(-.05, .55, R.y)) * smoothstep(-.12, .05, R.y);
  gl_FragColor = vec4(lit * 1.5 + dusk + sky * (f + .1) * 1.3, 1.);
}`,
  });
  const panes = new THREE.Mesh(geo, glass);
  panes.frustumCulled = false;
  scene.add(panes);

  const cam = setups(
    [-9, path([
      { t: 0, pos: [-1.7, -28.5, 1.25], at: [0.9, 0, 6.6], mm: 25, rest: true },
      { t: 3.2, pos: [-0.6, -19, 1.35], at: [0.4, 0, 6.2], mm: 26 },
      { t: 5.6, pos: [2.35, -12.6, 1.15], at: [-1.35, 0, 6.4], mm: 24, rest: true },
      { t: 6.4, pos: [2.0, -13.4, 1.0], at: [-0.8, 0, 5.6], mm: 25 },
    ])],
    // at his hip, a hand's breadth off the wet brick
    [6.3, path([
      { t: 6.3, pos: [0.75, -17.3, 0.42], at: [0.12, -14.0, 0.0], mm: 25, ap: 0.12, focus: 3.3 },
      { t: 8.15, pos: [0.55, -17.0, 0.40], at: [0.12, -14.0, 0.04], mm: 27, ap: 0.12, focus: 3 },
    ])],
    // and from the far end of the walk
    [8.15, path([
      { t: 8.15, pos: [0.14, -18.9, 0.5], at: [0.1, 0, 2.6], mm: 20 },
      { t: 9.3, pos: [0.16, -19.7, 0.5], at: [0.1, 0, 2.8], mm: 20, rest: true },
    ])],
  );
  const P = new THREE.Vector3(), Q = new THREE.Vector3();
  return {
    scene,
    place,
    look: look({ exposure: 1.7, contrast: 1.2, saturation: 1.12, shadows: [-0.004, 0, 0.012], highlights: [0.012, 0.004, -0.006], bloom: 0.09, vignette: 0.3 }),
    sway: 0.35,
    rim: [1.5, 1.0, 0.55, -0.1, 0.55, -0.8],
    mirror: { y: 0, hide: [grass.mesh] },
    shot: cam,
    update(c: Ctx) {
      leaves.update(c.time);
      grass.update(c.time);
      if (c.has && !c.moving) {
        // the pointer turns on the window nearest it
        let best = -1, bd = 0.05;
        for (let i = 0; i < win.length; i++) {
          P.set(win[i][0], win[i][2], -win[i][1]).project(c.cam);
          const d = Q.set((P.x - c.mx) * c.cam.aspect, P.y - c.my, 0).length();
          if (P.z < 1 && d < bd) {
            best = i;
            bd = d;
          }
        }
        if (best >= 0 && want[best] < 0.4) want[best] = 0.9;
      }
      let dirty = false;
      for (let i = 0; i < on.length; i++) {
        const w = want[i] * (0.97 + 0.03 * Math.sin(c.time * 0.7 + i));
        if (Math.abs(on[i] - w) > 0.002) {
          on[i] += (w - on[i]) * clamp01(c.dt * 5);
          dirty = true;
        }
      }
      if (dirty) aOn.needsUpdate = true;
    },
    dispose: () => [leaves, grass].forEach((x) => x.dispose()),
  };
};
