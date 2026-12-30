# Outdoor field ambience

ROC Bottom retains the gesture-unlocked recorded-audio mixer and locally bundled CC0 field effects. Intermittent bird calls now use a 15-phrase pool (11 new regional-species phrases and the four existing generic recordings). The new files are **actual bird vocalizations**, not music, synthetic arcade chirps or a claimed survey of Rochester's bird populations.

New recordings (file-specific permissions verified from the rights holders' Commons pages):
* [American robin — G. McGrane](https://commons.wikimedia.org/wiki/File:American_Robin.ogg), public-domain release by owner, source SHA-1 `371ff2eaa0a92f3987942f0b1af1b205a7b4fa37`. Three selected phrases.
* [Northern cardinal — G. McGrane](https://commons.wikimedia.org/wiki/File:Northern_Cardinal.ogg), public-domain release by owner, source SHA-1 `aa2dc2f4b98fc3012e9d6fe55162981d723c3f67`. Four selected phrases.
* [Black-capped chickadee — *ngoomie](https://commons.wikimedia.org/wiki/File:Black-capped_Chickadee_201947598.wav), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), source SHA-1 `90830954646a38e35606da2063281be6de309124`. Four selected calls.

Each source is an independently authorized natural field recording of a familiar northeastern North American bird, not represented as a recording from Rochester. Exact offsets, authors, URLs, source hashes and processing are in `audio/field/sources.json`. Selected phrases are mono 24kHz MP3, high/low-pass rumble removal, bounded peak and short edge fades. No music.

The outdoor mixer now measures nearby moving traffic, not every simulated vehicle in the world. The existing city and tree-wind field beds remain, with a quiet distant city floor. Bird calls are single varied events (no ambient birdsong loop), primarily dawn/day, suppressed during heavy rain, indoor/transit/sewer/paused states and muted ambience; they are less frequent/quiet as traffic and dusk increase. Physical source positions are representative, not mapped individual birds; random distance and stereo direction avoid repetitive playback. AudioContext time, rather than simulated frame delta, governs the cadence. A failed recording is not re-fetched on every call; available variants and legacy field recordings remain usable. New recordings preload only after a trusted user gesture; no startup dependency.
