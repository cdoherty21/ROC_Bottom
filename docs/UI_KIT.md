# ROC Bottom interface kit (v1)

The visual source of truth is [the Art Bible](../ART_BIBLE.md). High Falls is the approved title artwork; its embedded wordmark is not altered. All new UI components should use the same design tokens and line icon family, not introduce independent palettes.

## Foundations
- `game_theme.css` — title, approved illustrations, startup/loading, typography.
- `ui_kit.css` — shared ink/slate/cream/amber colors; UI type, focus, semantic states, borders, surfaces, reusable controls, spacing, icons and responsive breakpoints.
- `game_shell.js` — game menu, settings, keyboard/controller reference, credits, pause, version checking.
- `gps.css`, `gps.js`, `region_map.js` — map component and authoritative route/cartography. Style the frame without changing geographic data or route behavior.
- `open_world.js`, `police_world.js`, `interiors.js`, `cloud/touch.js` — existing in-game states and prompts, themed through the kit without changing their game logic.

## Use and extend
| Component | Implementation |
| --- | --- |
| Primary action | Cream fill, ink text; reserved for Play, Resume and Set waypoint |
| Secondary action | Dark slate panel, subtle border, cream focus outline and optional icon |
| Tabs | Grouped option tabs, cream underline and aria-pressed state |
| Panel | Bordered slate surface, heading, compact icon+text header, scrollable body, footer/back action |
| Settings control | Labeled native select or range with visible value, saved automatically |
| Key prompt | Small outlined keycap with real text |
| HUD/status | Compact slate panels and muted borders; color plus textual status for semantic states |
| Map | Existing geographic canvas, theme-matched frame, search, route controls and legend |
| Dialogue/shop/companion | Readable slate panels with restrained cream accent, accessible sizing; gameplay stays unchanged |
| Touch | Existing controls with the same ink, cream and focus language |
| Loading and updates | Existing owner-approved art/rotation, progress, reduced motion, safe release update |

The local CSS glyphs use vector masks (no external requests). Use `<span class="roc-icon" data-ui-icon="map" aria-hidden="true"></span>` next to a visible accessible label. Available names: play, settings, controller, info, back, home, refresh, sun, display, audio, walk, vehicle, interact, map, pin, search, close, route, heart, paw, plus, minus. Add new original icons in `ui_kit.css` using 24×24 line-art silhouettes, consistent stroke weight and clear small-size readability. Icons never replace semantic labels or alter action bindings.

## Responsive and accessibility review
- Main artwork remains intact. Settings, Controls and Credits use a shared tabbed panel; gameplay Pause uses the same system.
- On narrow screens, grouped settings and controls become a single scrollable column. The header, tabs and footer remain accessible. Check portrait and landscape. Avoid hiding essential controls behind the artwork.
- Inputs have associated labels; gamepad and keyboard instructions remain actual text. Keyboard focus, Escape/Back navigation, disabled and selected states are visible. Reduced-motion settings remove unnecessary transitions.
- Keep map topology, NPCs, existing save keys, controller bindings, gameplay, low-quality graphics and release pipeline intact. No externally hosted font/icon dependencies. Bundled Lobster Two Bold Italic and Barlow Condensed Bold are SIL OFL 1.1; licenses are under fonts/. The approved artwork itself remains unchanged.
- Test actual menu navigation and settings persistence, pause/resume and title return, map open/close, representative HUD/interaction overlays, mobile touch and portrait/landscape. Keep screenshot evidence from the actual tested build. Run `python tools/verify_ui_kit.py .cloud/site` after the real-map static build (optional Python Playwright and Chromium; set ROC_CHROME for an installed executable). No claim of a fully native UI or AAA-level gameplay until verified.

For future native Unreal art, match these design tokens, icons and screen roles in the native UI rather than porting browser CSS. The standalone approved logo master and app icon are separate future brand assets.
