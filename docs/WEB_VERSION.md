# Browser version (`web/`)

Owner direction, December 27, 2026: stop building on the desktop. Work lives on GitHub and must open in any browser, phones included. Show screenshots and playthrough videos in chat.

`web/` is the photographic preview scene, published at `/sibley-square/`. The game itself is at the site root: see [CLOUD.md](CLOUD.md).
The site needs one switch by the owner, once: GitHub → Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`. On December 27, 2026 it was still off.
First scene: **Sibley Square**, East Main at Clinton.

## Why this one looks different

- **Geometry, not pictures of geometry.** Reveals, sashes, meeting rails, sills, dentils and corbels are modelled. No facade photo on a flat wall.
- **Traced light.** `bake.c` traces sky light and every sun bounce offline into a lightmap. The browser adds one sun with a sharp shadow map, drawn once.
- **Glass.** Panes reflect the real scene (four street walls captured at load) and show a ray-traced room behind.
- Cost at run time: about 26 draw calls. Resolution drops by itself when frames are slow.

## Files

| File | What it does |
| --- | --- |
| `tools/photoreal/scene.py` | The model. Numbers at the top of the Sibley section set storeys and bays |
| `tools/photoreal/textures.py` | Original brick, stone, sidewalk, copper, dial, flag |
| `tools/photoreal/sky.c` | Ray-marched cloudy sky |
| `tools/photoreal/bake.c` | Lightmap baker (gcc + OpenMP) |
| `tools/photoreal/pack.py` | Runs everything into `web/sibley/`. `quick` for a draft, `tex` and `sky` to redo those |
| `tools/photoreal/shot.mjs` | Screenshots: `node shot.mjs out.jpg 1400x900 corner street` |
| `tools/photoreal/film.mjs` | Films the tour |

A full build takes about 15 minutes on 2 cores. `web/car_core.js` is a copy of `car_core.mjs`; copy it again after changing cars.

## Measured, estimated, invented

- **Solved from the reference photo** (Warren LeMay, April 9, 2024, Wikimedia Commons, CC BY-SA 2.0; looked at, never copied into the build): camera position, storey height 3.55 m, ground floor 6.95 m, roof about 24.3 m, tower about 47.4 m, bay rhythm on Main Street.
- **Estimated by eye:** moulding profiles, clock tower detail, colours, the Clinton Avenue side, storefronts.
- **Invented:** every building across the streets, street trees, parked cars, street furniture positions, rooms behind the windows.
- Not verified on the owner's laptop. Frame rate in the cloud means nothing (software rendering).

## Known differences from the photograph (December 27, 2026)

- The real walls vary more: patched and paler brick, stains, uneven stone. Ours are too even at a distance.
- Real windows show signs, blinds at odd heights and lit rooms; ours repeat a few kinds.
- Storefronts, the entrance and the Clinton side are simplified. No street signs or people. No tenant signs in this preview.
- Clock tower scrolls and belfry screens are simpler than the real ones.

## Photographic buildings inside the game (December 28, 2026)

`photoreal3d.js` draws them; `tools/photoreal/gamepack.py` makes them. Same modelling code as the preview, but the bake is neutral (white sky, no sun, real neighbours around it), so the game's own sun, weather, haze and night light them. They replace every other look of that building, on Low too.

| Building | Model | Evidence |
| --- | --- | --- |
| Sibley Square | `scene.py`, `sibley()` | LeMay photo April 9, 2024; USGS LiDAR for the tall wing (starts 67.4 m from Clinton, 50.3 m high) and clock position. Rear walls estimated |
| Granite Building | `granite.py` | LeMay photos April 9, 2024 (Commons, CC BY-SA 2.0, looked at only); OSM outline; LiDAR roof 48.5 m. North and east walls estimated. 
| Harper's Corner (key `clinton`) | `downtown.py`, `harpers()` | The owner's photograph after the 2025 restoration (homeleasing.net, looked at only); OSM outline; LiDAR 14.9 m front, 10.7 m behind. The long shop past 7 North Clinton and all backs estimated |
| Alliance Building | `downtown.py`, `alliance()` | Same photo set; LiDAR tiers for the three wings and roof houses (57.5 m, 61.7 m). Courts, east side and back estimated |
| National Company Building | `downtown.py`, `national()` | Same photo set; LiDAR roof 24.9 m. Rear half of Stone Street, west side and back estimated |
| 155 East Main | `downtown.py`, `main155()` | Same photo set. No LiDAR height for this outline: height read from the photo |
| East Main, Stone to Clinton | `mainblock.py`, `mainblock()` | Same photo set. One model on three OSM outlines (`also` in `SITES`): the outlines do not follow the party walls. Widths from the photos scaled by the LiDAR height of the Kresge front; they add up to the mapped 68.2 m. Brownstone height read from the photo. 170-172 was demolished in autumn 2026 and is a fenced lot; the fence is an estimate |
| One East Avenue | `mainblock.py`, `one_east()` | Same photo set; LiDAR 45.7 m slab, 54.6 m service tower, 8.4 m hall. Ground floor, west side and hall windows estimated |
| 245 East Main | `midtown.py`, `main245()` | Leasing photos (looked at only); OSM outline; LiDAR 16.5 m. Entrance, back and roof estimated. The newspaper left in August 2026, so its sign is not shown |
| Seneca Building | `midtown.py`, `seneca()` | Same photos for the brick and windows; OSM outline; LiDAR 15.2 m and 20.2 m. Entrance, Elm Street side and window count estimated |
| Wilder Building | `fourcorners.py`, `wilder()` | LeMay photos April 9, 2024 (looked at only): both street fronts read bay by bay; OSM outline; LiDAR 44.0 m. South and east walls, roof estimated |
| 17 East Main | `fourcorners.py`, `main17()` | Only the strip next to Wilder shows in those photos; the rest of the front estimated. LiDAR 20.1 m: the higher tiers in the massing file are the Wilder Building's wall, so they are ignored |
| Powers Building | `fourcorners.py`, `powers()` | LeMay photos April 9, 2024 (looked at only); OSM outline; LiDAR 38.4 m roof, 58.7 m tower. Number of windows on the far ends, back and roof estimated |
| First Federal Plaza | `towers.py`, `firstfed()` | LeMay photos April 9, 2024 (looked at only); OSM outline; LiDAR tiers. The tower is square and stands at 45 degrees to the podium (both sources agree; the older kit called it round). The LiDAR base is the river walk, 2.4 m below Main Street, so `BASE` is set from the street. Lobby, back and name wall estimated |
| Crossroads Building | `towers.py`, `crossroads()` | Same photo set: State and Main fronts; LiDAR roof 59.7 m and brick 67.7 m above datum, measured from Main Street (1.75 m), not from the lower LiDAR base. North and east sides estimated |
| Executive Building | `towers.py`, `executive()` | Undated leasing photo (LoopNet, looked at only): quoins and windows placed by perspective on both streets; LiDAR 32.6 m. Back, court and Fitzhugh doors estimated |
| Reynolds Arcade | `deco.py`, `reynolds()` | LeMay photos April 9, 2024 (looked at only); OSM outline; LiDAR wings 36.4 m, tower 40.0 m above datum, counted from Main Street (1.6 m). Eagle and winged heads simplified. Sides, court, back and roof estimated |
| Times Square Building | `deco.py`, `timessq()` | Same photo set; OSM outline; LiDAR 50.1 m wing, 55.4 m shoulders, counted from Broad Street (6.1 m). Wings of Progress: published 42 ft each and 260 ft overall, outline from the corner photos. Carved panels simplified. North and west sides, roof estimated |
| Talman Building | `westmain.py`, `talman()` | Two street photos sent by the owner December 28, 2026 (one marked 2022; looked at only, never committed); OSM outline; LiDAR 21.1 m. Carvings simplified. Back and light court estimated |
| Union Trust Building | `westmain.py`, `uniontrust()` | LeMay photos April 9, 2024 (looked at only); two OSM outlines (`also`), LiDAR 40.8 m. Window spacing on Irving Place read at a steep angle. Back and roof estimated |
| Telesca Center for Justice | `westmain.py`, `telesca()` | WXXI News photo 2023 for the street level, edge of the LeMay photos above (looked at only); LiDAR 39.9 m. Number of bays, back and roof estimated |
| Monroe Building | `civic.py`, `monroe()` | LeMay photos April 9, 2024 (looked at only): Main, Fitzhugh, cut corner, drive-through (you can walk through it). LiDAR 15.2 m above Main. South side partly seen; west side and roof estimated |
| Monroe County Office Building | `civic.py`, `county()` | Same photo set: Main and Fitzhugh fronts, arcade and arch (two OSM outlines, `also`). LiDAR 27.9 m. Irving Place repeats Fitzhugh; back and roof estimated; fire stair left out |
| Old City Hall (The Rockford) | `civic.py`, `cityhall()` | Same photo set: Broad, Fitzhugh, tower; LiDAR 28.4 m eaves, 44.6 m tower. North side, chimneys and deck estimated |
| Academy Building | `civic.py`, `academy()` | Same photo set: Fitzhugh front; LiDAR 21.3 m roof, 30.6 m towers. Carving simplified; sides, rear tower and back wing estimated |
| St. Luke and St. Simon Cyrene | `fitzhugh.py`, `church()` | LeMay photos April 9, 2024 (looked at only): front, tower, south side; OSM outline; LiDAR 13.4 m. Tracery simplified; tower height from the photo; north side and back estimated |
| Terminal Building | `fitzhugh.py`, `terminal()` | Same photo set: Fitzhugh front; LiDAR 29.3 m. Broad Street bays seen at an angle; back and roof estimated |
| Ebenezer Watts Building and House | `fitzhugh.py`, `watts()` | Same photo set plus an older Commons photo of the plaza; LiDAR 32.4 m tower. The house is not in OSM: placed from the photos and LiDAR points at roof height, about 1 m. Other tower sides estimated |
| City Place (Duffy-Powers) | `fitzhugh.py`, `cityplace()` | Same photo set: corner and both fronts; LiDAR 36.7 m. Bay counts (7 and 10) read at an angle; west, north and roof estimated |
| Rochester City Hall | `cityblock.py`, `newcityhall()` | LeMay photos April 9, 2024 (looked at only): both streets, tower, porch; three OSM outlines (`also`: link and annex). LiDAR 16 m eaves; the tower top (44 m) is scaled from the photos. Carvings simplified; alley side, courts, roof and most of the annex estimated |
| Sister Cities Garage | `cityblock.py`, `garage()` | Same photo set, seen only down Fitzhugh Street at a steep angle; LiDAR 19 m. Bay count, awnings and the other sides estimated; no shop names found |
| Hall of Justice and Civic Center entrance | `cityblock.py`, `hoj()` | One Commons photo of the south-east corner (looked at only); two OSM outlines; LiDAR 34.4 m, wings 12.3 and 21.9 m. Other sides, wings and gallery estimated |
| The Edmond (Gannett Building) | `sites/gannett.py` | Exchange front and Broad Street side from photographs of 2010 to 2025 by Kenneth C. Zirkel, Warren LeMay, the builder and WROC; bay positions solved from perspective, heights from USGS LiDAR. Estimated: the west and south sides, the annex away from Exchange Boulevard, the backs, the roof and the figures' exact poses. |
| Hochstein School | `sites/hochstein.py` | Four photographs (2016, 2020, about 2007) solved together for camera and size, plus one each from Commons and the school (2023). LiDAR for ridges and plan. Estimates: back, nave windows beyond the first, east end of Church Street (old postcard), roofs. |
| Ellwanger & Barry Building | `sites/ellwanger.py` | Front, tower, cornice and north side: Hueber-Breuer photographs of 2024, checked with a Wikimedia Commons photograph and an older leasing sheet. Outline OSM, roof heights LiDAR. Back, south side behind the front, roof plant and the depth of the shop fronts are estimates. |
| Kenneth B. Keating Federal Building | `sites/keating.py` | State Street side from five photographs (2007 to 2026), heights from LiDAR; the south-east side, rear, north-west ground floor and roofs are estimates. |
| Monroe County Crime Laboratory | `sites/crimelab.py` | Fronts on Plymouth and West Broad, entrance corner, canopy and sunshades from six photographs by the builders and the Daily Record (2011 and later); two were solved together with the OSM outline for positions and heights. South and east sides, roof plant, glass depth and small sizes are estimates. |
| RSF Restaurant Supply, 707 North Street | `sites/rsf.py` | One photograph of the North Street front (looked at only), scaled by its wall blocks; outline from NYS building footprints because OSM has none. Loading doors, other sides, roof and stalls estimated. Sign shows the story's fictional company. |
| Fairport Lift Bridge | `sites/liftbridge.py` | HAER NY-456 and the bridge inventory for form and size, three photographs for looks. Member sizes, panel count, tower plan and gates estimated. Drawn lowered; it does not lift yet. The deck is the game's own (`canal_calm.MODELLED`). |
| The Box Factory, Fairport | `sites/boxfactory.py` | Two photographs of the canal side, OSM outline, LiDAR height. Main Street front, north side and sign places estimated. |
| The Millstone Block, 1–13 North Main, Fairport | `sites/millstone.py` | One listing photograph (may predate the refit), OSM outline, LiDAR height. Rear, north side and most shop names estimated or left blank. |
| Royal Cafe, 15 North Main, Fairport | `sites/royalcafe.py` | Two photographs of the front, OSM outline, LiDAR height. Sides and rear estimated. |
| Trolley Station (Lift Bridge Yarns), 23 North Main, Fairport | `sites/depot.py` | One photograph of the street end, OSM outline, LiDAR height. Long sides and rear estimated. |
| Riki's Family Restaurant (1930 Fairport Hotel), 25 North Main, Fairport | `sites/rikis.py` | Two photographs, both before the 2021 refit, OSM outline, LiDAR height. Rear estimated. |
| First National Bank Building, 35 State | `sites/firstnational.py` | Front measured off one straight-on photograph, roof from one taken above, heights from LiDAR. Low part behind the hall and rear block estimated; gable eagle simplified. |
| 47 to 55 State (Love Hate Tattoo row) | `sites/lovehate.py` | Fronts from one listing photograph. Four real murals left out on purpose. Sides, backs and the place of the nonprofit's sign estimated. |
| Gateway Apartments, 150-168 East Main | `sites/gateway.py` | **The finished design, due 2027, not the 2026 building site.** Arches, bays and storeys from June 2026 photographs of the stripped front; finishes from the architects' drawings. Rear, west wall and roof estimated; planned wall painting left out. |
| Atrium Building, 140 East Main | `sites/atrium.py` | Front from two listing photographs; roof glass and rear estimated from LiDAR. Uses the new blue mirror glass (kind 20 in `photoreal3d.js`). |
| The Metropolitan, 1 South Clinton | `sites/metropolitan.py` | Fins, floors, tips, arch and entrance counted off 2025 photographs; shaft and heights from LiDAR. **The fins flare at the foot, not at the top** as the older kit and crown show. Exact curve and terrace edges estimated, all four sides alike. Roughness 0 in a site's `ROUGH` means painted metal floodlit teal at night. |
| Blue Cross Arena, 1 War Memorial Square | `sites/arena.py` | Exchange, Broad and river sides from photographs; heights from LiDAR. Court Street side, windows on the long walls and the drum's plan estimated. No sponsor logo or service emblems. |
| Rundel Memorial Library, 115 South Avenue | `sites/rundel.py` | South Avenue and river sides measured off straight-on photographs, Broad Street side looser; heights from LiDAR. South side, roof parts, planting and steps estimated. Pylon figures are plain shapes; library logo, sayings and river-side wording left out. Falling water in the arches is glass kind 22 in `photoreal3d.js`. |
| Hoyer Building (Junction361), 24 North Main Street, Fairport | `sites/hoyer.py` | Street front and south side measured off one photograph, cafe front off two more. Extra width of the rear part, north side and back estimated. |
| Fairport Village Hall, 31 South Main Street | `sites/villagehall.py` | Rebuilt December 30: front, clock tower, south side and old fire hall from four photographs, vents from the State aerial. Back, annex walls and north side estimated. Horse statue left out. |
| The DeLand House on Main, 1 East Church Street, Fairport | `sites/deland.py` | Church Street side from four photographs, matched to the steps of the mapped outline. West and north sides, second turret and rear rooms estimated. |
| Packett's Landing, 11 South Main Street, Fairport | `sites/packetts.py` | South gallery, corner pavilion, east end and canal side from three aerial photographs and one from the walk. South Main Street ends and north wing's canal windows estimated; only two shop signs. |
| The Strong National Museum of Play, 1 Manhattan Square Drive | `sites/strong.py` | Silver entrance, patterned 2023 wing, rainbow garage, white stair tower, butterfly wings, garden and toy blocks from the owner's drone video link and seven photographs. Wave roof curve, service yard, Chestnut Street wall, exact place of the toy blocks and several heights estimated. Board-game characters and branded garden pieces left out. |
| Fairport Village Landing, 50 South Main Street, Fairport | `sites/landing.py` | Main Street front, car-park shops, mall and library entrance, park corner with water wheel and bandstand from the owners' and builder's photographs and two aerials. West block, south wall and canal-side wall estimated; some shops' exact places unconfirmed. |
| 400 Packett's Landing (The Porterhouse), Fairport | `sites/porterhouse.py` | South front, canal side with the deck and roofs from three photographs. West and east walls estimated. |
| First Baptist Church of Fairport, 94 South Main Street | `sites/firstbaptist.py` | Front, tower and north side from three photographs; spire at its published 184 feet. South side, transept ends and back repeat the same pattern and are estimates. |
| 35 homes on Crescent Road, Fairport | `house.py`, `sites/rowa.py`, `rowb.py`, `rowc.py` | Generated from state records, mapped outlines and LiDAR heights; colours, windows and doors are guesses. See [HOUSES.md](HOUSES.md). |
| 188 homes and 36 garages near Crescent Road and west and south of Fairport's Four Corners | `homes.py`, `areas/crescentarea.json`, `areas/village.json` | Generated from state records, outlines and LiDAR; looks are guesses. See [HOUSES.md](HOUSES.md) and [BUILDING_STATUS.md](BUILDING_STATUS.md). |
| Sibley Triangle Building | `sites/triangle.py` | Two photographs on Wikimedia Commons and one by WXXI (2012 to 2023, looked at only); OSM outline; LiDAR 24.6 m. Far Main Street bays, lower Stillson Street side and north-east end estimated |
| 2,343 homes and 303 garages in Fairport, Perinton and East Rochester | `areas/sq*.json` | One file for each square kilometre, made by `homes.py squares`. Looks are guesses |
| Eastman Theatre and School of Music (key `eastman`) | `sites/eastman.py` | Two photographs on Wikimedia Commons, one of 2025 by Spectrum News, one of November 25, 1921 (Cinema Treasures), all looked at only; OSM outlines; LiDAR. Doors on the far half of Gibbs Street, rear, alley side and stage house estimated |
| 6,058 homes and 790 garages from East Rochester through the city | `areas/sqw*.json`, `areas/sqe00*` to `sqe07*` | Same method. Looks are guesses |
| Temple Building (key `temple`) | `sites/temple.py` | Two photographs on the building's own site, one on Apartments.com, one on Wikimedia Commons, all looked at only; OSM outline; LiDAR 49 m parapet, 64 m crown. Bays of the long side read at a steep angle; wall over the church hall estimated |
| Rochester Savings Bank (key `savingsbank`) | `sites/savingsbank.py` | One straight-on photograph on Wikimedia Commons, looked at only; OSM outline; LiDAR 18 m. Far bays, west side past the bend and back estimated |
| 10 Franklin Street, old Monroe County Savings Bank (key `tenfranklin`) | `sites/tenfranklin.py` | Warren LeMay photograph of April 9, 2024 (Commons, CC BY-SA 2.0) and aerial photographs on the Temple Building's site, looked at only; OSM outline with the corner cut as photographed; LiDAR. Backs estimated |
| Innovation Square, old Xerox Tower (key `xerox`) | `sites/xerox.py` | Warren LeMay photograph of April 2024 (Commons, CC BY-SA 2.0) and an aerial photograph on Buckingham Properties' site, looked at only; OSM outline, USGS LiDAR heights | Rib count, lobby and low east wing are estimates; all four sides alike |
| Legacy Tower, old Bausch & Lomb Place (key `legacy`) | `sites/legacy.py` | Two Commons photographs and an aerial photograph on Buckingham Properties' site, looked at only; OSM outline, USGS LiDAR steps | Shoulder heights to about one storey; low wings, back and arcade interior are estimates |
| University Place, 328 East Main (key `unplace`) | `sites/unplace.py` | Warren LeMay photograph of April 2024 (Commons, CC BY-SA 2.0) and a listing photograph, looked at only; OSM outline, USGS LiDAR heights | East end, rear and shop fronts are estimates |
| Five Star Bank Plaza (key `fivestar`) | `sites/fivestar.py` | Photographs on Commons, the Rochester Downtown Development Corporation's site and the Skyscraper Center, looked at only; OSM outline, USGS LiDAR heights | North and east sides repeat the photographed ones; rib count estimated |
| Clinton Square (key `clintonsq`) | `sites/clintonsq.py` | Two photographs on Riedman's site, looked at only; OSM outline, USGS LiDAR steps | North and east repeat; entrance pavilion on the lawn not built |
| Hyatt Regency (key `hyatt`) | `sites/hyatt.py` | Photographs on Commons and the I LOVE NY listing, looked at only; OSM outline, USGS LiDAR heights | West side repeats the east; back of the base, inside of the drive and skyway estimated or missing |
| Tower 280 at Midtown, 280 East Broad Street (key `tower280`) | `sites/tower280.py` | Buckingham Properties, EC4B, Warren LeMay, April 2024, CC BY-SA 2.0 photographs, looked at only; OSM outline, USGS LiDAR heights | Podium toward Broad and Chestnut Streets is an estimate |
| RG&E Building, 89 East Avenue (key `rge`) | `sites/rge.py` | CITY Magazine, LoopNet photographs, looked at only; OSM outline, USGS LiDAR heights | Sides and rear are estimates |
| Court Street Garage (key `courtgarage`) | `sites/courtgarage.py` | City of Rochester photographs, looked at only; OSM outline, USGS LiDAR heights | West bays repeat, back estimated, skyway missing |
| Excellus BlueCross BlueShield, 165 Court Street (key `excellus`) | `sites/excellus.py` | Wikimedia Commons, Yelp photographs, looked at only; OSM outline, USGS LiDAR heights | Entrance pavilion simplified, ground floor and south end estimated, skyway missing |
| Riedman Tower, 45 East Avenue (key `riedman`) | `sites/riedman.py` | Riedman photographs, looked at only; OSM outline, USGS LiDAR heights | East side is an estimate, skyway missing |
| M. Dolores Denman Courthouse and Cutler Building, 50 East Avenue (key `appellate`) | `sites/appellate.py` | Wikimedia Commons, 2024, courthouses.co photographs, looked at only; OSM outline, USGS LiDAR heights | Cutler Building window spacing and the rear are estimates |
| Christ Church, 141 East Avenue (key `christchurch`) | `sites/christchurch.py` | Wikimedia Commons, RochesterSubway, Tripadvisor photographs, looked at only; OSM outline, USGS LiDAR heights | Foot of the tower, far side and parish house are estimates |
| The Little Theatre, 240 East Avenue (key `little`) | `sites/little.py` | Wikimedia Commons, Driving for Deco, 2024 pictures, looked at only; OSM outline, USGS LiDAR heights | Sides and back are estimates |
| Rochester Contemporary Art Center, 137 East Avenue (key `roco`) | `sites/roco.py` | Current Seen, Rochester Contemporary Art Center pictures, looked at only; OSM outline, USGS LiDAR heights | Most of the side and the back are estimates |
| 120 East Avenue (former Rochester Club) (key `clubcenter`) | `sites/clubcenter.py` | Rochester Business Journal, 2025, WHEC, 2026 pictures, looked at only; OSM outline, USGS LiDAR heights | Far half of the front, back and low wing are estimates |
| Hotel Cadillac, 45-51 Chestnut Street (key `cadillac`) | `sites/cadillac.py` | WXXI News, 2024, Rochester Business Journal, 2026, Passero Associates in WXXI News pictures, looked at only; OSM outline, USGS LiDAR heights | Drawn closed; back walls are estimates; change it when the restoration is done |
| Hallman's Chevrolet building, 200 East Avenue (key `chevrolet`) | `sites/chevrolet.py` | Driving for Deco, 2018, WXXI News, 2025, apartment listing pictures, looked at only; OSM outline, USGS LiDAR heights | East end follows one older photograph, back is an estimate; add the lounge sign when a picture of it exists |
| Farash Place, 255 East Avenue (key `farash`) | `sites/farash.py` | Rochester Business Journal, 2026, LoopNet listing pictures, looked at only; OSM outline, USGS LiDAR heights | South sides are estimates; planting beds in front are missing |
| 234 East Avenue (key `east234`) | `sites/east234.py` | Zillow listing picture, looked at only; OSM outline, USGS LiDAR heights | Back, east side and hidden roof parts are estimates |
| Columbus Building, 50 Chestnut Street (key `columbus`) | `sites/columbus.py` | Rochester Business Journal, 2025, WHEC, 2025, Apartments.com listing pictures, looked at only; OSM outline, USGS LiDAR heights | South and east sides and the back of the auditorium wing are estimates |
| WHEC-TV, 191 East Avenue (key `whec`) | `sites/whec.py` | MapQuest listing picture, Yelp customer picture, looked at only; OSM outline, USGS LiDAR heights | Side and back walls and the places of the dishes are estimates |
| 318 to 328 East Avenue (key `eastrow`) | `sites/eastrow.py` | Rochester Business Journal, 2025, News 8 WROC, 2024, Yelp customer picture, looked at only; OSM outline, USGS LiDAR heights | Party walls by proportion; back and Lawrence Street side are estimates; check the corner shop tenant |
| Murphy's Law, 370 East Avenue (key `murphys`) | `sites/murphys.py` | Murphy's Law website, 13WHAM, 2018, I Love NY, looked at only; OSM outline, USGS LiDAR heights | North half of the Alexander Street side and the back are estimates |
| Whiting Building, 350 East Avenue (key `whiting`) | `sites/whiting.py` | Webster Properties, Cityfeet listing pictures, looked at only; OSM outline, USGS LiDAR heights | Carving simplified; sides and back are estimates; confirm the two shop names |
| 344 East Avenue (key `iron344`) | `sites/iron344.py` | edge of a Webster Properties picture, looked at only; OSM outline, USGS LiDAR heights | Western bay, sides and back are estimates; needs a straight-on photograph and the tenant |
| Anthology, 336 East Avenue (key `anthology`) | `sites/anthology.py` | Rochester International Jazz Festival, Yelp customer picture, looked at only; OSM outline, USGS LiDAR heights | East Avenue front is an estimate; needs a photograph |
| Loft building on East Avenue (key `eastlofts`) | `sites/eastlofts.py` | one listing picture, looked at only; OSM outline, USGS LiDAR heights | West side, back and most of the top floor are estimates |
| Hiram Sibley Building (key `hiramsibley`) | `sites/hiramsibley.py` | three pictures, looked at only; OSM outline, USGS LiDAR heights | South and west walls and the detail of the carving are estimates; shop signs left out |
| Valley Building, 333-339 East (key `valley`) | `sites/valley.py` | four pictures, looked at only; OSM outline, USGS LiDAR heights | South and east walls and the rear of the Anson Place side are estimates |
| 360 East Avenue (key `east360`) | `sites/east360.py` | one picture, looked at only; OSM outline, USGS LiDAR heights | Sides and back are estimates |
| Bethel Christian Fellowship, stone church (key `asbury`) | `sites/asbury.py` | three pictures, looked at only; OSM outline, USGS LiDAR heights | Wall over the porch, east side and the additions behind are estimates; tower heights scaled from pictures |
| Bethel Christian Fellowship, 321 East Avenue (key `bethel`) | `sites/bethel.py` | three pictures, looked at only; OSM outline, USGS LiDAR heights | South and east walls are estimates; East Avenue side seen only at an angle |
| 27 to 33 Chestnut Street (key `chestnut33`) | `sites/chestnut33.py` | one picture and a written description, looked at only; OSM outline, USGS LiDAR heights | South and west walls are estimates |
| Gibbs Place, 35 Chestnut Street (key `chestnut35`) | `sites/chestnut35.py` | one picture and a written description, looked at only; OSM outline, USGS LiDAR heights | South and west walls are estimates |
| 41 Chestnut Street (Yawman and Erbe) (key `chestnut41`) | `sites/chestnut41.py` | one picture and a written description, looked at only; OSM outline, USGS LiDAR heights | Sides and back are estimates |
| Inn on Broadway (key `innbroadway`) | `sites/innbroadway.py` | two pictures, looked at only; OSM outline, height from USGS LiDAR or counted storeys | South and east walls are estimates; look of the terrace signs too |
| Union Square, 275 East Avenue (key `unionsquare`) | `sites/unionsquare.py` | four pictures, looked at only; OSM outline, height from USGS LiDAR or counted storeys | South and west walls are estimates; shops on Union Street unnamed |
| 270 on East (key `east270`) | `sites/east270.py` | three pictures, looked at only; OSM outline, height from USGS LiDAR or counted storeys | North and west walls are estimates; far windows placed by eye |
| The Winthrop, 10 Winthrop Street (key `winthrop10`) | `sites/winthrop10.py` | four pictures, looked at only; OSM outline, height from USGS LiDAR or counted storeys | Windows on the long sides are estimates |
| Charlotte Square, 50 Charlotte Street (key `charlottesq`) | `sites/charlottesq.py` | five pictures, looked at only; OSM outline, USGS LiDAR heights | Alley side simplified, west end an estimate |
| Charlotte Square on the Loop (key `charlotteloop`) | `sites/charlotteloop.py` | three pictures, looked at only; OSM outline, USGS LiDAR heights | The two back walls are estimates |
| Charlotte Square row houses (key `charlotterow`) | `sites/charlotterow.py` | three pictures, looked at only; OSM outline, USGS LiDAR heights | Order of the middle houses approximate; court side an estimate |
| 30 North Union Street (key `union30`) | `sites/union30.py` | two pictures, looked at only; OSM outline, USGS LiDAR heights | North wing and back are estimates |
| East End Garage (key `eastendgarage`) | `sites/eastendgarage.py` | pictures and the State aerial, looked at only; OSM outline, USGS LiDAR heights | Where the Scio Street entrances sit, the Swan Street side and the south end are estimates. |
| Chick'n Out, 37 Charlotte Street (key `chicknout`) | `sites/chicknout.py` | pictures and the State aerial, looked at only; OSM outline, USGS LiDAR heights | East end of the front mirrors the west; sides and back are estimates. |
| Ugly Duck Coffee (key `uglyduck`) | `sites/uglyduck.py` | pictures and the State aerial, looked at only; OSM outline, USGS LiDAR heights | West wall is an estimate; the wall painting is our own. |
| REDD, 24 Winthrop Street (key `redd`) | `sites/redd.py` | four photographs sent by the owner and the State aerial, looked at only; OSM outline, USGS LiDAR heights | How many south windows, the side wing and the north and east walls are estimates. |
| Shorts Bar & Grill (key `shorts`) | `sites/shorts.py` | porch photograph sent by the owner, one of the sign and the State aerial, looked at only; OSM outline, USGS LiDAR height | The door's place, the gable over the porch, the side and back walls and the planters are estimates. |
| Bausch & Lomb Public Library Building, 115 South Avenue (key `bauschlib`) | `sites/bauschlib.py` | two photographs and the State aerial, looked at only; OSM outline, USGS LiDAR height | East end assumed to match the west; hidden south and east walls behind are estimates; three small carved quotations left out. |
| Geva Theatre Center, 75 Woodbury Boulevard (key `geva`) | `sites/geva.py` | six photographs and the State aerial, looked at only; OSM outline, USGS LiDAR height | Back as in April 2026. West wall is an estimate. Show banners are plain cloth. |
| Welcome to Rochester arch, South Clinton Avenue (key `welcome`, not in OSM) | `sites/welcome.py` | three photographs; posts placed from the State aerial, looked at only | Lettering is real geometry. Sizes are scaled estimates; the city emblem is replaced by plain rings. |
| Strasenburgh Planetarium, 663 East Avenue (key `planetarium`) | `sites/planetarium.py` | three photographs and the State aerial, looked at only; OSM outline, USGS LiDAR height | South and east walls are estimates. The bronze sculpture is left out. |
| Bonnie & Clyde, 58 South Main Street, Fairport (key `bonnieclyde`) | `sites/bonnieclyde.py` | four photographs (one supplied by the owner) and the State aerial, looked at only; OSM outline, USGS LiDAR height | North side assumed to match the south; back is an estimate; no restaurant sign shows, so none is added. |
| ESL Federal Credit Union headquarters, 225 Chestnut Street (key `esl`) | `sites/esl.py` | two photographs by the owner and one more; State aerial; OSM outline, USGS LiDAR height, looked at only | South and west walls are estimates; the bridge to the garage is left out. |
| SUNY Rochester Educational Opportunity Center, 161 Chestnut Street (key `eoc`) | `sites/eoc.py` | two photographs by the owner and three more; State aerial; OSM outline, USGS LiDAR height, looked at only | South and west walls are estimates; crest, memorial plate and advertising screen are left out. |
| Monroe County Jail and Public Safety Building, 130-150 South Plymouth Avenue (key `jail`) | `sites/jail.py` | six photographs; State aerial; OSM outline, USGS LiDAR height, looked at only | Court, south and plaza sides are estimates, and so is the exact place of the door along Plymouth Avenue. A busted player is released at this door (`facilities.jail.door`). No badges, memorials or names of people. |
| Frederick Douglass-Susan B. Anthony Memorial Bridge, Interstate 490 over the Genesee (key `dsbridge`) | `sites/dsbridge.py` | five photographs; State aerial; curve fitted to USGS LiDAR points on the arches, looked at only | Member sizes, foundations and the underside are estimates. The game draws the road decks itself (`water3d.js`). |
| Main Street Armory, 900 East Main Street (key `armory`) | `sites/armory.py` | three photographs; State aerial; OSM outline, USGS LiDAR height, looked at only | Back, west side and hall walls are estimates; the electronic sign carries only the name. |
| 131 Chestnut Street, 131 Chestnut Street (key `chestnut131`) | `sites/chestnut131.py` | a photograph by the owner; State aerial; OSM outline, USGS LiDAR height, looked at only | North and west sides are estimates; the skyway to the tower behind is left out. |
| R Pizzeria, 695 North Street (key `rpizza`) | `sites/rpizza.py` | a 2009 photograph and what the owner knows of today's color; State aerial, looked at only | Upper floor, sides and roof are estimates; no emblem. |
| Martin Luther King Jr. Memorial Park, Chestnut Street edge (key `mlkpark`) | `sites/mlkpark.py` | owner's three photographs, State aerial, LiDAR ground | Murals (Shawn Dunwoody) and the steel space frame "Tribute to Man" (Kerro Bruegging) are artworks: left out unless the artists or the city give permission. |
| Auditorium Theatre and former Masonic Temple, 875-885 East Main Street (key `auditorium`) | `sites/auditorium.py` | drone and dedication photographs (rbtl.org), straight-on photograph (michaelminn.net), OSM outlines, LiDAR heights | Carvings left plain; west side, back and the part behind the tree are estimates. |
| 392 Lyell Avenue (key `lyell392`) | `sites/lyell392.py` | LoopNet front photograph, owner's photograph of the east side | Rear is an estimate; sign boxes blank. |
| Aqueduct Building with Mercury, factory and links across the court (key `aqueduct`) | `sites/aqueduct.py` | owner's river photograph, CJS Architects, RBJ, CoStar, 13WHAM, Library of Congress, LiDAR | Logos and beer labels left out; back of the Broad Street wing, low roofs estimated. |
| Broad Street Aqueduct (key `aqueductbridge`) | `sites/aqueductbridge.py` | published spans and piers, Wikimedia Commons, HistoricBridges.org, RBJ | The game draws road and sidewalks; faces stand 4 m further apart than the real ones to carry them. Inside simplified, graffiti left out. |
| Kodak Tower (key `kodak`) | `sites/kodak.py` | Eric Whitlock listing, WXXI News, Accidentally Wes Anderson, Sent by the owner of this game, December 31, 2026, OSM, LiDAR, State aerial | Tower, entrance wing and State Street building from photographs. The west block and the north and west walls are estimates. |
| MCC Downtown Campus (key `mcc`) | `sites/mcc.py` | Crosby-Brownlie, Monroe Community College, Eric Whitlock listing, OSM, LiDAR, State aerial | Two street sides from photographs; the back, the Plymouth side, slit spacing and roof are estimates. The shield is left out. |
| High Falls mill, ruin and power pier (key `highfalls`) | `sites/highfalls.py` | Matt Conheady, NYFalls.com, Alamy, OSM, LiDAR, State aerial | River and gorge sides from photographs, placed from the State aerial. West sides, depths and the power-station pier are estimates; who uses the brick mill today is not known. |
| 740 Hudson Avenue at St. Jacob Street (key `stjacob`) | `sites/stjacob.py` | owner's photograph of December 31, 2026; outline OpenStreetMap, LiDAR height | North and east sides are estimates; the boards are the ones in the photograph. |
| Big Momma Rose Groceries, 759 North Clinton Avenue (key `bigmomma`) | `sites/bigmomma.py` | owner's photograph of December 31, 2026; outline Microsoft, State aerial looked at only | Wall paintings and the portrait are left out. North and west sides are estimates. |
| About 1,150 homes round North Clinton and Hudson Avenues | `areas/sqw01n02.json`, `areas/sqw02n02.json` | state records on the wider region's outlines | Estimates; no LiDAR heights, colors guessed from the owner's street photographs. |
| David F. Gantt Recreation Center, 700 North Street (key `gantt`) | `sites/gantt.py` | one photograph and the architect's picture; State aerial; OSM outline, USGS LiDAR height, looked at only | North and east sides are estimates; the painted suns are left out. |
| 59 shops, workshops, mills, schools and apartments round North Street (keys `northa` to `northh`) | `trade.py`, `trade_plan.py`, `trade/north.json` | Map outlines, USGS LiDAR heights, tax records (use and year) | **Estimates**: fronts, doors, windows and colors are guesses; no signs. `trade_plan.py <name> <x> <y> <radius> <blocks>` lists the next district |
| The Genesee Crown, Parcel 5 (fictional) | `sites/casino.py` | Invented for the story; the real lot is a park. Lit parts are glass quads of kind 10 to 17 (`LIGHTS` in `photoreal3d.js`): bulbs, neon, video wall, gold, jewels, tower lights, gaming hall, mirror floor. They cost no extra draws and stand still for people who ask for less motion. Ramp and dock are doors only. |
| Connor's house, Crescent Road, Fairport | `sites/crescent.py` | Two listing photographs of the street front (looked at only, not linked: private home); outline and place from NYS building footprints and address points. Back, east end and porch depth estimated. Outside only. |
| VIDA, Adventure Place west (key `vidawest`) | `sites/vidawest.py` | CJS Architects, VIDA, OSM, State aerial | South side and wooden corner follow two photographs. Height (four storeys), west, north and east sides are estimates. |
| VIDA, 30 to 50 Adventure Place (key `vidaloop`) | `sites/vidaloop.py` | Catenary Construction, CJS Architects, OSM, State aerial | Street sides and corner follow three photographs. Which bays Nerdvana uses, the height (four storeys) and the sides toward the car park are estimates. Its sign is plain lettering, not its real design. |
| VIDA, Savannah Street corner (key `vidacube`) | `sites/vidacube.py` | Catenary Construction, OSM, State aerial | One photograph shows only the west corner (glass, canopy, printed screen). Everything else is an estimate. The artwork on the real screen is left out, and the shop has no name because it was not checked. |
| VIDA, South Union Street (key `vidaunion`) | `sites/vidaunion.py` | Catenary Construction, OSM, State aerial | North half of the street side and the Savannah Street side follow two photographs. The south half is looser; the back and the height (four storeys) are estimates. The corner shop has no name because it was not checked. |
| VIDA, South Union Street north (key `vidaeast`) | `sites/vidaeast.py` | Pike, OSM, State aerial | South end of the street side follows one photograph. Rhythm of the north part, the back and the height (three storeys) are estimates. |
| Hampton Inn & Suites Rochester Downtown (key `hampton`) | `sites/hampton.py` | Rochester Business Journal, OSM, State aerial | Union Street side follows one photograph; Adventure Place side follows the architects' drawing. West and south sides and the height (five storeys) are estimates. Names are plain lettering, not the real logos. |
| Andrews Terrace (key `andrews`) | `sites/andrews.py` | Conifer Realty, Wikimedia Commons, OSM, LiDAR, State aerial | Shape and steps from LiDAR; brick, windows and balconies follow four photographs. Which floors have balconies where is an estimate in the same pattern. |
| Rochester Riverside Hotel (closed) (key `riverside`) | `sites/riverside.py` | Rochester Business Journal, Spectrum News, SWBR, OSM, LiDAR, State aerial | South and river sides follow three pictures of 2024, before any rebuilding. East and north sides are estimates. The name board is plain lettering. |
| Rochester Riverside Convention Center (key `rrcc`) | `sites/rrcc.py` | Wikimedia Commons, Rochester Business Journal, OSM, LiDAR, State aerial | River side, drum and bridge end follow two photographs; roof from the aerial photograph. The Water Street side is an estimate. The addition under construction is not shown. |
| RTS Transit Center (key `rts`) | `sites/rts.py` | Pike, Colliers Engineering, WXXI News, OSM, LiDAR, State aerial | St. Paul Street front follows four photographs. The Clinton Avenue end is drawn the same way and the long sides are estimates. Letters are plain. |
| Wyndham Rochester Downtown (key `wyndham`) | `sites/wyndham.py` | Convention center site, OSM, LiDAR, State aerial | State Street front follows one photograph. The other sides are estimates in the same grid. Plain lettering, no logo. |
| Cox and Edwards Buildings (key `cox`) | `sites/cox.py` | Wikimedia Commons, WXXI, OSM, LiDAR, State aerial | Both St. Paul Street fronts and the south side follow photographs. Mortimer Street side past the corner, east end and light court are estimates. |
| H. H. Warner Building (key `warner`) | `sites/warner.py` | Wikimedia Commons, OSM, LiDAR, State aerial | St. Paul Street front and Pleasant Street corner follow one photograph. South and east walls are estimates; carving simplified. |
| Michaels-Stern Building (key `stern`) | `sites/stern.py` | Listing photographs, OSM, LiDAR, State aerial | Both street fronts follow photographs, office wing included. Back and south are estimates. |
| Hive lofts, 151-169 St. Paul Street (key `hive`) | `sites/hive.py` | Listing photographs, OSM, LiDAR, State aerial | Street front follows two photographs. Upper storeys of the red south part, river side and ends are estimates. |
| Searle Building (key `searle`) | `sites/searle.py` | Listing photograph, OSM, LiDAR, State aerial | Front and painted south wall follow one photograph. Shop fronts, north wall and river side are estimates. |
| The Cannery, 25 Parce Avenue, Fairport (key `cannery`) | `sites/cannery.py` | Fairport OCED, Taylor the Builders, WROC, OSM, State aerial | Parking-lot side follows seven photographs. Heights read off them; stack height, Parce Avenue side and the far west works are estimates. |
| 75 North Main Street, Fairport (key `cannery75`) | `sites/cannery75.py` | Leasing drawing, OSM, State aerial | An estimate: the Main Street end follows a drawing, not a photograph. |
| Mulconry's Irish Pub, Fairport (key `mulconry`) | `sites/mulconry.py` | Two photographs, OSM | Front follows photographs. Sides, back and heights are estimates. |
| Greystone Church, Fairport (key `greystone`) | `sites/greystone.py` | One photograph, OSM, State aerial | Street front follows one photograph. Sides, hall and glass are estimates. |
| TK's Pizzeria, Fairport (key `tks`) | `sites/tks.py` | One photograph, OSM | Front follows one older photograph. Everything else is an estimate. |
| Fairport Village Inn (key `villageinn`) | `sites/villageinn.py` | Two photographs, OSM | Street front and tent side follow photographs. North side, back and heights are estimates. |
| 62 North Main Street, Fairport (key `mercantile`) | `sites/mercantile.py` | Two photographs, OSM, State aerial | Street front follows photographs. Sides, back and heights are estimates. |
| 80 North Main Street, Fairport (key `main80`) | `sites/main80.py` | One photograph, OSM | Street front follows one photograph; no lettering. Sides, back and heights are estimates. |
| First Congregational Church, Fairport (key `congregational`) | `sites/congregational.py` | 1913 postcard, church site, OSM | Front and spire follow the postcard and a recent photograph. Side bays repeat; the hall is an estimate. |
| Church of the Assumption, Fairport (key `assumption`) | `sites/assumption.py` | One photograph, OSM, State aerial | Entrance follows one photograph, roofs the aerial. The rest is an estimate. |
| 114-144 St. Paul Street (key `stpaul116`) | `sites/stpaul116.py` | Three photographs, OSM, LiDAR, State aerial | The 116 front follows a street photograph, its two neighbours slanted aerial ones. Andrews Street side, back and corner shop fronts are estimates; the two shops are unnamed and the south wall mural is left out. |
| Smith Gormly Building (key `gormly`) | `sites/gormly.py` | Listing photographs, OSM, State aerial | No survey height: counted from the storeys. Back walls are estimates. Includes the small stone-front garage next door. |
| Mortimer Street Garage (key `mortimer`) | `sites/mortimer.py` | Two street pictures, OSM, LiDAR, State aerial | Clinton Avenue front and roof follow pictures; three sides are estimates. The covered bridge is missing and the 2026 renovation is not shown. |
| Water Street Music Hall (key `musichall`) | `sites/musichall.py` | Two visitor photographs, OSM, State aerial | No survey height: counted from the storeys. East and south walls are estimates. |
| Kirstein Building (key `kirstein`) | `sites/kirstein.py` | Three photographs, OSM, LiDAR, State aerial | Both fronts and the cut corner follow photographs; the parking-lot side is an estimate. |
| Alta Vista, 101 Franklin Street (key `altavista`) | `sites/altavista.py` | Six photographs, OSM | Newer than the LiDAR survey: height counted from the storeys. Window count on Pleasant Street is an estimate; the yard wing is left out. |
| St. Joseph Garage (key `stjosephgarage`) | `sites/stjosephgarage.py` | Three photographs, OSM, LiDAR, State aerial | Entrance side follows photographs; the other three sides are estimates. |
| 195 St. Paul Street (key `stpaul195`) | `sites/stpaul195.py` | One photograph, OSM, State aerial | Street front follows the photograph; heights and other sides are estimates. |

**To add one:** give it two files of its own in `tools/photoreal/sites/` (see the README there; `docs/BUILDING_AGENTS.md` is the full working order). The older buildings are functions registered in `SITES` in `gamepack.py` (OSM id, corner, angle, ground height, solid outline), write what is in it in `places.json` (the build stops without it), run `python3 tools/photoreal/gamepack.py <name> quick`, look with `node tools/cloud.mjs shot`. Commit only the code: GitHub bakes it.

### Streaming (`photoreal3d.js`, `photoreal_decode.js`)

- `photoreal/index.json` lists 1,024 m map squares. A square's file is loaded before the streets in it are built, so the ids to leave out and the collision outlines are always there first.
- **Three levels.** A plain block in the wall's mean colour stands at once and keeps the skyline whole; `far` (what shows from down the street) comes within the view distance; `near` (sills, mouldings, sash bars) within 55 m on Low, 130 m on Auto. Each is freed again when you leave, a little later than it loads so nothing flickers.
- **Collision** always uses the `solids` outlines, never the loaded mesh.
- **Two files at a time**, nearest first, unpacked in a worker. A failed building keeps its block and is tried three times.
- **Format 2:** quads grouped by picture; colour, roughness and weathering travel with each quad, so a building is one draw per picture. Differences, byte planes, gzip: about 240 KB a building including its baked light.
- **Shared pictures** are counted and freed 45 seconds after the last building using them has gone. The worker packs them for the graphics card (S3TC on computers, ETC on phones): 147 MB became 21 MB on Low. A device first draws a small test picture; if the colours come out wrong it uses plain pictures (`trusted()`).
- **Browser cache:** building files are kept between visits under a content fingerprint; an old version is deleted when the new one arrives.
- `roc3d.buildings()` in the console reports what is loaded and how much memory it takes.

### Baked files are not in `main`

`photoreal/` is ignored by git. The publishing job takes the last published files back from `gh-pages`, bakes only buildings whose geometry changed, repaints those whose colours changed, tests them and publishes. In a new session run `node tools/cloud.mjs buildings` to get them.

### What every building is for (owner rule, December 27, 2026)

- Every modelled building needs a researched entry in `tools/photoreal/places.json`: use, address, tenants (shops, offices, homes), what is vacant, sources, the date checked, and what is a guess.
- **Signs** (`signs3d.js`): real business names in the place and colours the real sign has when a photo shows it, else a plain stand-in marked as such in `evidence`. Plain lettering only, never a copy of a logo. `Wall.sign()` and `blade()` in `scene.py` say where; `places.json` says what. They are drawn on a canvas in the browser and glow after dark.
- **All other buildings** (`city_places.mjs`): use and businesses come from their OpenStreetMap tags, with name boards on the nearest wall. The invented neon signs and shop names are gone. "Use not recorded" is shown where the map says nothing.
- In the game: stand by a wall and press the button with the building's name, or B.

### Crispness

`detail.webp` adds fine grain within about 20 m on two scales, pictures are 2,048 px with sharper mip levels, and `crispWall()` in `facade_fx.js` sharpens every ordinary wall too. Low starts at 1.25 pixels per point and climbs toward the screen's own sharpness while the frame rate stays above 50, down to 0.85 below 38.

- **Shade:** the game's sky probe has no light bounced off sunlit pavement, so walls facing away from the sun get extra (`prBounce`). It fades at night.
- **Surfaces** load when the first building needs them. `common` (neutral clay, tinted per building), `painted` and `flaked` brick share one set of joints.
- Coated office glass: `sc.glass` kinds 4 (bronze), 6 (smoke) and 8 (panel between floors). `curtain()` in `towers.py` stores each pane's own edges, and the shader draws the metal bars from them, so they do not shimmer far away.
- Check the street height at every new outline before setting `base`: the LiDAR base is often lower (a river walk, a rear yard).
- Neighbours in the light bake: a finished building stands in with its own `solids`, never raw LiDAR (17 East Main once shaded Wilder at twice its height). To relight one building, raise its `light` in `SITES`.
- **Forecourts:** `PAVE` in `gamepack.py` lists buildings whose photos show paving where the map says nothing. `paving()` fills the gap to the mapped sidewalk; the game adds it as sidewalk (`photorealPaving`). Give a new building an entry when its photos show paving, never a park or garden.
- **False trees:** the LiDAR counts some roofs as trees. `photorealCovers` drops any tree standing in a finished building.  A porch or drive-through you can walk under gets a `clear` outline in `SITES`: no tree there, no collision either.
- **Arches:** `civic.py` has `curve` (round or pointed), `cells` (wall round arched openings), `glaze`, `hood`. `gstone` is rough grey limestone (`rubble()` in `textures.py`), ready for the older churches; `brock` is the same generator laid in regular courses (`rockface`), brown.
- Views: `newcityhall-corner`, `-church`, `-porch`, `-fitzhugh`, `-annex`, `garage-fitzhugh`, `-front`, `hoj-corner`, `-door`, `-exchange`, `church-front`, `-door`, `-south`, `terminal-corner`, `-fitzhugh`, `watts-front`, `-plaza`, `cityplace-corner`, `-door`, `-fitzhugh`, `monroe-corner`, `-door`, `-fitzhugh`, `-pass`, `county-front`, `-corner`, `-door`, `-arcade`, `-gate`, `cityhall-corner`, `-front`, `-door`, `-tower`, `academy-front`, `-corner`, `-door`, `talman-corner`, `-front`, `uniontrust-corner`, `-front`, `-door`, `telesca-corner`, `-sign`, `reynolds-west`, `-front`, `-door`, `timessq-corner`, `-door`, `-bank`, `-wings`, `-night`, `firstfed-bridge`, `-south`, `-bank`, `-top`, `-night`, `crossroads-corner`, `-entry`, `executive-corner`, `-main`, `powers-corner`, `-main`, `-close`, `-dormers`, `-night`, `wilder-corner`, `-main`, `-exchange`, `harpers-corner`, `-main`, `-night`, `brick-close`, `midtown-corner`, `midtown-main`, `seneca-clinton`, `mercantile`, `main-200`, `hilton-155`, `east-ave-shops`, `clinton-corner`, `-front`, `-night`, `alliance-corner`, `alliance-door`, `national-corner`, `-front`, `-street`, `main-night`.

The walk-around preview in `web/` still shows the first Sibley, before the LiDAR corrections.

## Trees and sidewalks (December 28, 2026)

- `tree3d.js`: four grown archetypes (trunk, limbs, branches, twigs, a leaf spray on every twig). `tickTrees` draws the nearest 36 trees (12 on Low) in detail, the rest as a light version. The leaf picture is painted in code. Species are unknown.
- **Heights:** the LiDAR gives crowns beside a tall wall the wall's height (24 m "trees" in front of Sibley). `settleHeights` gives those the height a street tree of their width has; trees in the open keep the measured height.
- `sidewalk.js`: concrete flags with tooled joints, square to the street grid, drawn in the shader so nothing repeats. Joint spacing, pour tone and the soil pits round trees are typical, not surveyed. No cracks, gum or stains are invented.
- Keep `#include <map_fragment>` in ground shaders: snow and puddles attach to it.
- Views: `street-trees`, `sidewalk-close`, `east-main-200`, `brownstone-close`, `one-east-main`, `one-east-avenue`.

