# City master plan

Street trees keep their full placement and collision records. Low filters nearby tree instances for the current camera only. Keep the full selection for shadow and reflection passes on Auto.

Keep traffic geometry in car_core.mjs at real-world scale for later export. The distant traffic mesh is for browser rendering only. Preserve the detailed body, wheel centres, vehicle type, permanent model key and catalog variant, display name and variant when exporting.

Keep interior geometry separate from exterior bakes and mount both in the same world. Sibley links two East Main doors to Clinton through a common ground floor. Its business core serves six floors in one scene. Keep the shared elevations aligned with the tower during any exterior revisions. All three entrances use the same collision layout on both graphics settings while Low uses simpler geometry. Track the evidence and door alignment in [interior progress](docs/INTERIOR_PROGRESS.md).

Owner goal (December 23, 2026): drive and walk anywhere in Rochester and know where you are without a map. Then all of Monroe County.

Light, haze and water shading: `docs/LIGHT_AND_AIR.md`.

## How a building gets its look

1. **Evidence first.** RealityScan model, landmark model or kit, hand-matched look, reviewed wall photo, mapped paint or material. Each of these wins over everything below.
2. **Family.** `city_families.json` holds 25 families and an ordered rule list. The first rule that matches decides, from map tags, name, size, height, age and position. Each rule has a confidence and a reason.
3. **Look and form.** The family picks a facade painting (`fam_*` and `auto_*` in `reference_looks.js`) or a 3D form (`city_forms.mjs`: church, parking garage, canopy, low shop, barn) and a street entrance. The building ID seeds every choice, so a building never changes between sessions.
4. **Neighbours.** Shops only on walls that face a street. No windows on a wall that touches another building.

A family is an estimate. Never call it a match. Religion decides whether a steeple may be drawn: only mapped Christian buildings, or a church tag without a religion.

| File | Does |
| --- | --- |
| `city_families.json` | Families and rules, shared by the game and the registry |
| `city_families.mjs`, `city_classify.py` | The same small evaluator in both languages. `tests/city_cases.json` keeps them equal |
| `city_forms.mjs` | Pure geometry for the 3D forms and entrances |
| `forms3d.js` | One merged mesh per chunk, on one shared material set |
| `city_registry.py` | Reads the snapshot, classifies, checks, writes `ROOT/city/registry.sqlite` |
| `city.html`, `city.js` | The City Development page at `/city` |
| `LANDMARK_REGISTRY.json`, `CITY_BUILD_QUEUE.json` | Landmarks, districts, open work |
| `tools/roc_proving_ground.mjs` | Synthetic test world: runs the real game code without the real map |
| `tools/roc_regress.js` | Fixed cameras: pictures, draw calls, triangles, comparisons, frame times |

## Registry checks

Red means a check failed: unbelievable height, outline crossing itself, overlap deeper than 1.5 m, duplicate outline, or a building standing on a street. Streets that stop within 3 m of another street without joining it are listed as gaps. Reviews and the redo queue live in `ROOT/city/reviews.sqlite` and survive rebuilds. Only the owner can turn a building green, and a failed check always wins over an approval.

Not checked yet: floating buildings and vehicles, underground objects, missing textures, collision shapes, memory growth over a long session.

## Order of work

Districts and phases are in `CITY_BUILD_QUEUE.json`, in the owner's order: downtown core, downtown surroundings, city neighborhoods, then the county. Inside a district: fix red buildings, then landmarks, then the buildings with street photos, then the rest.

## Rules

- A picture from the proving ground is not a picture of Rochester. Say so whenever one is shown.
- No percentage, frame rate or match may be reported without the run that produced it.
- Shared forms must stay cheap: no per-building materials for ordinary buildings.
- No paid services. Aerial images, Mapillary images and the registry stay on the owner's computer.
