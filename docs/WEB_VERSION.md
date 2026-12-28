# Browser version (`web/`)

Owner direction, December 27, 2026: stop building on the desktop. Work lives on GitHub and must open in any browser, phones included. Show screenshots and playthrough videos in chat.

`web/` is the photographic preview scene, published at `/sibley-square/`. The game itself is at the site root: see [CLOUD.md](CLOUD.md).
The site needs one switch by the owner, once: GitHub → Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`. On December 27, 2026 it was still off.
First scene: **Sibley Square**, East Main at Clinton.

## Why this one looks different

- **Geometry, not pictures of geometry.** Reveals, sashes, meeting rails, sills, dentils and corbels are modelled. No facade photo on a flat wall.
- **Traced light.** `bake.c` traces sky light and every sun bounce offline into a lightmap. The browser adds one sun with a sharp shadow map, drawn once.
- **Glass.** Panes reflect the real scene (four street walls captured at load) and show a ray-traced room behind.
- Cost at run time: about 26 draw calls. Resolution drops by itself when frames are slow.

## Files

| File | What it does |
| --- | --- |
| `tools/photoreal/scene.py` | The model. Numbers at the top of the Sibley section set storeys and bays |
| `tools/photoreal/textures.py` | Original brick, stone, sidewalk, copper, dial, flag |
| `tools/photoreal/sky.c` | Ray-marched cloudy sky |
| `tools/photoreal/bake.c` | Lightmap baker (gcc + OpenMP) |
| `tools/photoreal/pack.py` | Runs everything into `web/sibley/`. `quick` for a draft, `tex` and `sky` to redo those |
| `tools/photoreal/shot.mjs` | Screenshots: `node shot.mjs out.jpg 1400x900 corner street` |
| `tools/photoreal/film.mjs` | Films the tour |

A full build takes about 15 minutes on 2 cores. `web/car_core.js` is a copy of `car_core.mjs`; copy it again after changing cars.

## Measured, estimated, invented

- **Solved from the reference photo** (Warren LeMay, April 9, 2024, Wikimedia Commons, CC BY-SA 2.0; looked at, never copied into the build): camera position, storey height 3.55 m, ground floor 6.95 m, roof about 24.3 m, tower about 47.4 m, bay rhythm on Main Street.
- **Estimated by eye:** moulding profiles, clock tower detail, colours, the Clinton Avenue side, storefronts.
- **Invented:** every building across the streets, street trees, parked cars, street furniture positions, rooms behind the windows.
- Not verified on the owner's laptop. Frame rate in the cloud means nothing (software rendering).

## Known differences from the photograph (December 27, 2026)

- The real walls vary more: patched and paler brick, stains, uneven stone. Ours are too even at a distance.
- Real windows show signs, blinds at odd heights and lit rooms; ours repeat a few kinds.
- Storefronts, the entrance and the Clinton side are simplified. No street signs or people. No tenant signs on purpose.
- Clock tower scrolls and belfry screens are simpler than the real ones.

## Photographic buildings inside the game (December 28, 2026)

`photoreal3d.js` draws them; `tools/photoreal/gamepack.py` makes them. Same modelling code as the preview, but the bake is neutral (white sky, no sun, real neighbours around it), so the game's own sun, weather, haze and night light them. They replace every other look of that building, on Low too.

| Building | Model | Evidence |
| --- | --- | --- |
| Sibley Square | `scene.py`, `sibley()` | LeMay photo April 9, 2024; USGS LiDAR for the tall wing (starts 67.4 m from Clinton, 50.3 m high) and clock position. Rear walls estimated |
| Granite Building | `granite.py` | LeMay photos April 9, 2024 (Commons, CC BY-SA 2.0, looked at only); OSM outline; LiDAR roof 48.5 m. North and east walls estimated. No building name or tenant signs |

To add one: write a module with a function that fills a `Scene`, add it to `SITES` in `gamepack.py` (OSM id, corner, angle, ground height, solid outline), run `python3 tools/photoreal/gamepack.py <name> quick`, look at it with `node tools/cloud.mjs shot`, then bake without `quick` and commit `photoreal/<name>/`. Views: `sibley-corner`, `granite-corner`, `granite-main`.
The walk-around preview in `web/` still shows the first Sibley, before the LiDAR corrections.

## Next

1. Owner review of the `corner` view against the reference photo.
2. More buildings, one at a time. Good photo sets exist for the row across Main from Sibley, the National Company, Alliance, Wilder and Powers buildings.
3. Street trees and pavement now look weakest beside these buildings.
