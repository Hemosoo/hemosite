/**
 * Alternative P's film. The scroll (smoothed) places everything: where the
 * line's head is, where the camera rides beside it, how far each set piece
 * has parted, which grade the world is in, what the overlays say. On top of
 * that a slow clock keeps the world alive while the visitor rests: the line
 * flows, dust drifts, rocks turn, grass moves, the camera breathes.
 *
 * Post: bloom, depth of field racked to the head or the piece, a colour
 * grade per stop, chromatic fringing, vignette and grain.
 */
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import type { DepthOfFieldEffect } from "postprocessing";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GradeEffect } from "../../g/three/grade";
import { LABELS } from "../content";
import { holdT, N, OPENING_GRADE, pj, shown, smooth, STOPS, where, type Grade } from "../script";
import { CARD, glowTexture, LENGTH, makeDust, makeGround, makeHorizon, makeLine, makeRocks, PATH, RING_R, STATION_U, STATIONS } from "./world";
import { arch, card, hand, hoop, makeCut, mic, parcels, sparks, table, type Cut, type Piece } from "./pieces";
import { photo } from "../../../content/profile";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outQ = (t: number) => 1 - (1 - t) * (1 - t);
const du = (w: number) => w / LENGTH;

const LINE = new THREE.Color(1.0, 0.07, 0.05);
const UP = new THREE.Vector3(0, 1, 0);
/** How far before and after each piece the cut runs, and the drift after (world units). */
const APPROACH = 7;
const PASS = 2.6;
const DRIFT = 1.6;
const OPEN_U = du(4.5);

const lite = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 2;

/** How each stop's piece is framed while it holds: distance, height, look offset. */
const FRAME = [
  { d: 6.6, h: 0.9, y: 0.4 },
  { d: 8.2, h: 1.0, y: 0.2 },
  { d: 4.4, h: 0.5, y: 0.2 },
  { d: 4.0, h: 0.25, y: -0.35 },
  { d: 4.2, h: 0.5, y: -0.1 },
  { d: 6.4, h: 2.0, y: -0.5 },
];

function exitU(k: number) {
  return STATION_U[k] + du(PASS + DRIFT);
}

/** Where the line's head is, as arc-length position, for scroll p. */
function headAt(p: number) {
  const w = where(p);
  if (w.i < 0) return OPEN_U * inOut(clamp01((w.s - 0.25) / 0.75));
  const k = w.i;
  const from = k === 0 ? OPEN_U : exitU(k - 1);
  const U = STATION_U[k];
  if (k === N - 1) {
    if (w.phase === "travel") return from + (U - from) * inOut(w.s);
    if (w.phase === "cut") return U + (1 - U) * inOut(w.s);
    return 1;
  }
  if (w.phase === "travel") return from + (U - du(APPROACH) - from) * inOut(w.s);
  if (w.phase === "cut") return U - du(APPROACH) + du(APPROACH + PASS) * w.s;
  return U + du(PASS) + du(DRIFT) * outQ(w.s);
}

function mixGrade(a: Grade, b: Grade, t: number, out: Record<string, THREE.Color | THREE.Vector3>) {
  (out.fog as THREE.Color).set(a.fog).lerp(new THREE.Color(b.fog), t);
  (out.key as THREE.Color).set(a.key).lerp(new THREE.Color(b.key), t);
  (out.sky as THREE.Color).set(a.sky).lerp(new THREE.Color(b.sky), t);
  (out.ground as THREE.Color).set(a.ground).lerp(new THREE.Color(b.ground), t);
  (out.shadows as THREE.Vector3).fromArray(a.shadows).lerp(new THREE.Vector3().fromArray(b.shadows), t);
  (out.highlights as THREE.Vector3).fromArray(a.highlights).lerp(new THREE.Vector3().fromArray(b.highlights), t);
}

