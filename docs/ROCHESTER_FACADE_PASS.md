# Rochester building façade pass

Browser rendering changes, not a new GIS snapshot or a photogrammetry import. This works offline on streamed building records already in the world. It does not add real structures absent from the snapshot, replace scans/exported assets, change collision footprints, buy imagery, or change Unreal exports.

- Existing per-building looks, house geometry, scans, authored assets, and reviewed local wall photos keep their precedence.
- Unmatched buildings use mapped façade material/colour where present. Otherwise use varied masonry, punched concrete, curtain glass, or sparse workshop forms based on mapped use and height. Assign storefront bands to likely street-facing retail walls only. Industrial and service buildings no longer receive invented shops from the new fallback. Fit ordinary window bands to mapped storeys when plausible. All window locations without a source remain estimates.
- D&C (245 E Main) uses the [Seneca Building exterior](https://www.gallinadev.com/property/the-seneca-building/) as an architectural reference. The lower glazing wraps the corner above a short kickplate; slim instanced brick piers leave corners clear and do not cover registered matching photo spans. The 3.5 m seam is unchanged. Unseen sides, pier depth and exact street-level dimensions are not surveyed. No gallery image pixels are redistributed.
- Hotel Cadillac (45–51 Chestnut) gets a distinct historic façade from the [National Register nomination](https://npgallery.nps.gov/AssetDetail/NRIS/100001069): alternating sash, pale second and eighth storeys, buff masonry and a tiled street base. An eight-storey height estimate replaces only the generic six-metre placeholder, not mapped or LiDAR heights. It is not the proposed renovation or a survey.
- Browser Low retains material batching and does not switch on new reflection or shadow passes. High quality rendering and stand-alone Unreal visuals should be reviewed separately.

## Coverage and inspection queue

From the repository root, after preparing the world and regions in ROC Studio:

```sh
python tools/roc_facade_coverage.py --place Rochester --jsonl data/rochester-facade-coverage.jsonl
```

Use `--whole-snapshot` to cover the entire local world instead. The report reads one pinned snapshot, counts stable source IDs (multipart footprints are grouped), and separates estimates, assigned authored looks, and partial local photo registration. The city filter uses the prepared Census place polygon and each feature's representative point. This is the **mapped-world inventory**, not an authoritative count of physical buildings; a registered photo does not prove whole-building accuracy.

For per-wall review, use the existing local façade tools. Keep evidence on the exact wall and version, note occlusion and uncaptured faces, and retain license/attribution with the source. Compare the same camera positions in Browser Low, then move around the corner to check appearance in motion. Do not approve a whole building from one photograph.

## Editable Blender asset library

After preparing a world snapshot, build the separate asset inventory without modifying the
world, authored façades, or runtime build:

```sh
python tools/roc_building_library.py --snapshot SNAPSHOT_ID --expect 9994 data/rochester-exteriors.zip
```

The count assertion is specific to the 10,018-ID Rochester snapshot reviewed for this pass.
Omit it for a different snapshot, or supply the exact expected count for that snapshot. The
generator refuses to overwrite an existing ZIP. Requires Shapely 2.1+ for courtyard-safe
roof triangulation. The package includes a searchable offline index, CSV, world-placement
manifest, and separated ODbL inputs with attribution. Each generated GLB has a stable ID,
a local meter origin, and separate editable named exterior, roof, glass, trim, and
foundation geometry as applicable. Browser runtime remains on the lightweight streamed
renderer; bulk model import is not performed. The GLBs do not claim verified façade
details, exact roofs, interiors, or exact addresses where the map lacks them.

### V2 procedural finish
V2 preserves IDs, placement origins and mapped footprint shells. It embeds original
repeatable surface patterns with meter-based UVs, adds dimensional cornices and
sills, separates window frames from glazing, and gives loading doors panel breaks.
The weathering and construction are generic, not evidence of a specific building.
GLBs can be opened individually without downloading textures. A V2 GLB is an editable
source asset, not a ready-to-stream replacement for the Browser Low buildings.
