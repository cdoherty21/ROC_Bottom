# Walk-through public interior pilot

Riverside is an original representative public foyer and exhibition hall, based on the exterior model already in ROC Bottom and on publicly available venue/event imagery documented in the walkthrough reference register. It is not a measured floor plan or a reconstruction of any private, security, loading or employee-only area. No photo or video pixels are included in runtime assets.

* Existing Riverside exterior location: its public East Main Street frontage.
* Geometry registration uses the exact published model transform and an exact lower-glass face predicate; if that mesh changes or does not decode, the facade remains solid.
* Room, furniture, ceiling, floor and physical capsule mask use the same local authoring coordinate system. The room is part of the outdoor renderer and needs no interaction button, teleport, separate camera, fade, mission trigger or loading screen.
* The visually concealed terrain fragments beneath the hall slab are discarded only on the terrain material of its intersecting tile(s). The underlying source elevation raster, terrain mesh, support queries, roads and outdoor physics are not altered.
* Saved valid room positions wait only during normal game startup for the source facade to become available; ordinary motion does not wait at the door. Missing assets retain solid collision and the safe exterior spawn fallback.

Sibley's existing Mercantile, business lobby and arcade have source-aligned openings and a continuous world floor. This pilot does not expand the older representative upper floors or private offices.

## Act I

Six fictional Act I interiors remain independent local scenes, because their existing dimensions and mission layouts were not designed to fit actual building footprints. When a mission room is the next objective, approaching its marked entrance prebuilds the room. A deliberate walk into the entrance enters without a fade or required E press; continuing through the aligned entrance exits without a fade, while E remains available. The original story wake, local objectives, indoor save records, valid outside anchor, HUD/minimap and companion behaviors remain shared. Walk-through mode stores only a boolean with the existing local save. These rooms are **not yet** continuous world geometry; do not market them as such.

To migrate additional rooms, author a source-appropriate public/fictional footprint, confirm a public threshold aligned to the exterior asset, provide deterministic floor, walls, furniture and opening collision, mask only concealed visual terrain within that footprint, and test real keyboard entry from the street, walking inside, exit, reload and story checkpoint/replay. Private houses use original fictional layouts rather than real interior plans. Do not ship a nominal door, remote warp, loading screen or decorative unwalkable space as a seamless interior.

