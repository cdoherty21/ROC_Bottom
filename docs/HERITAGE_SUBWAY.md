# Rochester Subway — fictional restored heritage service

The Heritage Subway button on the game world map brings a player on foot into a
3D platform scene at the nearest historic stop's **game service zone**. Choose
any of the other stops, board, watch each station pass, then alight at an
intermediate or intended station while the doors are open. Either direction
works. The platform provides an exit to the developed street network through
ROC Bottom's existing strict safe-spawn travel mechanism; unavailable zones
remain reachable by train, and the player can return to their surface entry.
No save format changes; reloads while underground restore the surface entry.

The 22-stop order reflects the late service-era (1937–1956) historic route,
including the General Motors extension. The station list is transcribed from
the map on page 4 of the [Rochester & Genesee Valley Railroad Museum Semaphore,
March 2011](https://www.rgvrrm.org/wp-content/uploads/2016/02/RGVRRM_Semaphore_201103.pdf).
See also the museum's [Rochester Subway history](https://rgvrrm.org/rochester-subway/).

This is an imagined restored passenger system, not today's discontinued
infrastructure. Most of the original route used open cut/above-ground rail,
rather than tunnels. The game's repeated period-inspired underground platform
and original procedural railcar do not represent exact historic architecture.
There are no present-day access coordinates or real tunnel paths, shafts,
utilities or trespassing routes. Rounded map points are approximate fictional
service neighborhoods, not surveyed station or tunnel locations. Travel is
compressed to seconds per segment; ride geometry is separate from surface
geometry. Real aerial/map layers, physics and collision remain unchanged.

All geometry, signs and styling use local original code; no extra assets,
network requests, licensing obligations, or paid dependencies. The module is
served via `cloud/game_files.json`.

## Verification
`node --test tests/test_subway.mjs` exercises all 21 links in both directions,
door sequencing, intermediate boarding, invalid destinations, and integration.
Browser test: open ROC Bottom, select Free Roam, open world map, tap Heritage
Subway, board, wait for a stop, alight, exit/return.
