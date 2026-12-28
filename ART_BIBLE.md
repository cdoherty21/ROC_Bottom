# ROC Bottom — Art Bible

**Version 1.0 · December 28, 2026 · Owner: Connor Doherty**  
**Title:** ROC Bottom  
**Tagline:** It's all downhill from here.  
**Status:** Production art direction. The owner approves artwork and changes to the style; artists implement this document. This sets a quality target, not a claim that the current game is AAA-complete.

## 1. Creative North Star

Build a recognizable, living, one-to-one Rochester, New York, with the visual care of a premium open-world game. The city is the main character. A player should recognize the location without a street label, and the menus, illustrations, interface and world should feel like one product.

**Art pillars**

| Pillar | What it means on screen |
|---|---|
| Rochester first | Real building proportions, rooflines, roads, bridge geometry and storefront identities. Lake Ontario, the Genesee, High Falls, Sibley and the Liberty Pole are not interchangeable generic city scenery. |
| Cinematic realism | Cool northern daylight, amber practical lights, rich material variation, natural shadows, believable human scale and weather. |
| Illustrated identity | The supplied loading paintings use restrained, graphic editorial illustration with film-like composition and a distressed cream logo. Preserve that identity even as the playable world becomes more realistic. |
| Lived-in, not abandoned | Local weather, maintained and worn surfaces, pedestrians, traffic, storefront activity and seasonal details. Do not make every building uniformly gritty. |
| Readable and restrained | Strong silhouette, clear hierarchy, minimal HUD, deliberate negative space. No generic neon gaming dashboard or development UI. |
| Precision at scale | Reusable assets and shared materials, with individual landmark and address-level corrections. The browser and future Unreal builds depict the same city. |

The art bible governs visual presentation. [Environment detail and evidence rules](docs/ENVIRONMENT_BRIEF.md), [geographic/photographic workflow](docs/WEB_VERSION.md) and [cloud build instructions](docs/CLOUD.md) remain authoritative for their respective technical subjects.

## 2. Approved visual references

These original Gemini illustrations were supplied and approved by Connor on December 28. They are **key art**, not photographs, surveys, textures or proof of current gameplay quality. Some features of the illustrated Rochester are artistic interpretations. Model the real city from independent reference evidence.

| ID | Use | Approved artwork |
|---|---|---|
| ART-001 | Main menu hero | [High Falls and the skyline](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork/menu.jpg) |
| ART-002 | Loading rotation 01 | [Lake Ontario winter pier](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork/loading/01-lake-ontario-pier.jpg) |
| ART-003 | Loading rotation 02 | [Liberty Pole downtown](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork/loading/02-liberty-pole.jpg) |
| ART-004 | Loading rotation 03 | [Genesee River and bridge](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork/loading/03-genesee-river.jpg) |
| ART-005 | Loading rotation 04 | [Historic downtown intersection](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork/loading/04-downtown.jpg) |

