# Act I cinematic visual pilot

This visual-only pass improves original fictional set dressing and presentation inside the existing native browser cinematics. It is deliberately a prototype polish pass, not photoreal production art or a new engine. The approved native cast, 65-bone rig, 43 clips, gameplay/interior layout and collision, dialogue/score triggers, story state and canon are unchanged.

Changes: set-local motivated lighting with the existing light budget; calmer actor contact shadows; modest generated wood, textile and concrete relief; frosted window dressing, sculpted bed quilt and pillows, framed art; fictional cash-stack artwork; lot sign, glazing and parking dressing; original decorative casino felt; conversation master and subsequent close/over-shoulder shots; seated two-person loss reaction. No new external asset files, private photos, postprocess blur or global quality rewrite.

Actual browser QA used the prior director/art and the same game's native actors and renderer, with exact baseline-camera screenshots plus a separate final-directed-camera shot. The native campaign entered through Menu → Accept → bedroom wake → actual walking → E cinematic → pause/replay → Escape without checkpoint advance → E → complete exactly once. Other five same-story scene captures did not alter campaign state. Both Low and Auto passed the final standalone review (53166480360) and the merged-score union review (53167288001). No JS/WebGL errors reported. Standard software-renderer screenshot timings are not FPS or HP hardware measurements.

| Actual scene | Original / matched candidate draw calls | Original / matched candidate triangles |
|---|---:|---:|
| Bedroom | 51 / 54 | 53,614 / 55,020 |
| Breakfast | 70 / 71 | 103,634 / 104,212 |
| Cash/ledger | 89 / 90 | 99,384 / 99,396 |
| Recognition | 108 / 112 | 176,952 / 176,990 |
| Final card | 97 / 97 | 124,314 / 124,314 |
| Loss reaction | 66 / 66 | 122,752 / 122,752 |

All comparisons use actual runtime geometry and actor art, not mockups. Matching-camera increases are at most four draw calls and 1,406 triangles. The new directed camera may change visible geometry; maximum reviewed scene was about 177k triangles. Browser laptop FPS and photoreal target remain unverified. A later material/geometry/animation production pass is still needed.

Retained one-shot harness: `qa/stage_published_runtime.py`, `qa/stage_film_visuals_review.py`, `qa/check_act_one_film.py`. Original pinned published fixture ref `1ad0b970115cb7ec81851caa1cb42af145af62d5`; original visual baseline `10ba02d3fd72950cf279bc1ed2664c40bf5f6762`. Stage a published release checkout in work/live, then run both stage helpers and `python qa/check_act_one_film.py work/main-fixture qa-act-one-film-low low` (or auto). The temporary branch-scoped CI workflow was removed after successful review. Real matched screenshot sheet delivered separately.
