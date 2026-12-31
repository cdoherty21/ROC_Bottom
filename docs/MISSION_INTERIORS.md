# Act One mission interiors (technical runtime reference)

The Google Doc / exact Story Bible mirror remains the only screenplay. These are original fictional gameplay rooms linked to the already validated public exterior approaches, not surveyed floor plans. Mario's dealership remains his outdoor front lawn; none of the route destinations changes.

| Room | Indoor objectives |
| --- | --- |
| Fairport home | Prologue conversation with Lauren in the living area, Wilkie in the kitchen |
| RSF staging hall | Clock in and prepare two marked equipment units |
| Greece receiving bay | Unload two marked equipment units and confirm the delivery |
| Pittsford cleanout | Marked item work before the outside rival encounter and after the call |
| Irondequoit house and basement | Walk down 15 treads to the basement, complete three marked work items, discover the narrative cash and ledger |
| Genesee Crown | Speak to Wilkie, walk to the fictional table for the predetermined narrative final hand, speak to Anthony on the way out |

The existing campaign objective, wallet and car IDs are unchanged. The normal E / Use interaction opens a mission portal only when the exterior player is safely near the marked approach; no actual private property entrance or interior is inferred. The occupied room uses its own scene and local metric position. WASD/left stick, right-stick/mouse look, V camera view and E interaction are available. The normal exit is the marked entrance foyer. The original city position and vehicle remain parked outside; a blocked exit is retried on a valid nearby walking surface.

The authoritative geometry is story_interior_core.mjs. Floors, 15 stairs, solid wall sections, furniture footprints and step-up/slide collision use the same metric room layout. story_interior_art.mjs renders scene-local original materials and furniture with bounded batches and lights. story_interior_runtime.js reuses the existing animated hero rig. The original story layer handles dialogue and work counts at local interior positions. Handled props are hidden from both art and collision. The normal campaign save embeds a bounded optional room position while retaining the actual exterior anchor; old saves and replay isolation remain compatible.

These are playable authored rooms, not a claim of exact architectural reconstruction or full physical carrying/towing simulation. The last hand is a fixed fictional narrative loss. Unit tests cover reachability of all 19 item/dialogue targets, exits, actual capsule slide and stairs, and save validation. The browser regression drives and interacts through the normal game, enters, walks and exits rooms, tests a physical wall, reloads indoor checkpoints and validates independent prior save and wallet invariants.
