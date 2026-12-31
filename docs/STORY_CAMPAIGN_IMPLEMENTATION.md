# Story implementation status (technical reference, not a script)

The Google Doc and its exact [STORY_BIBLE.md](STORY_BIBLE.md) mirror are the sole narrative authority. This technical index describes actual runtime coverage. It does not add plot, character identities, or private information.

Act I has an authored, sequential browser implementation; the completed browser regression is a release gate. The other acts have no canonical progression. Existing matching staging previews remain isolated and cannot complete a canonical mission or alter a saved campaign.

| Mission | Canonical title | Runtime implementation |
| --- | --- | --- |
| 01 | Morning Shift & Commercial Freight | Act I: dialogue, vehicles, delivery drives and counted equipment interaction |
| 02 | After Hours: Garbage Gladiators | Act I: vehicle and trailer-preparation interaction, cleanout props, unarmed scripted encounter, Pete's call |
| 03 | The Irondequoit Estate | Act I: cleanout, original illustrated discovery scene, Pete dialogue |
| 04 | The Front Yard Dealership | Act I: Mario/Ryan dialogue, two scripted unarmed encounters and designated game vehicle objectives |
| 05 | Always Double Your 11s | Act I: casino arrival, Wilkie dialogue, fixed illustrated final-hand cinematic and narrative debt |
| 06–25 | See canonical Story Bible and title menu | Not canonical gameplay; matching legacy previews only |

## Player flow and saves

- Start from the title menu's Story Mode. Mission 01 starts available, the following four unlock in order, and completed missions are separately replayable. Free roam remains available between missions and when Act I ends.
- The next invitation is a choice on the ROC Phone, not an automatically started mission. Mission checkpoints persist on interactions, periodic driving saves and normal quit. The first mission's prologue relocates to a safe streamed Fairport approach; later mission acceptance leaves the player's movement under their own control.
- Canonical progress uses the independent `roc.story.act1.v1` namespace. Legacy `roc.story.v1` is never interpreted as canonical progress. Completed isolated replays do not write the normal campaign, world or wallet.
- The original $250,000 discovery/loss is a narrative ledger, separate from free-roam money. Legitimate work payouts use existing wallet receipt reconciliation and cannot be claimed repeatedly. The final hand is a fixed story event, not random gambling.
- Vehicles are designated by a stable, saved virtual story token. A nearby loan is available if the assigned vehicle is lost. Arrival requires the correct vehicle and an actually stopped chassis; walk and vehicle interactions still use the existing collision checks.

## Fidelity boundary

This is an authored game-play implementation using the current open-world and character systems, not a reconstruction of actual residences or crime sites. The scene approaches are on the retained real Rochester map; all specific story sets are fictional. The existing sedan, van and pickup stand in for the story vehicles. Marked item handling and trailer preparation are interaction animations, not physically carried equipment or trailer towing. The cash and casino sequences are original illustrated panels rather than full motion-captured cutscenes or walkable interiors. Named actors use the current character pipeline; Anthony is seated with the player in supported group-driving scenes. Later acts, real building interiors, complete cinematics, and specialized vehicle mechanics are not built by this change.

## Engineering and verification

- Canonical Act I implementation: [story_act_one.mjs](../story_act_one.mjs), [story_core.mjs](../story_core.mjs), [story3d.js](../story3d.js).
- Canonical display and isolated preview eligibility: [story_menu.mjs](../story_menu.mjs). Legacy staging data: [story_campaign.mjs](../story_campaign.mjs).
- Unit tests: [tests/test_act_one.mjs](../tests/test_act_one.mjs).
- Current published-road route validation: [qa/check_act_one_routes.py](../qa/check_act_one_routes.py) tests all 15 authored drive legs against the mapped graph. The current reference contains 76,284 mapped roads; the 15 legs cover approximately 109 km of existing roads without shrinking the map.
- Actual browser regression: [qa/check_act_one_browser.py](../qa/check_act_one_browser.py). The test uses collision-safe test positioning for long regional transfers, then performs local real drives, input, animations, arrival checks and interactions. It is not a real-time drive of all 109 km. Browser acceptance requires every mission, checkpoints, wallet receipts, free-roam boundaries, replay isolation and no page errors.

Do not generate narrative from this status document. No allegations, private addresses or procedural criminal detail should be derived from fictional roles.
