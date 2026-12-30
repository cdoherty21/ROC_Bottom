# Optional outdoor practice activities (technical implementation)

Section 8's canonical narrative remains in the Story Bible. These are isolated fictional practice boards with real shared vehicle physics, not mapped road routes, 3D terrain edits, or a business career.

- SM12 Snow Business: a fictional Webster training lot. Forward travel with the lowered plow blade clears discrete snow cells; reversing or lifting the blade does not clear cells. Collision events reduce score; reach 85% coverage and stop to complete.
- SM14 Fastest in the 585: a fictional Henrietta closed course. Choose a practice sedan or compact. Traverse five ordered checkpoints, decelerate and align fully within the designated parking box for the required stop. Collisions and elapsed time reduce the score.
- SM07 Float Your Boat is not included: the game has water rendering and swimming but no verified boat controller. SM18's separate world interaction is not part of this module.

The host retains its normal mission persistence and world control lock. It must keep the phone/modal world pause active for the duration of the isolated board, and clear player input before opening. Do not give rewards directly from the challenge module. It calls the host's `onFinish(result)` only on explicit successful claim; `onCancel()` means no reward; `close()` is silent and idempotent for host transitions. Success result: `{success, score, seconds, collisions, coverage, reason}`. No world player, car, story, inventory, route or weather state is touched.

```js
import {openOutdoorActivity,supportedOutdoorActivities} from './outdoor_activity.mjs';
if(supportedOutdoorActivities.has(mission.id)) {
  const session = openOutdoorActivity(mission.id,{host, onFinish, onCancel});
  // On host or game shutdown: session?.close()
}
```

All motion is in local metres, uses `createVehicle` and the production `PlayerVehicleController` at 60 Hz, and stays inside authored walls. Input is keyboard W/S/A/D, arrows and Space, touch/pointer-held controls and standard gamepad axes/triggers. P or the blade button toggles plow; the simulator pauses on window blur/hidden document and releases controls.

## Verification

```sh
node tests/test_outdoor_activities.mjs
node tests/test_outdoor_ui.mjs
```

Complete continuous simulation traces pass both courses, including five ordered gates and precision parking at ~24.57 s/951 points, and four forward plow passes achieving 100% coverage at ~110.42 s/779 points (zero contacts in both traces). The fake-DOM lifecycle harness validates keyboard/pointer/gamepad input, blur pause, cancellation, listener/frame removal, focus restoration and explicit once-only completion callback. Frame rate determinism and wall impacts are covered.

Optional browser smoke script: `node qa/check_outdoor_ui.cjs` with local Playwright Chromium installed (`ROC_BROWSER_PATH` for a specific executable and optional `ROC_QA_SCREENSHOT` path). Real browser execution was attempted in the development environment, but the Chromium launcher had no installed browser binary; actual rendered UI and physical controller QA remain pending. Do not label these as full-map deformable snow, real-world route racing, or a visually verified browser integration until those tests pass.
