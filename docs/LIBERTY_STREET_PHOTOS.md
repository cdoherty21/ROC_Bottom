# Liberty Pole, East Main and Franklin

In ROC Studio run **Update and restart**, then **Assets → Install Liberty Pole photos**. The installer needs either the five cached 2048-pixel source frames or the local Mapillary token. Open a fresh **Play Browser Build** after it finishes. To use the offline pack instead, extract its data folder into the ROC Bottom project directory. If ROC_WORLD_ROOT is customized, copy the contents of data/world into that location. Keep lp25_credits.json with the seven JPEGs. No GitHub credentials or source photographs are required for the offline pack.

The browser matches street segments by OSM identity, direction and distance to each photographed wall. Missing materials retain existing fallback art. Review the saved bank-entry, triangle-west, triangle-main and one-east views. Approved custom models, different footprint revisions, partial snapshots and multi-tier massing can affect visibility. The photographic pack is browser-only. The shared placement catalog also feeds the Unreal exporter.

## Evidence and limits

All five photographs were captured on April 3, 2025 by **Lanka6359** via Mapillary. The seven derived photographic materials remain under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include perspective correction, panorama projection, selective replacement of obstructed pixels, cropping, resampling and JPEG encoding. Keep the author, links, licence and change notes with any redistributed adaptations.

| Material | Frame | Reconstruction |
| --- | --- | --- |
| Triangle | [638635625703681](https://www.mapillary.com/app/?pKey=638635625703681) | A repeated three-window bay from the East Main elevation crossing the panorama seam. Partial tree reflections remain. |
| Point | [1327792741663754](https://www.mapillary.com/app/?pKey=1327792741663754) | Narrow entrance at the tip. The camera clips the very top. |
| Bank | [1154174522846569](https://www.mapillary.com/app/?pKey=1154174522846569) | East Main wall. Some branches are visible. |
| Door and Franklin | [3243974842420689](https://www.mapillary.com/app/?pKey=3243974842420689) | Corner door and adjoining windows. Lower glazing partially repeated behind the parked car. The bevel, roof, dormers and lantern are fitted by eye. |
| End and pier | [1198467985194084](https://www.mapillary.com/app/?pKey=1198467985194084) | One East Avenue, solid end and repeated vertical ribbon on the adjacent elevation. |

Geometry © OpenStreetMap contributors, ODbL. Mapillary map feature IDs in the shared catalog document estimated locations for five hydrants, four bins and four benches. Coincident hydrant detections were collapsed. The game can move a prop to the nearby sidewalk where a mapped road or building blocks it. Headings are approximate. Construction barrels and temporary barriers were excluded.

The local comparison used a partial snapshot with Census street lines and OSM footprints, with estimated building heights. Street extents, pavement boundaries and lighting differ from the photographs. The other elevations, current tenants and fine wear require more views. No individual crack or current-day likeness is certified. This pack does not mark any wall as approved.

## Rebuild

Run `python -m tools.liberty_photos` with the same Studio world folder. For offline project QA use `tools.liberty_photos.install(directory)` with the attributed 2048-pixel artifact from the coverage pilot. It reads fixed frame IDs only. Source images and local QA captures stay outside Git. Frame coordinates, capture times, links and compass headings are recorded in the local credits. The crops use measured pixel locations, not a surveyed camera solution.