## Airport and flying (December 30, 2026)

See [AIRPORT.md](AIRPORT.md). The site build also packs `map/far/`, the light landscape seen from the air (about 14 MB, streamed in tiles only when flying or near the airfield).

## Next

1. Owner review of the `corner` view against the reference photo.
2. More buildings, one at a time. Good photo sets exist for Wilder, Powers, Talman, Crossroads and Duffy-Powers, west of the river.
3. The plain office block at Main and Clinton (Windstream / Democrat & Chronicle), the lamps on Low and the bright green bike lane now look weakest.

## Rooftops and sidewalk details (December 30, 2026, owner rule)

- **Leave nothing out that a photograph shows**: patio tables, umbrellas, planters, vines, railings, bike racks, sandwich boards, lamps, meters, flags. Use `tools/photoreal/streetlife.py`. Logos, mascots and other people's murals and sculptures are the only exception; names stay in plain lettering.
- **Roofs are seen from a plane.** `tools/photoreal/roofs.json` lists what stands on each roof (`[kind, x, y, width, length]` in the building's own frame) and the colour of the roofing (`white`, `sand`, `dark`). `rooftops.py` puts each thing on the roof under it and skips what would cut into a penthouse. Kinds: a air conditioner, c rows of condensers, s skylight, p solar panels, q walled well, d duct, v vent, f cooling towers, h dark bulkhead, r penthouse, u table with umbrella.
- Read positions off the State's public aerial map (address in `world_detail.py`, `ORTHO`). Only look at it: never store or ship the picture. Heights of units are estimates.
- **Generated buildings** (`rooftop_core.mjs`, December 31, 2026): flat roofs over 160 m² get equipment that suits the building's use and size (shop, office, housing, industrial), square to its longest wall and clear of edges, courts and taller parts, plus a metal edge strip or a low wall. These pieces are **estimates** seeded by the building's id, never surveyed. One mesh per chunk; measured cost about 2% more triangles and up to 16 more draws. Test: `node tests/test_rooftop.mjs`; views `roofs-downtown-south`, `roofs-fairport`, `roofs-works`.
- Still plain from above: hand-built roofs not in `roofs.json`.

### Traffic signals (December 31, 2026)

`junctions3d.js` draws each pole as one merged mesh (plus the lamps that change), so the added hardware needs fewer draw calls than before: 494 against 544 at Chestnut and Court on Low, with 0.8% more triangles; 397 against 395 in Fairport, with 2.7% more. `signal_detail.mjs` decides what hangs where and is tested by `tests/test_signal_detail.mjs`. County survey positions are kept. Which poles carry a lamp arm or an extra camera, and cameras outside the photographed corners, are typical and not surveyed. Name signs are blue downtown, green elsewhere. Views: `signals-chestnut-broad`, `signals-close`, `signals-pole`, `signals-night`, `signals-chestnut-court`, `signals-main-clinton`, `signals-fairport`.
