# Visible pavement art (representative surface detail)

Existing street surfaces already use historical NAIP tone maps, CC0 asphalt
aggregate scan, and photo-derived line/crack observations. This pass replaces
the raised procedural cover/grate art with a photographic **flush visual decal**.
It is not a sewer, drainage or utility network model; no below-ground geometry,
access logic, provider, connectivity or operational information is inferred.

## Free source art

All three source archives were downloaded directly from ambientCG, under
[CC0 1.0 Universal](https://ambientcg.com/license) (public domain,
redistribution permitted). Source images are surface photogrammetry:

- [Manhole Cover 005](https://ambientcg.com/view?id=ManholeCover005) — cast
  round cover photograph, opacity and GL normal.
- [Manhole Cover 009](https://ambientcg.com/view?id=ManholeCover009) — second
  round cover with natural weathering.
- [Grate 002](https://ambientcg.com/view?id=Grate002) — cast grate photograph.
  Dark photographed recesses are surface art only, not modeled openings.

The 1K-JPG Color, Opacity and NormalGL maps are cropped and assembled with
original soft grit masks in a 1024² shared WebP atlas. No originals or physical
displacement maps are shipped. Reproduce via
`python tools/make_road_surface_atlas.py /path/to/unpacked/asset/folders models/street`.
The color atlas is used in both modes; Auto optionally loads the normal atlas.
Images load asynchronously, with a painted flat fallback and no startup wait.
Decoded images replace the fallback texture identity on both shared materials
and any already-illuminated tile clones; paint remains above the decal.

## Placement and budgets

The existing 947 photo-detected manhole and 171 drain public **surface**
records remain the source-priority candidates. Coordinates are not corrected,
invented or moved to likely sewer locations; points unsupported by the current
road/walk/lot triangles are skipped. Rendered art is representative, not
a match to the individual actual lid. Sparse cosmetic estimates decorate
ordinary road surfaces where observations are absent; grates require an
actual adjacent rendered walkway, and estimates avoid painted markings,
bridge decks, water, buildings, junctions and nearby observations. They are
not survey data and are never stored as hidden network or collision records.

Every decal polygon is clipped against the exact source ground triangle(s)
with height interpolated from that triangle, lifted only 3 mm for visual
depth precision. The atlas supplies appearance, not a physical lip/trip
hazard. One batched decorative mesh per populated chunk, no added lamps or
physics, with existing ground-light receiver registration. Strict caps:
28/48 observed details, 6/11 estimated covers, 6/11 estimated grates and
8/14 local stains per Low/Auto tile; 800/1600 total triangles maximum.
Partial seam/core/unsupported observations are conservatively omitted.
