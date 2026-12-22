# Rochester street assembly kit

A metric street study for ROC Bottom. Start with **Rochester_Street.blend** in Blender 4.3.2 or import **Rochester_Street.glb** into a compatible engine. Both use embedded textures. The .blend includes Sibley Square as a separate presentation collection. The street GLB omits that building, plinth, cameras and lighting. The separate **Rochester_Props.glb** lays out 33 named meshes on a display grid. Reset each imported node's translation to zero when using an individual prop.

## What is in the scene

* **Street** contains three 30 m mesh groups. Road_Lanes, Curb, Brick_Amenity_Band, Concrete_Sidewalk and Markings and repairs are separate objects per interval. A shared Sockets collection holds placed props. Use the station field in sockets.json to assign each instance to a streaming chunk.
* **Library** is hidden by default. The prototypes share mesh data with the placements. Use Blender's Asset Browser in Current File or append a named object. Local +Z is up and −Y points toward traffic before rotation. The bench, paired bins and rack rotate to face pedestrians. Mesh origins are at the support surface. The pole and mast arms extend beyond their base envelopes overhead.
* **Presentation** includes six fixed cameras. Choose Crossing, Approach, Block, Hydrant, Shelter or Furniture. Render with F12. The street is an illustrative East Main frontage with open ends. Neither the alignment with Sibley nor the socket positions are surveyed.
* The secondary example uses a 60 m bowed path with four 15 m sections, a narrower travel-lane profile, rose stone curbs, blue heritage blades and overhead cables. Use heritage.json to regenerate it.

## Regenerate locally

Run from the directory containing build.py and layout.py. In the downloaded kit the maps directory is already present. When using a repository checkout, generate it once with system Python, NumPy, SciPy and Pillow. The Blender script itself needs only the bundled Blender environment and glTF exporter.

```sh
python -m pip install numpy scipy Pillow
python maps.py maps
blender -b --factory-startup --python-exit-code 1 -P build.py -- --config downtown.json --out output --glb --render
blender -b --factory-startup --python-exit-code 1 -P build.py -- --config heritage.json --out side --glb
```

For the downtown context add `--sibley Sibley_Square.blend` after the double dash. The source building is included in the kit. The script appends only its architectural collections. Use the default straight alignment for that particular backdrop. Add `--width 1200 --samples 18` for the supplied study views. Use an empty output directory for a new revision. This is a background-only builder. It does not modify a running Blender session.

## Layout contract

Enter the cubic Bézier control points as four [X,Y] pairs in metres. Match the arc length to the configured run to within 3 cm. A straight road works with no controls. Avoid tight corners and self-intersections. Curvature and degeneracy checks are conservative. Positive lateral offsets point left of the travel tangent. The placement table uses Blender metres and yaw radians. The GLBs use the standard glTF Y-up conversion. The two crosswalks and bulb-outs belong at the ends of the full run. Generate the entire run before splitting so the spacing phase survives seams.

| Setting | Default behavior |
| --- | --- |
| length / chunk | 90 m / 30 m. Choose 15 or 30 m chunks and a multiple of that length. |
| lanes / transit | Two lanes each way. Set transit true for the supplied Main, Clinton, State and Exchange arterial profile at 3.35 m. False selects 3.05 m. |
| parking / bike | 2.4 m parking with corner extensions. Set bike to zero or 1.5–1.8 m. |
| walk / band | 4.15 m total on each side, including a 0.15 m curb and 1 m running-bond band. The builder rejects combinations leaving less than 1.8 m beyond the band. It omits furniture that does not fit. |
| curb | concrete has 3 m joints. medina and granite use 1.5 m units and small changes in elevation. The apron falls 0.15 m over 1.8 m. |
| lighting and hydrants | 25 m pole cadence with a 12.5 m offset. Hydrants stand 4.25 m from either end, 0.5 m behind the curb. The sample links white bonnets to the transit profile for display. Verify the actual water system before using this convention on a real block. |
| wet / salt / bridge | Wetness controls the puddle mask. Salt accepts zero or 0.15–0.35. Bridge extends the salt field across paved lanes. Seed controls sample detail placement. |

