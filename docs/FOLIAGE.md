# Foliage and ground detail

## Evidence and credits

Trees retain existing LiDAR/OSM centres, measured/estimated height and crown dimensions. The City of Rochester Forestry Division, Department of Environmental Services, publishes [Trees Open Data - Live](https://www.arcgis.com/home/item.html?id=4c209944e2984b4a908a14b0cbe48075). The official service was unavailable at build time; the public municipal subset was retrieved from [Arborary's Rochester export](https://arborary.world/cities/usroc.html) on December 28, 2026 (snapshot metadata updated through December 24, 2026). Only `ROCHESTER_OPENDATA` records were used, excluding missing and unknown trees and independent model predictions.

The data has been modified from the City's original published data. It is subject to the [DataROC Terms of Use](https://data.cityofrochester.gov/pages/terms-of-use); the City does not warrant its accuracy, fitness for use or that it remains current. Preserve City and Arborary attribution with any redistribution.

`tools/tree_inventory.py` converts longitude/latitude into the same EPSG:32618 metre frame, compares existing settled tree centres and accepts only a unique close match (at most 3.5 m, 0.85 m separation from competing candidates and from another eligible map centre). The current map-data build 06c4098 contains **15,893 matches**: broad spreading 7,837; airy vase 3,941; upright 1,781; compact flowering 1,712; evergreen 622. The lookup stores quantized existing centre, form code, city inventory ID, recorded species and match distance. These are *candidate species matches*, not proof that a tree remains in place or that LiDAR measured its exact trunk. Unmatched trees use plausible crown forms guided by the existing height-to-width ratio; no species identification claimed. No tree centre is relocated or added by this pass. Tree-form geometry is a representative original model, not a scan of each individual tree. Code and lookup remain reusable for Unreal.

Grass scan: [Leafy Grass, Charlotte Baglioni / Poly Haven](https://polyhaven.com/a/leafy_grass), CC0. Locally redistributed 768px JPEG diffuse (subtle green colour grade) and 512px JPEG tangent normal (Auto only). Source files were obtained from the Poly Haven API. The scan is a generic ground material, not imagery of a particular Rochester lawn. Original alpha-card tree leaf and needle atlas, original grass-blade mesh.

## Renderer

Five crown forms, varied deterministic tree tint/rotation/aspect and different leaf/needle silhouettes; same stable tree positions and existing near-tree caps of 12 Low/36 Auto. The far architecture remains instanced, not individually drawn meshes; broadleaf foliage drops in winter, conifers retain needles; spring flowers limited to the compact ornamental form. All natural forms and wind phases are visual approximations. The normals and colours are prepared in the existing shader path; no external runtime API.

Existing lawn contact maps preserve canopy/building shading. The shared photo grain is mapped at a 2 m physical repeat and existing world-space material macro variation breaks up its repetitions. The lawn/clipped turf renderer continues to use the same terrain elevations and mapped lawn outlines. Nearby grass blades are a single camera-limited instanced mesh (2,200 Low/5,500 Auto maximum; 18 triangles per tuft, no grass shadow casters); deterministic grid jitter, growth and hue variation, near-camera density and fading at the radius. Blade clumps appear only inside recognized grass surfaces, avoid mapped pavement, buildings and water, and disappear in winter or deep snow. No collision geometry or vehicle movement changed. Blade positions and patch colours are artistic approximations rather than surveyed defects.

## Verification

`node tests/test_vegetation.mjs` checks species match uniqueness, forms, stability, blade variation and caps. Browser QA views are saved in `qa/views.json`; compare the same time, weather, season, location and camera. Browser software render measurements are not a laptop GPU benchmark.
