# ROC Bottom
**It's all downhill from here.**

[**Play ROC Bottom**](https://cdoherty21.github.io/ROC_Bottom/)

An original open-world game set in Rochester, New York. Launch the game straight into the main menu; Play/Continue, Settings, Controls and Credits are available. The city, gameplay, and artwork are maintained in GitHub; no ROC Studio or desktop checkout is required to play.

## Development
- Start with [docs/CLOUD.md](docs/CLOUD.md) and [docs/WEB_VERSION.md](docs/WEB_VERSION.md).
- The source lives on `main`, map data on `map-data`, and generated browser release on `gh-pages`.
- Use `node tools/cloud.mjs map`, `node tools/cloud.mjs buildings`, and `node tools/cloud.mjs serve` for cloud testing. Test before merging; the web workflow publishes on approved changes.
- Preserve geography, IDs, player saves, art provenance, and existing tested assets. Keep the browser lightweight; Unreal is a future native port, not a requirement.
- Add owner-approved loading and menu artwork using [the artwork guide](cloud/artwork_README.md).
- The older desktop workflow and exports are retained [for recovery/reference only](docs/LEGACY_DESKTOP.md). Do not delete local-only media or unpushed work.

## Playing
- WASD move · Shift sprint · Space jump · E interact · M map · Esc/P pause.
- Full key and controller guidance is available in the game's Controls menu. Touch controls are available on phones.
- Low quality is available for older laptops. New browser updates appear after publication; the main menu offers reload when a new release is detected.
- This is a development game: incomplete map areas and estimated building appearances are expected.

See [docs/CLOUD.md](docs/CLOUD.md) for build and update details.
