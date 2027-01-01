# What the ground is made of

Owner's rule (December 31, 2026): the base level of the whole map must look like the aerial views: broken lots that fade into grass, worn corners, dry and green fields, woods, roads. Not flat grass beside a straight edge.

| Step | Where |
|---|---|
| Read public-domain USDA NAIP photographs (red, green, blue, infrared) at 1 m | `tools/ground/naip_ground.py`, run by the action "Read the ground from the air" (`ground.yml`) |
| Result: one small grey picture per 256 m square | branch `ground-cover`, pinned by commit in `cloud/ground-release.json` |
| Copy the published squares next to the map | `tools/ground_pack.mjs`, called by `tools/cloud.mjs build` |
| Paint lawn, mapped lots and streets from it | `groundcover3d.js` |

Each picture holds three things: how far the ground is paved or bare (1 m), how light it is and how warm (2 m). Infrared tells plants from pavement. Light and warmth are measured against the roads of the same photograph.

- Roofs, tree crowns and deep shadows hide the ground. There the value comes from the nearest ground that can be seen, so it is an estimate.
- The shape of the crumbling edge, the grit and the thin worn grass are generated. One metre cannot show single cracks or potholes, and none are drawn from it (see STREET_RELIEF.md for those).
- Mapped sidewalks, curbs, road edges and lane paint stay as they are. A mapped lot turns to weeds only where the photograph clearly shows plants in it.
- Ground colour follows the season and weather of the game; snow covers it.
- The state's own aerials (orthos.its.ny.gov) are only looked at, never stored or shipped.

To refresh: run the action (empty box = whole map), then put the new commit of `ground-cover` into `cloud/ground-release.json`. A push to `ground-cover-run` reads only a small test area into `ground-cover-test`.
Test pictures: `ground-lyell-air`, `ground-lyell-walk`, `ground-clinton-air`, `ground-clinton-walk`, `ground-hudson-air` in `qa/views.json`.

Whole map read January 1, 2027: 9,441 squares, 63 MB, none missing (branch `ground-cover`, run time about 2.5 hours).

- Ground hidden under crowns is filled in smoothly, real edges jump within a metre or two. The shader counts a smooth in-between value as paved only when nearly everything round it is. Since January 1, 2027 (second read): ground in shade or under a crown counts as grass within 21 m of a house-sized building and under crowns in general, and as paved on a mapped lot, unless plain sight says otherwise. Checked against the State aerial in Fairport.
- Bare ground on farmland (crop map, or warm color) is brown soil, not asphalt.
