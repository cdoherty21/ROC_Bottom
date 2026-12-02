# External game development systems

Use existing open-source tools before creating a replacement. Evaluate licenses, version compatibility, source provenance, maintenance, memory cost and integration tests before installing or bundling anything. All candidates below are optional; do not download or execute unreviewed repositories or automatically upgrade versions.

| Repository | License | ROC Bottom plan | Status |
|---|---|---|---|
| [Eclipse SUMO](https://github.com/eclipse-sumo/sumo) | EPL-2.0 / secondary GPL-2.0-or-later | Traffic-network preparation, later synthetic routes and replay | XML bridge implemented; real SUMO run pending |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | Offline GLB simplification and LOD benchmarks, not replacement of source assets | Candidate |
| [Rapier](https://github.com/dimforge/rapier) | Apache-2.0 | Browser prototype vehicle physics experiment; UE5 Chaos for final runtime | Candidate |
| [Recast & Detour](https://github.com/recastnavigation/recastnavigation) | zlib | Pedestrian navmesh research; use Unreal's built-in navigation where possible | Candidate |
| [OSM2World](https://github.com/tordanik/OSM2World) | Verify applicable files and dependencies before reuse | Compare procedural geometry against existing Blender/QGIS pipeline, not wholesale replacement | Candidate |

## SUMO traffic export
Run the existing ROC Studio Assets export for downtown. The export includes local `traffic/roc.nod.xml` and `traffic/roc.edg.xml`, built from the same offline directed graph as GPS. The export manifest's `tools.traffic` records status and limitations. If [SUMO](https://eclipse.dev/sumo/docs/Downloads.html) is installed separately and netconvert is on PATH, in SUMO_HOME/bin, or explicitly configured with ROC_SUMO_NETCONVERT, the exporter invokes netconvert to produce `traffic/roc.net.xml`. The original export and GPS continue working without SUMO. No auto-install, external service, or runtime dependency.

This is a development network, not a live traffic simulation. Lanes and speeds are estimated; bridge/tunnel topology, intersection signals, turn restrictions and actual volumes need validation. Future: generate synthetic trips and benchmark SUMO output on downtown roads, then stream a bounded simulation into the game and migrate to UE5 traffic systems. Keep OSM attribution and ODbL obligations; no third-party binaries are bundled. See [SUMO plain XML](https://eclipse.dev/sumo/docs/Networks/PlainXML.html). Record executable version and validate real output before release.
