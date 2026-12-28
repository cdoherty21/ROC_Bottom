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
| Main and Clinton corner row | `downtown.py`, `clinton_row()` | LeMay photos April 9, 2024 (looked at only); OSM outline; LiDAR 14.9 m front, 10.7 m behind. Vacant, so its windows stay dark at night (`dark`). Clinton Avenue past the corner building is estimated. No shop names |
| Alliance Building | `downtown.py`, `alliance()` | Same photo set; LiDAR tiers for the three wings and roof houses (57.5 m, 61.7 m). Courts, east side and back estimated |
| National Company Building | `downtown.py`, `national()` | Same photo set; LiDAR roof 24.9 m. Rear half of Stone Street, west side and back estimated. No hotel signs or flags |
| 155 East Main | `downtown.py`, `main155()` | Same photo set. No LiDAR height for this outline: height read from the photo |
| East Main, Stone to Clinton | `mainblock.py`, `mainblock()` | Same photo set. One model on three OSM outlines (`also` in `SITES`): the outlines do not follow the party walls. Widths from the photos scaled by the LiDAR height of the Kresge front; they add up to the mapped 68.2 m. Brownstone height read from the photo. No signs, banners or graffiti |
| One East Avenue | `mainblock.py`, `one_east()` | Same photo set; LiDAR 45.7 m slab, 54.6 m service tower, 8.4 m hall. Ground floor, west side and hall windows estimated |

To add one: write a module with a function that fills a `Scene`, add it to `SITES` in `gamepack.py` (OSM id, corner, angle, ground height, solid outline), run `python3 tools/photoreal/gamepack.py <name> quick`, look at it with `node tools/cloud.mjs shot`, then bake without `quick` and commit `photoreal/<name>/`. Views: `sibley-corner`, `granite-corner`, `granite-main`.
- **Far away:** each group in `meta.json` has `far`, the quads worth drawing at a distance. Beyond 130 m (55 m on Low) only those are drawn, about a third.
- **Shade:** the game's sky probe has no light bounced off sunlit pavement, so walls facing away from the sun get extra (`prBounce`). It fades at night.
- **Surfaces** load when the first building needs them. `common` (neutral clay, tinted per building), `painted` and `flaked` brick share one set of joints.
- Views: `clinton-corner`, `-front`, `-close`, `-night`, `alliance-corner`, `alliance-door`, `national-corner`, `-front`, `-street`, `main-night`.

The walk-around preview in `web/` still shows the first Sibley, before the LiDAR corrections.

## Trees and sidewalks (December 28, 2026)

- `tree3d.js`: four grown archetypes (trunk, limbs, branches, twigs, a leaf spray on every twig). `tickTrees` draws the nearest 36 trees (12 on Low) in detail, the rest as a light version. The leaf picture is painted in code. Species are unknown.
- **Heights:** the LiDAR gives crowns beside a tall wall the wall's height (24 m "trees" in front of Sibley). `settleHeights` gives those the height a street tree of their width has; trees in the open keep the measured height.
- `sidewalk.js`: concrete flags with tooled joints, square to the street grid, drawn in the shader so nothing repeats. Joint spacing, pour tone and the soil pits round trees are typical, not surveyed. No cracks, gum or stains are invented.
- Keep `#include <map_fragment>` in ground shaders: snow and puddles attach to it.
- Views: `street-trees`, `sidewalk-close`, `east-main-200`, `brownstone-close`, `one-east-main`, `one-east-avenue`.

## Next

1. Owner review of the `corner` view against the reference photo.
2. More buildings, one at a time. Good photo sets exist for Wilder, Powers, Talman, Crossroads and Duffy-Powers, west of the river.
3. The plain office block at Main and Clinton (Windstream / Democrat & Chronicle), the lamps on Low and the bright green bike lane now look weakest.
