"""The drawing pasted on the block: public/me.jpg cut down to a woodblock print's few flat inks.
   python portrait.py in.jpg out.webp   (needs opencv, numpy)"""
import sys, cv2, numpy as np
src, out = sys.argv[1:3]; im = cv2.imread(src); x0, x1, y0, y1 = 196, 442, 100, 600; a = im[y0:y1, x0:x1]
S = 4; b = cv2.resize(a, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
# the figure, out of the dark
m = np.full(a.shape[:2], cv2.GC_PR_BGD, np.uint8); h, w = m.shape; m[:, :6] = m[:, -6:] = cv2.GC_BGD; m[:30] = cv2.GC_BGD
lum = a.astype(np.float32).max(2); m[lum > 46] = cv2.GC_PR_FGD; cv2.ellipse(m, (307 - x0, 172 - y0), (30, 26), 0, 0, 360, cv2.GC_PR_FGD, -1); cv2.ellipse(m, (308 - x0, 168 - y0), (24, 20), 0, 0, 360, cv2.GC_FGD, -1)
arm = np.array([(229, 276), (254, 274), (266, 326), (262, 372), (238, 368), (219, 350), (214, 322)]) - (x0, y0); cv2.fillPoly(m, [arm], cv2.GC_FGD)
cv2.grabCut(a, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
fg = np.isin(m, (1, 3)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(fg); fg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.float32)
fg = cv2.GaussianBlur(cv2.resize(fg, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_LINEAR), (0, 0), 3.2) > .5
f = b.copy()
for _ in range(6): f = cv2.bilateralFilter(f, 11, 34, 9)
c = f.astype(np.float32) / 255; B, G, R = c[..., 0], c[..., 1], c[..., 2]; L = .3 * R + .59 * G + .11 * B
ink = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
sumi, ai, paper, skin, skin2, pine, moss, dark, umber, ochre = map(ink, ('#17161a', '#22375a', '#efe2c4', '#e9c79a', '#c98d5c', '#1f4f3a', '#4d8a55', '#123326', '#7a4a2a', '#b57d48'))
o = np.zeros_like(c); green = (G > R * 1.25) & (G > B * 1.05); brown = (R > B * 1.25) & ~green; yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]]; legs = yy > (478 - y0) * S; head = (yy < (252 - y0) * S)
hand = brown & ~legs
o[:] = sumi; sleeve = cv2.resize(cv2.fillPoly(np.zeros(a.shape[:2], np.uint8), [arm], 1), (b.shape[1], b.shape[0])) > 0; green |= sleeve & ~brown & (L < .3)
o[green] = dark; o[green & (L > .10)] = pine; o[green & (L > .27)] = moss
o[brown & legs] = umber; o[brown & legs & (L > .33)] = ochre; o[brown & legs & (L < .14)] = sumi
o[hand & (L > .16)] = skin2; o[hand & (L > .40)] = skin; o[hand & (L > .62)] = paper
o[(~green) & (~brown) & (L > .4)] = paper
# the ground: one flat indigo, wiped darker to the top, with a spot of pale light behind him
g = np.zeros_like(c); g[:] = ai; k = np.clip(1 - yy / (h * S * .5), 0, 1)[..., None]; g = g * (1 - .45 * k); moon = np.hypot(xx - (322 - x0) * S, yy - (205 - y0) * S) < 88 * S * .98; g[moon] = ink('#dcb768')
o = np.where(fg[..., None], o, g)
# the key block: outlines of the flat shapes and of the figure, thick and thin
q = cv2.medianBlur(np.clip(o, 0, 255).astype(np.uint8), 9); e = np.zeros(c.shape[:2], np.float32)
for ch in range(3): e = np.maximum(e, cv2.morphologyEx(q[..., ch], cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).astype(np.float32))
rim = cv2.morphologyEx(fg.astype(np.uint8), cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0
fine = cv2.adaptiveThreshold(cv2.GaussianBlur((L * 255).astype(np.uint8), (0, 0), 2.2), 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 41, 5) > 0
r = q.astype(np.float32); r[fine & fg & ~(L < .1)] = sumi; r[rim] = sumi
# grain of the block in the flats
rng = np.random.default_rng(3); gr = cv2.GaussianBlur(rng.random((r.shape[0] // 2, 40)).astype(np.float32), (0, 0), sigmaX=6, sigmaY=.8); gr = cv2.resize(gr, (r.shape[1], r.shape[0])); gr = (gr - gr.mean()) / gr.std(); r *= (1 + .045 * gr)[..., None]
r = cv2.GaussianBlur(r, (0, 0), .8); cv2.imwrite(out, np.clip(r, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(r.shape, fg.mean())
