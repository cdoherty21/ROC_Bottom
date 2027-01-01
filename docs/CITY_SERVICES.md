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

## Activity polish
Service arrivals and stops share strict public-road eligibility. Every point of
the short worker approach must be on loaded, clear mapped pavement. Postal and
municipal collection routines prefer nearby rendered mailbox/curb-bin fixtures
when safely reachable from that walk path. These props remain estimated where
source surveys are absent; no real mail contents or collection schedules are
invented. Work crews can deploy one collidable small cone on validated verge
terrain outside the vehicle and pedestrian surfaces. They use role-specific
tools, high-visibility workwear and original helmets, with a bounded inspection
or sweeping beat and return. The role interaction still routes to the same
optional job system and a worker waits through a brief player greeting.

School buses have animated in-envelope folding doors and low-frequency marker
lamps while approaching/stopped; service vans slide a door while stationary and
municipal collection trucks animate a rear panel. Brake/work lamps and the
sweeper brushes respond to vehicle state. No new collision opening or unsafe
boarding of service vehicles is introduced. Fictional roadside assistance can
prioritize a simulated stalled/shaken ordinary vehicle; emergency roles only
show an incident stop/marker response when an in-game traffic incident exists.
This is not a real dispatch or rescue/towing simulation.
