# Sibley Square street photography

In ROC Studio select **Building appearance → Install Sibley photos**. Open or reload **Play Browser Build** after installation. This fetches three freely licensed photographs once (8.1 MB total) and builds four local JPEG materials. The optional offline pack contains the same materials. Extract its data folder into the ROC Bottom repository, or copy the contents of data/world into your custom ROC_WORLD_ROOT. Keep sibley_credits.json beside the textures.

The button accepts no paths or URLs. A SHA-256 mismatch blocks the bake. The sources stay in memory. Missing tiles leave the pre-existing video or painted look available. The licensed materials are separate from the code. Each adapted image remains under its source licence.

| Upper wall | Photograph | Licence |
| --- | --- | --- |
| East, Liberty Pole | [Matthew Lim Photography, 8 February 2020](https://commons.wikimedia.org/wiki/File:Liberty_Pole%2C_Rochester_NY.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Tower return, Main Street | [DanielPenfield, 27 September 2019](https://commons.wikimedia.org/wiki/File:SibleyBuildingAndTowerFromParcel5.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Main Street store wing and Clinton corner | [Warren LeMay, 9 April 2024](https://commons.wikimedia.org/wiki/File:Sibley%27s%2C_Lindsay_and_Curr_Building_%28Sibley_Square%29%2C_Main_Street_and_Clinton_Avenue%2C_Rochester%2C_NY_%2854420833679%29.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |

## What is measured and what is approximate

The target is [OSM way 108356292](https://www.openstreetmap.org/way/108356292) near the Liberty Pole spawn at game coordinates (-692.549, 499.527). Footprint geometry © OpenStreetMap contributors, ODbL. The renderer checks segment direction and distance to four mapped wall lines. UV coordinates are measured along those lines so the mapping survives wall subdivisions. The setback and wing height are estimates for intact footprints lacking tier data. Measured massing takes priority.

Perspective correction uses manually selected image corners. Camera poses were not surveyed. Clear bays replace the pole, wires, signs, foliage and some lower rows. The two store wing materials repeat across bays. Window occupancy, seasonal lighting and fine wear may differ from today. The storefronts, clock and unseen sides remain approximations. No current tenants, pavement defects, photogrammetric meshes or Unreal exports are certified by this work.

Use the saved sibley-east and sibley-main views in Low and Auto. The local test used a partial world augmented with the missing OSM footprint and Census road centerlines. It does not represent a complete downtown snapshot. Compare the tower height, storefronts, adjacent blocks and pavement with contemporary photos before approval.
