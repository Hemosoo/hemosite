/**
 * Contact: two chairs on a roof across the river from a city at night. Every
 * window is its own small coin-toss; a few change their minds while you
 * watch. Cars cross the bridge, one aeroplane crosses the sky. There's a
 * paper one on the wall: press, and it goes.
 */
import * as THREE from "three";
import { loadPlace, loadTexture } from "../../stage/place";
import { look } from "../../stage/post";
import { ease, path, setups } from "../../stage/shot";
import { at } from "../../stage/screens";
import { skyDome } from "../../stage/outdoors";
import type { Ctx, LoadPlace } from "../../stage/types";
import { STOPS } from "../script";

const CITY = /* glsl */ `
float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

/** Behind the night there is already a morning. Each cut is a lens-shaped opening along a great circle. */
const DAWN = /* glsl */ `
  for (int i = 0; i < 4; i++) { if (uW[i].x <= 0.) continue; float a = dot(n, uN[i]), al = dot(n, cross(uN[i], uC[i])), fr = dot(n, uC[i]); if (fr < 0.) continue; float len = uW[i].y, tp = pow(max(0., 1. - pow(al / len, 2.)), .8); float w = uW[i].x * tp * (1. + .02 * sin(al * 9. + float(i))), e = abs(a) - w;
    if (e < 0. && tp > 0.) { vec2 q = vec2(atan(n.x, -n.z), n.y); float cl = dot(textureLod(t, vec2(u.x + .37, u.y), 0.).rgb, vec3(.33)) * k; float st = smoothstep(.05, .75, cl) ;
      vec3 m = mix(vec3(2.3, 1.05, .36), vec3(1.35, .52, .34), smoothstep(.02, .26, n.y)); m = mix(m, vec3(.42, .36, .55), smoothstep(.2, .75, n.y)); m *= .42 + 1.0 * st; m = mix(m, m * vec3(1.15, .8, .72), smoothstep(.45, .1, st)); m += vec3(1.6, .8, .25) * exp(-pow(length(q - vec2(-.05, .02)) * 3.2, 2.)); float sh = smoothstep(0., .035 + w * .35, -e); c = m * mix(.35, 1., sh); }
    // the lip of it: thin, brightest where it is widest
    float px = fwidth(a) + 1e-5; c += vec3(3.2, 2.3, 1.5) * smoothstep(px * 1.3 + .0005, 0., abs(e)) * step(.001, tp) * (.3 + .7 * tp); c += vec3(.9, .42, .16) * exp(-max(e, 0.) * 15.) * step(0., e) * tp * min(1., uW[i].x * 9.) * .3; }`;

export const load: LoadPlace = async (gl) => {
  const place = await loadPlace({ name: "contact", macro: { decking: 0.5, parap: 0.4, gravel: 0.4, cop: 0.3 }, wet: { decking: 0.55 }, keys: [[0.1, 0.7, 0.9, 1.6], [5.6, -4.4, 2.35, 0.8], [0, 60, 30, 0.5]] }, gl);
  const scene = new THREE.Scene();
  scene.add(place.group);
  const sky = await loadTexture("contact_sky.webp", true, { max: 4096 });
  const slit = { n: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 1, 0)) }, c: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, -1)) }, w: { value: [0, 1, 2, 3].map(() => new THREE.Vector2(0, 1)) } }, dawn = { value: 0 };
  const dome = skyDome(sky, ((place.info.skyRange as number) ?? 1) * 0.55);
  // long after sunset: the day's clouds, almost gone, over the city's own glow
  dome.material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: sky }, k: { value: (place.info.skyRange as number) ?? 1 }, uTime: place.u.uTime, uN: slit.n, uC: slit.c, uW: slit.w },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.)).xyww; }",
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform float k, uTime; uniform vec3 uN[4], uC[4]; uniform vec2 uW[4]; float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) / 6.28318 + .5, .5 + asin(clamp(n.y, -1., 1.)) / 3.14159); vec3 s = textureLod(t, u, 0.).rgb * k; float l = dot(s, vec3(.3, .5, .2)), up = max(0., n.y), mid = exp(-pow(n.x * 1.1 + .1, 2.) * 2.);
  vec3 c = mix(vec3(.0125, .0185, .04), vec3(.0032, .0052, .0145), smoothstep(.0, .6, up)); c *= .72 + .5 * smoothstep(.05, .9, l); c += vec3(.105, .058, .036) * exp(-up * 7.5) * (.45 + .75 * mid) * (.7 + .5 * l);
  vec3 g = n * 170., i = floor(g); float r = h(i); c += vec3(.8, .88, 1.) * step(.9972, r) * smoothstep(.5, .05, length(fract(g) - .5)) * .11 * smoothstep(.12, .5, up) * (.4 + r * 220. - floor(r * 220.));
  ${DAWN} gl_FragColor = vec4(c, 1.); }`,
  });
  scene.add(dome);

  // ── the city ──
  const time = place.u.uTime, tw = { value: 0 };
  const city = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uUp: tw, uDawn: dawn },
    vertexShader: "varying vec3 vW, vN; varying vec2 vU; void main(){ vU = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vW, vN; varying vec2 vU; uniform float uTime, uUp, uDawn; ${CITY}
