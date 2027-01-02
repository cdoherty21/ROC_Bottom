# Street realism checklist — January 2, 2027

This is an implementation/source audit, not a statement that every Rochester
street object was individually surveyed. The current browser release is
a representative game model and retains exact public geometry where supported.
The following distinguishes mapped/observed data, modeled estimates, and gaps.

| Requested item | Existing implementation and evidence | Remaining limitation |
| --- | --- | --- |
| Hydrants, streetlamps, utility boxes, bins, meters, poles, benches | `world_furniture.py`, `mapillary_street_points.mjs`, `survey_objects3d.js`: 4,208 retained downtown Mapillary detections (including 333 hydrants, 63 meters, 220 boxes, 325 bins, 1,849 lamps, 146 poles) after geometric exclusions; supplemental mapped OSM furniture (see `docs/STREET_ASSETS.md`). | Triangulated sightings and generic original art, not an exact/current municipal inventory; coverage elsewhere is sparse. |
| Overhead visible utility detail | Source-reviewed poles and original visually estimated wires implemented, preserving source points and avoiding inferred operational networks. | Actual cable counts, heights and private access/route data are not inferred. |
| Bus stop shelters | Transit Center and transit activity are already represented. A shared shelter asset recipe exists in `shared3d.js`. | Need a verified public mapped shelter/stop inventory and separate source-specific placement; a generic shelter recipe does not imply all actual shelters are placed. |
| Curb ramps, storm drains, manholes | Existing rendered curb profiles and pedestrian support; photographic CC0 flush surface atlases support observed 947 manholes and 171 drains, plus bounded clearly representative surface placements. | Camera-detected points can be offset; unsupported points are withheld. Systematic physical curb ramps/tactile pads at crossings are not verified and are a priority gap. Surface art is non-operational; no below-ground infrastructure. |
| Sidewalk seams, cracks, weeds, chipped pavement | Measured LiDAR relief, Mapillary multi-view crack extraction where available, photographic aggregate and edge bands; physical road/grass boundaries preserved. | Exact sidewalk damage and potholes require source images; do not invent surveyed damage. Low browser excludes some detailed photo-measured defect effects; complete citywide image survey not implemented. |
| Speed limits, NO PARKING and street-name blades | Existing signals/stop/one-way assemblies have existing source-derived road names. **New:** named priority junctions get one original crossed street-name assembly only where current terrain, curb, sidewalk and collision support it. Regulatory plates use unconditional explicit MPH or explicit NO PARKING tags only. | Representative post location and finish, not a surveyed sign. Missing/ambiguous tags never generate legal restrictions. No change to game driving rules. |
| Faded lane/crosswalk paint | Source geometry, road paint and measured photo/aerial pavement tone/paint-loss data where available; no artificial raised lanes. | Exact fading pattern requires image-backed local tile. |
| Scale reference | Runtime metre units; humanoid model height 1.83 m/capsule radius .35 m; house entry doors nominal 2.10 m, mission door frames 2.13 m; highway visual cross-section uses 3.7 m multi-lane widths, while the general baked-road fallback is 3.3 m per lane; curb/walk lift relative to road 0.12 m (0.28 minus 0.16); midsize sedan specification 4.89 × 1.84 × 1.445 m. | Doors and local profiles vary by source/model; fallback lane dimensions differ and need evidence-led reconciliation; no citywide survey or systematic asset-by-asset scale certification. New posts have 3.30 m nominal height and 0.23 m name blades, consistent with the existing controlled-intersection hardware; these are representative dimensions. |
| Stains, cracks, dirt and puddles | Existing wall dirt-band treatment, localized pavement stains, road/grass verge mixture and LiDAR puddle measurement. | Puddles and exact photographed cracks depend on available relief/defect packs; no claim of exact individual stains. |
| Natural variation, foliage | Source-aware vegetation/tree canopy and DBH where available; near trunks and roots, species families, layered grass/shrub/forest and crop masks. | Model-based canopy estimates are not individual tree surveys; photo-based plant identities/individual positions need coverage. |
| Midground / distant skyline | Street horizon uses source-derived proxy building/tree geometry and stitched terrain perimeter; near/far object budget remains bounded (see `docs/STREET_HORIZON_SEAMS.md`). | Exteriors beyond current playable extent are not modeled as a complete separate city; distant skyline is representative. |

