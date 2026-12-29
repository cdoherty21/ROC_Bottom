# Regional building placeholder preview

The owner-defined story-region polygon in `cloud/roc_region.json` is authoritative. This separate batch pipeline fills its missing 256 m streaming cells using public-source building polygons, not arbitrary locations. It does not overwrite handcrafted facades, prior building records, or detailed LiDAR rasters. Polygon footprints and holes are retained; height and use estimates are explicit, not claims of measured dimensions. Neither source is a complete current building survey.

Sources: OpenStreetMap contributors (ODbL 1.0); Microsoft GlobalMLBuildingFootprints release 2026-11-12 (CDLA-Permissive-2.0, complete text in docs/licenses); licensed Microsoft-source rows only from the NYS ITS Monroe archive (ODbL), not unidentified or third-party city parcels; USGS National Map 3DEP public-domain elevation. Actual sources and SHA256s are saved in `region-placeholders.json`. No person/parcel owner fields are read. Building data are source-prioritized and geometrically deduplicated, including rejection of aerial footprints crossing mapped road centerlines. Outer terrain is 16 m elevation sampling, not LiDAR-detail grade; road and roof appearance remains placeholder.

Run once against a downloaded, verified Pages map:
```sh
python -m pip install osmium pyproj 'shapely>=2,<3' pyogrio numpy Pillow
python tools/region_placeholders.py /path/to/verified/map /path/to/new/preview-map --work /path/to/cache
python tools/validate_region_placeholders.py /path/to/verified/map /path/to/new/preview-map
cp docs/licenses/Microsoft-GlobalMLBuildingFootprints-CDLA-2.0.txt /path/to/new/preview-map/
```

The manual-only GitHub Actions workflow "Build regional building placeholder preview" performs these stages against the current published map; it cannot write to main, gh-pages or map-data. It verifies exact original detailed terrain files, original feature/surface records, unique building count, all tile availability and byte budgets. The staged map is an artifact, not a production release. No source refresh is performed on ordinary game code publishes. A later reviewed rollout should pin the generated map commit separately, preserving the old `map-data` revision for rollback, then integrate the extension before versioned game export. Do not simply replace the raw map-data with an already assembled Pages map: DataROC/parking/surface overlays must run exactly once.

Existing 256m game streaming and quality limits still apply. Close-zoom map building outlines fetch only intersecting 2 km tiles, cached with a 40-tile limit. The original footprints file remains a compatibility fallback. Road routing graph is a separate lazy request. Whole-map building geometry is never requested at startup. The preview map is capped at 750 MB, allowing other assets to remain under the 1 GB Pages site limit. A candidate must pass an actual browser test and publication review before rollout.

The dedicated branch `dot/story-region-placeholders-preview` triggers one isolated evaluation and stages an immutable `map-region-preview-RUN-ATTEMPT` branch containing *only* the extension: new terrain/feature tiles, old-tile building additions, extra route records, and map footprint tiles. It does not write to main, map-data or gh-pages. A reviewed candidate can be checked out at its exact commit and passed as `ROC_REGION_EXTENSION` to `tools/cloud.mjs build`. The extension is applied only after regular overlays, and rejects mismatched raw-map commit, world ID, old tile set or owner-boundary hash. Ordinary builds are unchanged when the environment variable is absent. Production integration can pin the reviewed extension commit in a manifest and check it out once per web publish; no regional data is fetched from providers on each edit.
