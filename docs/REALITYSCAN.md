# RealityScan building models (Liberty Pole block)

`world_realityscan.py` turns the photos ROC Studio already has into building models with Epic's free
RealityScan, cleans them in Blender and hands them to both renderers. It is a refinement on top of the
asset-first world: a building only changes in game when its model passes automated checks, and those checks
are not visual approval.

Run it from ROC Studio → **Assets → RealityScan building models → Reconstruct Liberty Pole block** (a normal
background job: progress, pause, resume and cancel are under Jobs). Foreground and diagnostics:

```
py -3 world_realityscan.py --hardware     # what this PC can do
py -3 world_realityscan.py                # run the block (same as the Studio job)
py -3 world_realityscan.py --only osm-way-127291703 --force
```

## Stages

| Stage | What happens | Cached by |
|---|---|---|
| Detect | `devtools.find_realityscan` (Epic uninstall registry, `~/Epic Games/RealityScan_*`, `ROC_REALITYSCAN`), RAM, disk, `nvidia-smi` compute capability. What RealityScan itself logged on this PC wins (`learned-hardware.json`). | machine |
| Inputs | Cached Mapillary photos (CC BY-SA 4.0, creator recorded), spherical panoramas cut into four 90° views (`equirect_face`), frames of the owner's walk-through video around the walls listed in `tools/video_facades.json` (2 fps, ±12 s), owner photos under `ROOT/reconstruction/owner-photos/**` that sit next to a `rights.json`. | image SHA-256 |
| Excluded | `data/reference_photos/` (stock/web captures, docs/REFERENCE_PHOTOS.md), Commons High Falls photos (no camera position, outside the block). Reported in Studio. | — |
| Group + coverage | Every posed photo casts 15 rays across its field of view against OSM footprints; the first wall whose outside faces the camera counts. A street wall is covered when 3+ photos see it from 2+ directions (10°+ spread). Rating: good (≥60 % of street wall length, 12+ photos), partial (≥25 %, 6+), insufficient. Done again after alignment with RealityScan's own camera poses (video frames have none before). | — |
| Align | One RealityScan project for the block. Each posed photo gets an XMP sidecar with an absolute world pose prior (ROC metres, z = elevation − 150 m, camera at LiDAR ground + 2 m). `-align -save -exportXMP`, then per component: member list (`-exportRegistration`), sparse cloud, and a preview mesh exported twice (grid plane and *Project output*) whose vertex pairs give the component's exact grid → project transform (`components.json`). A component without a prior photo (e.g. video frames only) floats in its own frame: its photos are *unplaced*, never used. | inputs + poses |
| Georeference | Similarity fit RealityScan → world from registered cameras vs priors (rotation from camera orientations, so cameras in a line along a street still work), outliers dropped, residual reported. | — |
| Reconstruct | Per building with enough coverage and 60+ tie points on its footprint: region box from the footprint prism, mesh from the component with the most tie points there. CUDA PC: normal model, simplify to 250k, texture. Otherwise: preview model. | block + footprint + photos + hardware |
| Blender | `tools/blender_recon.py`: world placement, crop to footprint (+1 m) and LiDAR height (+3 m), remove doubles and small islands, LOD0/1/2 (60k/15k/3k triangles), footprint-prism collision, UCX_ convex pieces, GLB (browser, pivot at footprint centroid on the ground) and FBX per LOD (Unreal). | same key |
| Gate | Textured, 8+ registered photos, georeference residual ≤ 2.5 m, ≥ 70 % of mesh points on the footprint, height within 20 % of LiDAR, 1500+ triangles. | — |

Everything is written under `ROOT/reconstruction/` (`index.json` is the summary Studio shows). Nothing there is
committed; a run with unchanged inputs reuses the alignment and every finished building.

## Using the models

- Browser: `recon3d.js` lists `/api/recon/models` before chunks are built; buildings listed there skip their
  fallback mesh (collision stays the footprint prism) and the model is drawn as a `THREE.LOD`
  (`/api/recon/asset?id=…&f=lod0.glb`). Low quality starts at LOD1.
  `ROC_RECON_SHOW_PREVIEW=1` (Studio environment) also lists models that failed the gate, for review only.
- Unreal: `tools/roc_import_reconstructions.py` (Unreal Python) imports LOD0 with its UCX_ collision, adds LOD1/2
  and places actors at the pivot (1 m = 100 uu, Y = −north), tagged `roc_recon`.
- Review: Studio's table has Approve/Reject per model; Reject removes it from the game and Unreal import.
- Rights: models from CC BY-SA photos are derivative works: keep the attribution list from `index.json` and
  share-alike terms with any copy, and keep them local like the photos.

## Facts established on the owner's laptop (December 9, 2026)

