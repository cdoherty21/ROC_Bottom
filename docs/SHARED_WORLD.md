# One world, two ways to play (shared world v0.9)

ROC Studio builds **one** Rochester world and plays it two ways:

| | Browser build | Unreal |
|---|---|---|
| What it is | Lightweight, stylized 3D for the Windows laptop | Higher-detail native level for the workstation (photorealism is the long-term goal) |
| Studio button | **Play Browser Build** (header and Overview) | **Build / Open in Unreal** (header and Overview) |
| Opens | `http://127.0.0.1:8765/play/latest` in a new tab | The newest generated level if it matches the current shared world, otherwise a new build |
| Shared data | the same footprints, heights, roads/sidewalks, prop positions, asset IDs, addresses and landmarks | same |
| Models/materials | painted looks + simple three.js recipes per asset ID | `assets[id].unreal.mesh` if you assign one, otherwise primitive stand-ins |

The renderers share the **world data**, not the renderer. Nothing about the map is maintained twice.

## Where the shared world comes from

```
ROC Engine snapshot (OSM roads, footprints, addresses)        data/world/<snapshot>   (local, never committed)
 + downtown detail (LiDAR heights, terrain, trees)            data/world/detail
 + LiDAR massing tiers                                         data/world/detail/massing.json
 + street surfaces, curbs and lamps                            world_streets / world_streetscape
 + the catalog (looks, corrections, props, landmarks)          shared_world/liberty_pole.json   (committed, hand-editable)
        │
        ▼  world_shared.resolve(area)  →  one document with a hash
        ├─ browser_build.build()        →  data/world/browser-builds/<id>/world.json   (for_browser: Unreal data stripped)
        └─ world_export / unreal_bridge →  <export>/ue5/shared_world.json              (for_unreal: browser data stripped)
                                           + tools/roc_shared_world.py places it in Unreal
```

`world_shared.resolve` snaps walking props off the carriageway onto the sidewalk, puts wall props on the
nearest footprint edge (12 cm proud, facing out), anchors landmarks on LiDAR tier pieces (the Sibley clock
tower sits on the tier-0 wing roof), gives every lamp and LiDAR tree a stable ID from its position
(`lamp.em688.n500`), and builds a search index of addresses ("250 East Main Street") and plain words.
The same inputs always give the same document and hash.

## Editing the world (one change, both outputs)

Edit `shared_world/liberty_pole.json` and save. Then:

* **Browser:** click **Play Browser Build**. `/play/latest` sees the shared-world hash changed and makes a
  new build (about a second) before opening it. Or click **Rebuild browser build** in Studio.
* **Unreal:** click **Build / Open in Unreal**. Studio sees the last level was built from an older hash and
  builds a new level. Every Unreal build goes to its own `/Game/ROCGenerated/Build_<id>` folder; earlier
  levels and your own project assets are never modified. **Retry Unreal import** also refreshes
  `shared_world.json`, because props and landmarks are placed by script rather than baked into the FBX.

What you can change in the catalog:

* `buildings[<osm id>]`: `address`, `name`, `look` (a key of `LOOKS` in `reference_looks.js`), `export_style`,
  `height_m` (a correction that overrides LiDAR in both renderers), `facade` notes and per-side `evidence`,
  `landmarks` (an asset placed at a position, optionally anchored on a LiDAR tier piece).