void main(){ float d = distance(cameraPosition, vW); vec3 haze = mix(vec3(.052, .034, .028) + vec3(.095, .040, .018) * uDawn, vec3(.007, .0095, .019) + vec3(.020, .010, .010) * uDawn, smoothstep(-14., 105., vW.y));
  vec2 cell = floor(vW.xz / 31.); float b = h2(cell + 3.7), sty = h2(cell + 5.3), tone = h2(cell + 12.9);
  vec3 stone = mix(vec3(.0052, .0044, .0042), vec3(.0032, .0042, .0064), step(.45, tone)) * (.7 + .9 * tone), c = stone;
  if (abs(vN.y) < .5) {
    // which building: broad cells, so neighbours differ in habit
    float fl = mix(3.1, 3.7, sty), w = sty > .72 ? 1.25 : mix(1.35, 2.1, h2(cell + 9.1)); vec2 g = vec2(vU.x / w, (vW.y + 20.) / fl), i = floor(g), f = fract(g); vec2 aa = clamp(fwidth(g), 0., 1.);
    float near = 1. - smoothstep(.35, 1.1, max(aa.x, aa.y));
    // lit in suites, not at random: runs along a floor share a switch
    float suite = h2(vec2(floor(i.x / (2. + floor(h2(vec2(i.y, b * 91.)) * 5.))), i.y) + floor(vN.xz * 3.) * 17.), late = step(.955, h2(vec2(i.y, floor(b * 91.))));
    float p = mix(.05, .27, b * b) * mix(1.2, .5, smoothstep(0., 120., vW.y)) + late * .6, r = h2(i + floor(vN.xz * 3.) * 17.), ph = h2(i * 1.7 + 4.) * 60.;
    float on = max(step(1. - p * .55, suite) * step(.22, r), step(1. - p * .4 - .03 * step(.5, fract((uTime + ph) / 60.)), r)), k = .25 + 1.1 * h2(i + 41.); k *= k;
    float x0 = sty > .72 ? .05 : .2, x1 = 1. - x0, y0 = sty > .72 ? .12 : .28, y1 = sty > .72 ? .95 : .8;
    float win = smoothstep(x0 - aa.x, x0 + aa.x, f.x) * (1. - smoothstep(x1 - aa.x, x1 + aa.x, f.x)) * smoothstep(y0 - aa.y, y0 + aa.y, f.y) * (1. - smoothstep(y1 - aa.y, y1 + aa.y, f.y));
    // piers and floor lines catch a little of the street; glass towers carry the sky
    float pier = (sty < .4 ? smoothstep(.5, .1, abs(fract(vU.x / (w * 3.)) - .5) * 2. - .55) : 0.) * near; c *= 1. + pier * .8;
    if (sty > .72) c = mix(c, vec3(.004, .0062, .0115) * (1. + 2.2 * smoothstep(20., 170., vW.y) + 1.2 * abs(vN.x)), .8);
    vec3 q = mix(vec3(1., .52, .19), mix(vec3(1., .74, .46), vec3(.66, .82, 1.), step(.75, h2(vec2(i.y, b * 33.))) * (late + .3)), h2(i + 19.) * .85);
    // a lamp somewhere in the room, a blind half down
    float inn = mix(1., .35 + .9 * smoothstep(.9, .1, length(f - vec2(.3 + .4 * r, .75))), near); inn *= mix(1., step(f.y, .35 + .6 * h2(i + 77.)) * .8 + .2, near);
    c += q * on * win * k * inn * .62; c += vec3(.003, .0046, .008) * win * (1. - on) * near;
    // the crown of a few is lit
    c += vec3(1., .72, .42) * .035 * step(.8, b) * smoothstep(.985, 1., sin(vW.y * .16 + b * 40.));
  } else c *= .5;
  // street light climbing the lower floors
  c += vec3(1., .47, .16) * (.034 + .02 * n2(vW.xz * .08)) * exp(-max(0., vW.y + 14.) * .16);
  gl_FragColor = vec4(mix(c, haze, 1. - exp(-d * .00125)), 1.); }`,
  });
  // the stone tower: floodlit from its ledges, the light falling off as it climbs
  const tower = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: city.vertexShader,
    fragmentShader: `varying vec3 vW, vN; varying vec2 vU; uniform float uTime; ${CITY}
