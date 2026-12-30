# Regional medium-building pass

This pass improves the ordinary streamed architecture within the existing
247,876-footprint story region. It is deliberately not an individual
photogrammetry reconstruction or a claim that every building facade was seen.

## Verified inputs and scope

- Source map: immutable raw map-data `6f011de8955fa9395fceab1cbf9519496c924912`
  and regional extension `4a6745dcf6fe4c4bec7ea5773569ab8fe1d8479a`.
  Published comparison build: `2bab5dac6d`.
- The existing photographic/records model index protects 9,685 unique mapped
  IDs; 29 airport models and 6 additional hand-matched facade IDs also remain authoritative. The exact automatic-eligible count is 238,156 (96.08% of 247,876), with 22 classified fallback family types. See MEDIUM_BUILDING_COVERAGE.json.
  All ordinary automatic building families use representative medium-grade
  geometry/material upgrades when streamed; far skyline LOD is unchanged.
- Existing OSM building/roof tags, measured LiDAR tiers, catalog corrections,
  model overrides, and historic municipal evidence keep precedence.
  Microsoft ML height estimates are not measured: for regional house
  placeholders the selected roof family fits the average predicted height above
  ground (area-mean of a representative pitched roof), not the ridge height,
  as documented by https://github.com/microsoft/GlobalMLBuildingFootprints/.
  LiDAR/surveyed roof-top heights remain distinct and are fitted to the ridge.
  No invented extra storey is stacked on an ML estimate. Constrained generic forms, coherent
  roof pitches and exact existing footprint/collision outlines remain.
- The City's residential architectural guide is used as a reference for
  neighborhood-sensitive form variation, not a source of redistributable
  photographs: https://www.cityofrochester.gov/sites/default/files/migrated/WorkArea-linkit.aspx-LinkIdentifier-id-ItemID-8589947637.pdf.
  Cape, ranch, colonial, bungalow and gabled/hipped forms remain estimates
  unless mapped or recorded. Unmapped siding/doors/window arrangements are
  representative, not facts about an individual property.

## Real pictures

A single 1024 × 512 grayscale atlas (216,502 bytes) is derived from eight
actual CC0 Poly Haven material photographs: horizontal timber boards, painted
planks, weathered plank siding, brick, stone, concrete, metal cladding and
asphalt aggregate. Generic shingle/roof grain is hybrid material art, not an
individual roof texture. Exact material names, source URLs, SHA-256 hashes
and CC0 license are in `cloud/medium/material-sources.json`. No private
reference images, faces, or third-party building photographs are published.
Glass retains its existing suitable glazing material, not masonry grain.

Actual USGS/USDA National Map NAIP aerial imagery was acquired at 3 m/pixel
from two successful 2048 × 2048 exports. Interior-only samples rejected
vegetation/shadow, mixed and small samples. 27,194 building IDs have conservative
photographic roof-color hints (not measured roof materials); 24,951 additional
IDs receive the hint, and 2,243 keep earlier mapped/NYS roof evidence. Of the 24,951 new fields, 24,949 are on automatic-eligible buildings; two are metadata on preserved authored/airport models and cannot override their appearance.
The unavailable/mixed/small remainder keeps representative material estimates.
The original photos remain local; only compact hash-ID/RGB hints are checked
in. The service is public domain, but capture date varies; no freshness claim.
Source and per-image hashes/URL are in `cloud/medium/roof-tones/roof-tones.json`.
See https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip.

The data preparation scripts are optional, manually run, and make no runtime
or recurring publication requests. The checked-in compressed data is verified
and appended **after** ordinary map overlays and the pinned regional extension.
The builder refuses bad hashes/ID counts, skips incompatible map revisions,
preserves explicit colors, and updates only copied published chunk payloads.
No map-data / map-extension revisions are overwritten. Every original source
feature, footprint, height and street record compared equal after removing the
one additive roof field. All 13,630 original terrain/detail payloads remained
byte-identical. Map payload increase: 121,290 compressed bytes, 1,148 chunks
updated; startup still streams only the local 9 chunks on Low.

## Performance and reproducibility

- High-frequency photo detail is shared and distance faded; no separate
  per-building textures, no developer imagery service calls at runtime.
- Shared instancing and existing merged geometry are retained. Low additions
  are at most 120 house trim boxes, 80 ordinary-front sill boxes, and 8
  commercial/dock entry groups per 256m chunk. Roof tints on special forms
  are vertex colors, not new draws or individual materials. Near architecture
  improves without enlarging the world stream/cache or far skyline.
- `node tests/test_medium_buildings.mjs`, `node tests/test_houses.mjs`,
  `node tests/test_architecture.mjs`, `node tests/test_families.mjs`.
- Re-run optional survey with `python tools/medium_roof_survey.py --map MAP
  --photoreal MODEL_ROOT --out NEW_DIR --work LOCAL_PHOTOS`; add `--offline`
  to process only already verified downloaded images. Source unavailability
  is explicitly recorded; never synthesize a photographic hint.
- `PYTHONPATH=. python tools/medium_coverage.py --map MAP --photoreal MODEL_ROOT`
  checks complete building inventory and classifies fallback families.

The browser uses the same geometry and metric dimensions; future Unreal
pipeline can consume the same source feature records, height evidence and
public-domain/CC0 material assets. Medium grade remains visual art direction
and geometry estimates, not high-resolution site surveys.
