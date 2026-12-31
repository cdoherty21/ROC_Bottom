# Atmosphere quality pass: Liberty Pole / Sibley

Actual matched Low-quality browser captures, frozen camera and each weather preset, against the pinned published regional map version a28be70b6d with exact current candidate runtime overlay. No music or new assets. The 2017 street-relief atlas is supported by the engine but absent from this published snapshot (0 measured tiles); wet paving receives a restrained sky-colour wet film, not invented standing water. Measured low spots, when present, can retain a stronger response. Auto planar reflections and projected pavement lamp pools are unchanged.

The first actual run (52992681479) isolated wet-film changes: dry day and night bit-identical, wet day about 1,094 pixels changed by >3 RGB levels, dusk 3,643 and wet night 1,007. The follow-up run (52993405347) also reduced excessive lamp billboard halos into compact lens highlights. Both captures inspected visually.

| Same actual view | Changed pixels (>3 RGB levels) | Bottom 18% pavement max absolute mean RGB difference (out of 255) |
|---|---:|---:|
| Sunny day | 0 | 0 |
| Rain day | 1,095 | 0.109 |
| Wet dusk | 46,752 | 0.203 |
| Wet night | 46,777 | 0.193 |
| Clear night | 42,561 | 0 |

Each before/after weather pair used identical draw calls and triangle counts; no extra reflection pass, geometry or texture bytes. Dry night pavement illumination was pixel-identical in the sampled bottom area. Software renderer timings are not laptop FPS measurements. No shader or page errors. Remaining facade, pedestrian, shadow and sky fidelity improvements are separate work.

Recorded ambient traffic uses nearby actual traffic cars, listener orientation and up to 12 sampled solid-geometry probes per ~0.15 s update. This is coarse acoustic screening, not full acoustics or exact street-specific recordings. In browser mixer test, screen density 0.17393→0.04174 (76% less); directional pan +0.68, cabin and outdoor transitions verified. 152/152 actual recordings decoded, 12 Low voice cap, no unavailable recording and no extra AudioContext. Existing rain-on-concrete recording measured -35.2 dBFS mean (ffmpeg); city/wind mean -24.2/-24.1 dBFS. Rain gain 0.40→0.62 without replacing the file; existing compressor and sound settings retained. These are measured signal/mixer checks, not a claim of personal listening.

Regression QA: `qa/check_atmosphere_browser.py`, `qa/stage_atmosphere_fixture.py`, `tests/test_audio.mjs`, `tests/test_light.mjs`. Optional harness requires a pinned published release checkout at work/live, standard Chrome/Chromium and Playwright/Pillow. Stage from repo root with `python qa/stage_atmosphere_fixture.py`, then run the browser harness. Original one-shot branch-only workflow used standard free runners and was removed after passing. Review screenshot delivered separately as ROC_Bottom_Actual_Weather_Before_After.jpg (actual game).