## New implementation: local street wayfinding

The sign system extends existing `junctions3d.js` near-player updates rather
than inventing a new city asset pipeline. One post per eligible named priority
junction, two stacked blades oriented along the mapped named arms, green
outside the established downtown blue-sign area. No prior stop, signal or
one-way post is removed. Regulatory text is drawn only from explicit
unconditional OSM MPH values and explicit side-specific no-parking restrictions
(unitless speed tags, absent tags, assumed limits, access restrictions, and
conditional rules do not become signed assertions). Data marks a road, not
individual sign placement. Plausible cosmetic posts are therefore
`osm-names-estimated-post` or `osm-explicit-tags-estimated-post` with no
measured-coordinate claim.

All new placement uses the actual currently loaded roadside, support height,
collision clearance (including overhead), distance to the vehicle surface and
sidewalk continuation. Private/service/bridge/tunnel/multilevel roads and
nearby observed/authored hardware are withheld. No terrain edits, lane-width
changes, legal controls, routing, real-world operations, or additional hidden
collision volumes. The original signs/traffic collision convention is retained.
The batch has a two-draw maximum, 12/24 posts Low/Auto, a single tightly shelf-packed 136 px/m sign atlas and
a single metal geometry (at most 512 × 1024 pixels for the normal sign cap). The previous atlas is disposed when the active set
changes. Revalidation occurs only after a graph change, meaningful movement,
or a bounded retry while empty for delayed chunk support; never every animation
frame. Expensive support validation is capped at 104/208 requests per update
(Low/Auto) with a cheap pavement-first rejection. The new test exercises source rules, deterministic
placements, safe rejection, right-hand orientation, and the actual browser
scene with pinned source map and matched with/without render.

Priority after this batch: obtain source-licensed public transit shelter/stop
inventory for coverage, implement physical curb ramps/tactile pads only where
crossing/support data warrants, then fill curb microdetail and scale gaps in the
remaining photographed corridors. Respect the ongoing parking, terrain,
interior, subway and locomotion work; do not duplicate their changes.

A potential public visual-reference lead for future transit work is the City's
[bus stop improvement project](https://www.cityofrochester.gov/departments/department-environmental-services-des/bus-stop-improvement-project).
A public [project GIS service](https://services6.arcgis.com/krSNOBBGf8rF7cNp/ArcGIS/rest/services/Rochester_RTS_Mapv3_WFL1/FeatureServer)
lists covered seating, ADA improvements and shelter replacement contracts;
planned sites are not proof of installed shelters, and redistribution/ownership
has not been established. The [RTS API terms](https://www.myrts.com/RGRTA-API/Terms-of-Use)
are for keyed API data; no operational feed or unverified data is imported.

Packed-map inspection of Park Avenue tile 256:3:-2 found 13 mapped crossing
paths, of which four have explicit `tactile_paving=yes`. These are good
candidates for a separately verified physical curb-ramp pilot; a marking tag
alone is not proof of accessibility or exact dimensions. Cobbs Hill tile
256:5:-7 had five crossing paths and no tactile tag; Fairport village tile
256:48:-24 had fourteen crossing paths and no tactile tag. Do not infer
surveyed tactile or kerb locations at those untagged crossings.

## Pinned published-map coverage audit

12,087 unique named public ordinary road records; 2,852 carry a maxspeed tag, of which 2,843 specify unconditional MPH. No explicitly tagged NO PARKING records were found. Only 24 road width tags and 3,468 lane-count tags were retained. Three mapped bus-stop features and 37 mapped shelter features were found; these are source records, not proof that every stop or shelter is rendered or that each source remains current. No inferred legal restrictions are added.
