# Working without the desktop

Owner direction, December 27, 2026: the whole game moves off the desktop. Edit it from any cloud session; test it in a browser from GitHub.

**Play:** https://cdoherty21.github.io/ROC_Bottom/ (needs GitHub Pages switched on once: Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`).
The Sibley Square preview is at `/sibley-square/`.

## How it fits together

| Piece | Where | Made by |
| --- | --- | --- |
| Game code | `main` | you, in any session |
| Real Rochester map | branch `map-data` | `.github/workflows/map.yml` → `tools/cloud_map.py`, on GitHub's machine |
| Finished site | branch `gh-pages` | `.github/workflows/web.yml` → `tools/cloud.mjs build`, after every push to `main` |

- `cloud/static_api.js` answers every `/api/...` address from files, so `play3d.js` and the rest run unchanged. `cloud/gps_core.js` does the GPS routing in the browser. `cloud/touch.js` adds thumb controls.
- `map-data` and `gh-pages` are generated and force-pushed. Never edit them by hand.
- The map rebuilds only when its own code changes, or by hand: Actions → Build the Rochester map → Run workflow.

## In a cloud session

    node tools/cloud.mjs map                      # real map from GitHub into .cloud/map (ignored by git)
    node tools/cloud.mjs serve                    # http://127.0.0.1:8790
    node tools/cloud.mjs shot out.jpg             # picture at the spawn; add x y yaw pitch h fov, or names from qa/views.json; --phone, --auto
    ROC_URL=http://127.0.0.1:8790 node tools/roc_regress.js run mylabel     # the saved QA cameras work too
    node tests/test_cloud.mjs

Open the pictures, then push to `main`. The site updates by itself a minute or two later. `node tools/cloud.mjs proving` makes the synthetic map if `map-data` cannot be reached; never call it Rochester.
Rendering in the cloud is software only. Never report its frame rate.

## Left out of the published map

NYS aerial photos and the pavement tones measured from them (redistribution rights not reviewed), the County street relief (puddles and dips), Mapillary photos and cracks, video and photo facades, and everything from the owner's own files. The game falls back to its own ground, roofs and painted looks. Map data on GitHub is allowed on the `map-data` branch only, by the owner's December 27 direction; raw downloads still never go on GitHub.

## Not moved

ROC Studio, the City Development page, Blender/QGIS/Unreal exports and RealityScan stay desktop tools. Nothing in the web version needs them.

## Updates and saved copies

Browsers keep GitHub's files for about ten minutes. `cloud.mjs build` puts one version (`?v=`, a hash of the code and `photoreal/`) on every script, import and photographic building file, so an update never mixes old and new files. The page itself can still be the previous one for up to ten minutes; reload after that. A browser without WebGL 2 (the cloud browser is one) gets a plain message instead of an endless loading screen, so the live game cannot be played there.

## Modelled buildings

They are generated, so `main` holds only their code. A new session runs `node tools/cloud.mjs map` and `node tools/cloud.mjs buildings` once. The publishing job bakes what changed: about one to four minutes a building, nothing when none changed. Everything runs on GitHub's free plan for public projects.
