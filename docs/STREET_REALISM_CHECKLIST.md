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
| Curb ramps, storm drains, manholes | Existing renderer support and curb cut logic; photographic CC0 flush surface atlases support observed 947 manholes and 171 drains, plus bounded clearly representative surface placements. | Camera-detected points can be offset; unsupported points are withheld. Surface art is non-operational; no below-ground infrastructure. |
| Sidewalk seams, cracks, weeds, chipped pavement | Measured LiDAR relief, Mapillary multi-view crack extraction where available, photographic aggregate and edge bands; physical road/grass boundaries preserved. | Exact sidewalk damage and potholes require source images; do not invent surveyed damage. Low browser excludes some detailed photo-measured defect effects; complete citywide image survey not implemented. |
| Speed limits, NO PARKING and street-name blades | Existing signals/stop/one-way assemblies have existing source-derived road names. **New:** named priority junctions get one original crossed street-name assembly only where current terrain, curb, sidewalk and collision support it. Regulatory plates use unconditional explicit MPH or explicit NO PARKING tags only. | Representative post location and finish, not a surveyed sign. Missing/ambiguous tags never generate legal restrictions. No change to game driving rules. |
| Faded lane/crosswalk paint | Source geometry, road paint and measured photo/aerial pavement tone/paint-loss data where available; no artificial raised lanes. | Exact fading pattern requires image-backed local tile. |
| Scale reference | Runtime metre units; humanoid model height 1.83 m, drawn multi-lane highway lane width 3.7 m, curb/walk lift relative to road 0.12 m (0.28 minus 0.16), standard sedans modeled in the existing class-specific body dimensions. | Doors and local profiles vary by source/model; no citywide survey or systematic asset-by-asset scale certification. New posts have 3.30 m nominal height and 0.23 m name blades, consistent with the existing controlled-intersection hardware; these are representative dimensions. |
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
The batch has a two-draw maximum, 12/24 posts Low/Auto, a single sign atlas and
a single metal geometry. The previous atlas is disposed when the active set
changes. Revalidation occurs only after a graph change or meaningful movement,
not every animation frame. The new test exercises source rules, deterministic
placements, safe rejection, right-hand orientation, and the actual browser
scene with pinned source map and matched with/without render.

Priority after this batch: obtain source-licensed public transit shelter/stop
inventory for coverage, then fill curb microdetail and scale gaps in the
remaining photographed corridors. Respect the ongoing parking, terrain,
interior, subway and locomotion work; do not duplicate their changes.
