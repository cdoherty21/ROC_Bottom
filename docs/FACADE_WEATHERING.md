# Lived-in facades: water, wear and climbing vegetation

The ordinary medium-grade families remain attached to their original mapped
footprints, surface materials, source height evidence and collision geometry.
This pass adds **representative** material weathering, not individually observed
property conditions. Existing individually matched/photo/exported buildings
remain authoritative and never receive inferred facade weathering.

- Water runoff below the existing painted window glass/recess mask, broken by
  surface grain and streak patterns. No stains are painted on glass, blinds or
  reflections. House bay coordinates supply the sill area directly.
- Lower-wall dampness/splash/contact grime rises irregularly from the actual
  building base, then fades. Mineral staining/efflorescence is restricted to
  masonry; paint/board/metal weathering uses a different finish-loss response.
- Existing date tags (`start_date`) and historic 2012 assessment-era hints take
  precedence over representative architectural family age. Modern buildings are
  deliberately much cleaner. Randomness is deterministic per building and wall
  endpoints; north-side exposure and screened faces affect wear strength.
- Ground-connected ivy is restricted to suitable older stone, brick, concrete
  and board material. It tapers and branches from a local root, avoids shop
  fronts, adjoining walls, covered edges, upper tiers, roofs and glass. Each
  plant uses a photo-derived leaf texture instead of a uniform green decal.
  The actual plant locations are explicitly illustrative, not remotely surveyed.
- Ordinary special-form opaque walls receive the same material-age/grime
  response but no inferred climbing ivy. Individually authored buildings are
  unaffected. Modern glass, signs, glass windows and emissive materials remain
  under their prior render behavior.

## Free real photographs and reference

`cloud/medium/weathering-sources.json` records the CC0 ambientCG [Leaf Set
029](https://ambientcg.com/a/LeafSet029) source ZIP, SHA-256, public CC0 license
and derivative. A 512x512 transparent, reusable ivy tile (117 KB) uses the
actual photographic leaf alpha/venation and a deterministic composition with
thin stems. Rebuild offline with `python tools/build_facade_ivy.py
LeafSet029_1K-JPG.zip cloud/medium/facade-ivy.webp`. The existing eight verified
CC0 Poly Haven material photographs provide physically relevant surface grain
and broken stain detail; the National Park Service preservation brief on
historic masonry was consulted for moisture/maintenance context. No private
images, address labels, provider fees or runtime imagery calls.

## Low rendering constraints

8 bytes of compact per-vertex weather input (`Int16` centimeters and a
millesimal weight), attached only to ordinary wall batches. No new geometry,
collider, per-building draw calls or per-building textures. The near material
shader uses the existing shared 216 KB medium atlas and two window-mask taps
for short/long runoff; leaves require one additional texture sample only in a
rooted canopy, 117 KB shared texture (1 MiB decoded plus mipmaps). Weathering
fades with the existing low/auto photo-detail range, preserving the far LOD.
Existing `onBeforeCompile`/shader program keys, ground-light receivers and
scene lighting remain separate and preserved. Device-dependent actual GPU
frame rate requires a real laptop test.
