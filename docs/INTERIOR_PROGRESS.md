# Sibley Square • 28 December 2026

First playable study of the Mercantile and clock court. Open `mercantile.html` on the built site or approach the signed Mercantile bay on East Main and press J or tap the prompt. Walk with WASD and turn with arrows or the mouse. Touch uses the left side for movement and the right for looking. Esc or the exit prompt returns outside. The isolated preview exits to the city start screen.

## Evidence and limits

- [Owner's first-floor diagram](https://www.sibleysquareroc.com/uploads/floorplans/images/original/70000/Sibley_Square_floor_1_3-26.jpg) gives the order of the food hall and atrium. The drawing describes its dimensions as approximate.
- [Room](https://www.sibleysquareroc.com/uploads/posts/images/original/23866/Mercantile_113-HDR.jpg) and [clock](https://www.sibleysquareroc.com/uploads/posts/images/original/24152/210213-mercantile_012_1_.jpg) inform the counters, columns, upper glazing, tables and hanging clock. [Event catalogue](https://merconmain.com/wp-content/uploads/2023/10/Merc_Event_Catalouge_October-2023.pdf) shows alternate arrangements. No photo textures or plan images shipped.
- Estimated 32 × 40 m play area, heights, furnishings, signage and finishes. The exterior sign at MAIN_BAYS[1] is west of the apparent position on the diagram. Use the model's bay for the transition until a verified storefront survey is available. Check mercantileDoor against gamepack.py and scene.py if the facade moves.
- Separate interior scene. Upper galleries and perimeter bays are scenery. Next verify the street approach in the live map, refine the clock case, match stall positions and extend the gallery corridor. No claim of surveyed accuracy.
- Run node tests/test_interiors.mjs. The preview uses the same entry logic and room as play3d.js with a simulated street position.
