# Regional road and grass appearance

This is representative **visual** weathering, not a new survey of cracks, potholes,
plant locations or road widths. Measured USGS/NAIP road tone, photographed
manholes/cracks/paint, existing CC0 asphalt aggregate and grass scan, terrain heights,
road polygons, routes and colliders remain unchanged.

- The asphalt material varies the existing fine aggregate sample in world space
  (Low still uses one aggregate texture read), with restrained uneven binder
  tone, rare repaired-looking areas and soft fine seams. On tiles with measured
  aerial tone the extra representative wear is damped; real defect geometry
  remains separate. Rain and snow still use the existing weather pipeline.
- Verified ordinary paved road polygon outer edges may receive small, discontinuous
  gravel/soil films, not road widening. Both sides must match actual rendered
  support and natural ground, with no sidewalk, curb, parking, plaza, airport,
  bridge, water, building or agricultural mask overlap. The film samples actual
  terrain/road heights within 4 mm of the support, rejects steep or discontinuous
  triangle crossings, has no physics, and is batched as one shared-material mesh
  per participating tile. Low/Auto caps: 160/300 segments, up to 1,280/2,400 triangles.
- Previously dense ground-level blades appeared only in explicit mapped lawn
  polygons. The globally capped fixed-position blade pool now also serves verified
  unpaved verge bands in existing procedural green terrain, excluding building,
  crop, road, parking, true curb, photo and water masks. Newly pinned public-domain USDA NAIP
  ground-cover evidence also takes priority: cells classified as pavement are
  excluded from the added verge clumps and films. Unmapped individual grass
  plants or species are illustrative, not claimed as surveyed. Existing agricultural
  tile pigment is preserved. Near grass now has an original 256×128 tapered-leaf alpha atlas on three bent cross-cards (12 triangles instead of 18 per previous instance), with stable clump height and muted colors; no extra render pass. Ground grass visual tint uses the existing licensed scan,
  nonperiodic local variation and seasonal fades; no new imported textures or
  storage costs.