- RealityScan 2.2.0.119430 runs headless (`-headless -silent … -set appQuitOnError=true`) with no sign-in prompt.
- Intel UHD 620, no NVIDIA GPU: alignment and preview meshes work; `calculateNormalModel`, `calculateTexture`,
  `calculateVertexColors` are refused with "could not find a usable NVIDIA graphics card" **and RealityScan still
  exits 0**. The pipeline therefore reads the log (`cuda_missing`), never trusts the exit code.
- `-exportXMPForSelectedComponent` writes index-named copies (`00000.png/.xmp`) that cannot be matched to the
  photos; `-exportXMP` rewrites each photo's own sidecar and is what the pipeline uses.
- With absolute pose priors RealityScan put its cameras in the world frame: median 0.18 m and 0.4° from the
  priors (90th percentile 1.5 m). `-mergeComponents` did not join the components.
- Reconstruction region files: `widthHeightDepth` are the x, y, z extents in the component frame (checked by
  cropping a preview mesh with a 20 × 40 × 8 box).
- Sparse clouds and models are exported in each component's **grid plane** frame by default (points around
  0, 0, 0), not in the frame of the exported XMP poses. `exportCoordinateSystemType="1"` (*Project output*) in a
  `<ModelExport>` params file (keys copied from a default export's `.rsInfo`) writes the project frame; on this
  block grid → project was a pure translation per component (e.g. −573.6, 549.9, 9.6 m). `exportSparsePointCloud`
  refuses the `<ModelExport>` file, hence the paired preview-mesh export. The first full run (before this was
  known) found 0 tie points on every building.
- `-exportRegistration` with no params writes the component's image list (one path per line).

## Results — Liberty Pole run (December 9, 2026, owner's laptop)

Inputs: 292 photos (156 views cut from 39 Mapillary panoramas, 28 Mapillary photos, 108 frames of the owner's
walk-through video); 92 cached Mapillary images were outside the block radius. December 8 reference photos excluded.

| Step | Result |
|---|---|
| Alignment | 309 s on CPU. 267 of 292 photos registered, split into **19 components** (sizes 90, 34, 25, 25, 20, 18, 12, 10, 9, 7, 6, 6, 5, 4, 3, 3, 2, 2, 2). Panorama views looking opposite ways mostly landed in different components, so no component holds both sides of a street. |
| Georeference | rms 0.685 m over 155 of 167 photos, scale 0.998 (the priors already held the world frame). 16 components have a grid → project transform (fit residual < 0.1 mm); 3 have no prior photo (the 90 video frames and two small ones): their 100 photos are *unplaced*. |
| Coverage | good: Democrat & Chronicle (osm-way-530960616), Sibley Triangle (osm-way-127291703); partial: Monroe County Savings Bank (osm-way-555398506), University Place Apartments (osm-way-290746863), Sibley Square (osm-way-108356292); insufficient: Windstream, One East Avenue, 45 East Avenue, Midtown Garage, Temple Building, osm-way-555398503. |
| Skipped | Democrat & Chronicle: 43 tie points on its footprint, Sibley Triangle: 59 (< 60) — photos of these did not match each other well enough. The six insufficient buildings were not attempted. |
| Reconstructed (preview, untextured: no CUDA GPU) | Sibley Square: 4,432 triangles, 99 % on footprint, 19.3 m tall vs LiDAR 50.2 m (only the Main Street front, lower storeys). University Place Apartments: 5,216 triangles, 73 % on footprint, 18.0 m vs 23.0 m. Monroe County Savings Bank: 486 triangles, 95 % on footprint, 15.6 m vs 13.6 m, 6 photos. |
| Gate | **0 of 11 passed.** All three are untextured; Sibley Square and University Place also fail the height check; Monroe County Savings Bank has too few photos and triangles. All 11 buildings keep their asset-first fallback. |
| Disk | 117 MB under `ROOT/reconstruction/` (photos, project, components, models). Run time 364 s with the alignment reused. |

**In the real game** (Studio with `ROC_RECON_SHOW_PREVIEW=1`, Low, 13:00, fall, sun; screenshots taken in the
built-in browser, not committed): all three models load as `THREE.LOD` at their footprint pivots and sit on their
own footprints. Sibley Square's mesh follows the Main Street front with readable rows of window bays, but the
surface is crumpled and noisy, a draped artifact sheet sticks out at its west end and it stops around the fourth
storey; University Place Apartments is a grey noisy wall with faint storey bands; Monroe County Savings Bank is a
grey blob. All three look clearly worse than the fallback looks (compared with the same view in the normal game),
so the gate's verdict matches what is on screen. Without the override the game receives no models and is unchanged.

**Not verified:** textured reconstruction (needs an NVIDIA CUDA PC; the `-calculateNormalModel`/`-calculateTexture`
path and its export are untested), `tools/roc_import_reconstructions.py` inside Unreal (compiles only), any
photographic likeness.

**What would improve results:** a CUDA PC for textured normal-detail meshes; more photos of each wall taken
from across the street on foot (owner photos with `rights.json`), so components join and see whole facades;
GPS-tagged video, so video frames get priors and are placed.