float ledge(float y, float at, float h){ return exp(-max(0., y - at) / h) * smoothstep(at - .6, at + .4, y); }
void main(){ float y = vW.y, d = distance(cameraPosition, vW); vec2 q = vec2(dot(vW.xz, vec2(abs(vN.z), abs(vN.x))), y); float g = n2(q * vec2(.9, .7)) * .5 + n2(q * vec2(3.1, 2.4)) * .3 + n2(q * vec2(.12, .2)) * .4;
  // courses, string lines, tall paired windows
  float course = smoothstep(.0, .12, abs(fract(y / 1.9) - .5) * 2. - .02), a = 1.; vec2 w = vec2(fract(q.x / 5.4) - .5, fract((y + 16.) / 9.6) - .5);
  float open = (1. - smoothstep(.1, .13, abs(abs(w.x) - .17))) * (1. - smoothstep(.28, .31, abs(w.y))) * step(abs(vN.y), .4) * (1. - step(89., y)); float jamb = (1. - smoothstep(.2, .23, abs(abs(w.x) - .17))) * (1. - smoothstep(.36, .39, abs(w.y))) - open;
  float louv = step(100., y) * step(y, 113.) * step(length(vec2(q.x + 46., y - 101.)), 0.);
  float L = ledge(y, -16., 26.) * .5 + ledge(y, 39.4, 20.) * 1. + ledge(y, 89.6, 17.) * 1.2 + ledge(y, 119., 9.) * .7;
  float side = .5 + .5 * max(0., dot(vN, normalize(vec3(-.35, .1, 1.))));
  vec3 c = vec3(1., .62, .33) * (.045 + .2 * L) * (.55 + .6 * g) * mix(.8, 1., course) * side * (1. + .45 * jamb); c = mix(c, vec3(.004, .0034, .003) + vec3(1., .6, .28) * .22 * step(.86, h2(floor(vec2(q.x / 5.4, (y + 16.) / 9.6)) + 2.)), open); c *= 1. - .6 * step(.6, -vN.y) - louv;
  vec3 haze = mix(vec3(.052, .034, .028), vec3(.007, .0095, .019), smoothstep(-14., 105., y)); gl_FragColor = vec4(mix(c, haze, 1. - exp(-d * .0009)), 1.); }`,
  });
  const lit: Record<string, THREE.Material> = { city, cityc: city, stonec: tower };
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

  const R = STOPS[6].rests[0], shot = setups(
    [0, path([
      { t: 0, pos: [0.75, -1.5, 1.12], at: [-0.35, 8, 2.5], mm: 30, ap: 0.12, focus: 6 },
      { t: 1.9, pos: [0.62, -2.7, 1.2], at: [-0.45, 8, 2.7], mm: 29, ap: 0.12, focus: 6 },
    ])],
    // low behind him, with room over his head
    [1.8, path([
      { t: 1.8, pos: [0.32, -2.05, 0.42], at: [-0.42, 6, 3.6], mm: 23, ap: 0.06, focus: 4 },
      { t: 3.6, pos: [0.26, -2.35, 0.45], at: [-0.46, 6, 3.8], mm: 23, ap: 0.06, focus: 4 },
      { t: R, pos: [0.55, -5.5, 1.78], at: [-0.7, 34, 6.6], mm: 27, ap: 0.1, focus: 8, rest: true },
    ])],
  );
  return {
    scene,
    place,
    look: look({ exposure: 2.0, contrast: 1.16, saturation: 1.0, shadows: [0.0, 0.001, 0.005], highlights: [0.004, 0.002, -0.002], bloom: 0.07, vignette: 0.3 }),
    sway: 0.16,
    mirror: { y: -14.8, hide: [water, dome] },
    bits: { slit, dawn },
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
      place.u.uLight.value = 0.62 + 0.03 * ease(0.5 + 0.5 * Math.sin(c.time * 0.8)) + 0.75 * dawn.value;
      ghost.intensity = 2.2 + 1.5 * dawn.value;
    },
  };
};
