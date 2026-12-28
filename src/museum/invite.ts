/**
 * The strip of paper across an exhibit that says it can be cut. It comes out
 * for somebody who hasn't used the sword much, a little after they arrive, and
 * for anybody who has stopped doing anything. It's fixed to a point in the
 * room, so it stays on the exhibit as the view leans; the next stroke cuts it.
 */
import * as THREE from "three";
import { film } from "./script";

export interface Invite {
  /** Where it's stuck, in the room, and how it's hung, degrees. */
  at: THREE.Vector3;
  /** Somewhere else on a phone, where there's less room to be seen past it. */
  phone?: THREE.Vector3;
  tilt: number;
}
/** Strokes after which somebody knows; and how long to wait, ms: on arrival, after a stroke, and for one who knows. */
const KNOWS = 3, ARRIVED = 2600, AGAIN = 7000, IDLE = 15000;
const v = new THREE.Vector3();
let on = false, seen = 0, since = 0, roof = 0, size = "";
/** On a phone the words and the photograph lie over the lower part of the room: how far down is clear. */
const clear = (words: HTMLElement | null, w: number, h: number) =>
  w > 820 || !words ? h : Math.min(h, ...[...words.querySelectorAll("figure, h2, p")].filter((e) => !e.querySelector(".m-painted")).map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top));

export function invite(i: Invite | undefined, words: HTMLElement | null, cam: THREE.Camera, w: number, h: number) {
  const el = film.invite;
  if (!el) return;
  const now = performance.now(), knows = film.slashes >= KNOWS;
  if (film.slashes !== seen) {
    seen = film.slashes;
    if (on) el.dataset.is = "cut";
    on = false;
  }
  const from = knows ? Math.max(film.arrivedAt, film.touchedAt) + IDLE : Math.max(film.arrivedAt + ARRIVED, film.slashedAt + AGAIN);
  // for one who knows, it goes when they're back
  const want = !!i && !film.moving && !film.locked && (now > from || (on && now - since < 1200));
  if (want !== on) {
    on = want;
    if (on) since = now;
    el.dataset.is = on ? "on" : "off";
  }
  if (!i || (!on && el.dataset.is !== "cut")) return;
  if (size !== `${w} ${h} ${since}`) {
    size = `${w} ${h} ${since}`;
    roof = clear(words, w, h);
  }
  v.copy((w <= 820 && i.phone) || i.at).project(cam);
  const x = Math.max(130, Math.min(w - 130, (v.x * 0.5 + 0.5) * w)), y = Math.max(92, Math.min(roof - 44, (0.5 - v.y * 0.5) * h));
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${i.tilt}deg)`;
}
