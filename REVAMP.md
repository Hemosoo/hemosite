# One Continuous World

A single architect's model, card, walnut, brass and paper, travelled in one
unbroken move. You walk in through a college gate in the morning, go underground
and come up in an engineering works, ride its paper out to a model maker's
studio, and find on the bench the very world you've been walking through. The
camera goes into it. From there it's a theatre whose back curtain opens on a gym,
a drop through the hoop into a card room, and a lift to the roof, where the whole
way you came is laid out below with a red thread running through it.

![Contact: everything travelled](docs/stills/7-contact.webp)

## Run it

```sh
git switch revamp/continuous-world
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`.

## The way through

| | Where you are | How you leave | What you can do |
| --- | --- | --- | --- |
| Penn | A campus in morning light | Down a stair by the walk, into a tunnel | Sweep the fallen leaves; the clock keeps your time |
| Amazon 2026 | The sorting floor: 5,200 cards, one for each routing configuration, let in only through a gauge | Up | Watch one get filed, or turned away |
| Amazon 2025 | The exchange: a lamp for every call in progress | Up | A lost call turns red and a flag goes up |
| Amazon 2024 | The press: titles in, pages out (blank: the real ones aren't in the content) | Along the belt with the pages | |
| Projects | The studio, and on its bench a model of this whole world | Into the model | Point at a building to name it, press to go there |
| PennSori | A theatre, from the seats | Down the aisle and through the back curtain | The spot follows you |
| Dunking | A gym, on the other side of that curtain | Up over the ring and down through it | Press to shoot |
| Poker | A card room under the hoop | A passage, then a lift | Sit down and play. If you made a shot, the ball is down here |
| Contact | The roof, at dusk | | Throw a paper aeroplane over the town; it stays where it lands |

## What is technically interesting

- **The world is inside itself.** The model on the bench is the world, at 1:24.
  Each frame the same scene is drawn at up to three sizes, and because eye, near
  and far planes scale together, all three share one depth buffer and meet
  without a seam. When you're close enough the model is simply renamed the world.
- **No cuts.** One route in one line of keys, smooth in velocity. Scroll walks it
  in both directions; let go and it carries you to the next stop.
- **One day.** A live sun moves with real shadows while two baked light sets are
  mixed under it: what the sky gives, and what each building's own lamps give.
- **Air.** Haze is scaled to the world you're in, so a bench-sized town still
  reads as a town.
- **Everything follows something.** Balls, lamps, belts, cards and the lift's
  counterweight run on their own logic; the shot is simulated and what goes
  through the ring goes through the floor.
- **The way round is a drawing.** The section at the bottom is computed from the
  camera's route, height against distance.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 27.2 MB |
| Download for the whole visit | 27.2 MB |
| The model | 636,000 triangles, drawn at up to three sizes at once |

It loads as one piece, so the first picture takes the longest of the three and
nothing loads after it. What the camera can't see isn't drawn. Everyone starts at
full quality; a machine that measurably can't keep up is stepped down, resolution
first, for the rest of that session. Phones start with smaller textures.

## Limits

- It was tested in Chromium with a software renderer at desktop and phone sizes.
  Real frame rates on a graphics card, and Safari and Firefox, still need a look.
- It's the heaviest of the three to draw, most of all at the bench, where three
  sizes of the world are on screen together.
- The buildings are a model maker's, not surveys: the campus is in the manner of
  Penn's, the works and tower are invented.
- Jumping between distant stops dips to dark and joins the last few seconds of
  the way in. The unbroken move is for people who scroll.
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
- **Textures** from [Poly Haven](https://polyhaven.com), CC0: `black_walnut_veneer_02`, `brown_leather`, `dark_rock`, `oak_veneer_01`, `oak_wood_planks`, `painted_concrete`, `painted_plaster_wall`, `terry_cloth`, `velour_velvet`.
- **Drawn for this site**: `ballm`, `micgrille`, `strata`.
- **Type**: Besley, SIL Open Font License.
- **Photographs**: your own, already on the site.

## Rebuilding a scene

```sh
pip install bpy==4.5.18 numpy pillow     # Python 3.11
art/build.sh world .1          # a quick draft; leave off .1 for the real thing (minutes to an hour)
```

The scripts fetch their textures from Poly Haven the first time.