The solver reserves longitudinal intervals and checks nominal transverse envelopes. It does not evaluate wheelchair turning space, verify local utilities, perform a swept-vehicle analysis or certify ADA compliance. The sample signs, RTS lettering and route numbers are design stand-ins. The clock, traffic lights, walk display, steam and route board are static. Lettering uses Blender's built-in font. Hydrant type, cabinet/catch-basin details, slots, trees, damage and decals are visual approximations. The markings and depressions are illustrative, separate from the game's measured relief and photo-derived cracks. Do not merge these simulated defects into a geographic survey.

## Surface maps and export

Hardware has a 2048-square atlas with five horizontal bands, top to bottom, for black metal, zinc, yellow enamel, rusted iron and bronze. Asphalt, Concrete and Pavers use 1024-square tiles. Each set includes Albedo in sRGB and Normal, Roughness, Metalness, AO and ORM as data. ORM packs occlusion in red, roughness in green and metalness in blue. Normals are tangent-space +Y. Reverse green for engines that require −Y. Shader graphs use the packed maps. Keep the individual channels for editing.

Cycles evaluates the additional world-space weather field against a mesh attribute named Weather. The GLB export retains base PBR maps and geometric wear, including raised tar, chipped markings, trenches and depressions. It omits the Blender-only procedural mix. Rebuild that overlay in the target renderer for matching wetness. Blender's hidden library and Sibley scene dressing are excluded from the street GLB. The files are visual assets. Create collision, LODs, lightmaps and gameplay bindings appropriate to the target engine. Profile before placing many blocks.

## Sources and acceptance

Dimensions follow the supplied metric brief, which rounds several imperial conversions. The [Rochester design guide](https://www.cityofrochester.gov/sites/default/files/migrated/WorkArea-DownloadAsset.aspx-id-21474843778.pdf) gives context for transit versus other travel lanes. The [city construction detail list](https://www.cityofrochester.gov/departments/department-environmental-services/public-works-construction-details) identifies S604-92 for curb catch-basin collars. These game meshes are not engineering drawings. The included Sibley_Model.md lists the footprint and photo references for the optional building.

In the repo run `python -m unittest discover -s tests -p test_street_kit.py` to check spacing, path clearance, dimensions and spline input. Validate both exported GLBs with Khronos glTF Validator. Reimport them and check the normal and ORM maps. Check every chosen camera for corner conflicts and sightlines.

## In the game (December 22, 2026)

`world_street_kit.py` builds the kit for the browser game and runs at the end of Studio's photo-material download (the game's **Download** offer) whenever Blender is installed:
- **Build:** `maps.py` runs with Studio's own Python. SciPy is optional; a NumPy fallback gives the same zoom to within one level in 255. `build.py --glb` then runs in Blender (or, without Blender, in a Python with the `bpy` module named by `ROC_BPY_PYTHON`).
- **Output:** `Rochester_Props.glb` is repacked to `ROOT/props/rochester_street/props.glb`, with textures at most 1024 px and albedo as JPEG (30 MB to about 13.5 MB), plus `kit.json`. It is rebuilt when these source files change. Run it by hand with `python world_street_kit.py [--force]`.

`/api/props` then serves kit props as `props.glb#<node>` for the roles they cover. The Poly Haven scans stay the fallback for every other role.

| Game role | Kit prop |
|---|---|
| lamp | `lamp` |
| bench | `bench` |
| bin | `bins` |
| hydrant | `hydrant` (not the white-bonnet variant) |
| bike_rack | `rack` |
| manhole | `manhole0-2` (variant per position) |
| utility_box | `utility` |
| power_pole | `woodpole` |
| drain | `drain` |
| meter | `pay` |

**Placement:**
- Props stand where Mapillary or OSM saw the furniture (`world_furniture.py`) and on the existing lamp line.
- Each prop turns to the nearest mapped carriageway; benches, bins and racks turn to face the walk, as in `build.py`.
- The kit's sample street, sockets, markings and simulated depressions are **not** used: they are illustrative, and the world's street relief and cracks are measured.
- Not drawn on Low, except the lamps, which Low draws procedurally anyway.

QA views: `street-kit-props`, `street-kit-props-top`, `street-kit-racks`. Tests: `tests/test_street_kit_game.py` (it builds for real when Blender or `ROC_BPY_PYTHON` is available).
