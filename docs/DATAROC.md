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
- Use authoritative municipal exterior locations when verified and compatible. Use imagery for visual style, surface wear, and orientation, and label inferred geometry as an estimate. No new data is imported or placed by this documentation change.
- Keep the same world coordinates and asset IDs for the browser and future Unreal build; no live per-player requests to DataROC. Rebuild only affected reviewed chunks, test collisions, and inspect matching views before publishing.
