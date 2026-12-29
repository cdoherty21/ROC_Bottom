# Exterior utility scenery and fictional underground exploration

## Visible streetscape

ROC Bottom already has exterior street-feature records from its existing Mapillary/OSM and municipal workflows. This change does not fetch new utility-system data or infer service connectivity. It improves the appearance of visible wooden poles and flush road/sidewalk covers, with locally produced wood grain, a few deterministic weathered visual variants, modest crossarms, fittings and insulator silhouettes, and detailed cast-metal decorative covers and grates. Pole positions remain the existing exterior observations, not newly guessed positions. Pole height variants are artist estimates and the collision column matches the corresponding model height.

The renderer may draw one (Low) or two (other modes) thin, gently sagging strands between very unambiguous nearby same-curb visible poles. This is an estimated, non-operational streetscape silhouette, **not a utility network, surveyed cable topology, technical specification, or proof that a connection exists**. Candidates must agree with nearby road-facing orientation, curb side, grade and spacing and pass samples against loaded roadway surfaces and building solids. No guessed street crossing, service wire or other connectivity is introduced where evidence is absent or ambiguous; an individual pole may remain unwired. The visual spans are computed at runtime from existing streamed observations, not exported as a new infrastructure data set. Existing surveyed manholes and drainage grates remain solely visual surface objects with no actual access interaction or underground connection.

The pure utility_visual_core.mjs tests artificial pole examples; utility3d.js batches the estimated cable silhouettes into one instanced 3D draw plus one thin silhouette draw for subpixel continuity and reconciles only when exterior chunks change. Low mode caps the mesh budget and uses fewer segments; no change to live map, roads, routing, photo assets, shadow quality, or traffic.

## Brickworks Galleries

Open **Pause → Fictional sewer tunnels** while on foot in free roam or story street gameplay. This opens an original, deliberately non-geographic underground game area. WASD/stick moves, mouse/arrow keys look, and Esc or **Return to city** restores exactly the exterior gameplay state. Touch movement buttons and drag-look are available. There is no real-world entrance or access guidance, mapped sewer route, actual subsurface infrastructure location, operational control, or real-world sewer dimension. No existing real manhole or drain opens into this stage. Historical subway work is independent.

The separate art scene has interconnected fictional chambers and galleries, brick arches and mortar, concrete ribs, rusted decorative pipe stubs and grates, damp surfaces, shallow animated water, diffuse lamp pools and fog. Environment geometry is batched and lights are bounded; no paid asset or API is required. The normal exterior simulation is frozen while this stage is active. Its small isolated Rapier WASM world uses an actual capsule character controller against floor, wall and decorative solid shapes, then is disposed on return. It does not alter real map saves, inventory, missions, player position or the exterior physics world.

## Verification

Run python tools/vendor_rapier.py, node tests/test_utility_visual.mjs, and node tests/test_sewer_scene.mjs. Cases include same-side decorative strand selection, duplicate/no-crossing/unknown/grade exclusions, true cable sag, matching pole collider height, flush covers, all fictional chambers connected, physical wall block/slide, and repeat-entry teardown. The same regression suites are invoked by the standard Node gameplay suite.
