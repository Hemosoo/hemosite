# Sword Gallery

The design museum of `revamp/interactive-gallery`, with a sword in it. The rule of
the place: **what the blade opens, it gilds.** Everything on show can be cut, by
the sequence or by you. The new faces are laid with gold leaf, the halves close
again, and a raised gold seam stays where they met.

![Every cut faces gold](docs/stills/1-penn-cut.webp)

## Run it

```sh
git switch revamp/sword-gallery
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`. The opening plays at the top of the
page and can be skipped with any key, scroll or press.

## The rooms

Drag anywhere to cut along your stroke.

| | What the sequence cuts | What stays from the museum |
| --- | --- | --- |
| Opening | A white wall with the name on it. The room is behind it | |
| Title | Nothing yet: the sword is the exhibit, hung on wires in its separate parts. Hold the pointer near one and it turns | The name is a shadow cast by the sun |
| Penn | The sword assembles itself, then takes the gate in one diagonal, told in three panels | The stones still slide out near the pointer |
| Amazon 2026 | Marbles, halved in flight as they leave the wheel | The router |
| Amazon 2025 | One line through 2,520 enamelled leaves | The reader still travels to the fault |
| Amazon 2024 | The nine drums, along their length | They still lock into a title |
| Projects | Six sheets of glass and the picture on them | The stack still pulls open |
| PennSori | Every hanging rod at once; the lower halves fall, stand, and rise again | A press still sounds the chord |
| Dunking | The rods, topped along the path of the shot | The rings still open for it |
| Poker | The table and the deck, level, chips and cards riding on the top half | Sit down and play. The table holds perfectly still while you do |
| Contact | Fourteen painted blocks in three strokes. They come back together on the click of the sword going home | The address reads from one spot |

Between rooms there is a wall, and the blade opens it.

## What is technically interesting

- **It is the real geometry.** A stroke becomes a plane, the plane divides the
  meshes on screen triangle by triangle, the holes are capped, and the faces get
  gold leaf. Any stroke, any angle, again and again.
- **The seam is a solid.** The outline of each cut is turned into a raised bead
  that catches the light, then sinks.
- **Panels.** On three strikes the frame splits into comic panels. Each is a
  different live camera on the same instant, composited with depth.
- **The katana is modelled from its parts:** blade with a hamon, collar, spacers,
  guard, ray skin, wrap, ornaments, peg, pommel, scabbard and cord. The title
  hangs them on wires and Penn puts them together in the right order.
- **The choreography is a function of time.** Nothing is keyframed or recorded: a
  strike can be slowed, held, or run backwards when you scroll up.
- **Live sun over baked bounce**, an anamorphic address, whole-number ratios in
  the hanging rods: all kept from the museum.

The sword, the rooms and the sequences are original to this site.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 3.7 MB |
| Download for the whole visit | 13.6 MB |
| Heaviest room | Amazon, 54k triangles in 40 draws, before moving parts |

The room you arrive at loads first; the rest follow in order of travel while you
look around, and stay loaded so going back is instant. Only the one on screen is
drawn. Everyone starts at full quality; a machine that measurably can't keep up is
stepped down, resolution first, for the rest of that session. Phones start with
smaller textures.

## Limits

- It was tested in Chromium with a software renderer at desktop and phone sizes.
  Real frame rates on a graphics card, and Safari and Firefox, still need a look.
- The painted address needs a moment to read. Copy address and the header's Email
  link do the same job plainly.
- With reduced motion, or without WebGL, the site is Quick view's plain page.

## Stills

![0-opening](docs/stills/0-opening.webp)
![0-title](docs/stills/0-title.webp)
![1-penn-cut](docs/stills/1-penn-cut.webp)
![1-penn](docs/stills/1-penn.webp)
![2-page](docs/stills/2-page.webp)
![2-amazon-2025](docs/stills/2-amazon-2025.webp)
![2-amazon-2024](docs/stills/2-amazon-2024.webp)
![4-pennsori-cut](docs/stills/4-pennsori-cut.webp)
![5-dunking-cut](docs/stills/5-dunking-cut.webp)
![6-poker-cut](docs/stills/6-poker-cut.webp)
![7-contact-cut](docs/stills/7-contact-cut.webp)
![7-contact](docs/stills/7-contact.webp)

On a phone:

<img src="docs/stills/phone-1-penn.webp" width="240" alt="phone-penn">
<img src="docs/stills/phone-4-pennsori.webp" width="240" alt="phone-pennsori">
