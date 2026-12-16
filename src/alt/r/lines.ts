/**
 * Anime speed lines, drawn once to a canvas: thin wedges radiating from the
 * centre, starting at random distances so the middle stays clear. The scene
 * shows the image over the film during strikes, centred on whatever is about
 * to be cut, and turns it a little each frame so the lines flicker.
 *
 * Drawn as an overlay rather than in 3D so depth of field never blurs them.
 */
let url = "";

export function speedLinesURL() {
  if (url) return url;
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  if (!x) return "";
  let seed = 7;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const cx = S / 2;
  const R = S * 0.72;
  x.fillStyle = "#fff";
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const w = (0.0015 + r() * 0.006) * Math.PI;
    const r0 = S * (0.2 + r() * 0.24);
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    x.lineTo(cx + Math.cos(a - w) * R, cx + Math.sin(a - w) * R);
    x.lineTo(cx + Math.cos(a + w) * R, cx + Math.sin(a + w) * R);
    x.closePath();
    x.globalAlpha = 0.55 + r() * 0.45;
    x.fill();
  }
  url = c.toDataURL("image/png");
  return url;
}
