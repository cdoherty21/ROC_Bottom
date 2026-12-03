# Hand-matched looks for the Liberty Pole spawn view

Status: **hand-matched, not photographic.** These are original procedural textures painted by eye
from a street-level reference view near 280 E Main St / Andrew Langston Way (the I ♥ ROC lawn).
They do not use any photo pixels. Google Street View images must never be copied into the game
or this repository; use them only to look at.

## What the reference view shows (keep this so future sessions don't start from zero)

| Look (`reference_looks.js`) | Real building in the view | Notes |
|---|---|---|
| `brick_arched` | Red brick building, left of Andrew Langston Way | Romanesque; tall round-arched windows with stone surrounds, sandstone sill courses, ground-floor shopfronts |
| `white_strips` + `lobby` base | White tower in the middle | White stone piers with continuous black vertical window strips; raised on white columns over a dark recessed lobby (~6.5 m) |
| `tan_brick` | Narrow tan/buff tower behind the white tower | Muted brown-tan masonry, plain windows |
| `grey_punched` | Big light grey block on the right | Light grey precast with a tight even grid of small windows |
| `dark_tower` | Tall near-black tower behind it | Dark brown-black with a fine window grid and lighter vertical fins |
| `glass_podium` | Low glass building at the back of the lawn | Dark green-grey curtain wall with grey spandrel band |

Street dressing in the view: lawn with the blue **I ♥ ROC** letters (red heart) on a low concrete
plinth, green-painted bike lane, black lamp posts, young street trees, pale hazy summer sky.

## How a look gets onto the right building

1. In the 3D downtown game, face a building and press **I**.
2. Press **1–6** to give it a look (**0** = automatic). It is saved in that browser at once.
3. Stand where the I ♥ ROC sign is, face the lawn and press **L** to place the sign.
4. Press **C** and paste the list to Claude, who commits it to `BUILDINGS` / `PROPS` in
   `reference_looks.js` so it is permanent and survives a new browser or PC.

## Known gaps

- Looks are repeating tiles: no unique storefronts, signage, cornices or setbacks yet.
- Over Blender-exported buildings the look wraps 12 cm outside the exported mesh; deep
  exported details may poke through.
- The green bike lane is not drawn yet. Lamp posts are evenly spaced estimates along every
  sidewalk, not surveyed positions.
- The HUD counts these as "hand-matched", separate from "reviewed facades" (photographic).