* `props`: `id` (stable, never reuse), `asset`, `x`/`y` in game metres (x east, y north), `heading` in radians,
  `snap` (`walk` sidewalk, `road` carriageway, `wall` on a building's wall, `exact`), optional `interact`
  (title, lines, `vote`, `cycle`, `on_step`).
* `trees`: species guesses attached to LiDAR trees (labelled "species guessed").
* `assets[<asset id>]`: `label`, search `words`, a `browser` recipe, and `unreal` (`mesh`: an Unreal static
  mesh path such as `/Game/MyAssets/SM_ClockTower`, or `null`; `parts`: primitive stand-ins in metres).

Heading convention: a prop reads along `(cos h, sin h)` and its front faces `(sin h, -cos h)`; Unreal yaw is
`-degrees(h)`. Validation runs on every build (`world_shared.validate`): unknown assets, duplicate IDs,
bad snap modes and wall props without a building fail the build, and the previous build stays playable.

### High-detail Unreal assets without slowing the browser

Set `assets[id].unreal.mesh` to your Unreal mesh. The browser never receives the `unreal` section
(`for_browser` strips it and the build refuses to publish if it leaks), so a heavy Unreal-only model has no
cost in the browser. The reverse is also true: browser recipes are stripped from the Unreal copy.

## Browser builds

`browser_build.py` writes versioned, data-only builds under `data/world/browser-builds/` (about 400 KB each,
limit 12 MB): `b0006-20261208-024044/world.json` + `build.json` (version `0.9.<n>`, date, snapshot, shared
hash, commit, counts). `latest.json` is replaced only after a build is complete and validated. A failed build
writes `failed.json`; Studio shows "Browser build 0.9.7 failed: … Build 0.9.6 (date) is still ready to play."
The newest 8 builds are kept. Studio and the in-game HUD both show the build label and date; the game warns
when a newer build exists or the world changed since its build.

`/play/latest` answers `303 See Other` with `Cache-Control: no-store` to
`/play3d?build=<newest id>&t=<time>`, so a new tab, bookmark or reload of `/play/latest` never opens an old
or cached build. Every Studio response is `no-store`.

Command line: `python browser_build.py` (build) or `python browser_build.py --status`.

## In-game (browser)

* **F** or **/**: search buildings by address ("250 E Main St", "10 Franklin") and things by words ("oak",
  "lamp", "hydrant", "white hot", "ringo", "clock"). **Enter** marks the result with a yellow beam;
  **Shift+Enter** or **T** goes there. Studio's search box has **Play here**, which opens the game at the result.
* **E**: talk / read / look at the nearest interactive thing (white-hot stand plate argument with a vote on
  **1**/**2**, snow-emergency notices in July, the historic pothole marker, flyers, Ringo).
  Walking into the historic pothole counts your visits. Found oddities are counted in the HUD.
* **O**: switch quality between **Auto** (adaptive pixel ratio, shadows, 5×5 chunks) and **Low** (3×3 chunks,
  no shadows, no antialiasing, props culled at 90 m). Studio's Browser quality setting does the same.

Performance measures in the browser renderer: one instanced mesh per chunk for all street lamps, each prop
batched to one draw call per material, distance culling of small props, shared materials, 512 px painted
facade textures, no reflections, no live map downloads (everything is served by the local Studio).

## Unreal side

`tools/roc_import_ue5.py` runs `roc_shared_world.SharedWorld(...).apply()` after the streetscape step
(optional, non-fatal, `ROC_SHARED_WORLD=0` turns it off). It places one actor per prop/landmark, labelled with
the stable ID and tagged `ROCShared`, the ID and the asset ID, in the folder `ROCBottom/SharedWorld`, using
your mesh where `unreal.mesh` exists and primitive stand-ins otherwise; colour material instances are created
under the build's own `SharedWorld/Materials` folder. Lamps and trees come from the same positions through
`roc_streetscape.py`. It writes `shared-world-report.json`. `roc_shared_world.plan()` is pure Python and
unit-tested; **the Unreal placement itself has not been run in Unreal yet** (no Unreal on the development
container) — the first real build will report what it placed.

## What is approximate

Everything visual is an estimate unless its `evidence` says otherwise:

* Facades are original paintings matched by eye to reference photos, not photo textures; unseen sides are
  labelled `guess` in the catalog. Roofs are flat LiDAR tiers.
* Prop positions, shop names, flyers and signs are original parody placed by hand; hydrant colours and tree
  species are guesses.
* The Sibley clock tower's dimensions are estimated from a photo (about 26 m above the wing roof).
* Window counts per bay come from painted tiles of fixed bay width, not surveyed bays.

## Sibley side-by-side check (December 8, 2026)

Matched in-game view (camera about `(-690, 455)`, yaw 0.45, pitch 0.14, 55° FOV, 1.7 m eye height) against the
2019 Wikimedia Commons photo *Sibley Building and Tower from Parcel 5* (DanielPenfield, CC BY-SA 4.0; viewed
as a reference only, not used as a texture and not committed). Fixed after the comparison:

* brick colour: painted bricks ignored the look colour and always came out dark red; the 12-storey block is
  now orange brick and the wings a lighter buff-tan, as in the photo;
* windows: the 12-storey block has three-light Chicago windows (narrow-wide-narrow, brick mullions) in every
  bay and the wings have paired white-framed windows (they were swapped);
* the 12-storey block now reads uniform from the stone base to the cornice: a lower-tier wall directly under a
  taller tier wears the taller tier's look (LiDAR tiers sit up to ~4 m inside the base outline, so walls are
  split into 4 m pieces on tiered buildings and matched with a tolerance);
* clock tower: brick stage, tall brick shaft with stone quoins and clock panels, drum and copper dome, about
  26 m above the wing roof (was a cream box with a stone belfry, about 17 m).

Remaining differences: exact camera position unknown; dentil cornice, deep window reveals and the storefront
signage are simpler; the bulkhead positions follow LiDAR; the foreground (a park and the I ♥ ROC sign in the
game, a gravel lot in 2019) differs because the photo is older than the map.
