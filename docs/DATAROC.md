# DataROC: City of Rochester public GIS and open data

Owner-selected reference (December 29, 2026): [DataROC](https://data.cityofrochester.gov/). Start here when researching the physical Rochester streetscape, before relying on generic estimated placements or Mapillary detections alone. The game continues to use the shared GIS coordinate system described in [WORLD_PIPELINE.md](WORLD_PIPELINE.md).

## Verified catalog leads

| Official source | How to use it for visual reconstruction |
|---|---|
| [Building Footprints: Live](https://data.cityofrochester.gov/datasets/f5497e0aa5824c42b7465046a616467b_0) | Compare mapped geometry and building classifications against existing OSM/NYS footprints; filter records marked demolished, check edit dates and source. The catalog table shows 98,449 records, including demolished entries; this is not a count of current buildings. |
| [Water Hydrants Open Data](https://data.cityofrochester.gov/datasets/1b5c8c87ec524eac9e8a09e737beb2f7_0/about) | Candidate source for visible hydrant exterior positions. Catalog reports 8,317 records as of April 22, 2025; the descriptive summary has an older count. Verify current visual placement before use. Use only visible exterior geometry and relevant public appearance metadata, not operational water-system attributes or raw ancillary records. |
| [Trees Open Data - Live](https://www.arcgis.com/home/item.html?id=4c209944e2984b4a908a14b0cbe48075) | City forestry inventory; already used through the municipal-source Arborary export in [FOLIAGE.md](FOLIAGE.md). Verify species, match confidence and current placement. |
| [City street-lighting structure service](https://maps.cityofrochester.gov/server/rest/services/Open_Data/Street_Lighting_Open_Data/FeatureServer/0) | Candidate public exterior lamp locations only; previous request returned HTTP 503, as recorded in [STREET_ASSETS.md](STREET_ASSETS.md). Recheck availability before using. |
| [Historical plat maps](https://data.cityofrochester.gov/maps/81bed0e7f30345bcb0cad499c616e3a4/explore) | Historical architecture/location research where appropriate; do not treat maps from 1935–36 as present-day geometry. |

Search the portal for parks, public streetscape features and other relevant civic GIS layers as future work requires them. Do not assume any particular layer exists until verified.

## Import policy

- Confirm [DataROC terms of use](https://data.cityofrochester.gov/pages/terms-of-use) and each layer's exact license, update date, source, attribution and redistribution terms before downloading or distributing derived assets. Public access is not a blanket CC0 license; several layers list a custom license. Store raw downloads locally until rights are verified; do not publish personal/operational fields, credentials, or unnecessary private data.
- Use bounded geographic queries, the existing WGS84 / UTM 18N (EPSG:32618) local metre transform, stable source identifiers, deduplication by kind and position, and source date/accuracy metadata. Preserve current verified assets and geometry; compare municipal measurements against LiDAR, OSM and authorized street imagery before changing a placement.
- Use authoritative municipal exterior locations when verified and compatible. Use imagery for visual style, surface wear, and orientation, and label inferred geometry as an estimate. Only accepted factual exterior coordinates, public names and visual attributes are imported. See the reproducible overhaul below.
- Keep the same world coordinates and asset IDs for the browser and future Unreal build; no live per-player requests to DataROC. Rebuild only affected reviewed chunks, test collisions, and inspect matching views before publishing.


## December 29, 2026: citywide evidence pass

The official ArcGIS item metadata and the municipal [Terms of Use](https://data.cityofrochester.gov/pages/terms-of-use) were retrieved. The City's live building footprints, forestry, parks and street-lighting feature services were unavailable (HTTP 503); the hydrant item was unavailable and the portal export refused access. No live fixture locations were fabricated or substituted from unrelated jurisdictions. A catalog layer being public is not proof its endpoint is currently usable.

**Tree reconstruction:** the publicly downloadable [Arborary Rochester tree inventory](https://arborary.world/cities/usroc.html) identifies the City of Rochester Forestry Division as its source; [Arborary licensing](https://arborary.world/licensing.html) instructs consumers to preserve source terms and exclude merged OSM/noncommercial prediction records where applicable. The city-source published-data timestamp is December 24, 2026. We retained 63,787 records with known species/coordinates after filtering nonmunicipal, OSM-merged, reported missing, and incomplete entries. On map-data commit `62fcfb0`, after the existing grade repair, 33,334 of those records sit outside currently streamed tiles.

The accepted edits, packaged in `cloud/dataroc/tree_overlay.json.gz`, are **14,714 LiDAR-centre relocations to uniquely matched reported municipal trunk locations**, **30 existing locations enriched without relocation**, and **6,087 previously absent trees added** at reported coordinates; 499 chunks updated. Existing LiDAR heights and crown radii are preserved for matched trees. The newly placed trees use approximate heights and crowns based on the reported trunk diameter and species-form category; this source has no measured height or crown dimensions. No physical tree shape is a scan. Reject ambiguous matches or positions in mapped road/parking/water/building footprints, overlapping existing furniture or too close to other trees. Source IDs, species, match distances and recorded trunk diameters stay attached to each accepted row. Existing mapped OSM tree positions are not moved. Some reported coordinates may still be out of date. The renderer independently filters water, bridge-deck and detailed model conflicts.

**Street names and grade review:** [NYS Streets](https://www.arcgis.com/home/item.html?id=fd837f0dffa24d328358c20680be08d3), catalogued by DataROC and maintained by NYS ITS Geospatial Services, returned all 5,711 active road centreline records in the streamed area's bounding envelope. Only public centreline geometry, IDs, road names, relative grade labels and source accuracy fields were requested. Against existing named/unnamed road segments, 2,225 had strong distance/direction and name-consistency matches; 2,122 already agreed. Twelve missing names (10 chunks, twelve matching GPS segments) are now filled from the state source in `cloud/dataroc/road_overlay.json.gz`. Ninety-one disagreements and 34 relative-grade review candidates remain explicitly recorded for manual comparison; no existing road name, topology, collision, speed, lane, direction or vertical geometry is overwritten.

**Street fixtures:** the current browser map already has 4,208 accepted Mapillary observations and the separate Monroe County signal inventory. The street-asset merge now recognizes authoritative, reviewed municipal points ahead of nearly coincident Mapillary/OSM duplicates, and respects mapped OSM light positions where available rather than relying solely on Mapillary. No newly confirmed city hydrant or lamp records are included in this pass (direct endpoints remain unavailable). The City's 2022 permitted gardens and publicly hosted ARPA parks project points are historical/project information, not verified current fixture surveys; do not turn them into invented scenery. Recheck these and other appropriate DataROC datasets when the official services recover.

### Reproduce

```sh
node tools/cloud.mjs map
python -m pip install pyarrow pyproj shapely numpy
python tools/road_grade_repair.py .cloud/map
python tools/dataroc/fetch_sources.py .cloud/map .cloud/dataroc-raw
python tools/dataroc/reconcile_trees.py .cloud/map .cloud/dataroc-raw/trees.parquet cloud/dataroc/tree_overlay.json.gz
python tools/dataroc/reconcile_roads.py .cloud/map .cloud/dataroc-raw/nys_streets.json cloud/dataroc/road_overlay.json.gz
node tools/cloud.mjs build
node --test tests/test_dataroc.mjs
```

The source downloads remain local (do not commit .cloud). The derived, narrowly scoped factual overlays are versioned; each carries a source SHA-256 and map/chunk fingerprints. The publisher applies them only to its **copy** of the matching map, after the normal grade repair, with tree-list and street-geometry validation before any edit. A stale or mismatching tile is left unchanged. Re-run generation for any new map-data commit before treating the municipal overlay as current; the publisher deliberately will not silently apply obsolete geometry. Summary counts are packaged in `map/dataroc.json`. No API or paid service is called while playing. The overlay format is engine-independent and can be read in future Unreal export, but no native build has been changed.

City-required application notice is in the game's World Sources credits. It is a public-use reference, not a city survey, warranty, or official endorsement. Preserve the City and Arborary attribution and NYS ITS Geospatial Services source credit.

## County zoning and expanded-map refresh (December 29)

The live [City zoning district catalog](https://data.cityofrochester.gov/datasets/6a902a35b9004ff6808346b1b2f14d51_0) is listed but its feature service returned HTTP 503. Instead, the public [Monroe County Municipal Zoning service](https://www.arcgis.com/home/item.html?id=6d47036b9b0549f6ad1b5d290fc865f1), hosted by the University of Rochester, describes county-recorded district boundaries/designations from **November 11, 2020**. Source: Monroe County Department of Planning and Development, Planning Division. The published metadata explicitly warns that the records may not be current; this is not official current zoning or a building-use inventory. Only underlying factual district labels and derived per-footprint memberships are distributed; the 28 MB raw polygon download stays local. No personal data or academic derived classifications are used.

All 4,749 source IDs were retrieved and checked for missing/truncated records. After transformation into world metres, accept a building only where one named district covers at least 98% of its full polygon and no conflicting district covers over 2%. Multiple overlapping pieces of the same district can be combined. Preserve exact OSM IDs/geometry and all existing tags; zoning is a separate property with source, date, and coverage. On the expanded map revision `861e455` (910 chunks, 10,825 mapped buildings), 9,936 unique footprints in 694 chunks qualify, in Rochester (6,846), East Rochester (1,075), Perinton (957), Brighton (658) and Pittsford (400); 887 ambiguous/boundary cases and 2 other unmatched/invalid footprints are withheld. Of these, 2,522 have an intentionally unknown broad appearance category. No label is invented. A changed footprint must match ID and exact millimetre-coordinate signature before its evidence can carry forward to a later map.

The browser's shared family classifier only uses an unambiguous dated district as a modest fallback for untyped, unnamed building=yes geometry with compatible actual dimensions. Small house-sized footprints are not recast as commercial/industrial merely because the district permits that use. Mapped uses, names, materials, measured heights, reviewed/photographic buildings and custom looks retain precedence. No roads, new building locations, real business names, or building heights are inferred from zoning. Zoning is **not** a substitute for parcel use, LiDAR or street-level photos.

The public map expanded immediately after the first municipal overlay merged, causing the stale-map guard to correctly withhold it. Both original overlays were regenerated against the normal grade-repaired new revision: 15,706 trunk relocations, 31 enrichments, 6,352 added inventory trees, 539 affected chunks; 20 missing road names, 16 chunks and 20 GPS segments; 14,529 state road records fetched, 142 name disagreements and 77 grade review candidates kept out of automatic edits. A full real-map build confirmed all three overlays with zero stale chunks/records. The publisher now detects stale source revisions/fixture hashes, refreshes only stale layers into its temporary checkout, and reports unavailable sources explicitly; the guards still stop obsolete geometry being loaded. Ordinary source-code-only publishes do not request these datasets. No paid API or runtime network calls are introduced.

Reproduce locally (after downloading the map and grade repair):
```sh
python tools/dataroc/fetch_zoning.py .cloud/dataroc-raw/county_zones.geojson
python tools/dataroc/reconcile_zoning.py .cloud/map .cloud/dataroc-raw/county_zones.geojson cloud/dataroc/zoning_overlay.json.gz
python tools/dataroc/refresh_for_publish.py .cloud/map --check
node tools/cloud.mjs build
```


## Monroe County parks and state traffic source coverage (December 29)

The County Parks public [trails](https://maps.monroecounty.gov/server/rest/services/Hosted/County_Park_Trails_View/FeatureServer/0), [points of interest](https://maps.monroecounty.gov/server/rest/services/Hosted/County_Parks_POI_View/FeatureServer/0), [boundaries](https://maps.monroecounty.gov/server/rest/services/Hosted/County_Park_Boundaries_View/FeatureServer/0) and [trailheads](https://maps.monroecounty.gov/server/rest/services/Hosted/County_Parks_Trail_Heads_View/FeatureServer/0) responded successfully. All source IDs were accounted for: respectively 367 trails, 489 POIs, 26 boundaries, 78 trailheads. County description says trail/POI substantive update July 2023; records can change. County [public mapping terms](https://maps.monroecounty.gov/portal/apps/experiencebuilder/experience/?id=28cc349e5f28446ba51a5185695e68d3&page=Parks) allow copying/using county-owned material but prohibit selling that information without written agreement and disclaim third-party rights. Raw geometry stays local; no parks source archive is redistributed. Within the actual 910 developed map squares, only Highland and Genesee Valley Park boundaries overlap, with 37 POI positions and no intersecting county trailheads or county trails with known surface. Thus no concrete trail textures, park facility structures or trail placements were invented from these sources. The source is useful when the world expands to more of those parks. See [World Life](WORLD_LIFE.md) for verified **2025 traffic count** upgrade compiled into the active simulation.

## Assessment architectural hints (December 29, 2026)

The official [2012 City tax parcel snapshot](https://data.cityofrochester.gov/datasets/257c9a4d56214e61b6ef2b73b81de762_0) was available through its hosted public ArcGIS table; the [2024 reassessment](https://www.arcgis.com/home/item.html?id=5c22051bb5b949ff9e1dc6f5d58c09cc) service returned HTTP 503 and its public export returned HTTP 400. The 2012 table is historical, not current, and contains no exterior wall material field and no actual drawings. Its [data dictionary](https://www.arcgis.com/home/item.html?id=4f5b276009904cf098067bebd45c2191) identifies STYLE, STORIES, YEARBUILT and USECODE; [NY state residential style codes](https://www.tax.ny.gov/pdf/publications/orpts/manuals/rfv_manual_published.pdf) and [property classes](https://www.tax.ny.gov/research/property/assess/manuals/prclas.htm) provide interpretations. Local coding differences may exist, so unsupported or inconsistent types are deliberately withheld.

Retrieved 66,254 distinct source rows using a narrow field allowlist, excluding owner, financial, room, bedroom, bathroom and operational information. Match only a unique current building address (normalized street, house number, ZIP in Rochester) to a unique single-address parcel, then reject conflicting duplicate geometry, modern construction-date conflicts, unsupported types and implausible size/storey relationships. No addresses or parcel IDs from the source file are republished. On map-data fd2f36e, 1,332 buildings qualify: 1,219 residential style cues, 54 mixed-use, 40 office, 16 dining, 3 retail. 1,018 missing/ambiguous matches and 429 unsupported/incompatible matches were withheld. All building shapes, IDs and existing tags are preserved. Exact millimetre geometry signatures prevent accidental stale overlays on differently shaped buildings.

Only compatible, otherwise-estimated house forms use the historical style hint. Mapped materials, roof shapes, named landmarks, reviewed models, existing photographic façades and plausible LiDAR roof heights retain precedence. The old-style assessment code does not establish an exact architectural style; only a compatible modest historic house form may be used. Existing nominally commercial frontages can use a broad interior-display family instead of random incompatible shop scenery, with current OSM tags taking precedence. Three existing fictional suite footprints overlap compatible evidence; the existing entry/collision geometry is unchanged, with period-inspired finishes/trim only. No actual private interior layout, occupancy, tenancy, access route or room count is asserted or reproduced. Further detailed source records may require City permission. All materials and geometry are original estimates.

To reproduce:
```sh
node tools/cloud.mjs map
python tools/dataroc/fetch_architecture.py .cloud/architecture/2012_selected.json
python tools/dataroc/reconcile_architecture.py .cloud/map .cloud/architecture/2012_selected.json cloud/dataroc/architecture_overlay.json.gz
node tests/test_architecture.mjs
node tools/cloud.mjs build
```

The source table is never committed. The derived data is attributed in the game's World Sources; the existing DataROC notice applies.
