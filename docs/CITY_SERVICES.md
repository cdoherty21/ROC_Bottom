# Living Rochester: civic service routines
The browser prototype uses **fictional** service schedules and original game branding.
Existing source map tags identify residential footprints, driveways, public-road
segments, commercial and public school/park areas. They do not represent actual
mailbox surveys, routes, stops, staff or school timetables. The school building
family in the existing exterior system is retained. Estimated mailbox and curb
bin placement is conditional on mapped driveway/home geometry, surface clearance,
water, existing assets and validated ground. No private access or child actors
are added.

The 15 roles share existing capped Traffic arrivals, turn geometry, existing
walkable pavement, player collision tests, rig, and actor population. Each role
uses a within-cap source-appropriate arrival, with at most two active service
vehicles and a maximum of one service worker. Stops are bounded on eligible
surface-street segments only; workers use a short clear public footpath and
return. Spring sweeping and winter salt trucks move continuously; winter salt
requires snowy weather. No actual emergency dispatch, live school transport,
technical utility simulation, mail contents, or physical tow simulation.

Original material-batched models distinguish school bus, step-van postal and
parcel fleets, municipal recycling, commercial supplies, utility, construction,
landscaping, parks maintenance, roadside assistance, fire and medical response,
spring sweepers, autumn leaf collection, and winter maintenance. Existing
commuter/jogger/bike and park/dog behavior remains in the existing crowd system.
These are browser-game-grade assets, not camera-scanned real fleet trucks.

Use E near a stopped service vehicle or worker (not moving vehicles) for a
role-specific greeting. In free roam between protected activities, nearby workers
can introduce five curated one-off public-event/volunteer jobs using the original
Side Missions phone, accept/later/decline, objectives and idempotent wallet
receipts. These do not add a Garbage Gladiators career. A finished task cannot be
claimed again. The five curated task areas reuse existing validated walkable
public mission points. No real delivery or infrastructure manipulation occurs.

The current basic worker animation adapts the existing rig's arm IK for
carrying/inspection. The system is a foundation for more elaborate individual
animations and more distinctive public-work set pieces.
