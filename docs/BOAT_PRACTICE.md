# Float Your Boat (SM07)
This optional side mission is launched from the existing Irondequoit Bay
public-facing encounter, through the ROC Phone. The actual current published
regional map detail tile does not contain hydro/depth data (coarse 16m terrain,
not surveyed water). The activity therefore opens a separate **fictional 3D
recreational practice basin**, not a mapped real-world launch or full-world boat.
It never changes the player's saved position, car, inventory, or Story state.
There is no main Act IV rescue implementation in this activity.

The practice boat uses metres, a fixed 60 Hz simulation, independent longitudinal
and lateral water resistance, acceleration, reverse, yaw response, vertical
spring/damping, and rounded hull contact with the virtual course boundaries
and actual buoy meshes. Course completion requires passing five ordered gates
and coming to a stop within the finish circle; a successful score can be claimed
once through the normal side-mission reward ledger. Leaving cancels without
payment. The third-person chase and onboard views, keyboard, touch and standard
gamepad input are available without new external assets or paid tools.

The test suite exercises the whole ordered course with a continuously driven
feedback trace (no position shortcuts), fixed-step independence, hull contact,
timer, braking, and existing side-mission payout persistence. Browser smoke
uses the real game entry point and verifies actual controls, view change,
absence of position changes on cancel, and reopen. The standalone basin
geometry and wave motion are representative rather than surveyed.
