# Street rendering audit

Applies to ROC Studio's playable browser renderer. Baseline is ab5b2ed. The standalone model inspector, UE exports and existing GIS layers have separate settings. Use **Update and restart** for the browser changes. The [Liberty Pole photo installer](LIBERTY_STREET_PHOTOS.md) supplies the photographed walls shown in the downtown test.

## Exposure, sky and shadow

| Issue in the baseline | Change | Where |
| --- | --- | --- |
| Sun and hemisphere gains of 2.2 and 1.5 in sun, 0.55 and 1.35 in gloom, plus independent environment tuning | Meter the direct normal and diffuse horizontal illuminance together. A directional source casts shadows. A two-coefficient spherical harmonic probe models the sky and one diffuse return from the ground. When the HDR environment is available it takes 32% of the sky lighting budget. | optics.mjs, weather.js, play3d.js |
| Day, golden hour, dusk and night exposure multipliers of 1.05, 1.12, 0.95 and 0.95 on unrelated intensities | Apply 1.02, 0.90, 0.74 and 0.88 after pre-exposure. ACES Filmic was already present and stays enabled. | weather.js |
| A single distance ramp from 18% to 95% of draw range in clear weather | Integrate exponential density with a 72 m height scale along the camera ray. Mix toward the current horizon in linear light. Keep a final visibility fade near the streaming boundary. | surface.js |
| PCF bias −0.0004, normal bias 0.12 m and filter radius 3 left contact gaps | Bias −0.000085, normal bias 0.042 m and radius 1.55. Check fine railings and grazing sun for self-shadowing. | play3d.js |
| Broad GTAO could spread a dark halo past a curb | Radius 1.6 → 0.72, thickness 1.5 → 0.32, denoise radius 6 → 3, blend 0.85 → 0.66. Keep 12 samples and half resolution. Exclude translucent and cutout meshes from depth. | play3d.js |
| Separate interior scene used a hemisphere at 2 and sun at 1.6 | Ceiling fixtures drive up to six inverse-square point sources and an estimated diffuse return scaled by fixture density. Interiors retain their separate camera and direct render path. | interiors.js |

The daylight references are input assumptions. They do not measure weather in Rochester.

| Preset | Direct normal lux | Diffuse horizontal lux | Visibility m |
| --- | ---: | ---: | ---: |
| Sun | 100000 | 21500 | 5200 |
| Overcast | 700 | 10000 | 2400 |
| Rain | 300 | 5600 | 1200 |
| After rain | 54000 | 15500 | 3900 |
| Snow | 850 | 12800 | 950 |

The meter multiplies direct lux by the positive vertical component of the solar direction and adds sky lux. A diffuse card sets the exposure scale, with a 3 lux dark-scene floor. Inspect `roc3d.weather().api.probe.userData.meter` in the running game. This is a relative exposure model. The sky gradient, optional environment image and existing emissive art have no absolute luminance calibration. The probe has no knowledge of local window geometry, occluding blocks or colored secondary reflections. Height extinction omits shadowed light shafts.

## Materials and contact

* Standard and physical mesh materials inherit overlapping world-space fields at approximately 11.2 m, 3.2 m and 0.70 m. A fine, distance-filtered field perturbs surface normals, albedo and roughness on higher settings. The fields vary the appearance of repeated maps. The source maps can still repeat.
* Batched walls carry distances to the foundation and roof edge. Splash and runoff vary by wall position. Separate material classes handle pavement, curb grime, markings, lawns and foliage. Tree cards use per-instance tint and roughness with a thin-sheet backlight approximation. It does not simulate scattering inside a leaf.
* Wet asphalt previously lost 38% of its albedo and approached 0.18 roughness everywhere. The new starting values are 19% darkening and 0.47 wet roughness before local variation. [Surveyed water](STREET_RELIEF.md) retains its own reflection and roughness masks. The fallback pavement map now distributes aggregate over 512 pixels per four metres, up from 128.
* **Estimated street wear** controls illustrative seal lines, oil, fine concrete fissures, worn paint and seam vegetation with leaf fragments. It is enabled in play and off at review points. Turn it off when matching photos. These visual details never alter surveyed heights, measured water, collision or source records. General material variation and edge staining remain approximations.
* Curbs retain their existing raised cross sections. Fading strips extend 22 cm along road gutters and 32 cm outward at supported wall and sidewalk joints. Lamps and traffic posts get concrete collars. Tire contact patches follow wheel centers independently of spin, including parked cars. These world-space approximations can clip on steep slopes and do not replace geometrically measured contacts.

## Lens and output

| Stage | Diagnosis and change |
| --- | --- |
| Perspective | The old 62° vertical view widened another 8° in first person, 6° sprinting and up to 12° driving. The street camera uses a 36 mm horizontal gate and defaults to 38 mm, adjustable from 35 to 50 mm. At 16 by 9 this gives 29.84° vertically. Aiming retains a 0.74 field-of-view multiplier. Saved QA views keep their original angles. |
| Bloom | Strength previously rose from 0.18 to 0.73 with threshold 0.92. Strength now spans 0.055 to 0.11 with radius 0.38 and threshold 1.12 in scene-linear buffers. Specular highlights can bloom too. |
| Optics | Six depth-aware taps approximate a thin lens focused at 12 m, f/5.6 by day through f/2.8 at night, capped at 2.25 pixels of blur radius. Edge dispersion uses a 0.17 pixel coefficient. Apply 42% of cosine-fourth falloff before tone mapping. |
| Display | Remove the warm/cool split, 12% saturation lift, 6% contrast lift and fixed vignette. Apply the output transform once, SMAA and fine luminance-dependent screen-space dither. There was no explicit sharpening pass to remove. |

Low skips the compositor, shadow maps, micro-normal field, detailed seals and seam clutter. On adaptive Laptop quality, losing GTAO depth disables lens blur until fresh depth returns. Transparent objects can inherit background blur. The shared PBR hook excludes unlit effects, decals, sky, custom water shaders and geometry with independent shading. The editor's orbit preview keeps its own lights.

## Verification

Run `node --test tests/*.mjs`, including the meter, lens bounds and finite Three.js probe regression in tests/test_optics.mjs. Compare the bank-entry and triangle-main views in qa/views.json at the same hour, weather and resolution. Check a second bank view at 29.84° vertical and 7° pitch to inspect the actual street lens. Inspect rain separately on Low. Compare the foreground seams, window recesses and horizon before assessing the color.

The captures use a partial downtown snapshot with [photographic adaptations and attribution](LIBERTY_STREET_PHOTOS.md). Soft source pixels, baked lighting, blank lots, flat window recesses and missing adjacent geometry remain visible. The captures cannot establish citywide accuracy, full workstation performance or the appearance of every seasonal combination.
