# Reference photos supplied by the owner (December 8, 2026)

The owner sent 16 photos of downtown Rochester to guide graphics and detail. They are stored **locally only** in
`data/reference_photos/2026-12-08/` (gitignored, never committed, exported or shipped). Several are watermarked
stock or web captures (Getty Images, Alamy, a Google street view card, a Wikimedia Commons page card), so their
pixels must never go into the game, textures or builds. They are **visual references only**: shapes and colours
in game are hand-made estimates from looking at them, not reconstructions.

| File | What it shows | Used for |
|---|---|---|
| `186c2cc3-image.jpg` | Skyline at sunset: Xerox Tower (dark, pink-red lit crown), The Metropolitan (ribbed, lit teal), Legacy Tower / former Bausch & Lomb Place (glass pyramid lit pink), Five Star Bank Plaza | Xerox `crown_lights`, Metropolitan teal ribs, Legacy `pyramid` |
| `2c7aef41-image.jpg` | High Falls at night with full moon and the lit skyline behind | Mood reference for night/dusk; falls already modelled (docs/WATER_AND_BRIDGES.md) |
| `46a96c8a-image.jpg` | Times Square Building (Wings of Progress) next to the Liberty Pole | `deco_limestone` look, `wings` crown |
| `5b77cdc1-image.jpg` | E Broad St looking west, Blue Cross Arena left, Wings of Progress in the distance (Dec 2024 street view card) | Arena (not yet modelled), street proportions |
| `5bdb8c7d-image.jpg` | Aerial over the river: First Federal Plaza (round top), Broad St aqueduct, brick blocks | `drum` crown, `bronze_glass` look |
| `6046497b-image.jpg` | Main St / Exchange: Times Square Building and its twin-wing crown from street level | `wings` crown shape |
| `681a4830-image.jpg` | Main Street looking east (Wikimedia Commons page card) | Street wall and brick tones on Main St |
| `93e1ad56-image.jpg` | Midtown skyline: Legacy Tower (glass pyramid top), The Metropolitan (white ribs flaring at the top), Five Star Bank Plaza | `legacy_granite` + `pyramid`; `white_ribs` + `flare` on The Metropolitan |
| `9ca95e95-image.jpg` | Main Street Armory, a brick castle with crenellated towers | `armory_brick` look, `battlements` crown |
| `a16e08c2-image.jpg` | Aerial skyline at dusk with the Douglass-Anthony bridge | Dusk colour/haze reference |
| `a37c5cfb-image.png` | Aerial at dusk of a red-brick block with green-lit roof trim and East Ave | Idea: lit roof trim (not yet done) |
| `be7a3970-image.jpg` | Victorian brick streetscape with gables and bay windows | Brick facade tone reference |
| `cd3a262e-image.jpg` | Broad St aqueduct bridge with the Times Square Building behind (Alamy watermark) | Aqueduct arches, wings silhouette |
| `d9273ce4-image.jpg` | "Welcome Rochester Center City" arch over a street (Getty watermark) | Idea: gateway arch (location not confirmed, not yet done) |
| `e35eb5f7-image.jpg` | First Federal Plaza: dark bronze tower with a round drum top beside the river | `drum` crown, `bronze_glass` look |
| `ecef061c-image.jpg` | River view: aqueduct, Times Square Building, First Federal Plaza, Hyatt | Relative heights and placement check |

## What was made from them

`landmarks3d.js` builds rooftop crowns placed by `placeCrowns()` in `play3d.js` (largest roof tier within 6 m of
the highest one, not on Low quality); looks are in `reference_looks.js` (`BUILDINGS`, `CROWNS`). See
docs/REFERENCE_LOOKS.md, *Landmark crowns*. All sizes are estimated by eye.

## Not done yet (ideas from these photos)

- Five Star Bank Plaza white grid and lit sign (sign must use a parody name).
- Blue Cross Arena facade (use a parody name for any signage).
- The "Welcome Rochester Center City" arch (find its real location before placing).
- Green-lit roof trim seen in `a37c5cfb`.

**Correction (December 8, 2026):** Legacy Tower *is* the former Bausch & Lomb Place (the stepped tower with the glass
pyramid). The white ribbed tower that is lit teal at night is The Metropolitan (former Chase Tower). The first pass put the
ribs on Legacy Tower by mistake; they are now on `osm-way-108280728`.

## Drone videos (December 13, 2026)

The owner added three aerial videos to the project folder (`Rochester Drone Tour.mp4`, `Kodak Building Drone Vid.mp4`,
`Downtown Roc at Night Drone Vid.mp4`; kept local, `*.mp4` is excluded from git). They are third-party footage with
channel watermarks. **Update, same day:** the owner obtained the creator's explicit permission to use the videos. The
scope recorded so far: local photo tiles cut from them may be used in the game. Until the terms are written down here
(who granted it, and whether redistribution in public builds or commercial use is included), keep everything cut from
them local: tiles are built under `ROOT/facades/tiles/` by `tools/roc_video_facades.py` (videos registered under
`videos` in `tools/video_facades.json`, which holds only timestamps and pixel corners), never committed or exported.
Crops must avoid the channel watermark and real company signs/logos. Frames pulled for study live in
`data/world/drone-reference/` and `ROOT/video-reference/frames/` (local). Orthofacade still cannot use them: it needs
posed 360° panoramas, and these re-encodes have no GPS or camera poses.

Photo tiles from the drone videos:

| Tile | Video, time | What it covers |
|---|---|---|
| `fivestar_grid` | Drone tour, 4:52.5 | Five Star Bank Plaza upper storeys below the sign: 8 bays x 4 storeys (bay ~1.4 m, storey 3.7 m estimated), brightened x1.35 because the face is in shade in the footage. Used by the `fivestar_grid` look; the painting stays as fallback. |

| Building | What the footage showed | Change |
|---|---|---|
| Five Star Bank Plaza (`osm-way-108282592`) | White spandrel bands and mullions over near-black glass, dark glazed top storey, antenna mast | New `fivestar_grid` look (was pale mint glass, a guess); sign not reproduced |
| Legacy Tower (`osm-way-108356306`) | Rose-grey granite (sunlit median about `#b39f9e`), dark punched windows | `legacy_granite` recoloured (was tan) |
| The Metropolitan (`osm-way-108280728`) | Ribs are speckled light-grey granite (about `#cdcbc7`), bronze-grey glass | `white_ribs` greyer and speckled |
| Blue Cross Arena (`osm-way-108282606`) | Dark green glass between vertical fins on Broad St; brick corner towers; pale curved roof | New `arena_glass` look (towers and roof bowl not modelled) |

Ideas not done yet: the arena's brick towers and roof bowl, rooftop HVAC and membrane detail seen from the air, night
façade lighting from the night video (which tower is lit which colour was not confirmed).
