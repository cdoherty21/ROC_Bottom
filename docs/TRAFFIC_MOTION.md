# Ambient driving motion
The prior ambient path controller advanced line distance and immediately
switched to the outgoing edge at a shared node. That could rotate a traffic
car by 90° or more in one frame, and jump across different lane offsets.
Player suspension/tyre handling is a separate, existing 60/120 Hz controller.

This pass builds one bounded, immutable cubic connector per chosen mapped
junction. Its start/end align with incoming/outgoing lane tangents, and its
arc-length table controls travel distance rather than raw curve parameter.
Cars slow in advance to a speed derived from the curve radius and a
conservative lateral-acceleration target, including rain/bus effects. Actual
loaded road-surface and structure clearance checks reject unsupported turns.
If a chosen turn fails clearance, try a bounded set of actual feasible
outgoing links (prefer through continuation); retry only at a bounded
interval. Reserve the mapped junction until the active connector clears,
so conflicting arrivals wait outside rather than deadlock mid-turn.
Unsupported routes stop rather than teleport. Existing signals, obstacle
headway, fuel, player collision handling and crowd caps remain in force.

When actual OSM direction/count data supports multiple motor lanes, assign
stable lane slots (with a bike-lane allowance). Split the existing spawn
weight across these lanes, preserving overall modeled demand. Unknown or
too narrow geometry retains the old single safe lane. Cyclists in an adjacent
parallel bike lane do not unnecessarily hold motor traffic; the real
footprint collision guard remains active. This is not a survey
of exact lane widths, and does not invent lane changes or wandering.
Mapped bends use a short centred tangent so heading/offset do not snap.
Near-car front wheels steer from accepted yaw rate; body pitch and roll
follow accepted speed change and lateral acceleration. No new meshes,
textures, physics bodies or paid API. The player's existing 60/120Hz
controller and bridge/curb/CCD functionality are deliberately untouched.

Limitations: no autonomous highway graph expansion, no multi-lane lane
change AI, no claim of zero contact in every junction, and no intentional
player-impact mechanics. A mapped road turn whose clearance fails must stop
or retire off-camera rather than drive through structures or sidewalks.
