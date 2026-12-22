# Sibley Square | Modular modeling guide

**Rochester, New York · Architectural study · Blender 4.3.2 · Metres**

Open **Sibley_Square.blend** for the editable asset. Press Numpad 0 to toggle camera view and F12 to render. All materials are procedural. The file needs no texture folder, network access or add-ons. The **Presentation** collection contains the study plinth, cameras and sun. Hide or exclude it when exporting the building.

## Rebuilding from the script

In Blender's Scripting workspace, open **sibley_square.py** in the Text Editor and choose Run Script. The script creates a separate scene. Save the project under a fresh name. The source in ROC Bottom lives in `tools/sibley_square.py`.

For a clean, standalone build, run this in a folder containing the script with Blender available on PATH. On Windows, use the full path to blender.exe if necessary. Choose a fresh output directory to preserve earlier versions.

```sh
blender -b --factory-startup -t 8 --python-exit-code 1 -P sibley_square.py -- --out ./Sibley --render --width 1536 --samples 48
```

Omit `--render` to build the model alone. For a fast massing review add `--views Main,Court --width 900 --samples 4`. For a clock close-up use `--views Clock`. The saved camera is Main. Each requested view is rendered separately.

To verify the default output, run `blender -b ./Sibley/Sibley_Square.blend --python-exit-code 1 -P check_sibley.py`. The test casts rays onto the terrace and both roofs and checks the linked clock faces, collections and cameras. Adjust the expected positions if you change the dimensions.

## Modular breakdown

| Collection | Builder | How to edit it |
| --- | --- | --- |
| Base_5Story | base_store, row, bay, cap | The irregular block follows the street perimeter. Ten main-wing bays and ten west-front bays carry four floors of three-part Chicago windows above retail. The central pane is fixed, the two side sashes have meeting rails. Projecting brick strips, sills, stone belts, a frieze and dentils give the wall depth. |
| Tower_12Story | tower, row, cap | Seven upper levels rise over the continuous podium. Floor 6 represents the top of the earlier mercantile block. Floors 7–12 complete the addition. Grouped office sashes use deep brick dividers. Change TOWER and WELL together. The outer polygon runs counterclockwise, the courtyard clockwise. |
| Clock_Tower | clock_face, clock_tower | A plinth supports four linked elevations with pilasters, open arched galleries, volutes, pediments, dials and hands reading 10:10. A seamed copper cupola and finial crown the stepped drum. Change CLOCK to shift the full landmark. The face mesh updates all four sides. |
| Storefronts | bay with display or entry | Bronze plate-glass frames, transoms, interior cards, display shelves and warm strips sit behind stone piers. Three recessed entry bays have canopy rods and brass pulls. MAIN_DOORS and CLINTON_DOORS use zero-based bay indices along the perimeter. |
| Roof_Details | roof_details | The glazed monitor has pitched panels and repeated ribs. Louvered lift overruns, a brick penthouse, six twin condensers and service ducts occupy the roof. The open well and the glass monitor are separate features. |
| Presentation | studio | Main shows the street wings and skyline. Court looks down into the well. Clock isolates the lantern and dial. Clinton and Entry show the corner and recessed door detail. |

The script uses bmesh to construct each unique part. Repeated bay objects share their mesh data. In Edit Mode, editing one bay edits all instances of that mesh. For a single exception, make the object's data single-user first. The three blind heights create variation while retaining linked geometry.

## Scale and placement

| Control | Delivered value | Basis |
| --- | ---: | --- |
| Local origin | 0, 0, 0 | East Main and Clinton corner, nominal street grade |
| Game translation | −826.967, 507.279 m | Projected Rochester game coordinates |
| Rotation about Z | +14.036° | East Main alignment. Rotate first, translate second. Use site elevation for Z. |
| SHOP / STOREY / OFFICE | 5.65 / 4.15 / 3.55 m | Estimated floor heights |
| Base roof / tower roof | 22.25 / 47.10 m | Five-story and twelve-story design brief |
| CLOCK | 36.77, 3.65 m | Adjusted inboard from the shared landmark anchor to support the plinth |
| Finial | 48.45 m above grade | Estimated 26.2 m above the low roof |
| Court | 599 m² | Designed opening. Check against roof survey before placement. |
| Storefront / entry / upper reveals | 0.54 / 1.52 / 0.38 m | Estimated setbacks from the exterior face |

The local footprint uses the block shape from OpenStreetMap, with collinear frontage nodes merged. The tall east mass extends to the East Main return as seen in the Parcel 5 photograph. Its rear setback and well are design assumptions. The five-story street wing follows the supplied brief. The existing ROC catalog also describes a six-story wing. Confirm the floor count, roof levels and clock position against the intended survey before replacing that catalog model.

## Materials

| Shader | Inputs and surface treatment |
| --- | --- |
| Roman brick | #6E4B3A through #855E49. Local metre mapping, running bond, 305 × 66 mm module, mortar bump, roughness 0.75–0.85 and elongated darkening below sills. |
| Buff trim | #C9BFA8, roughness 0.65. Separate darker stone for recessed details. |
| Cast iron | #242624, metallic 0.8, roughness 0.45. Contrasting bronze and brass fittings. |
| Copper | Noise blends #3B2F28 and #4E7A69. Relief and raised seams break up the dome. |
| Architectural glass | Principled IOR 1.52, roughness 0.05, transmission 0.76, with a transparent component for daylight. Curtain cards vary by instance. Interior lights are illustrative. |

## Game integration and limits

The supplied near-view model has 855 building objects, 84 distinct meshes and 29,988 vertices counted once per mesh. Instanced geometry totals 314,615 triangles before bevels and 355,479 evaluated triangles in Blender 4.3.2. These are geometry counts. They do not measure frame rate or engine draw calls.

For game export, keep one mesh per bay type, group repeated placements as engine instances, bake procedural channels into texture atlases and make simplified medium and distant silhouettes. Exclude Presentation. Check engine scale and avoid duplicating the separate catalog clock. The deliverable is a standalone Blender asset. No live world replacement, collision mesh, playable interior or Unreal material conversion is included.

## Evidence and credits

The model was built from the supplied description and visual study of these photographs. The photos are not embedded in the asset. No surface, tenant, window or mechanical layout is certified as an exact survey.

| Upper wall | Photograph | Licence |
| --- | --- | --- |
| East, Liberty Pole | [Matthew Lim Photography, 8 February 2020](https://commons.wikimedia.org/wiki/File:Liberty_Pole%2C_Rochester_NY.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tower return, Main Street | [DanielPenfield, 27 September 2019](https://commons.wikimedia.org/wiki/File:SibleyBuildingAndTowerFromParcel5.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Main Street store wing and Clinton corner | [Warren LeMay, 9 April 2024](https://commons.wikimedia.org/wiki/File:Sibley%27s%2C_Lindsay_and_Curr_Building_%28Sibley_Square%29%2C_Main_Street_and_Clinton_Avenue%2C_Rochester%2C_NY_%2854420833679%29.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |

Footprint adapted from [OpenStreetMap way 108356292](https://www.openstreetmap.org/way/108356292), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. In the repository, see shared_world/liberty_pole.json for the clock anchor and docs/SIBLEY_PHOTOS.md for the browser materials.
