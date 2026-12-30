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

## Second recorded pass (Dec 29)

Adds dedicated CC0 recordings of walking on asphalt, a metal grate, wet shoes,
mud, faster concrete steps, actual turn-signal clicks, bird calls, drips,
river flow, waterfall roar, heavy landings and tire slip. BigSoundBank and
public CC0 Freesound listening previews are documented per clip. The game
now selects footsteps by the existing mapped surface and gait, including wet
variants, without replaying a full walking sequence per footfall.

Vehicles use a sound profile selected by the existing body specification
(electric, performance, heavy, small, ordinary). These are representative
recordings, not sound recordings of each model. The mixer blends recorded
idle and load loops with normalized RPM and throttle, uses a separately
filtered road recording, smoothly fades the tire-squeal layer according to
actual slip and speed, and plays a short recorded acceleration transient only
on a new strong throttle input. Electric profiles omit combustion. No change
to vehicle physics, camera, model, controls, or engine tuning. The old
water-noise generator has been removed: mapped water/fall proximity controls
real recorded water ambience, without altering the water surface or gameplay.

Audio remains gesture-unlocked, local and batched. The additional sounds are
less than 1 MB compressed; the total bank is approximately 1.6 MB. Up to four
vehicle loops and six scene/water loops, with the existing 12/20 one-shot cap.
No new rendering work. Birds are intermittent, suppressed by darkness/rain,
and quieter around traffic; drips are restricted to the fictional sewer.
Uncovered effects stay quiet until suitable recordings are sourced.

## Third outdoor ambience pass

[See the species recordings, source permissions and contextual bird scheduler](AUDIO_AMBIENCE.md). This pass corrects inaudible, rarely scheduled daytime bird calls, prioritizes those samples after gesture unlock, and uses nearby traffic rather than the global simulated car count to balance outdoor ambience. Existing tracks, mixer buses and radio are unchanged. The browser one-shot QA captures post-compressor playback and tests dawn, night, rain and ambience mute.
