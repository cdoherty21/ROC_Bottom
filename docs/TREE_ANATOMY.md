# Representative Rochester tree anatomy

The current tree inventory and LiDAR dimensions are unchanged. This is a close
art refinement, not a surveyed reconstruction of individual trees or an
external full-tree scan.

- The existing real CC0 Poly Haven [Tree Bark 03](https://polyhaven.com/a/tree_bark_03)
  diffuse/normal/roughness library remains the trunk's shared material. Its
  diffuse photograph already contains the bark's albedo; a gentler neutral
  multiplier (sRGB #DED7CC instead of #B3A596) avoids over-darkened
  texture without adding illumination or flattening shadow direction.
- Parallel-transported continuous taper rings reduce twist/seams in close
  trunks, branches, side limbs and terminal shoots; two additional lower
  stem rings refine the existing flare, and main limb collars broaden the
  transition into the parent.
- Fine forks on one third of broadleaf terminal shoots add winter detail
  within the existing foliage spray radius. Independent deterministic
  detail RNG leaves every existing leaf position, crown height/width,
  near-tree cap and all far/dist geometry unchanged.
- Modest stable bark tints reflect representative genus tendencies in the
  existing inventory (e.g. the gray bark of maple vs dark furrowed oak),
  not a claimed actual bark measurement or species-specific scan. See
  [Penn State Extension, Ten Important Hardwoods](https://extension.psu.edu/from-the-woods-ten-important-hardwoods).
  The same tint is used across LODs. No additional textures, materials,
  shadow passes, draw calls or startup network dependencies.

Near total triangle increases across five archetypes: +546, +498, +630,
+498, +264, respectively (~4.0–8.6%); with existing 12 Low and 36 Auto caps
the theoretical maximum is +7,560 and +22,680 near triangles, respectively.
Far/dist triangle counts and every leaf mesh are unchanged. Geometry and
stable dimensions are tested in `tests/test_vegetation.mjs`.
