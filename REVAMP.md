# Cinematic Swordsman

The seven real places of `revamp/cinematic-realism`, and somebody walking through
them with a sword. You never see him. He throws a shadow, he shows in wet paving
and polished wood, and what he cuts comes apart: a leaf, a wall of phone calls,
the lid off a workshop, a beam of light, and at the end the night itself.

![The quad, cut in half](docs/stills/1-penn-cut.webp)

## Run it

```sh
git switch revamp/cinematic-swordsman
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`. The opening plays at the top of the
page and can be skipped with any key, scroll or press.

## The sequence

| | What the sword does |
| --- | --- |
| Opening | Black. A guard, the mouth of a scabbard, a thumb taking up the slack. What gets cut is the black, with the name on it |
| Penn | One leaf in front of the lens, then the whole quad, sky included |
| Amazon 2026 | A run along the field of cords |
| Amazon 2025 | A cut thrown the length of the room into the wall of calls |
| Amazon 2024 | The lid taken off the building at the height of the bench |
| Projects | This site's own first scene, on the table, opened down the middle like a section drawing |
| PennSori | He cuts the spotlight. The beam stops in mid-air and goes back; in the dark, two strokes cross |
| Dunking | The ball goes up, and on the wall a shadow goes up after it |
| Poker | Seven cards in the air, and one line that goes through every one of them |
| Contact | The only time he is seen: a shape against the city. He cuts the night, there is a morning behind it, and he leaves the sword standing in the deck |

Between strikes the sword is yours. It hangs by the pointer, small, with a trail
from the end of the grip. Press and something is thrown up into the stroke, and
divides along the plane you cut it on.

## What is technically interesting

- **A whole place can be cut.** Every material gets a twin that keeps one side of a
  plane, each half is drawn through its own camera, and where the cut opens
  something solid the section is worked out per pixel: white hot, then hatched stone.
- **Real slicing.** Thrown things are divided triangle by triangle, the holes are
  capped, and the halves are given mass, spin and somewhere to land.
- **The choreography is a function of time.** Nothing is keyframed or recorded:
  a strike can be slowed, held, or run backwards when you scroll up.
- **The katana is modelled from its parts:** blade with a hamon, collar, spacers,
  guard, ray skin, wrap, ornaments, peg, pommel, scabbard and cord.
- **Frames of ink.** On impact the picture is redrawn in black and white from its
  own depth and colour for two or three frames, with speed lines from the strike.
- **Light is path traced, and stays on what's cut.** Each place is modelled by a
  Python script in Blender and baked in Cycles.
- **Live mirrors.** He exists only in the reflections and the shadow map.

The sword, figure, places and sequences are original to this site.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 10.4 MB |
| Download for the whole visit | 32.3 MB |
| Heaviest place | PennSori, 167k triangles in 24 draws, before moving parts |

The place you arrive at loads first; the rest follow in order of travel while you
look around, and stay loaded so going back is instant. Only the one on screen is
drawn. Everyone starts at full quality. A machine that measurably can't keep up is
stepped down, resolution first, for the rest of that session. Phones start with
smaller textures.

## Limits

- It was tested in Chromium with a software renderer at desktop and phone sizes.
  Real frame rates on a graphics card, and Safari and Firefox, still need a look.
- This is the heaviest of the three to download.
- A stroke was tested with a mouse and with emulated touch, not on a real phone.
- Penn is an original gate in the manner of the campus quadrangles, not a survey
  of one building.
- With reduced motion, or without WebGL, the site is Quick view's plain page.

## Stills

![0-opening](docs/stills/0-opening.webp)
![0-title](docs/stills/0-title.webp)
![1-penn-cut](docs/stills/1-penn-cut.webp)
![1-penn](docs/stills/1-penn.webp)
![2-amazon-2026](docs/stills/2-amazon-2026.webp)
![2-amazon-2025](docs/stills/2-amazon-2025.webp)
![2-amazon-2024](docs/stills/2-amazon-2024.webp)
![3-projects](docs/stills/3-projects.webp)
![4-pennsori](docs/stills/4-pennsori.webp)
![5-dunking](docs/stills/5-dunking.webp)
![6-poker](docs/stills/6-poker.webp)
![7-contact-cut](docs/stills/7-contact-cut.webp)
![7-contact](docs/stills/7-contact.webp)

On a phone:

<img src="docs/stills/phone-0-title.webp" width="240" alt="phone-0-title">
<img src="docs/stills/phone-1-penn.webp" width="240" alt="phone-1-penn">
<img src="docs/stills/phone-4-pennsori.webp" width="240" alt="phone-4-pennsori">
<img src="docs/stills/phone-7-contact.webp" width="240" alt="phone-7-contact">
