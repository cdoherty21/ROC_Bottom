# City progress

Street trees — Low now skips offscreen detail on camera turns. Each leaf cluster carries its seasonal color as it moves. No change to mapped tree positions, species evidence or building coverage.

December 30, 2026 • The Rochester airport is built from FAA, OpenStreetMap and USGS records, with traffic day and night and 11 aircraft to fly. Facades, most heights and stand positions are estimates. Frame rate on a real graphics card is not measured. See `docs/AIRPORT.md`.

December 28, 2026 • The shared fleet now has 158 body variants including 141 test cars under 42 fictional makes plus the bus and plow. Player road checks include motorways, trunk roads and their ramps. The surface traffic graph remains separate. Hardware performance on the Spectre still needs measurement.

December 28, 2026 • Two East Main entrances and a North Clinton entrance connect through the clock court and business lobby. The gallery and extended hall lead to a business lobby with working stairs and an elevator to partial levels 2–6. The Low approach has 69,438 visible interior triangles. Interior dimensions and finishes remain approximate.

What is true today. Counts for the real city need one run of the registry on the owner's computer; none are guessed here.

## December 24, 2026, session 2

Light and air, from the owner's video of twelve rendering techniques. Eight were already in the game; the gaps were filled. See `docs/LIGHT_AND_AIR.md`. Checked in the real game code on the synthetic proving ground, not in Rochester.

| Item | State |
| --- | --- |
| Light shafts and haze that glows toward the sun | In the game. Shafts not on Low |
| Leaves lit from behind | Stronger, all presets with 3D leaves |
| Skin and rim light on people | In the game, also on Low |
| Street grime sliding over walking people | Fixed |
| River reflecting a fixed daytime sky at dusk | Fixed: it takes the weather's sky colours |
| Ripples of light in shallow water | In the game |
| River mirroring the buildings beside it | Not done, in the queue |
| Frame rate cost of the shafts | Not measured on a real graphics card |

## December 23, 2026, session 1

Done in a cloud session without the real map (its data servers were blocked and the owner's computer was not connected). Everything visual was checked in the real game code on the synthetic proving ground, not in Rochester.

| Item | State |
| --- | --- |
| Kodak Tower, Sibley Square, Liberty Pole appear in the game | Checked in the engine |
| Kodak: two facades drawn in the same place at the foot of the tower | Fixed. The overlap is now found from the outline instead of a fixed wall number |
| Sibley: new model and clock hidden once LiDAR tiers are installed | Fixed. The wing takes its height from LiDAR. Installed Sibley photos still win over the model |
| Building families (25) and rules (44) | In the game and the registry |
| 3D forms: church, parking garage, canopy, low shop, barn | In the game, also on Low |
| New facade looks: arched, Deco, mill (2), metal, school, hospital, civic, boarded, blank side walls (3) | In the game |
| Street entrances: docks, portico, lobby, school, hospital, boarded | In the game, not on Low |
| Shops only on street walls, no windows against a neighbour, brick parapets | In the game |
| City registry, checks, review and redo queue | Works. 120,251 synthetic buildings in 9.5 s in the cloud container |
| City Development page | At `/city`, linked from the Studio map |
| Visual regression and benchmark tool | `tools/roc_regress.js` |
| Landmark list | 35 landmarks: 12 with a source checked this session, 7 from existing project notes, 16 marked "Not researched yet" |

## Not done

- Nothing was processed on the real downtown map yet. No district has a real percentage.
- No picture of the real map was taken, before or after.
- No frame rate was measured on real graphics hardware.
- No photo facade reconstruction was added. `world_orthofacade.py` is not connected to the registry yet.
- Roads, highways, river, vegetation, vehicles, NPCs, weather and the five quality presets were not changed.
- Unreal and GLB export do not include the new forms yet.
- No open-source tool was added. Blender, QGIS, COLMAP and the others on the owner's list still need the license and usefulness check.

## Known limits

- Families come from map tags. Many downtown buildings only say "yes", so they become historic commercial blocks with 35% confidence.
- Portico columns, steps and dock bumpers have no collision.
- A steeple's position is a guess. Its height follows LiDAR only when massing shows a tower.
- Two-family houses are recognised in the registry, but the game still draws them with the block's house style.
