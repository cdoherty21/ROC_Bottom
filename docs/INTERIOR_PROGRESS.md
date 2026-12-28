# Sibley Square • 28 December 2026

Walk through the Mercantile entrance on East Main in either direction. The old preview URL now opens the regular city at `?start=0&tour=sibley` in first person. This tour skips the normal player save. In regular play the same hall is always present. On mobile, drag the left side to walk and the right to look. Use WASD and the mouse on desktop.

## Construction

- The arcade is 4.2 m deep. The centre of the signed bay is 11.05 m from the facade origin. The local threshold is (10, 0). The floor sits at 11.98 m on the game datum, just above the sidewalk and terrain.
- `photoreal3d.js` removes the four closed glass panels, frames and rail when unpacking Sibley. Recheck the cut bounds if the exterior changes. `sibley.js` builds the hall once and moves the two glazed leaves using player and camera distance. Sliding is a gameplay choice. Both sides share the city camera, weather, character and render loop.
- `play3d.js` uses the interior walls and furniture in place of the solid footprint only in this part of the ground floor. The room has no runtime asset downloads. Repeated furniture shares geometry and contact shadows are generated locally.

## Evidence and limits

- [Owner's first-floor diagram](https://www.sibleysquareroc.com/uploads/floorplans/images/original/70000/Sibley_Square_floor_1_3-26.jpg) gives the order of the food hall and atrium. The drawing describes its dimensions as approximate.
- [Room](https://www.sibleysquareroc.com/uploads/posts/images/original/23866/Mercantile_113-HDR.jpg) and [clock](https://www.sibleysquareroc.com/uploads/posts/images/original/24152/210213-mercantile_012_1_.jpg) inform the counters, columns, upper glazing, tables and hanging clock. [Event catalogue](https://merconmain.com/wp-content/uploads/2023/10/Merc_Event_Catalouge_October-2023.pdf) shows alternate arrangements. No photo textures or plan images shipped.
- Estimated 32 × 40 m play area, heights, furnishings, signage and finishes. The exterior sign at MAIN_BAYS[1] is west of the apparent position on the diagram. Use the model's bay for the transition until a verified storefront survey is available. Check mercantileDoor against gamepack.py and scene.py if the facade moves.
- [Recessed entry](https://www.sibleysquareroc.com/uploads/posts/images/original/23865/Mercantile.jpg), [marquee lighting](https://labolarochester.com/mercantile.jpg), [food hall finishes](https://www.visitrochester.com/blog/post/meet-the-mercantile-on-main/) and [historical clock and skylight](https://www.rochestersubway.com/topics/2013/11/deep-inside-rochesters-big-old-sibley-building/) informed the second pass. Historical photos establish features, not current tenants.
- The upper galleries and perimeter bays remain scenery. Gallery corridors, stall locations, accurate current tenant finishes, a measured floor survey and matching the full skylight cross-section are open work.
- Run `node tests/test_interiors.mjs`. Verify the approach in both directions in the browser after a facade change.

## Laptop pass

The Low variant uses 70,176 triangles across the complete hall versus 249,852 in the previous version. This counts generated geometry, not frames per second. The hall stays resident and its visibility follows the doorway and camera. The player can walk through before the detailed character pack arrives.

Use `?start=0&tour=sibley&quality=low` for a repeatable approach. Low caps the drawing buffer at approximately 1.1 megapixels, skips HDR environment processing and the two extra bark maps in normal play, and upgrades the procedural character after spawn. Use `quality=auto` to compare the full materials and effects. Intel HD and UHD graphics default to Low if the browser exposes that GPU name and the player has no explicit quality preference.
