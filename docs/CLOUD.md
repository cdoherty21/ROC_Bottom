# Working without the desktop

Owner direction, December 28, 2026: ROC Bottom launches directly as a game. No player-facing Studio, separate preview buttons or local installation. Edit from a cloud session; test and publish the single shared game from GitHub.

**Play:** https://cdoherty21.github.io/ROC_Bottom/ (needs GitHub Pages switched on once: Settings → Pages → Source → GitHub Actions).
The old Sibley Square research preview remains accessible by its historical URL but is not part of the game menus.

## How it fits together

| Piece | Where | Made by |
| --- | --- | --- |
| Game code | `main` | you, in any session |
| Real Rochester map | branch `map-data` | `.github/workflows/map.yml` → `tools/cloud_map.py`, on GitHub's machine |
| Generated browser release and reuse cache | branch `gh-pages` | `.github/workflows/web.yml` → `tools/cloud.mjs build`, after every relevant push to `main` |
| Public game | GitHub Pages | `.github/workflows/pages.yml` deploys the verified generated release through the official Pages action after successful browser/map builds |

- `cloud/static_api.js` answers every `/api/...` address from files, so `play3d.js` and the rest run unchanged. `cloud/gps_core.js` does the GPS routing in the browser. `cloud/touch.js` adds thumb controls.
- `map-data` and `gh-pages` are generated and force-pushed. Never edit them by hand.
- The map rebuilds only when its own code changes, or by hand: Actions → Build the Rochester map → Run workflow. A failed build never triggers a replacement live deployment. The Pages workflow can also redeploy the most recent valid generated release manually; don't force-push an empty branch or deploy the synthetic proving ground.

## In a cloud session

    node tools/cloud.mjs map                      # real map from GitHub into .cloud/map (ignored by git)
    node tools/cloud.mjs serve                    # http://127.0.0.1:8790
    node tools/cloud.mjs shot out.jpg             # picture at the spawn; add x y yaw pitch h fov, or names from qa/views.json; --phone, --auto
    ROC_URL=http://127.0.0.1:8790 node tools/roc_regress.js run mylabel     # the saved QA cameras work too
    node tests/test_cloud.mjs
    python tools/verify_game_launch.py            # optional Playwright check of actual desktop/phone menu and game

Open the pictures, then push to `main`. The site updates automatically after the browser build and Pages deploy succeed. A running building bake is not interrupted by another source edit: the latest pending job checks out current main when it starts, including a delayed map workflow callback. Releases package the pinned source, generated landmarks, and one map snapshot together; `/release.json` records the actual source (not the workflow trigger) and map source revision. Allow a few minutes or longer for new landmark bakes and verify the manifest before reporting a new version live. `node tools/cloud.mjs proving` makes the synthetic map if `map-data` cannot be reached; never call it Rochester.
Rendering in the cloud is software only. Never report its frame rate.

## Left out of the published map

NYS aerial photos and the pavement tones measured from them (redistribution rights not reviewed), the County street relief (puddles and dips), Mapillary photos and cracks, video and photo facades, and everything from the owner's own files. The game falls back to its own ground, roofs and painted looks. Map data on GitHub is allowed on the `map-data` branch only, by the owner's December 27 direction; raw downloads still never go on GitHub.

## Retired desktop workflow (kept for recovery)

The old desktop and Unreal tooling remains in source control for future native development and recovery only; the game does not need it. The public site uses `cloud/game_files.json`, an independent allowlist. Register new browser modules there (and in the legacy local route table only if needed). `START-ROCBOTTOM.cmd` opens the public game, not the editor. Do not delete a desktop checkout until untracked photos, videos, Unreal projects, local map caches, and work not pushed to GitHub have been backed up. Browser saves are specific to the site's browser origin.

## Game art and updates

The same theme covers startup, title and loading. When the owner supplies Gemini art, follow [artwork guidance](../cloud/artwork_README.md); do not substitute unrelated artwork. All approved artwork is versioned with the game.


Browsers keep GitHub's files for about ten minutes. `cloud.mjs build` puts one version (`?v=`, a hash of the entire assembled release) on every script, import and photographic building file, and versions map/chunk requests, materials, props and game JSON to prevent stale browser cache reuse on a fresh load. A release manifest records the version of the actual published site. The title menu checks it periodically and offers a reload when a new release becomes visible; an active game is never automatically reloaded. The page itself can still be cached for around ten minutes. Reopen/reload after publication if needed. Existing sessions are not forcibly reloaded; GitHub Pages URLs are not immutable retained versions, so start a new session after an update to get the latest world. A failed map download now fails the publish job rather than replacing the real city with a synthetic proving ground. A browser without WebGL 2 (the cloud browser is one) gets a plain message instead of an endless loading screen, so the live game cannot be played there.

## Modelled buildings

They are generated, so `main` holds only their code. A new session runs `node tools/cloud.mjs map` and `node tools/cloud.mjs buildings` once. The publishing job bakes what changed: about one to four minutes a building, nothing when none changed. Everything runs on GitHub's free plan for public projects.
