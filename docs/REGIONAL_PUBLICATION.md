# Regional publication: pristine source and repaired output

The regional expansion remains pinned to an immutable `map-data` revision and
an immutable extension revision. A newer paint-only source can share an older
extension only when its *raw* `mapContentSha` is identical, including every
building, road, height, boundary and other compatibility-critical input.

Do not mutate `.cloud/map`, even for legitimate road-grade fixes. The release
pipeline is:

1. `node tools/cloud.mjs map` fetches the exact pinned Git source and extension.
2. `node tools/cloud.mjs prepare` validates the original compatibility
   fingerprint, copies the raw map to `.cloud/prepared-map`, prunes only the
   known offline authoring files, and executes `road_grade_repair.py` there.
   A sidecar records the full byte-level hashes of the pristine and prepared
   trees, release pin and repair script. Even paint edits after preparation
   require a new preparation. The raw checkout remains immutable.
3. Point existing DataROC refresh, photoreal gamepack and road-defect
   revalidation at the prepared map. Those tools read the repaired terrain and
   street surfaces and write their existing separate outputs.
4. `ROC_PREPARED_MAP="$PWD/.cloud/prepared-map" ROC_REQUIRE_PREPARED_MAP=1 node
   tools/cloud.mjs build /tmp/site` validates the pristine raw fingerprint and
   both full trees/repair receipt again, then copies the prepared map before
   normal overlays, the already-proven regional extension and final LOD pack.
5. The existing release gate still requires exact pinned source pair, complete
   structure/tile counts and Pages byte budget. A changed building or terrain
   source, stale receipt, or edited prepared output fails closed; the previous
   live release remains available.

A verified paint-only source may have a new `about.commit` even though exact
building inventory remains unchanged. The compatible extension passes its
already-validated original base commit to the NAIP roof-color pack, which
still checks source world ID, shard checksums and every keyed building ID.
This retains aerial color hints without mislabeling the newer raw map or
allowing an unverified source change.
