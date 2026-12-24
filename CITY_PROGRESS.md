# City progress

What is true today. Counts for the real city need one run of the registry on the owner's computer; none are guessed here.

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
