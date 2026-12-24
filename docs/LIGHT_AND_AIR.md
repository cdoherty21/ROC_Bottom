# Light and air

Added December 24, 2026, from the owner's video "Make it realistic" (ali.builds.things, Instagram). It names twelve rendering techniques. This is where each one stands in the browser game.

| Technique | In the game | Where |
| --- | --- | --- |
| Procedural noise | Already there | `surface.js`, sky clouds in `play3d.js` |
| Normal mapping | Already there | wall, road and kit textures |
| Roughness maps | Already there | same, plus wetness |
| Ambient occlusion | Already there, not on Low | GTAO in `play3d.js` |
| Soft directional shadows | Already there, not on Low | sun shadow map |
| Subsurface scattering | **Added** for skin, **stronger** for leaves | `ROC_SKIN`, `ROC_LEAF` in `surface.js` |
| Planar reflection | Already there for wet streets, not on Low. The river does not mirror buildings yet | `wet_reflect.js` |
| Water caustics | **Added** in shallow water | `water3d.js` |
| Fresnel rim light | Cars had it. **Added** for people | `ROC_PERSON` in `surface.js` |
| Volumetric fog | Haze already thinned with height. **Added**: glow toward the sun, and light shafts | `surface.js`, `shafts.js` |
| Emissive bloom | Already there, kept low on purpose | `play3d.js` |
| ACES tone mapping | Already there | `play3d.js` |

## Rules

- **Shafts** (`shafts.js`, not on Low) follow the sun's shadow map, the weather's visibility and the metered sun. Do not turn `SHARE` up for drama: the owner asked for no artificial-looking light. The pass goes straight after the RenderPass, because it needs that target's depth. The ambient occlusion depth leaves out leaves and must not be used.
- Over the sky the pass only removes light, because the sky dome is painted with the glow already in it.
- **People** carry `material.userData.person` (`cloth`, `skin` or `hair`). Any new character material needs it. Without it the material gets world-space street grime, which slides over a walking person.
- **Caustics** fade out within about half a metre of depth. The Genesee is silty; the clarity is an estimate.
- The river reflects the weather's own sky colours, not a fixed daytime blue.
- When the frame rate is low, Auto drops the shafts first.

## Checking

`?hold=1` keeps every effect on, however slow the machine. `tools/roc_regress.js run` uses it; `bench` does not. Before December 24, "Auto" pictures taken on a slow software renderer had silently lost ambient occlusion and the puddle mirror.

Views: `pg-sun-trees`, `pg-sun-street`, `pg-pond-day`, `pg-pond-dusk`, `pg-hero-backlit`, `pg-hero-side` (synthetic proving ground, never Rochester). `roc3d.effects({shafts: false})` switches the shafts for a side-by-side. Test: `node --test tests/test_light.mjs`.
