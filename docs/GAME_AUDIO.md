# Game sound design — recorded Foley pass

Connor rejected the previous oscillator-based sound mix as cartoonish. The
effects mixer now uses local, cut, gain-balanced recordings rather than
oscillators for footsteps, passing traffic, ignition, engines, doors, horns,
weather, a cat, metal/landing impacts and emergency sirens. The underlying game
events, animation timing, volume settings and browser/Unreal migration plan
are unchanged. No music or paid services are added.

## Assets and rights

`audio/field/sources.json` gives the per-clip source page, exact download,
license, excerpt offset, duration and loop flag. BigSoundBank pages were
checked for CC0 before downloading; the US-style Whelen siren is CC0 on
Wikimedia Commons. Source recordings are representative, not Rochester-specific
or verified recordings of the exact vehicle, historic subway or cat. No live
API is contacted by players. Real-world vehicle sound design uses two engine
layers blended with RPM/load and road noise as speed rises. These are edited
recordings, not a full multi-RPM dyno recording for each car model.

The 51 local mono MP3 clips total less than 1 MiB compressed. All assets are
registered in `cloud/game_files.json` and included in the release hash;
sample requests carry the sound module's release query. Audio stays locked
until a trusted user gesture. Decoding is bounded to batches of five, with
common footsteps, car and city sounds prioritized. An uncached one-shot
requests its recording and skips that occurrence rather than playing a
synthetic substitute or firing late. The existing 12/20 one-shot voice caps,
distance attenuation, master compressor, UI/world/ambient gain settings,
pause/background muting and failure low-pass remain.

## Scope

Concrete and asphalt share representative shoe recordings; grass has its own
recording and multiple cuts. Metal contact uses a recorded metal impact;
wet steps add a quiet recorded splash. Vehicle ignition, light/heavy idle,
road/load layers, close horn, distant passing cars, gear, and door opening and
closing use samples. The siren is a representative US-style emergency tone,
not an assertion about Rochester police equipment. City, wind, rain and
subway environment use recorded loops. The cat and bin/flapping sounds are
real or recorded Foley; no animal voice identity is asserted.

The excessive success, map, talk and novelty chirps are intentionally quiet
until matching sounds are selected. No fabricated dialogue, repeated electronic
tones or fake substitute for a missing recording. Remaining gaps include
dedicated footsteps on wet pavement and metal, tire skid/crash libraries,
actual turn indicator, refueling, clothing, bird calls, drips and station
announcements. Interior room doors have a separate recording. The existing
radio/music and water system are not changed by this pass.

## Tests

`node tests/test_audio.mjs` validates source records, local files, trusted
gesture, decoded cache, distance, duplicate and voice guards, mixer settings,
loop limits, vehicle cleanup and deliberate silence for unsupported cues.
`node tests/test_cloud.mjs` checks each packed asset and the existing
release-version checks. Browser decoding and audio capture are a separate
quality gate; numerical validation is not a claim of subjective perfection.
