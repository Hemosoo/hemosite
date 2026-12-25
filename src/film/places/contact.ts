/**
 * Contact: two chairs on a roof across the river from a city at night. Every
 * window is its own small coin-toss; a few change their minds while you
 * watch. Cars cross the bridge, one aeroplane crosses the sky. There's a
 * paper one on the wall: press, and it goes.
 */
import * as THREE from "three";
import { loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { ease, path } from "../../stage/shot";
import { at } from "../../stage/screens";
import { skyDome } from "../../stage/outdoors";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

const CITY = /* glsl */ `
float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "contact", macro: { decking: 0.5, parap: 0.4, gravel: 0.4, cop: 0.3 }, wet: { decking: 0.55 }, keys: [[0.1, 0.7, 0.9, 1.6], [5.6, -4.4, 2.35, 0.8], [0, 60, 30, 0.5]] }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  const sky = await loadTexture("contact_sky.webp", true, { max: 4096 });
  const dome = skyDome(sky, ((place.info.skyRange as number) ?? 1) * 0.55);
  scene.add(dome);

  // ── the city ──
  const time = place.u.uTime, tw = { value: 0 };
  const city = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uUp: tw },
    vertexShader: "varying vec3 vW, vN; varying vec2 vU; void main(){ vU = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vW, vN; varying vec2 vU; uniform float uTime, uUp; ${CITY}
void main(){ float d = distance(cameraPosition, vW); vec3 haze = mix(vec3(.034, .026, .026), vec3(.012, .015, .025), smoothstep(-10., 90., vW.y));
  vec3 c = vec3(.0055, .0068, .0098) * (1. + .8 * max(0., dot(vN, normalize(vec3(-.6, .4, .5)))));
  if (abs(vN.y) < .5) {
    // which building: broad cells, so neighbours differ in habit
    float b = h2(floor(vW.xz / 31.) + 3.7), fl = 3.5, w = mix(1.5, 3.1, h2(floor(vW.xz / 31.) + 9.1)); vec2 g = vec2(vU.x / w, (vW.y + 20.) / fl), i = floor(g), f = fract(g); vec2 aa = fwidth(g);
    float r = h2(i + floor(vN.xz * 3.) * 17.), late = step(.965, h2(vec2(i.y, floor(b * 91.)))) , p = mix(.05, .24, b * b) * mix(1.25, .55, smoothstep(0., 120., vW.y)) + late * .55;
    // a few people come home, or go to bed
    float ph = h2(i * 1.7 + 4.) * 60.; p += .035 * step(.5, fract((uTime + ph) / 60.)) - .0;
    float on = step(1. - p, r), k = .35 + .9 * h2(i + 41.); k *= k;
    float win = smoothstep(.14 - aa.x, .14 + aa.x, f.x) * (1. - smoothstep(.84 - aa.x, .84 + aa.x, f.x)) * smoothstep(.2 - aa.y, .2 + aa.y, f.y) * (1. - smoothstep(.78 - aa.y, .78 + aa.y, f.y)); win = mix(win, .4, smoothstep(.5, 1.6, max(aa.x, aa.y)));
    vec3 q = mix(vec3(1., .6, .26), mix(vec3(1., .8, .55), vec3(.72, .86, 1.), step(.8, h2(i + 7.)) * (late + .25)), h2(i + 19.) * .8);
    c += q * on * win * k * .95; c += vec3(.012, .016, .024) * win * (1. - on);
  } else c *= .7;
  // street light climbing the lower floors
  c += vec3(1., .55, .22) * .05 * exp(-max(0., vW.y + 14.) * .13);
  gl_FragColor = vec4(mix(c, haze, 1. - exp(-d * .00085)), 1.); }`,
  });
  const lit: Record<string, THREE.Material> = { city, cityc: city };
  place.group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const n = (m.material as THREE.Material).name;
    if (lit[n]) m.material = lit[n];
  });
  // ── the river: the city again, broken up by small waves ──
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 190).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uMirror: place.u.uMirror, uRes: place.u.uRes },
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `varying vec3 vW; uniform float uTime; uniform sampler2D uMirror; uniform vec2 uRes; ${CITY}
void main(){ vec2 p = vW.xz; float a = n2(p * vec2(.12, .5) + uTime * vec2(.12, .35)) - .5, b = n2(p * vec2(.5, 1.6) - uTime * vec2(.2, .5)) - .5; vec2 s = gl_FragCoord.xy / uRes; s.x = 1. - s.x; vec3 c = vec3(0.);
  for (int i = 0; i < 5; i++) { float k = float(i) / 4. - .5; c += textureLod(uMirror, s + vec2((a + b) * .004, (a * .03 + b * .02) + k * .035), 1.5).rgb; } c /= 5.;
  c = c * .62 + vec3(.004, .005, .009); gl_FragColor = vec4(c, 1.); }`,
    })
  );
  water.position.set(0, -14.8, -110);
  scene.add(water);

  // ── cars over the bridge, beacons, one aeroplane ──
  const N = 26, cg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  cg.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N }, (_, i) => [(i * 0.618 + Math.sin(i * 7) * 0.2 + 1) % 1, i % 2, 0.8 + (i % 5) * 0.09]).flat()), 3));
  cg.instanceCount = N;
  const glow = (frag: string, vert: string, g: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: time }, vertexShader: vert, fragmentShader: frag }));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  glow(
    "varying vec2 u; varying vec3 c; void main(){ float r = length(u); gl_FragColor = vec4(c * (exp(-r * r * 26.) + .12 * exp(-r * r * 5.)), 1.); }",
    "attribute vec3 a; uniform float uTime; varying vec2 u; varying vec3 c; void main(){ u = position.xy * 2.; float s = fract(a.x + uTime * .055 * a.z); float z = a.y > .5 ? mix(-92., -205., s) : mix(-205., -92., s); c = a.y > .5 ? vec3(1., .12, .05) * .7 : vec3(1., .9, .7) * 1.3; vec4 e = viewMatrix * vec4(-128. + (a.y > .5 ? 2. : -2.), -3.1, z, 1.); e.xy += position.xy * 2.6; gl_Position = projectionMatrix * e; }",
    cg
  );
  const bg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  bg.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array([38, 206, -330, 0, 108, 197, -372, 0.4, -46, 135, -300, 0.7]), 4));
  bg.instanceCount = 3;
  glow(
    "varying vec2 u; varying float k; void main(){ float r = length(u); gl_FragColor = vec4(vec3(1., .1, .06) * k * (exp(-r * r * 30.) * 1.6 + .1 * exp(-r * r * 5.)), 1.); }",
    "attribute vec4 a; uniform float uTime; varying vec2 u; varying float k; void main(){ u = position.xy * 2.; k = pow(max(0., sin((uTime * .42 + a.w) * 6.2831)), 3.); vec4 e = viewMatrix * vec4(a.xyz, 1.); e.xy += position.xy * 6.; gl_Position = projectionMatrix * e; }",
    bg
  );
  const jet = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
  jet.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 1, 1]), 2));
  jet.instanceCount = 2;
  glow(
    "varying vec2 u; varying vec3 c; void main(){ float r = length(u); gl_FragColor = vec4(c * exp(-r * r * 30.), 1.); }",
    "attribute vec2 a; uniform float uTime; varying vec2 u; varying vec3 c; void main(){ u = position.xy * 2.; float s = fract(uTime / 75. + .2); vec3 w = vec3(mix(420., -460., s) + a.x * 5., 205. + s * 22., -520.); float bl = step(.92, fract(uTime * .9)); c = a.x < .5 ? vec3(1.) * (.25 + bl * 2.2) : vec3(1., .15, .1) * .6; vec4 e = viewMatrix * vec4(w, 1.); e.xy += position.xy * 6.; gl_Position = projectionMatrix * e; }",
    jet
  );

  // ── the paper one ──
  const plane = place.parts.plane, home = at([1.55, 3.06, 0.79]), P = new THREE.Vector3(), Q = new THREE.Vector3(), look0 = new THREE.Matrix4(), up = new THREE.Vector3();
  plane.position.copy(home);
  plane.rotation.set(0, 2.3, 0);
  const ghost = new THREE.PointLight("#ffb066", 2.2, 6, 2);
  ghost.position.copy(at([0.1, 0.7, 0.9]));
  scene.add(ghost);
  let fly = -1, seen = -1;
  const route = (t: number, o: THREE.Vector3) => {
    // off the wall, a dip, then the updraught takes it out over the water and round
    const s = t * 0.5;
    return o.set(home.x - 0.2 * s + Math.sin(s * 0.55) * 5.2 * Math.min(1, s * 0.25), home.y + 0.25 * Math.min(1, t * 2) - 0.35 * Math.sin(Math.min(Math.PI, t * 1.6)) + 0.42 * s + Math.sin(s * 1.1) * 0.35, home.z - 1.7 * s - 0.32 * s * s);
  };

  const shot = path([
    { t: 0, pos: [1.3, 0.05, 0.98], at: [0.08, 0.72, 0.83], mm: 50, ap: 0.9, focus: 1.35 },
    { t: 1.7, pos: [1.0, -1.3, 1.12], at: [0.0, 2.4, 1.2], mm: 36, ap: 0.6, focus: 2.2 },
    { t: 3.8, pos: [0.45, -3.6, 1.5], at: [-0.5, 14, 4.2], mm: 29, ap: 0.2, focus: 5 },
    { t: STOPS[6].rests[0], pos: [0.55, -5.5, 1.78], at: [-0.7, 34, 6.6], mm: 27, ap: 0.1, focus: 8, rest: true },
  ]);
  return {
    scene,
    place,
    look: look({ exposure: 2.3, contrast: 1.12, saturation: 1.0, shadows: [0.0, 0.001, 0.005], highlights: [0.004, 0.002, -0.002], bloom: 0.08, vignette: 0.26 }),
    sway: 0.16,
    mirror: { y: -14.8, hide: [water, dome] },
    shot,
    update(c: Ctx) {
      ghost.intensity = 2.2;
      if (seen < 0) seen = c.clicks;
      if (c.clicks !== seen) {
        seen = c.clicks;
        if (fly < 0) fly = 0;
      }
      if (fly >= 0) {
        fly += c.dt;
        route(fly, P);
        route(fly + 0.06, Q);
        plane.position.copy(P);
        const bank = (route(fly + 0.5, up).x - P.x) * -0.22;
        look0.lookAt(P, Q, up.set(Math.sin(bank), Math.cos(bank), 0));
        plane.quaternion.setFromRotationMatrix(look0);
        if (fly > 15) {
          fly = -1;
          plane.position.copy(home);
          plane.rotation.set(0, 2.3, 0);
        }
      }
      place.u.uLight.value = 0.96 + 0.04 * ease(0.5 + 0.5 * Math.sin(c.time * 0.8));
    },
  };
};
