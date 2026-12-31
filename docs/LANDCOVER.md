# Source-evidenced Rochester vegetation and field scenery
The approved playable map polygon is used at build time; source assets outside it are not shipped. Existing trees from the original LiDAR and DataROC inventory are retained. Derived tree positions are crown-peak estimates, not surveyed trunks or species identifications.

## Evidence
- USGS Annual NLCD 2025, Collection 1.2; USFS NLCD 2025 tree canopy cover percentage, MRLC WCS, native 30m categorical/percentage data. Public domain. See https://www.mrlc.gov/data/type/land-cover and https://www.mrlc.gov/data/type/science-tree-canopy-cover. Both acquired with WCS 1.0.0 using EPSG:5070 bbox 1466310,2370810,1498800,2407620, time 2025-01-01T00:00:00.000Z, 30m. Exact GeoTIFF hashes recorded in compact source.
- Meta/WRI High Resolution Canopy Height Maps v2, https://registry.opendata.aws/dataforgood-fb-forestsv2/ (CC BY 4.0). Satellite-image model estimates height above ground; input imagery spans different dates and conditions. Adapted by reprojecting and detecting local height peaks; not a surveyed tree inventory. Source keys in public AWS `forests/v2/global/dinov3_global_chm_v2_ml3/chm/`: 0302320230, 0302320231, 0302320232, 0302320233, 0302322010, 0302322011 (all .tif). Metadata and exact aligned-raster hash are embedded in compact crown output.
- USDA NAIP public-domain aerial imagery used to visually validate a 1.05 km² sample; no imagery tiles are published.
- USDA CDL 2025 service requested by explicit raster ID 40 returned only 1/254, not a valid local crop classification. Rejected. NLCD distinguishes pasture/hay from cultivated land, not crop species. Artistic row direction and tint are illustrative. No current crop identification claim.
- NASA CMS NY 1m repository https://zenodo.org/records/17048889 lacks Monroe and neighboring local counties; not used.

## Rebuild (authoring only)
Acquire official WCS and CHM source COGs. Create VRT via gdalbuildvrt; warp to EPSG:32618 with -te 279709.3201323707 4770069.059462476 306077.3201323707 4800533.059462476 -tr 1 1 -r near -dstnodata 255. Raw rasters are not committed or copied to the game. Run:
```
python tools/landcover/derive.py --region approved-regions.json.gz --nlcd Land-Cover.tif --canopy NLCD-Tree-Canopy.tif --out cloud/landcover/rochester-2025.json.gz
python tools/landcover/crowns.py region-chm.tif cloud/landcover/rochester-2025.json.gz cloud/landcover/crowns-v2.json.gz
```
Dependencies: GDAL command line, Python Pillow/NumPy, GDAL Python bindings and SciPy for crown extraction.

The existing immutable full regional map is prepared as before. Offline `packLandcover` runs before `packFar`, retaining original map and tree records, rejecting new peaks on mapped building, road, sidewalk, water, parking, railway and airport surfaces. Candidates are deduplicated near existing trees, sorted deterministically, and additions capped at 256 total trees per 256m cell (existing trees never removed); all source candidates remain in compact authoring archive. Uncovered coarse cells use deterministic 30m canopy-percentage inference. No new external runtime requests. Publication trims to approved boundary afterward.

Far pack adds optional fourth crop-coverage plane after existing tall-building JSON; old bundles decode with zero crop coverage. Low street horizon adds at most 850 low-poly crown silhouettes (17,000 triangles across the view); Auto/Workstation 2200 (44,000), with original building and terrain budgets. Existing close foliage art and 12/36 detailed-tree budgets are unchanged.
