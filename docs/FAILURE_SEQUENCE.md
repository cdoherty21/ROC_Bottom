# ROC Bottom failure sequences

Browser release: the existing police, health, wanted, and destination-streaming
systems remain authoritative. Normal gameplay is unchanged until a real failure
is resolved. No Unreal project build is required or modified.

## Timeline

| Real elapsed seconds | Visual / simulation |
|---|---|
| 0.0–0.3 | Lock controls, cancel boarding/aiming/menu actions; blend simulation speed from 1.0 to 0.2. Move camera from its previous view toward a collision-checked orbit. FLATLINED activates articulated gravity/contact physics; CUFFED raises both hands. |
| 0.5 | Slam large Barlow Condensed text (crimson #D92626 or blue #266DD9) from 1.5× to 1× over 0.15 s. Grade scene to black-and-white, add +15% contrast and vignette; text remains colored. |
| 0.5–3.5 | Slow motion, orbital camera, hold the title. |
| 3.5–4.3 | Fade to solid black over 0.8 s. |
| After 4.3 | Set time scale to 1, clear grade and pose, finish police outcome once and call existing respawn transition. While the hospital/jail street streams, show the same rotating illustrations and tips. Reveal on arrival, restore gamepad/keyboard/mouse/touch controls and normal camera. |

All timings, colors, slow-motion speed, contrast and orbit values are editable
at the top of [failure_state.mjs](../failure_state.mjs). It uses an unscaled
frame clock; the physical body, traffic, weather and world clock use the scaled
simulation delta. The body is a small fixed-step articulated particle solver
with floor friction; it is not Unreal's full skeletal rigid-body system.
On unsupported custom rigs the protective fallback tips the body over.
No gore treatment, new assets or extra post-processing render targets.

## Integration

`play3d.js` creates one `FailureStateManager` for the existing controller and
provides actual scene/camera, player lock, ragdoll, surrender, and respawn hooks.
The browser's `police_world.js::hurt` sends zero health through `outcome('outcold')`.
The existing wanted manager sends `busted` or `surrendered` through the same
outcome function. `open_world.js::endChase` forwards the correct kind and the
existing hospital/jail callback:

```js
manager.TriggerFlatlined(done => RespawnPlayer(done));
manager.TriggerCuffed(done => RespawnPlayer(done));
```

The manager rejects duplicate triggers, waits for the destination callback, and
restores input only once the reveal finishes. Charges, wanted reset and health
restoration use the existing rules; they are not new economic or pursuit mechanics.
Do not call the health reset directly before starting a sequence.
In a future native port, use real unscaled DeltaSeconds, a camera/post-processing
adapter, the native skeletal physics asset, and the same stage contract.

Audio placeholders in `play3d.js` are intentionally silent until original
sounds are supplied. For an internal test or sound integration, assign
`window.roc3d.failureAudio.lowPass = enabled => { /* filter on/off */ }` and
`window.roc3d.failureAudio.impact = kind => { /* play original bass effect */ }`.
The hooks fire once at entry/slam and restore the filter at full black.

## Checks

`node --test tests/test_failure.mjs` verifies both colors, timeline, time-scale
recovery, duplicate rejection, asynchronous respawn/reveal, articulated floor
contact and the hands-up pose. The game package and module syntax tests verify
deployment registration and load-art controller synchronization. The actual
browser game is separately tested through the health and wanted entry points.
