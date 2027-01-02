# Gas stations and convenience stores

285 real places (158 gas stations, 127 convenience stores) across the playable map. Every one has a shop you can walk into, a clerk you can buy from or hold up, and, at gas stations, pumps that fill the car.

## Playing

| Where | Key | What |
|---|---|---|
| At a pump, in the car or on foot with the car beside it | G | Fill up. G again hangs up. You pay whole dollars for what went in. |
| At the counter | E | Coffee, sub, pop, first aid kit |
| In the shop, within 6.5 m of the clerk | G, the button on screen, or any shot or punch | Rob the place |

Gamepad: on foot the reload button works the pump and robs the place; in the car it is the fast travel button. On a phone, tap the prompt.

A hold-up: hands up, then the cash goes in the bag over 7 to 12 seconds ($90 to $480). The clerk sets off a silent alarm after 3 to 9 seconds and the police hear of it a few seconds later: two stars. Leaving early ends it with what you have. Unarmed, the alarm goes sooner. The drawer refills after 15 minutes, and until then that shop will not serve you or switch on its pumps. Nobody is hurt; the weapons stay foam, paint and snow.

On the minimap, `G` is a gas station and `S` a store. The old free refill remains only at mapped fuel stations that have no site here.

## Files

- `tools/stations/photos.py <folder>` makes the pictures in `cloud/stations/`. Row positions must match `ROWS` in `station3d.js`.
- `tools/stations/build.py` makes `cloud/stations.json` (about 45 s; needs the map, `photoreal/`, pyarrow, shapely, pyproj).
- `station_core.mjs`: layout, pumps, prices, hold-up, ledger. Pure, tested by `tests/test_stations.mjs`.
- `station3d.js`: shop, room, canopy, pumps, sign. One set of shared materials; a few meshes per site.
- `station_life.js`: clerk, counter, hold-up, pumps, prompts.
- `tools/stations/sweep.mjs` plays every site in the built game: `node tools/stations/sweep.mjs 0/3` (also `1/3`, `2/3`; more at once runs out of memory).

## Evidence

- **Real:** place, name, brand and address, from Overture Maps Places 2026-12-16.0 (CDLA-Permissive-2.0; sources Foursquare, Meta, Microsoft, AllThePlaces and others) and OpenStreetMap (ODbL). Each site keeps its source ids. Building outlines come from the map, and so do 86 canopies.
- **Dropped:** listings marked closed, charging points, wholesalers and weak listings. Wrong names are corrected in `NAMES`.
- **Estimates:** 74 canopies, pump counts, price signs, prices, which wall is the front, colours, rooms, goods and clerks. 90 sites use the nearest building to the listed position. 9 have no mapped building, so a small shop stands on clear ground.
- **Photographs (January 2, 2027).** Shelves, coolers, floor, ceiling and the front of the pumps are real photographs under CC BY 2.0, found through Open Images. `tools/stations/photos.py` crops, straightens and retouches them; `cloud/stations/credits.json` and the in-game Credits name each photographer. Adding a photo means adding its credit in both places (a test checks it). Originals are never committed.
- Outside walls (two bricks, split-face block, render) and the wooden counters are Poly Haven photographs (CC0). Which shop has which wall is the game's choice, not a fact about that shop.
- The photographs show other shops and another pump, **not the Rochester ones**. Small print on packets is softened, but some brand names can still be read. The pump's brand is painted out and its front takes the site's colours.
- **No street photos of the sites themselves were used.** Mapillary was not reachable, so fronts, canopies and signs are generic: real names in plain lettering and brand-like colours, never a logo. Next step: check them against Mapillary.
- Places past the edge of the story region are left out, because the game stops the player there.
- **Not placed:** Sunoco, 1110 Brooks Ave and 420 Ridge Rd. No building and no clear ground.

## How a shop replaces a building

`hostPlan` picks one of three ways:
- `shell`: a low building, or one with no measured height, becomes the shop.
- `upper`: a taller measured building keeps everything above 3.35 m and gets the shop at street level.
- `photo`: a hand-built building keeps its facade. A doorway is cut with clipping planes, and only the solid that holds the room is opened.

Supports are cut at each 256 m square. A lot that crosses into the next square carries its own ground heights (`gnd`). The door ramp starts from the game's own ground, not from the generator's. People inside a shop take its ceiling light through `room` in `surface.js`.