The five originals are preserved in GitHub on the game-first release branch ([PR #9](https://github.com/cdoherty21/ROC_Bottom/pull/9)). The same paths become permanent on main when the tested release merges. The next approved loading illustration is ART-006; append it, do not replace earlier slides. Keep artwork locally hosted with the game, not on an external service.

**Composition reference:** the High Falls image puts the distinctive logo in the upper left, the skyline in the distance and the falls center frame; the foreground bridge and muted sky establish depth. Liberty Pole frames a recognizable downtown corner using warm lamps against cold blue-gray winter skies. Lake Ontario demonstrates a different district with the same palette, linework and mood.

## 3. Brand and graphic language

### 3.1 Logo and type

- Text is always **ROC BOTTOM** (two words; uppercase in the wordmark). Do not substitute ROCK BOTTOM or use official GTA/Rockstar branding.
- Approved logo design: stacked, bold, condensed cream letters, black outline and subtle distressed ink texture, slightly irregular graphic composition. Use the exact supplied artwork; do not redraw its logo merely to obtain a similar font.
- Pending reusable asset: transparent PNG and SVG/vector master of the owner-approved logo, with one-color/inverted variants and standalone application icon. Obtain owner approval before replacing the embedded wordmark. Preserve the original graphic.
- Use a strong condensed display face for headings, a clean legible sans-serif for UI and a restrained serif italic for the tagline. The owner requested an angled, readable cursive tagline aligned directly below the logo. Use bundled Lobster Two Bold Italic (SIL OFL) for script and Barlow Condensed Bold (SIL OFL) for editorial modal headings; body and controls retain legible system sans-serif. Both original font files and licenses are stored locally under fonts/. No fake font matching or unlicensed commercial fonts.
- Clear space around any standalone wordmark: at least one-quarter of its height. Never stretch, skew, blur or cover it with a button. Do not overlay another rendered logo over art that already contains one.

### 3.2 Palette (working design tokens)

These are practical UI color choices sampled by visual approximation from the approved art, not measured values for real buildings. Use variations for materials; never paint the whole city the brand palette.

| Name | Hex | Role |
|---|---|---|
| Cream ink | `#F0DFB9` | Primary button, highlight, wordmark family |
| Paper white | `#F6EFE1` | Main text and readable UI |
| Midnight slate | `#131B27` | Game loading background and deep UI surfaces |
| Ink | `#0A101A` | Contrast scrims and outlines |
| River steel | `#344C60` | Secondary panels and cool city mood |
| Twilight blue | `#62778E` | Cloud/ambient reference |
| Amber lamp | `#DAA45A` | Warm luminous accents |
| Brick umber | `#815B4D` | Material/look-development reference |
| Weathered teal | `#47736D` | Bridge metal/map accent reference |
| Muted frost | `#BFC9CC` | Snow and soft cool highlights |

Interactive warning, error, health and selection colors must also have an icon or text state; never rely on color alone. Aim for readable contrast (4.5:1 for ordinary text, 3:1 for large text/nontext controls) in all scenes. Avoid excessive saturation, crushing blacks, overblown bloom and excessive chromatic aberration.

### 3.3 Illustration pipeline

- Keep a consistent editorial painted-realism style, clean silhouettes, deliberate architectural linework, cool neutral atmosphere, warm practical lights, recognizable place and strong composition.
- Prefer a 16:9 landscape master (1920×1080 or higher when available); the supplied 1344×756 originals are approved. Supply a portrait-specific composition only when the owner requests one. Do not stretch or crop away the embedded logo.
- Include enough negative space for controls/loading feedback. Preserve the original; export compressed delivery variants when justified and compare visually against the master.
- Each artwork entry has an ID, subject, intended screen, source/rights, approval status, file path, dimensions and version. Record new approvals here or in a dedicated artwork manifest as the library grows. Keep only redistributable assets in public GitHub.
- Main-menu art is a separate role from loading art; change it only at Connor's direction. The loading rotation discovers numbered files under `cloud/artwork/loading/`; shuffle at each loading view (avoid repeating the previous first image in the same tab), new slide every seven seconds, smooth one-second crossfade, no artificial delay before the player enters the game.
- Artwork in the repository is a visual target, NOT an in-engine screenshot. Promotional images should distinguish illustration from actual gameplay.

## 4. Interface art system

The game launches like a finished console title: branded startup/loading, main menu, gameplay. No ROC Studio, test-area buttons, developer statistics or preview links in player-facing UI. Developers edit through Claude/Codex and maintain GitHub.

| Screen | Visual rule |
|---|---|
| Main menu | High Falls hero, its native upper-left logo intact; cream primary **Play / Continue**, dark slate secondary **Settings**, **Controls**, **Credits** in the lower-left foreground. Keep falls/skyline clear. Portrait: full art above a compact button list. |
| Loading | Entire approved illustration visible, unobtrusive spinner/progress and optional Rochester tip near bottom. Randomized order per load, seven-second rotation, one-second crossfade, reduced-motion still. Never hold ready gameplay just to show another picture. |
| Pause/settings | Same slate/cream language, readable hierarchy, translucent/solid contrast as needed, not an unrelated dashboard. |
| Map | Geographic accuracy first. Dark coherent cartographic style, major/minor road hierarchy, building outlines near zoom, route and player markers with meaningful shapes. Consistent typography, no distracting black grid/borders. |
| HUD | Minimal: minimap, street/location, essential health/action status and short readable prompts. No debug information; fade transient notices away. |
| Mission UI | Same icon family/spacing/type, distinct goal, progress and result states; no competing overlays or obstructing gameplay. |
| Inventory / interaction / vehicle UI | Clear silhouette icons; consistent label and focus/selection states. Original assets, not screenshots or extracts from another game. |
| Controller prompts | Match real available bindings; keyboard, touch and gamepad adapt automatically. Display accurate prompts for the active input. |

Use the [shared UI kit](docs/UI_KIT.md) for palette, typography, spacing, radii, shadow/contrast, focus states, transitions and icons. Extend those components instead of creating one-off styles. All interactive controls need keyboard and touch support where applicable; preserve safe areas, use responsive layouts, honor reduced motion and avoid clipping at desktop, phone portrait and landscape. Menu and artwork updates must not overwrite saves, force reload during active play or change the map.

**Next UI asset set:** editable standalone logo and app icon; navigation/selection arrows; map pin/waypoint, mission, home, shop, interaction, vehicle and accessibility icons; keyboard/controller button glyphs; notification cards and pause/settings styles. Deliver each as shared source (SVG where appropriate) plus game-ready variant. Test at actual HUD size.

## 5. Character art and motion

- Build coherent original characters: Connor, orange-and-white Ringo, recurring fictional characters and believable everyday pedestrians. No copying another game's models/animations or implying actual private people approved depictions without authorization.
- Each important character gets a front/side/back turnaround, expressions, color/texture references, outfit variants, scale, silhouette, hair/skin/fur references and a rig specification. Pose sheets and approved concepts are the basis for original modeled assets.
- Ringo must read as a recognizable orange-and-white cat, with realistic walk/trot, sit, groom/lick, follow and idle behaviors; keep the same markings and proportions throughout menus and game.
- NPC families and clothes reflect Rochester's changing seasons and real human diversity. Use modular clothing and shared rigs with controlled variation, not cloned faces or random neon color.
- Movement quality gates: foot planting, gait transition, crouch/turn, seated/driving, hand contact at doors and everyday interactions. Compare screenshot poses **and motion** before approval. Do not alter established behavior or controls merely to change appearance.

## 6. Environment: one Rochester, two visual tiers

See [environment brief](docs/ENVIRONMENT_BRIEF.md) for districts, landscape and materials. It is an extension of this bible, not a competing style.

### 6.1 Geography and sources

1. Establish real footprints, heights, road topology, terrain, river/bridge elevation, orientation and address IDs using approved geographic sources (OSM, NYS/County GIS, USGS LiDAR).
2. Use appropriately licensed Mapillary/user-provided references and public archival/source photographs for observed facade details. Track date, orientation, source, coverage and licensing; do not treat illustrative key art as geospatial evidence.
3. Research real building use and tenant information. Do not invent a tenant or claim an exact interior without evidence. Use public plans, permitted floor plans, public listings, user materials and legitimate references for interiors. If absent, make a plausible labeled estimate that fits the measured shell.
4. Model distinct details seen in evidence: material transitions, entrance depth, columns, trim, storefront signs, balconies, roof equipment, surface condition, curbs and fixtures. Do not wallpaper a flat box with a street photo as the final solution.
5. One permanent ID per authored building/placed prop, searchable address/name/type and reusable asset IDs. Shared type geometry can be refined separately from unique instances.

### 6.2 Environment art asset standards

Each building/prop/interior asset gets a stable ID, source evidence, dimensions and origin, editable generator/model or original source, material slots and naming, browser/Unreal variants, collision, appropriate level-of-detail, texture/rights metadata, visual review state and replacement/rollback path.

- **Landmarks:** detailed custom silhouette and correct compositions from multiple viewpoints; real ground-floor entrances, true reveals/trim, roof tiers and geometry, credible interiors where evidence supports them.
- **Modular kits:** brick and stone bays, sash windows and lintels, storefronts, steps and porches, roofs, utility cabinets, lamps, hydrants, benches, signs, curb pieces, fencing, railings, bridge members and street wear. Design reusable variants, then customize address-specific features.
- **Materials:** author a coherent physically plausible base color, roughness, metallic response, normal/height and occlusion where meaningful. Window glass should reveal depth and reflect appropriate surroundings; avoid painted-in reflections that move incorrectly. Bake detail where needed on browser Low.
- **Nature:** region-appropriate tree silhouettes, branching, seasonal canopy, root flare and believable spacing. River gorge, waterfalls, spray, rock strata and lake water require separate material and motion treatments.
- **Street story:** show local businesses/landmarks, modest signs, service vehicles, plow wear, salt residue, parked cars and activity. Use real public evidence for specific wear, vines and permanent damage; generic procedural variation is decor, not claimed survey accuracy.
- **Interiors:** preserve original exterior and openings; use plausible wall thickness, entry alignment, functional spaces, furnishing, finishes and local identity. Build enterable exteriors and interiors as one coherent experience; stream interior zones when necessary.

### 6.3 Cinematic look development

Default signature for art reference: a northern cool blue-gray sky with soft amber sun and amber practical streetlamps. Grounded warm/cool contrast, atmospheric distance, natural exposure, believable soft shadows and wetness where weather calls for it. The winter key art is one weather/lighting mood, **not** a mandate to make every season snowy or force the game's established time/weather settings.

- **Day:** natural sunlight and accurate shadow orientation; retain architectural color.
- **Golden hour:** warm angled light, cool air and long legible shadows.
- **Dusk:** ambient slate/blue, localized practical lights, distinguish lit interiors from exterior surfaces.
- **Rain/wet:** darkened surfaces and physically plausible wetness, highlights/reflections without all roads appearing mirrored.
- **Winter:** snow where accumulation makes sense, plowed routes and ice/salt cues; spring lilacs, full summer greenery and fall canopy have their own restrained palette.

Avoid a visible image-processing trick in place of real assets: extreme sharpen, blanket bloom, universal grain, black-window textures, oversaturated neon and identical procedural patterns.

## 7. Browser and future Unreal implementation

| Area | Browser on the current laptop | Future Unreal version |
|---|---|---|
| Shared world | Same geographic IDs, coordinate transforms, geometry intent, roads, entrances, landmark positions, art references and tested gameplay data | Import/build from the same versioned source; preserve IDs, map location and reviewed custom assets |
| Geometry | Chunk streaming, distance LODs, instancing, efficient reusable kits; preserve important silhouettes | Nanite/high-detail source where supported, World Partition, performant collision and HLODs |
| Lighting | Baked neutral occlusion/lightmaps, inexpensive sky/shadow/weather models, low-cost materials in Low | Higher-fidelity lighting, realistic materials, Lumen where hardware supports it, higher quality reflections and atmospherics |
| Textures | Compressed shared atlas/tiling textures, avoid excess unique large images | Higher resolution PBR where justified, material instances and streaming |
| Presentation | Same logo, art and UI vocabulary, scalable text | Same art direction and menu hierarchy adapted to native rendering/input |
| Performance | Optimize for actual HP Spectre class hardware, protect Low; target stable 30 fps for representative gameplay, measure before claiming | Establish budgets after the new hardware exists; no promises before a native benchmark |

No engine replacement or Unreal port until requested. Keep only necessary code and lawful game assets in GitHub; avoid surprise costs, large generated files and private/restricted media. Existing free GitHub Pages deployment stores public browser assets. Use a measured asset budget and versioned release manifest; never break the currently playable build with a synthetic map or silently substitute missing data.

## 8. Quality gates: how we approve art

Use the Sibley Square / Liberty Pole / East Main area as the first **flagship vertical slice** (one continuously playable stretch). Match approved reference views at sidewalk height and from a distance, in comparable light and weather, then inspect in normal play, walking, driving, entering buildings and seeing the world from multiple angles.

Score each category separately from 0–10 before accepting a significant art change:

| Category | Weight | Acceptance evidence |
|---|---:|---|
| Geographic/architectural identity | 25% | Correct footprint, height, orientation, silhouette, openings and visible facade rhythm; source-backed |
| Material fidelity and detail | 20% | Close and middle distance believable materials/trim, variation and lack of bad stretching or seams |
| Lighting, composition and depth | 15% | Legible scene, plausible shadows, lighting and atmosphere matching reference intent |
| Human-scale immersion | 15% | Doors/sidewalks/props fit characters; recognizable activity, weather and environmental storytelling |
| Motion and polish | 10% | Smooth animation/transitions, correct contacts, no popping/clipping/obvious repeated motion |
| UI and brand consistency | 5% | Approved logo, token palette, coherent screen hierarchy and responsive readable controls |
| Performance and stability | 10% | Actual playtest without regression, known memory/frame-time limits and no unacceptable loading issues |

Definitions: **5** = recognizable prototype; **7** = convincing solid game art with identifiable flaws; **9** = close to flagship quality in matched views and motion; **10** = owner-approved, independent evidence supports the specific acceptance checklist, not an AI self-rating. Missing evidence remains **unverified**, not scored as ten. Do not declare AAA/GTA VI equivalence without a meaningful comparable evaluation.

**Review steps**
- Record asset IDs, sources, source-vs-estimate coverage, commit/build ID, camera coordinates, time/season/weather, quality preset, resolution and device.
- Capture matched before/after gameplay screenshots and inspect them. A beautiful render outside the playable engine is not proof of implementation.
- For movement, loading, interactions or encounters, actually test a short playthrough or clip. Validate collision, save preservation, desktop and mobile navigation, and route/road topology when affected.
- Profile realistic device performance; no software-renderer FPS extrapolation. Preserve or improve prior Low performance.
- Fix the root cause, retest, record what remains and merge only tested, non-destructive changes. Publish and verify the actual game release. Owner provides final visual direction.

## 9. Production asset library and handoff

**Source of truth:** this repository. Every new art request should update the appropriate asset or component in source control, not a separate project or editor dashboard. Keep approved original references, game-ready art and code/generators distinct. Maintain asset IDs and version history; do not erase superseded work needed for rollback. 

Recommended asset record:
```yaml
id: ART-006
role: loading-screen
title: "Next owner-approved illustration"
status: pending
source: owner-supplied original
rights: pending confirmation or approved for game
file: ""
width: null
height: null
approved_on: null
notes: "Preserve native logo; append to rotation."
```

For a building, substitute a persistent geographic ID, address, geometry source, facade/interior references and uncertainty, reusable material/prop IDs, LOD/collision metadata, QA camera and build evidence. Use existing city/landmark records where possible rather than parallel registries.

### Delivery order

1. **Completed art direction:** five approved images and this art bible.
2. **Game-first launch:** finish verified publish of the High Falls main menu and four loading slides; preserve play/save/update behavior.
3. **Brand kit:** standalone approved transparent logo, icon, type and UI tokens, map/HUD/pause/interaction iconography.
4. **Character sheet library:** Connor, Ringo, recurring characters and modular pedestrian wardrobe/motion.
5. **Environment look-development kit:** Sibley–Liberty Pole–East Main exterior/interior flagship, materials, props, signs, foliage, vehicles and lighting. Use matching reference/gameplay comparison as an approval gate.
6. **Expand systematically:** propagate verified reusable standards district by district; hand-model landmarks and refine all addresses with evidence. Preserve one city and viewable skyline.
7. **Marketing package:** authentic cover/store icon, screenshots and trailer once gameplay is ready; clearly distinguish in-game captures from illustration.
8. **Future native:** Unreal pipeline and quality presets when the owner approves hardware/port work.

## 10. Change control

- Update this bible when Connor approves a new aesthetic decision. Note date, decision and what it supersedes; do not reinterpret a new illustration as permission to redesign the whole game.
- New loading artwork is automatically eligible for rotation only after the owner provides/approves it and it is added to the numbered source directory. See [artwork instructions (PR #9)](https://github.com/cdoherty21/ROC_Bottom/blob/5e14ab8c28e74d408c79c8b93857c28a82c55a8d/cloud/artwork_README.md).
- If an art decision conflicts with current city geometry, verified reality wins for the playable world. Use illustration for mood and brand.
- Preserve gameplay logic, existing saves, access and performance unless the user explicitly requests changes.
- No new spend or private source upload without explicit approval. Originality, rights, accessibility, testable quality and geographic honesty are non-negotiable.

### Revision history
| Version | Date | Decision |
|---|---|---|
| 1.0 | 2026-12-28 | Established visual direction from approved High Falls menu and four illustrated loading screens; defined shared interface, character, environment, quality and asset standards. |
