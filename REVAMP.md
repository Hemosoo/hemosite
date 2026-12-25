# Cinematic Realism

Seven real places, one film. You are walked through a campus gate at dusk, an
operations floor, a workshop, a stage before the house opens, a school gym late
in the day, a back room with one low lamp, and a roof across the river from a
city at night. Nothing floats, nothing glows unless it is a lamp, and the only
words are set on the picture itself.

![Penn](docs/stills/1-penn.webp)

## Run it

```sh
git switch revamp/cinematic-realism
npm install
npm run dev        # http://localhost:5173
npm run build && npm run preview
```

`?tier=0` to `?tier=3` pins the drawing quality. Every stop has its own address:
`#penn`, `#amazon-2026`, `#amazon-2025`, `#amazon-2024`, `#projects`,
`#pennsori`, `#dunking`, `#poker`, `#contact`.

## The places

| | What it is | What you can do |
| --- | --- | --- |
| Penn | A brick and limestone quadrangle gate after rain, lamps lit | Point at a dark window and somebody comes home |
| Amazon 2026 | A field of patch cords; each one is a route | Point at the field to send a call along it |
| Amazon 2025 | The operations room; each line on the wall is one call | Calls that break up are picked out as they happen |
| Amazon 2024 | A compute node, and titles being drafted, scored and one kept | Shown as bars: the real titles aren't in the content |
| Projects | This site as an exhibit: the Penn scene's own geometry at 1:22 under a scanner | Move the scanner; press for the next stage; press a lightbox to go there |
| PennSori | The walk from the fly rail to the microphone | The follow spot tracks your pointer; press for house lights |
| Dunking | A gym after the one in the photo | Press to shoot |
| Poker | A panelled room, one lamp | Your cards lift as you come near; press to toss a chip; sit down and play |
| Contact | Two chairs on a roof | Press and the paper aeroplane goes |

## What is technically interesting

- **Light is path traced.** Each place is modelled by a Python script in Blender
  and its bounced light baked in Cycles, stored as HDR lightmaps.
- **A surface shader that puts back what lightmaps lose.** Fine relief is
  relit from the light's direction, reflections come from a probe rendered
  inside the same room and corrected for its walls, and dark corners don't shine.
- **Live mirrors.** Wet paving and polished hardwood reflect the actual scene,
  blurred by their own roughness.
- **Rooms behind the windows.** Every pane at Penn is a small shader that draws
  the far wall, ceiling and shelves at their true depth.
- **A simulated ball, ring and net.** 240 steps a second; twelve loops of cord
  in a diamond mesh. No two shots are the same.
- **The game is dealt on the modelled table.** When you sit down the bake's own
  shadows of the previous hand are removed in the shader, so the cloth is bare.
- **A lens rather than effects.** Linear HDR, gathered depth of field, slight
  halation, AgX tone curve, a grade per place, fine grain. No chromatic aberration.

## Performance

Measured on the production build:

| | |
| --- | --- |
| Download to the first picture | 9.5 MB |
| Download for the whole visit | 31.4 MB |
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
- Penn is an original gate in the manner of the campus quadrangles, not a survey
  of one building.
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

- **Geometry**: modelled for this site by the scripts in `art/`, except one sofa, `sofa_02`, from Poly Haven (CC0).
- **Textures** from [Poly Haven](https://polyhaven.com), CC0: `bark_brown_02`, `black_walnut_veneer_02`, `box_profile_metal_sheet`, `brown_leather`, `concrete_pavement`, `concrete_pavers_02`, `concrete_slab_wall_02`, `concrete_wall_008`, `dark_rock`, `dark_wooden_planks`, `dirty_carpet`, `forest_ground_04`, `granite_tile_03`, `gravel_concrete_02`, `grey_roof_tiles_02`, `herringbone_brick`, `herringbone_parquet`, `hessian_380`, `laminate_floor_02`, `metal_plate_02`, `oak_veneer_01`, `oak_wood_planks`, `painted_brick`, `painted_plaster_wall`, `plastered_wall_02`, `poly_wool_herringbone`, `red_brick_03`, `rosewood_veneer1`, `rough_linen`, `smooth_concrete_floor`, `terry_cloth`, `velour_velvet`, `wood_planks`.
- **Skies** from Poly Haven, CC0: `qwantani_dusk_2_puresky`, `qwantani_night_puresky`, `kloofendal_48d_partly_cloudy_puresky`.
- **Drawn for this site**: `ballm`, `block`, `blockn`, `cardm`, `chipm`, `micgrille`, `rack1`, `rack2`, `rack3`.
- **Type**: Libre Caslon Display, Libre Caslon Text, Libre Franklin, SIL Open Font License.
- **Photographs**: your own, already on the site.

## Rebuilding a scene

```sh
pip install bpy==4.5.18 numpy pillow     # Python 3.11
art/build.sh penn .1          # a quick draft; leave off .1 for the real thing (minutes to an hour)
```

The scripts fetch their textures from Poly Haven the first time.