function Director({ isLite }: { isLite: boolean }) {
  const { camera, scene, gl, invalidate, size } = useThree();
  const dof = useRef<DepthOfFieldEffect>(null);
  const grade = useMemo(() => new GradeEffect(), []);

  const glow = useMemo(() => glowTexture(), []);
  const line = useMemo(() => makeLine(LINE, isLite), [isLite]);
  const rocks = useMemo(() => makeRocks(isLite), [isLite]);
  const dust = useMemo(() => makeDust(isLite, glow), [isLite, glow]);
  const ground = useMemo(() => makeGround(isLite), [isLite]);
  const horizon = useMemo(() => makeHorizon(), []);
  const theCard = useMemo(() => card(photo("portrait")), []);

  // The pieces, placed at their stations and cut along the line.
  const stage = useMemo(() => {
    const builders: (() => Piece)[] = [
      arch,
      parcels,
      () => hand(STATIONS[2].y),
      () => mic(STATIONS[3].y),
      () => hoop(STATIONS[4].y),
      () => table(STATIONS[5].y),
    ];
    const t = new THREE.Vector3();
    return builders.map((build, k) => {
      const piece = build();
      const S = STATIONS[k];
      PATH.getTangentAt(STATION_U[k], t);
      const src = piece.group;
      src.position.copy(S);
      src.rotation.y = Math.atan2(t.x, t.z);
      src.updateMatrixWorld(true);
      const T = t.clone().normalize();
      const side = new THREE.Vector3().crossVectors(T, UP).normalize();
      const th = STOPS[k].theta;
      const D = UP.clone().multiplyScalar(Math.cos(th)).addScaledVector(side, Math.sin(th));
      const n = new THREE.Vector3().crossVectors(T, D).normalize();
      const cut: Cut = makeCut(src, n, S, LINE);
      piece.lights.forEach((l) => {
        l.position.applyMatrix4(src.matrixWorld);
        if ((l as THREE.SpotLight).isSpotLight) {
          const sl = l as THREE.SpotLight;
          sl.target.position.copy(S);
          cut.root.add(sl.target);
        }
        cut.root.add(l);
      });
      const anchors = piece.anchors.map((a) => a.clone().applyMatrix4(src.matrixWorld));
      const spark = sparks(S, new THREE.Color(1, 0.35, 0.2), glow);
      cut.root.add(spark.points);
      const names = new Map<string, THREE.Object3D[]>();
      cut.root.traverse((o) => {
        if (!o.name) return;
        names.set(o.name, [...(names.get(o.name) ?? []), o]);
      });
      return { piece, cut, anchors, spark, T, find: (name: string) => names.get(name) ?? [] };
    });
  }, [glow]);

  useEffect(() => {
    gl.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.22;
    scene.fog = new THREE.FogExp2("#07060a", 0.034);
    scene.background = new THREE.Color("#07060a");
    pj.wake = invalidate;
    invalidate();
    return () => {
      pj.wake = null;
      env.dispose();
      pm.dispose();
      line.dispose();
      rocks.dispose();
      dust.dispose();
      ground.dispose();
      horizon.dispose();
      theCard.dispose();
      glow.dispose();
    };
  }, [gl, scene, invalidate, line, rocks, dust, ground, horizon, theCard, glow]);

  const hemi = useRef<THREE.HemisphereLight>(null);
  const key = useRef<THREE.DirectionalLight>(null);
  const headLight = useRef<THREE.PointLight>(null);
  const headSprite = useRef<THREE.Sprite>(null);

  const s = useMemo(
    () => ({
      p: -1,
      g: {
        fog: new THREE.Color(),
        key: new THREE.Color(),
        sky: new THREE.Color(),
        ground: new THREE.Color(),
        shadows: new THREE.Vector3(),
        highlights: new THREE.Vector3(),
      },
      head: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      t: new THREE.Vector3(),
      n: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      cam2: new THREE.Vector3(),
      look2: new THREE.Vector3(),
      focus: new THREE.Vector3(),
      v: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      // DOM caches, so the page is only touched when something changes.
      dom: { counter: -1, toc: -1, prog: -1, panel: STOPS.map(() => -1), page: STOPS.map(() => -1), label: LABELS.map(() => "") },
    }),
    []
  );

  /** Riding beside the line, a little behind its head. */
  const chase = (u: number, side: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    const back = Math.max(0, u - du(3.3));
    PATH.getPointAt(back, s.a);
    PATH.getTangentAt(back, s.t);
    s.n.crossVectors(s.t, UP).normalize();
    cam.copy(s.a).addScaledVector(s.n, side * 0.62).addScaledVector(UP, 0.3);
    PATH.getPointAt(Math.min(1, u + du(2.8)), look);
  };
  /** Holding on piece k, swung round it as the hold goes on. */
  const holdPose = (k: number, h: number, side: number, cam: THREE.Vector3, look: THREE.Vector3) => {
    const f = FRAME[k];
    const S = STATIONS[k];
    const T = stage[k].T;
    const a = side * (0.5 + 0.38 * h);
    s.v.copy(T).negate().applyAxisAngle(UP, a);
    cam.copy(S).addScaledVector(s.v, f.d * (1 - 0.06 * h)).addScaledVector(UP, f.h);
    look.copy(S).addScaledVector(UP, f.y);
  };
  /** The card, filling the frame. */
  const cardPose = (cam: THREE.Vector3, look: THREE.Vector3) => {
    const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    const aspect = size.width / Math.max(1, size.height);
    const wide = aspect > 1.15;
    const dh = (CARD.h / (wide ? 0.7 : 0.66)) / (2 * Math.tan(fov / 2));
    const dw = (CARD.w / 0.84) / (2 * Math.tan(fov / 2) * aspect);
    const d = Math.max(dh, dw);
    // Wide: the card sits right of centre, clear of the statement bottom-left.
    // Tall: it rises, clear of the statement under it.
    const shiftX = wide ? -Math.min(1.6, d * Math.tan(fov / 2) * aspect * 0.32) : 0;
    const shiftY = wide ? -0.12 : -0.62;
    cam.set(shiftX, shiftY, d);
    look.set(shiftX, shiftY, 0);
  };

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    const target = pj.p;
    if (s.p < 0) s.p = target;
    s.p += (target - s.p) * (1 - Math.exp(-Math.min(delta, 0.05) * 7));
    if (Math.abs(target - s.p) < 0.00005) s.p = target;
    else invalidate();
    const p = s.p;
    const w = where(p);
    const k = w.i;

    // The line.
    const head = headAt(p);
    line.set(head, time);
    PATH.getPointAt(head, s.head);
    if (headLight.current) {
      headLight.current.position.copy(s.head);
      headLight.current.intensity = head > 0.0005 ? 7 : 0;
    }
    if (headSprite.current) {
      headSprite.current.position.copy(s.head);
      const pulse = 1 + Math.sin(time * 3.1) * 0.08;
      headSprite.current.scale.setScalar(head > 0.0005 ? 0.34 * pulse : 0);
    }

    // The pieces: whole until the head passes, then parting along the line.
    stage.forEach((st, j) => {
      const U = STATION_U[j];
      const past = clamp01((head - U) / du(PASS));
      let open = 0;
      let glowAmt = 0;
      if (head > U) {
        const hold = j === k && w.phase === "hold" ? w.s : j < k || (j === k && w.phase !== "cut") ? 1 : 0;
        open = 0.32 * smooth(past) + 0.42 * outQ(hold) + (past > 0 ? Math.sin(time * 0.7 + j) * 0.025 : 0);
        glowAmt = 2.2 * (1 - 0.65 * smooth(hold)) * smooth(past);
      }
      st.cut.set(open, glowAmt);
      st.spark.set(head > U ? clamp01((head - U) / du(PASS * 1.4)) : 0);
      st.piece.tick?.(time, st.find);
    });

    rocks.update(time);
    (dust.mat.uniforms.uTime as { value: number }).value = time;
    ground.time.value = time;

    // The camera.
    const sideOf = (i: number) => (i % 2 === 0 ? 1 : -1);
    if (k < 0) {
      cardPose(s.cam, s.look);
      chase(head, 1, s.cam2, s.look2);
      const m = inOut(clamp01((w.s - 0.3) / 0.7));
      s.cam.lerp(s.cam2, m);
      s.look.lerp(s.look2, m);
    } else if (k === N - 1) {
      chase(head, sideOf(k), s.cam, s.look);
      const C = STATIONS[k];
      s.cam2.copy(C).add(s.v.set(0, 0.4, RING_R * 3.4));
      s.look2.copy(C);
      if (w.phase === "travel" && k > 0) {
        holdPose(k - 1, 1, sideOf(k - 1), s.a, s.b);
        const m = inOut(clamp01(w.s / 0.35));
        s.cam.lerpVectors(s.a, s.cam, m);
        s.look.lerpVectors(s.b, s.look, m);
      }
      const m = w.phase === "travel" ? 0 : w.phase === "cut" ? inOut(clamp01(w.s / 0.6)) : 1;
      s.cam.lerp(s.cam2, m);
      s.look.lerp(s.look2, m);
      if (w.phase === "hold") s.cam.z -= w.s * 1.2;
    } else {
      chase(head, sideOf(k), s.cam, s.look);
      // Leaving the previous piece: swing out of its framing.
      if (w.phase === "travel" && k > 0) {
        holdPose(k - 1, 1, sideOf(k - 1), s.a, s.b);
        const m = inOut(clamp01(w.s / 0.38));
        s.cam.lerpVectors(s.a, s.cam, m);
        s.look.lerpVectors(s.b, s.look, m);
      }
      // Late in the approach, the eye goes to the piece.
      if (w.phase === "travel" && w.s > 0.55) s.look.lerp(s.v.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y), 0.55 * smooth((w.s - 0.55) / 0.45));
      if (w.phase !== "travel") {
        if (w.phase === "cut") s.look.lerp(s.v.copy(STATIONS[k]).addScaledVector(UP, FRAME[k].y), 0.55);
        holdPose(k, w.phase === "hold" ? w.s : 0, sideOf(k), s.cam2, s.look2);
        const m = w.phase === "cut" ? inOut(clamp01((w.s - 0.42) / 0.58)) : 1;
        s.cam.lerp(s.cam2, m);
        s.look.lerp(s.look2, m);
      }
    }
    // Handheld: the camera is never perfectly still.
    s.cam.x += Math.sin(time * 0.53) * 0.045 + Math.sin(time * 1.31) * 0.01;
    s.cam.y += Math.sin(time * 0.41 + 1.3) * 0.035;
    s.cam.z += Math.sin(time * 0.29) * 0.03;
    s.look.x += Math.sin(time * 0.37) * 0.05;
    s.look.y += Math.cos(time * 0.31) * 0.04;
    camera.position.copy(s.cam);
    camera.lookAt(s.look);

    // The card: floating, until the line is well under way.
    const cg = theCard.group;
    cg.visible = p < 0.25;
    cg.rotation.y = Math.sin(time * 0.4) * 0.12 - (k < 0 ? 0.25 * smooth(clamp01((w.s - 0.2) / 0.8)) : 0.25);
    cg.rotation.x = Math.sin(time * 0.33) * 0.05;
    cg.position.y = Math.sin(time * 0.7) * 0.05;

    // The grade: each stop's own, blended across the flight into it.
    const ga = k <= 0 ? OPENING_GRADE : STOPS[k - 1].grade;
    const gb = k < 0 ? OPENING_GRADE : STOPS[k].grade;
    const gt = k < 0 ? 0 : w.phase === "travel" ? smooth(clamp01((w.s - 0.12) / 0.7)) : 1;
    mixGrade(ga, gb, gt, s.g as unknown as Record<string, THREE.Color | THREE.Vector3>);
    (scene.background as THREE.Color).copy(s.g.fog);
    (scene.fog as THREE.FogExp2).color.copy(s.g.fog);
    (scene.fog as THREE.FogExp2).density = k < 0 ? 0.02 : 0.034;
    grade.shadows.copy(s.g.shadows);
    grade.highlights.copy(s.g.highlights);
    grade.saturation = 1.08;
    grade.contrast = 0.22;
    if (hemi.current) {
      hemi.current.color.copy(s.g.sky);
      hemi.current.groundColor.copy(s.g.ground);
    }
    if (key.current) {
      key.current.color.copy(s.g.key);
      key.current.position.copy(s.cam).add(s.v.set(-4, 6, 3));
      key.current.target.position.copy(s.look);
      key.current.target.updateMatrixWorld();
    }

    // Focus: the card, the head, or the piece.
    if (dof.current) {
      if (k < 0) s.focus.set(0, 0, 0).lerp(s.head, smooth(clamp01((w.s - 0.4) / 0.6)));
      else if (k === N - 1 && w.phase !== "travel") s.focus.copy(STATIONS[k]);
      else if (w.phase === "travel" && w.s < 0.6) s.focus.copy(s.head);
      else s.focus.copy(STATIONS[Math.max(0, k)]).addScaledVector(UP, FRAME[Math.min(k, 5)]?.y ?? 0);
      dof.current.target?.copy(s.focus);
    }

    // ── the overlays ──────────────────────────────────────────────────────
    const d = s.dom;
    const now = k < 0 ? 0 : k + 1;
    if (d.counter !== now && pj.counter) {
      d.counter = now;
      (pj.counter.firstElementChild as HTMLElement).textContent = String(now).padStart(2, "0");
    }
    if (d.toc !== now) {
      d.toc = now;
      pj.toc.forEach((el, i) => el?.classList.toggle("is-now", i === now - 1));
    }
    const prog = Math.round(p * 1000);
    if (d.prog !== prog && pj.progress) {
      d.prog = prog;
      pj.progress.style.transform = `scaleY(${p.toFixed(3)})`;
    }
    // Statement: the opening's line, then each stop's, nothing in between.
    let st = -2;
    if (k < 0 || (k === 0 && w.phase === "travel" && w.s < 0.5)) st = -1;
    else {
      let best = -1;
      let bo = 0;
      for (let j = 0; j < N; j++) {
        const o = shown(j, p);
        if (o > bo) {
          bo = o;
          best = j;
        }
      }
      if (bo > 0.4) st = best;
    }
    if (st !== pj.statement) {
      pj.statement = st;
      pj.onStatement?.(st);
    }
    // Panels, and their pages.
    for (let j = 0; j < N; j++) {
      const el = pj.panels[j];
      if (!el) continue;
      const o = shown(j, p);
      const q = Math.round(o * 100);
      if (d.panel[j] !== q) {
        d.panel[j] = q;
        el.style.opacity = String(o);
        el.style.visibility = o > 0.01 ? "visible" : "hidden";
        el.style.transform = `translateY(${((1 - o) * 14).toFixed(1)}px)`;
      }
      const n = pj.pages[j] || 1;
      const pg = Math.min(n - 1, Math.floor(holdT(j, p) * n));
      if (d.page[j] !== pg * 100 + n) {
        d.page[j] = pg * 100 + n;
        pj.pageEls[j].forEach((pe, i) => {
          if (!pe) return;
          const on = i === pg;
          pe.style.opacity = on ? "1" : "0";
          pe.style.visibility = on ? "visible" : "hidden";
          pe.style.transform = on ? "none" : `translateY(${i < pg ? -10 : 10}px)`;
        });
        const num = pj.pageNums[j];
        if (num) num.textContent = n > 1 ? `${pg + 1} / ${n}` : "";
      }
    }
    // Labels pinned to the pieces.
    const perStop = new Map<number, number>();
    LABELS.forEach((lab, li) => {
      const el = pj.labels[li];
      if (!el) return;
      const idx = perStop.get(lab.stop) ?? 0;
      perStop.set(lab.stop, idx + 1);
      const anchor = lab.stop < 6 ? stage[lab.stop].anchors[idx] : s.v.copy(STATIONS[6]).addScaledVector(UP, RING_R);
      let o = shown(lab.stop, p);
      let out = "";
      if (anchor && o > 0.02) {
        s.a.copy(anchor).project(camera);
        if (s.a.z < 1 && Math.abs(s.a.x) < 0.96 && Math.abs(s.a.y) < 0.92) {
          const x = (s.a.x * 0.5 + 0.5) * size.width;
          const y = (-s.a.y * 0.5 + 0.5) * size.height;
          out = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
        } else o = 0;
      } else o = 0;
      const key2 = `${out}|${Math.round(o * 50)}`;
      if (d.label[li] !== key2) {
        d.label[li] = key2;
        el.style.opacity = String(o);
        if (out) el.style.transform = out;
      }
    });
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={["#3b3550", "#0b0a0c", 0.55]} />
      <directionalLight ref={key} intensity={1.5} position={[-4, 6, 6]} />
      <pointLight ref={headLight} color={LINE} intensity={7} distance={7} decay={1.6} />
      <sprite ref={headSprite}>
        <spriteMaterial map={glow} color={new THREE.Color(1.8, 0.4, 0.3)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <primitive object={line.group} />
      {rocks.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <primitive object={dust.points} />
      <primitive object={ground.group} />
      <primitive object={horizon.mesh} />
      <primitive object={theCard.group} />
      {stage.map((st, i) => (
        <primitive key={i} object={st.cut.root} />
      ))}
      <EffectComposer multisampling={isLite ? 0 : 4} enableNormalPass={false}>
        <Bloom mipmapBlur luminanceThreshold={0.62} luminanceSmoothing={0.25} intensity={1.35} radius={0.82} />
        {isLite ? null : <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={2.6} focalLength={0.05} bokehScale={5.5} />}
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <primitive object={grade} dispose={null} />
        <ChromaticAberration radialModulation modulationOffset={0.3} offset={new THREE.Vector2(0.0011, 0.0006)} />
        <Vignette offset={0.22} darkness={0.62} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.2} />
      </EffectComposer>
    </>
  );
}

/** The slow clock: keeps the world alive when the scroll is still. */
function Idle({ isLite }: { isLite: boolean }) {
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    let raf = 0;
    let n = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      // Phones: thirty frames a second is plenty for a breathing world.
      if (isLite && n++ % 2) return;
      invalidate();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [invalidate, isLite]);
  return null;
}

export default function PScene() {
  const isLite = useMemo(lite, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={isLite ? [1, 1.25] : [1, 1.6]}
      camera={{ fov: 38, near: 0.05, far: 160, position: [0, 0, 6] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
    >
      <Director isLite={isLite} />
      <Idle isLite={isLite} />
    </Canvas>
  );
}
