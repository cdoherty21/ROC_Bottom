# Optional anatomical story-character head assets
The two lightweight head templates are derivatives of the public-domain CC0
Vitruvian character (Sean Buckley and Olaf Delgado-Friedrichs) distributed by
CharMorph, and the public-domain VitruvianGodot head/skin/eye exports. No code,
protected models, personal photos, photo-derived texture pixels, or private
source materials from the user's photo references are included.
- char base/targets: https://github.com/Upliner/CharMorph-Vitruvian (CC0 declared in config.yaml).
- portable face, eye, mouth, roughness/normal maps and FACS head: https://github.com/ibrews/VitruvianGodot
- source license statement: https://github.com/ibrews/VitruvianGodot/blob/main/NOTICE.md
- original contributors: Sean Buckley (shape, textures and morphs), Olaf
  Delgado-Friedrichs (Antonia base), SirMaxim (skin LUT), Upliner (original
  rigging), Mindfront (eyebrows), J Hill (eye textures), and VitruvianGodot
  (Alex Coulombe Presents, derived CC0 portable character assets).
- game skeleton and 43 existing clips: game’s previously credited Quaternius
  Universal Base Characters / Universal Animation Library, unchanged.
- hair and brow cards: existing CC0 MakeHuman assets, see LICENSE.CC0.md.
- New neckline ultraviolet projection, pose-preserving weights, tint material,
  scalp-fitting and fringe geometry: original ROC Bottom conversion.
The generator in tools/characters/build_human_heads.py accepts a local source
directory containing the pinned CC0 source head, selected vit_*.png textures,
original vertex coordinates and licensed L2 morphs in upstream/morphs/L2/.
Rebuild with Python (NumPy, SciPy, Pillow): python tools/characters/build_human_heads.py SOURCE_DIR models/people models/cast. Existing native GLBs must remain unchanged.
These are artistically reference-informed fictional game models, not scans or
verified likenesses. They are intended for named actors, not unrestricted crowd.

## Optional V4 full natural garment-fitting body
The two human-body-*.glb files are derived from the exact already licensed
MakeHuman full anatomical base mesh, race/sex macro targets and rig weights
at https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data
(core graphical assets CC0). They use the same existing Quaternius bind mapping
as tools/characters/build_native.py. Source skin texture remains the existing
generic CC0 MakeHuman skin map in models/people (not a new photo). The two tiny
normal maps are fine-frequency gradients derived from that same existing skin
texture. Original game wardrobe geometry is fitted to this natural body and
covered skin is cut away. Shoes are the already licensed native shoes.
Rebuild: python tools/characters/build_cast_body.py SOURCE_DIR models/cast,
where SOURCE_DIR matches build_native.py's existing licensed source layout.

V5 geometric short-hair grooms, feathered edges, eyebrow fibers, and bounded closed-mouth expressions are original local procedural meshes. They use no new third-party texture or personal photo pixels. Female long-hair cards remain the previously credited MakeHuman CC0 assets.

## V6 original CC0 wardrobe asset fitting
Source is the official MakeHuman System Assets CC0 pack:
https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
The individual selected .mhclo assets explicitly declare CC0. Includes real
sports tops, shorts, collared shirts, tailored suit, sneakers, puffer,
blouse/skirt and tank ensembles. Source textures are generic clothing
diffuse/normal/AO maps; original local texture tints and abstract patterns
are not personal clothing photographs or commercial logos. Compressed
binary geometry is lossless gzip; native bind matrices and 65 bone order
are unchanged, and generic crowds do not load these assets.
V6 individual face forms are artist-directed approximations of authorized
references. No raw source photos, photo texture pixels, landmarks, or
external face inference model are included. Local beard fibers and fitted
cap geometry are original; existing CC0 MakeHuman hair materials are reused.
Rebuild with tools/characters/build_cast_wardrobe.py and the source pack,
existing native model source and licensed MakeHuman system asset tree.

## V7 individual anatomical fitting
The original V6 wardrobe bundles, textures, weights and bind transforms are
unchanged. V7 adds a smooth, bounded artist-directed anatomical operation
on the existing CC0 face template: skull/temple/cheek/jaw/chin, nasal contour,
lip shape, ears, and forehead; the neck seam remains fixed. Authored blink
deltas are transported through the same deformation, and the proven V6
eyeball/lid alignment is preserved after visual review. The cap's lower
band now closes the visible crown-to-visor seam. Reference study used only
the user's 22 labeled photos locally (network blocked); no photographs,
photo-derived texture pixels, individual landmark arrays, biometric
templates, or detection models are shipped. No exact personal scan or
verified identity claim is made. Greg/Nina/Callahan remain text-directed.
