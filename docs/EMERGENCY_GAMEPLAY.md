# ROC OS emergency services (browser prototype)

All emergency calls and incidents are fictional local simulation. There are
no telephone URLs, external APIs, actual municipal dispatch rules, station
staffing or real emergency response schedules. A separate exterior landmark
catalog is not used by the response system.

## Player controls

In outdoor free roam, open ROC OS with K and select Emergency. Choose Fire
service or Police assistance. One local request can be active at once; the
phone acknowledges queued requests, and the world announces a response.
The existing traffic simulation chooses a hidden, safe local traffic arrival
and a verified walkable service stop. Ordinary traffic and Greg's existing
winter workers retain their caps; a requested response may use one bounded
extra vehicle slot. One crew member reuses the existing worker simulation and
returns to the truck. The fire visual and suppression are temporary game
effects; there is no spreading or destructible-building simulation.

A stopped fire truck can be acquired with normal E occupied-entry gameplay.
The fire truck shares the existing heavy vehicle footprint, wheel support,
fuel, steering and vehicle-save structure. Hold Y (Square on controller) or
the visible Spray water button. The stylized water particles can extinguish
the small fictional incident or briefly knock down an eligible fictional
adult pedestrian using the non-graphic recovery animation; crew and school
personas are excluded. The water is deliberately a game-only interaction.

## Testing and scope

Run `node tests/test_emergency_core.mjs` and
`node tests/test_city_services.mjs`. The isolated browser QA runs the actual
phone, production traffic controller, and stages a fire truck for a normal
entry/spray/save review. No permanent player progress or real calls are made
during QA. No paid assets or services are used.
