# Building the places of the story

The owner's script is [STORY_BIBLE.md](STORY_BIBLE.md). It is synced from a Google Doc and will keep changing in detail, but the rough story line stays (owner, December 28, 2026). So buildings are picked in the order the story needs them, and nothing is modelled that depends on one line of dialogue.

**Before every batch:** read the bible again and compare it with this list. If a place was renamed or dropped, change this list first.

| Order | Place in the story | Missions | Where | State |
| --- | --- | --- | --- | --- |
| 1 | RSF Restaurant Supply warehouse | 1, 2, 7, 11, 18, 21 | 707 North Street | Built (`rsf`). The campaign's North Street missions start there |
| 2 | Connor's house | 1, 2, 16, 25 | Crescent Road, Fairport | Built (`crescent`), on the phone's map as Connor's house. The missions still start on Franklin Street downtown: the real drive is about 12 km each way |
| 3 | The Genesee Crown, a made-up casino | 15, 22, 23 | Parcel 5, East Main Street | Outside done December 29 (`sites/casino.py`): hotel tower with a crown, dock, ramp door. Inside still to do: gaming floor, vault, two parking levels |
| 4 | Inner Loop, the sunken expressway | 24 | City | Road exists; check that the box truck can drive the whole run |
| 5 | Dinner in Penfield | 6 | Penfield | Map does not reach it yet. Real restaurant in the script: use a made-up name unless the owner has permission |
| 6 | The front-yard car dealer | 4, 17 | Webster, off Plank Road | Map does not reach it yet. Private home: a similar house, not the real one |
| 7 | The bookmaker's ranch house | 3, 19 | East Ridge Road, Irondequoit | Map does not reach it yet. Made-up house |
| 8 | Pittsford estate, Mendon cul-de-sac | 2, 5 | Pittsford | Partly on the Fairport map. Made-up houses |
| 9 | Delivery stop on Route 104 | 1 | Greece | Map does not reach it yet |
| 10 | Scrap yard, Waste Ninjas yard, freight terminal | 2, 9, 13 | City west side | Made-up yards on real industrial land |
| 11 | Dawn on the lake | 25 | Lake Ontario shore | Map does not reach it yet |

**Script update of December 29, 2026:** mission 1 is now the morning drive from the house to the warehouse, then the first delivery; the evening job with the trailer became mission 2. Both ends of that drive exist now (about 14 km). The old mechanics are retained internally for testing. Earlier missions that do not match the source are not selectable from Story Mode.

Between story places the downtown list in `NEXT_SESSION.md` continues.

**Rules for story places**
- The synced [STORY_BIBLE.md](STORY_BIBLE.md) is the sole narrative authority. Runtime staging is not a competing story; only matching partial mechanics are made available as clearly labeled previews. Use the exact source cast names, no private identifying details or real-world allegations.
- Model the outside of a private home only when the owner asks for that address.
- Buildings the street map does not know: take the outline from the state's building footprints and set `unmapped=True` in `SITE`. The game then adds outline, name and collision itself.
- `story_sites.mjs`: when a place is built, move its site there, set `provisional: false`, run `node tools/story/check_routes.mjs` and give timed drives a fair limit for the new distance.
