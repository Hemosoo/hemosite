/**
 * Four sung notes, synthesised when asked for: a buzz like vocal folds, three
 * resonances like an open "ah", a little unsteadiness in each voice. Nothing
 * sounds until the visitor presses.
 */
let ctx: AudioContext | null = null;
let last = 0;
export function sing(ratio: number[]) {
  ctx ??= new AudioContext();
  void ctx.resume();
  const now = ctx.currentTime + 0.03;
  if (now - last < 0.35) return;
  last = now;
  const out = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain();
  // the room: two seconds of concrete
  const n = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-5.2 * i) / n) * Math.min(1, i / 400);
  }
  room.buffer = ir;
  wet.gain.value = 0.35;
  out.gain.value = 0.11;
  out.connect(ctx.destination);
  out.connect(room).connect(wet).connect(ctx.destination);
  // keep the bass near a low F, whatever the ratios
  const root = 87.3 / ratio[0];
  const ac = ctx;
  ratio.forEach((r, i) => {
    const f = root * r, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain(), pan = ac.createStereoPanner(), t = now + i * 0.22;
    o.type = "sawtooth";
    o.frequency.value = f;
    v.frequency.value = 4.6 + i * 0.35;
    vg.gain.setValueAtTime(0, t);
    vg.gain.linearRampToValueAtTime(f * 0.006, t + 1.4);
    v.connect(vg).connect(o.frequency);
    pan.pan.value = [-0.15, 0.35, -0.4, 0.2][i];
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime([1, 0.75, 0.62, 0.55][i], t + 0.35);
    g.gain.setTargetAtTime(0, t + 2.6 - i * 0.12, 0.45);
    for (const [hz, q, k] of [[640 + i * 40, 7, 1], [1090 + i * 60, 9, 0.5], [2450 + i * 120, 11, 0.16]]) {
      const b = ac.createBiquadFilter(), bg = ac.createGain();
      b.type = "bandpass";
      b.frequency.value = hz;
      b.Q.value = q;
      bg.gain.value = k;
      o.connect(b).connect(bg).connect(g);
    }
    const low = ac.createBiquadFilter(), lg = ac.createGain();
    low.type = "lowpass";
    low.frequency.value = f * 2.2;
    lg.gain.value = 0.35;
    o.connect(low).connect(lg).connect(g);
    g.connect(pan).connect(out);
    o.start(t);
    v.start(t);
    o.stop(t + 6);
    v.stop(t + 6);
  });
}
