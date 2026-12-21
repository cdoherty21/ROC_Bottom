# Mapillary street reconstruction pilot: East Main / Liberty Pole

This pass places fixed street objects as 3D geometry in the playable Browser Low and Auto builds. It does not ship photo pixels, insert AI-generated storefronts, or claim survey precision. The browser positions are registered to the same Rochester coordinate system as roads and buildings. The renderer rejects points in a building, in water, or on the wrong kind of known street surface; rejected positions are not snapped to made-up locations.

1. Download the Mapillary **street object survey** ZIP and extract `street-objects.json`. This is the map feature dataset, not the reference-photo ZIP. The GitHub runner reads the secret; it is not needed by Studio, by players, or by this importer.
2. Run `python street_survey.py path/to/street-objects.json` from the repo, using the same `ROC_WORLD_ROOT` as Studio. The importer writes an attributed local cache; keep that cache and source credits together. Do not commit the source dataset.
3. Restart Studio and open **Play Browser Build**. A reload picks up the installed survey. Install the existing Sibley photo materials separately if they are not present. If no survey is present, Studio serves the existing build without these fixtures.

The pilot survey bounds are west -77.6057, south 43.1566, east -77.6037, north 43.1580. Points are approximate machine detections, not camera positions. Supported classes are manholes, catch basins, hydrants, benches, bins and bike racks. Meshes represent the fixture class; individual colors, surface wear and dimensions are not yet calibrated to matching images. Traffic lights, lane paint, and façades still come from their existing systems. Signs and transient construction objects are not inferred or added from this survey. Stable Mapillary IDs are attached to each draw batch; they are not yet exposed in the map search. The browser and Unreal do not yet share these fixture meshes.

Validation view: `sibley-street-fixtures` in `qa/views.json`. Compare a no-survey baseline and a survey run using the same camera. Also walk the frontage to catch floating geometry. Do not grade the whole map from this view.
