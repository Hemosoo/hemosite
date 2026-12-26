# The Sword Journey

The unbroken world of `revamp/continuous-world`, and someone to follow through
it. He comes out of a woodblock print of you, catches a sword, and cuts the way
open: the college gate, a tunnel shutter, a card that doesn't fit, a room full of
tangled lines, a theatre curtain, the rope of a lift. On the roof he looks out over
the town and finds himself standing at the bench it was built on. They draw
together, and the last cut takes the top off everywhere you've been.

![The leap onto the bench](docs/stills/3-leap.webp)

## Run it

```sh
git switch revamp/sword-journey
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`. The opening plays at the top of the
page and can be brought forward with any key, scroll or press.

## The way through

| | What stands in the way | What he does about it |
| --- | --- | --- |
| Opening | A block of wood with your portrait printed on it | It's cut open from the inside. He steps out, the sword comes down out of the air, and he puts it away |
| Title | The iron gate | One draw cut. The top falls, the rest swings open |
| Tunnel | A roller shutter | An X, and through the hole |
| Amazon 2026 | A punched card the size of a door, end over end | Split along its length. It didn't fit the gauge |
| Amazon 2025 | Seventeen tangled phone lines | One flat cut across the room, and every desk rings |
| Amazon 2024 | A sheet of newsprint coming off the press | Three cuts, and the pieces blow down the floor |
| Projects | The model of this whole world | He runs along the bench, leaps over the town, and strikes as he shrinks into it |
| PennSori | The back curtain | Cut at the knee: it drops, and there's a gym behind it |
| Dunking | Nothing | He leaves the sword alone and dunks |
| Poker | A deck thrown in the air | Every card halved. They stay on the floor while you play |
| Lift | The rope | He cuts it and rides the counterweight up |
| Contact | Himself | Two of him, one stroke, and the town is open like a doll's house with a red thread through every room |

## The sword is yours too

Drag anywhere. Something from that place is thrown at him, he turns to meet it, and
it divides along the line you drew: an offcut, a course reader, a parcel, a record,
a basketball, a chip. At Contact the stroke is for the town. It closes up, and he
cuts it again at your angle, at a different height each time.

On a phone, across is a cut and up or down is walking. Everything you could press
before still works.

## What is technically interesting

- **The whole town is cut live.** The last cut is a plane in every shader. What's
  below it, what's above it and the sawn faces are drawn in turn, and the top slides
  off by moving the eye it's drawn from. That's why it can be cut again anywhere.
- **Real slicing.** Everything else is divided triangle by triangle, the holes are
  capped, and the pieces are given mass, spin and somewhere to land.
- **The choreography is a function of time.** No recorded animation. Steps, swings
  and catches are worked out from where he is on the route, so a strike can be
  slowed, held, or run backwards when you scroll up.
- **Woodblock frames.** On impact the picture is recut as a print: first the key
  block, white on black, then flat inks with the grain in them, then back.
- **He's drawn at two sizes at once.** The man at the bench and the one on the roof
  are the same figure in the same frame, 24 times apart.
- **Live cloth.** The scarf and coat are simulated, and blow about in the wind of
  each place and of each strike.
- **Still one route.** No cuts in the camera from the first shot to the last, and the
  world is still inside itself.

The sword, figure, places and sequences are original to this site.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 28.6 MB |
| Download for the whole visit | 28.6 MB |
| The model | 636,000 triangles before him, drawn at up to three sizes at once |

It loads as one piece, so the first picture takes the longest of the three and
nothing loads after it. Everyone starts at full quality; a machine that measurably
can't keep up is stepped down, resolution first, for the rest of that session.
Phones start with smaller textures.

## Limits

- It was tested in Chromium with a software renderer at desktop and phone sizes.
  Real frame rates on a graphics card, and Safari and Firefox, still need a look.
- It's the heaviest of the three to draw, most of all at the bench and at Contact.
- A stroke was tested with a mouse. Touch strokes haven't been tried on a real phone.
- Jumping between distant stops dips to dark and joins the last few seconds of the
  way in. The unbroken move is for people who scroll.
- The buildings are a model maker's, not surveys: the campus is in the manner of
  Penn's, the works and tower are invented.
- With reduced motion, or without WebGL, the site is Quick view's plain page.

## Stills

![0-opening](docs/stills/0-opening.webp)
![0-gate-cut](docs/stills/0-gate-cut.webp)
![0-title](docs/stills/0-title.webp)
![1-penn](docs/stills/1-penn.webp)
![2-amazon-2026-cut](docs/stills/2-amazon-2026-cut.webp)
![2-amazon-2026](docs/stills/2-amazon-2026.webp)
![2-amazon-2025](docs/stills/2-amazon-2025.webp)
![2-amazon-2024](docs/stills/2-amazon-2024.webp)
![3-projects](docs/stills/3-projects.webp)
![3-leap](docs/stills/3-leap.webp)
![4-pennsori](docs/stills/4-pennsori.webp)
![5-dunking](docs/stills/5-dunking.webp)
![5-dunk](docs/stills/5-dunk.webp)
![6-poker-cut](docs/stills/6-poker-cut.webp)
![6-poker](docs/stills/6-poker.webp)
![6-lift-cut](docs/stills/6-lift-cut.webp)
![7-roof](docs/stills/7-roof.webp)
![7-town-cut](docs/stills/7-town-cut.webp)
![7-town-opening](docs/stills/7-town-opening.webp)
![7-contact](docs/stills/7-contact.webp)

### Phone

<img src="docs/stills/phone-0-title.webp" width="220" alt="phone-0-title"> <img src="docs/stills/phone-2-amazon.webp" width="220" alt="phone-2-amazon"> <img src="docs/stills/phone-5-dunking.webp" width="220" alt="phone-5-dunking"> <img src="docs/stills/phone-7-contact.webp" width="220" alt="phone-7-contact">

## Assets and licences

All of these allow public use on a portfolio.

- **Geometry**: modelled for this site by the scripts in `art/`, the sword and the swordsman included.
- **Textures** from [Poly Haven](https://polyhaven.com), CC0: `black_walnut_veneer_02`, `brown_leather`, `dark_rock`, `oak_veneer_01`, `oak_wood_planks`, `painted_concrete`, `painted_plaster_wall`, `terry_cloth`, `velour_velvet`.
- **Drawn for this site**: `ballm`, `micgrille`, `strata`.
- **Type**: Besley, SIL Open Font License.
- **Photographs**: your own, already on the site. The print in the opening is cut from `public/me.jpg` by `art/blade/portrait.py`.

## Rebuilding a scene

```sh
pip install bpy==4.5.18 numpy pillow     # Python 3.11
art/build.sh world .1          # a quick draft; leave off .1 for the real thing (minutes to an hour)
```

The scripts fetch their textures from Poly Haven the first time.
