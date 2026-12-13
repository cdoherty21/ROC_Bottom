# Orthofacade pilot — Liberty Pole

This is an optional CPU-only experiment, not a replacement for RealityScan or a promise of photorealism. Upstream is [louis-e/orthofacade](https://github.com/louis-e/orthofacade) (Apache-2.0), pinned at a24e4ca349a1ceecec5c64517e62b6828f4aebac. It uses 360-degree Mapillary imagery, SfM geometry and OSM footprints. Coverage, occlusion and registration can limit results; ordinary non-panoramic images are not supported by this upstream workflow.

## Run on Windows

Close Studio jobs. Save a Mapillary token in Studio Settings; prepare the existing downtown building assets for the active snapshot. In PowerShell from the ROC Bottom repo:

```powershell
python world_orthofacade.py all
```

Or run setup, scan and report separately. This creates a separate Python environment and downloads public open-source dependencies and imagery into the ignored local world directory. OSM building footprints come from the active ROC snapshot (the local Finger Lakes extract), written as `local-osm.json` next to the pilot: the pilot never queries a public Overpass server, and way/relation IDs match ROC's building IDs exactly (node IDs are synthetic, negative). `tools/orthofacade_fetch.py` runs upstream's own fetch code with that file and a plain user agent naming the upstream tool (upstream's default presents itself as the Arnis client); the remaining stages run unchanged through upstream's `run.py`. No paid API is required. The fixed Liberty Pole bounding box, single worker, 24-original default and one-hour subprocess timeout are pilot settings, not hard disk or network caps; upstream also retrieves thumbnails and point clouds for panoramas in the area. Keep adequate disk space and do not expand to the county yet.

The scan shows upstream progress live (two steps: download, then wall fitting and sheets; token and URLs redacted) and saves the same text to `scan.log`. Open the upstream inspection sheets at the path printed by scan. Review/candidates.json holds one photo slice per ROC wall, with ROC's snapshot, OSM ID, wall endpoints and height, the slice's `region` (`[from, to]` metres along the ROC wall from its first corner, `[bottom, top]` metres above its base) and image source links. Upstream merges straight runs of OSM edges into one wall and cuts walls over 30 m into pieces, while ROC keeps one wall per footprint edge. Eligible pieces of one upstream wall are joined again at the ground, each at its own measured height (no stretching; uncovered stretches stay transparent). Upstream renders each piece from its own wall foot, and neighbours can disagree by metres (Sibley Triangle's first piece started 2.4 m under the pavement and showed street up the wall), so the join lines pieces up by the horizontal edges (sills, bands) of a 3 m strip either side of each seam, searching up to 3 m and only accepting a clear match; the ground is then a piece's measured pavement edge (upstream flag `GROUND_EDGE`) or else the highest piece bottom, and rows under it are cut. `report --details` lists each realignment. Each ROC wall of the same building that lies along a photographed upstream wall (within 0.75 m of its line) and overlaps it by at least 3 m gets that stretch of the photo (mirrored when the walls run in opposite directions), cropped from the ground up to the tallest band that is at most 3% unseen overall, never more than 10% unseen in any row, and no higher than ROC's building height. The rest of the wall keeps its existing look: a lobby photo 7.5 m high on a 54 m tower covers only the lobby. Walls are judged as photos: at least 90% of the upstream wall seen by a camera (`observed_share`, not upstream's Minecraft block classification); remaining specks are filled from neighbours and recorded as `filled_share`. Review the JPEGs next to it. A zero-candidate result is valid. Every report now prints how many 360-degree panoramas, point-cloud clusters and walls (by upstream tier) were found, and why each wall was left out, which separates missing coverage from strict matching gates. `python world_orthofacade.py report` reprints this in seconds from the cached scan, without downloading; add `--details` to list every photographed wall (span, height, confidence) and each ROC wall along it with its span, building height and verdict.

To use a slice, open its JPEG in the review folder and compare it with the building. Only if it looks right, save it at its true size:

```powershell
python world_orthofacade.py save w530960616_5_roc5.jpg
```

Several names may follow `save`. When parked cars, fences or other things in front of the wall fill the bottom of a slice, `--above 3.5` cuts that many metres off the bottom and stores the slice from there up (true size kept; below it the wall keeps its existing look); measure the height on the review JPEG, which is drawn at `pixels_per_m` in candidates.json. Each ROC wall holds one Orthofacade slice: saving again, with or without `--above`, replaces the earlier one and keeps photos from other sources. It checks that the slice belongs to the active snapshot and unchanged wall geometry, then stores it in ROC's facade index with its `region` and status "Mapillary photo slice via Orthofacade, owner-reviewed (approximate, not verified)". The automatic source text names the licence, as many Mapillary image links as fit in 500 characters, the upstream revision and the slice; `--source "..."` replaces it. Saving the same slice again replaces it. Do not use Studio's /facades page for these slices: it saves a photo over the whole wall and would stretch a partial slice. Reopen the browser game and run the normal saved-camera visual QA. No automatic approval, no Unreal export integration in this pilot.

Do not commit source imagery, derived textures, credentials or local logs. Mapillary images are CC BY-SA 4.0 and OSM data ODbL. Keep photographer attribution and assess redistribution and share-alike obligations before commercial release. This pilot does not grant commercial clearance.

## Sharpness

The sheets' "blocks" column is upstream's one-colour-per-metre grid for Minecraft (Arnis): pixelated by design. Candidate JPEGs come from the flattened photo (`texture/tex/<wall>_tex.png`), which upstream draws at `tex_ppb` = 8 pixels per metre. `--tex-ppb 24` draws it three times sharper (texture stage several times slower); `--max-panos 80` downloads more full-size panoramas, which walls within 30 m use. Rough source limits at 15 m: about 20 px/m from the 2048-wide previews, about 60 px/m from full-size originals. Upstream scales with `tex_ppb` (its limits are in metres); its synthetic end-to-end wall test passes at 24 apart from the test's own hard-coded 8 px/m image size. Sharper output is not visual approval.

```powershell
python world_orthofacade.py all --max-panos 80 --tex-ppb 24
```

## Next gate

Verify real Rochester coverage and compare street-height screenshots with the current procedural look before expanding or purchasing hardware solely for photogrammetry. A research-prototype confidence score is not visual approval.
