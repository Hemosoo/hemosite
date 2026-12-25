# Interactive Design Museum

One concrete building with seven rooms and a machine in each. Everything is
daylight, stone, brass, steel, glass and walnut, and everything moves for a
mechanical reason. The way round is the building's own floor plan.

![The title: the name is a shadow, cast by the sun](docs/stills/0-title.webp)

## Run it

```sh
git switch revamp/interactive-gallery
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`.

## The rooms

| | The machine | What you can do |
| --- | --- | --- |
| Penn | A campus gate in about eighty stones, hung in the air and lowered together in the order a mason would | Stones near the pointer slide out like drawers |
| Amazon 2026 | A router: every ball is a write; the wheel gauges it, good ones go to their lane, bad ones are turned back | Watch one through |
| Amazon 2025 | 2,520 enamelled leaves on thirty wires; where a connection breaks up they flutter and show amber | The reader travels to the fault and marks it |
| Amazon 2024 | Nine drums that turn past their choices and lock into a finished title | The lines are blank: the real titles aren't in the content |
| Projects | One frame of this site on six sheets of glass: wires, colour, bounced light, sun, contact, picture | Pull the stack open; press to turn every sheet to another room |
| PennSori | Four rings of hanging rods, one to a voice, swinging in the ratios of a chord, over a plate of sand | Lean in and a voice drifts off pitch; press and the chord sounds |
| Dunking | Seven steel rings on telescoping rods, along the path of the next shot | Point higher or lower and the arc changes |
| Poker | A walnut bud that opens into nine felted petals and builds its own rail | Sit down and play on it |
| Contact | Fourteen painted blocks that line up into an address from one spot | Lean and it comes apart; press the address to write |

## What is technically interesting

- **The name is a shadow.** On the title nothing spells it but the sun: it is cast
  on the floor by the real shadow map.
- **The email is an anamorphosis.** The paint is projected from the eye and stops
  at the first block it meets, so it only reads from the brass ring in the floor.
- **Live sun over baked bounce.** The sun and its shadows are real-time; only the
  light it bounces is baked, so moving stones throw true shadows.
- **The figures are physics.** The rods and the sand share the same whole-number
  ratios; the shot through seven rings is solved, then simulated.
- **The voices are synthesised** in the browser on a press. Nothing sounds before.
- **The floor plan is the model.** It is drawn from the rooms' real sizes and the
  mark on it is the camera.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 3.0 MB |
| Download for the whole visit | 12.9 MB |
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

![0-title](docs/stills/0-title.webp)
![1-penn](docs/stills/1-penn.webp)
![2-amazon-2024](docs/stills/2-amazon-2024.webp)
![2-amazon-2025](docs/stills/2-amazon-2025.webp)
![2-amazon-2026](docs/stills/2-amazon-2026.webp)
![3-projects](docs/stills/3-projects.webp)
![4-pennsori](docs/stills/4-pennsori.webp)
![5-dunking](docs/stills/5-dunking.webp)
![6-poker](docs/stills/6-poker.webp)
![7-contact](docs/stills/7-contact.webp)

### Phone

<img src="docs/stills/phone-0-title.webp" width="220" alt="phone-0-title"> <img src="docs/stills/phone-1-penn.webp" width="220" alt="phone-1-penn"> <img src="docs/stills/phone-2-amazon.webp" width="220" alt="phone-2-amazon"> <img src="docs/stills/phone-3-projects.webp" width="220" alt="phone-3-projects"> <img src="docs/stills/phone-4-pennsori.webp" width="220" alt="phone-4-pennsori"> <img src="docs/stills/phone-5-dunking.webp" width="220" alt="phone-5-dunking"> <img src="docs/stills/phone-6-poker.webp" width="220" alt="phone-6-poker"> <img src="docs/stills/phone-7-contact.webp" width="220" alt="phone-7-contact">

## Assets and licences

All of these allow public use on a portfolio.

- **Geometry**: modelled for this site by the scripts in `art/`.
- **Textures** from [Poly Haven](https://polyhaven.com), CC0: `black_walnut_veneer_02`, `brown_leather`, `concrete_slab_wall_02`, `dark_rock`, `laminate_floor_02`, `oak_veneer_01`, `painted_plaster_wall`, `plastered_wall_02`, `smooth_concrete_floor`, `velour_velvet`.
- **Drawn for this site**: `alub`, `ballm`, `brassb`, `cardm`, `chipm`.
- **Type**: Familjen Grotesk, SIL Open Font License.
- **Photographs**: your own, already on the site.

## Rebuilding a scene

```sh
pip install bpy==4.5.18 numpy pillow     # Python 3.11
art/build.sh gate .1          # a quick draft; leave off .1 for the real thing (minutes to an hour)
```

The scripts fetch their textures from Poly Haven the first time.
