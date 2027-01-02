# Model budgets and separate hero details

ROC Bottom already has multiple production paths. The browser's authored street
bench, hydrant and stop sign are quantized LOD2 assets, not five-million-triangle
AI meshes. Current pinned main (598d66ef) measurements: 1,592 / 1,654 / 480
triangles, respectively, with UVs, normals and tangents. Leave them alone unless
a measured rendering issue warrants a new candidate.

The reconstruction authoring path in `tools/blender_recon.py` already builds
separate LOD0/1/2 geometry with Blender decimation at configured budgets, exports
FBX/GLB and keeps separate footprint collision. Preserve source geometry and the
highest approved detail. A reduction in triangles is not evidence of the
same appearance.

## Safe authoring gate

- Inspect an individual asset before choosing a triangle target:
  `python tools/characters/asset_budget.py models/street/bench.glb`.
- Static assets: retain the source model and generate a separate LOD through
  the existing Blender reconstruction workflow (or manually retopologize).
  Keep all material divisions and textured UVs, pivots, scale, mapped outline,
  collision and normal maps. Compare the candidate:
  `python tools/characters/asset_budget.py source.glb --compare-lod candidate.glb`.
  This checks static primitive/material/UV roles and triangle savings, **not**
  visual equivalence. Inspect matched images at actual gameplay distance and
  close-up, in multiple light conditions; verify silhouette, UV seams,
  normal-map orientation, texture sharpness and collision. Reject regressions.
- Deforming characters: never apply an indiscriminate triangle reduction.
  Rebuild clean joint and facial loops, transfer weights and morphs explicitly,
  and compare neutral, expression, walk, seated and action poses on the
  exact original skeleton. If any shape or skin seam breaks, retain the approved
  asset. A generic target of 100k triangles isn't a meaningful quota for every
  asset (the existing actors already have far fewer).
- The existing cast already splits skin/body, facial/head geometry, neck
  projection, eye details, mouth and garment meshes. `build_cast_body.py`,
  `build_human_heads.py` and `build_cast_wardrobe.py` are independent licensed
  generic authoring passes. Their head and body must retain the shared 65-joint
  bind rig, compatible neck fit and independent face morph controls. For a
  user-approved future likeness, use separate head and full-body references
  in a private local authoring workspace and matched front, three-quarter,
  side, back and pose checks; never publish the reference images or claim an
  exact scan. Only explicitly approved, game-ready derivatives enter the repo.
  Existing wardrobe/profile appearance remains unchanged by this tool.

## Exact, reversible storage optimization

`python tools/characters/asset_budget.py models/cast/human-body-male.glb --candidate /tmp/male-packed.glb`
writes a **new** file (never overwrites). The current candidate optimizer narrows
dedicated uint32 indices to uint16 when the maximum index fits. It changes
no triangles; every decoded index in original order, every unaffected binary
buffer view (including UVs, normal maps, morphs and bind weights), and all
other JSON values are verified exactly. It does not change external textures
or rewrite compressed/extension assets. This is storage savings, not claimed
frame-time improvement or triangle decimation. Candidate verification is automatic. The production static-site build calls
`--pack-cast` on the already-copied four approved generic head/body meshes,
checks source manifest hashes and exact staging copies, validates all four
before overwriting any staged file, and preserves every source asset. The
existing Pages workflow already creates a new root commit for each release,
so this adds no duplicate tracked source GLBs or retained Pages branch history.

Actual pinned generic male body: 1,155,432 -> 994,896 bytes (160,536 bytes
saved), 26,756 triangles still exact. Male head: 1,269,468 -> 1,156,252 bytes
(113,216 bytes saved), seven primitives, 20 face morphs; every decoded index
unchanged. Bench 71,608 -> 71,608 bytes; its existing compression is retained.
Female body 1,155,332 -> 994,796 bytes (160,536 saved); female head
1,276,820 -> 1,162,456 bytes (114,364 saved). Total raw asset bytes saved:
548,652 in the assembled browser release, not repository history or installed
memory. No source game GLBs were replaced in this pass. Published packing is
subject to CI's actual game load and exact matched head-render tests. No real
likeness references used and no laptop performance claim.

Run `python -m unittest tests.test_model_budget` against the checked-out
licensed public assets. It audits the separate generic heads and bodies,
checks exact compaction, preserves already-quantized street assets and rejects
static candidate claims for a deforming mesh.
