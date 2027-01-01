# Expanded Act I original dialogue recordings

The sole narrative source remains the user's Google Doc Story Bible mirrored in
`docs/STORY_BIBLE.md`. This runtime uses the agreed executable Act I screenplay
projection, not a replacement plot or mission system. It maps 321 unique
canonical cues from 24 screenplay scenes onto the existing 25 in-engine
dialogue/cinematic hooks and four optional return-drive lines. The first four
bedroom lines play during the existing wake-up sequence instead of repeating
during the next kitchen interaction. The five canonical missions, rewards,
routes, room geometry, save namespace, choices, and fixed casino loss are unchanged.

## Original synthetic cast and licensing

All recordings were synthesized offline using **original fictional voice
designs**, not recordings, voice cloning, or biometric templates of real people.
Twelve distinct original synthetic reference hashes were used consistently for
the named characters and scripted generic voices (including the dealer,
dispatcher, client, receiver and rival). The approved audition informed
direction and references, not replacement voices from an outside service.

- Source voice-design model: [Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign), Apache-2.0.
- Source conditioned model: [Qwen/Qwen3-TTS-12Hz-1.7B-Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base), Apache-2.0.
- Pinned GGUF conversion: [Serveurperso/Qwen3-TTS-GGUF, revision b7ee2e8](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/tree/b7ee2e8c7459c3bea99da23e3d178125a7d1713c), Apache-2.0.
- Q8 VoiceDesign SHA256: `575610ab1ddcca4dca6bd9a64bcd859d93bbad8764f9cab24e1dbc0c51f62276`.
- Q8 Base SHA256: `4b9a33a236908dd9435a42f7a396e38038329d053b704342a6413c08544c4fda`.
- Codec SHA256: `1883beeed99348fc35e23dd225e9082f93f6f8c109330a33d935baa8acdbfd94`.

No weights, speech model, synthetic reference WAVs, private material, voice
embeddings or commercial API keys are distributed. The game only includes
original compressed recordings, exact subtitles, cue IDs, speaker IDs, duration
and asset SHA256. No background music is added.

## Verification

The complete bank contains 321 distinct MP3 hashes, 9,067,404 bytes,
746.736 seconds of 24 kHz mono voice audio. The offline production QA accepts
all 321 after normalized lexical/phonetic recognition, with 15 recognizer
disagreements independently adjudicated and 29 documented equivalent
contractions, local spellings, homophones or numeral readings. 284 longer
utterances matched the intended synthetic reference as the nearest voice
embedding; 37 very short utterances were verified by the fixed conditioned
reference hash rather than relying on an unreliable speaker comparison.
Levels are bounded (.335–.800 peak), not evidence of human listening to each
utterance. Recognition and embedding tests are useful proxies, not a promise
that synthetic voices equal human actors or that any player will judge every
performance natural.

The importer rejects any incomplete or mismatched cue bank and verifies
all source MP3 hashes and 12 distinct fixed synthetic reference hashes.
`tools/check_named_voice_audio.py` independently decodes each MP3 and checks
hash, codec, channels, sample rate and duration. Speech playback is mutually
exclusive, advances on actual media completion, honors mute/pause/hidden-tab
state, and falls back to readable captions rather than replaying an older
actor for a failed new cue. Incomplete banks remain inactive.

## Temporary Connor voice recast and eventual original human cast

Connor selected the original fictional D performance for the browser
prototype: replace only his existing 121 cue recordings and their validated
duration/SHA metadata. The three spoken occurrences of DiLeo use the intended
pronunciation **dih-LAY-oh**, with canonical written subtitles unchanged.
Retain all stable cue IDs, speaker IDs, URI paths, other unaffected named and
NPC clips, and automatic runtime flow. D is not the real person's recording
or a clone. It was produced locally using [MIT-licensed Chatterbox
Turbo](https://huggingface.co/ResembleAI/chatterbox-turbo/tree/749d1c1a46eb10492095d68fbcf55691ccf137cd),
with the fixed, original synthetic reference approved in the audition.
The built-in Perth audio watermark remains on Turbo-generated speech.
A targeted same-actor Qwen Base pronunciation edit changes the two Connor
DiLeo mentions and one Pete mention without altering the surrounding canonical
recordings or other actors. The 0.86 embedding similarity review flag remains:
D selected as nearest identity in every held-out mission (margin 0.082–0.098);
the aggregate cross-anchor NPC11 similarity 0.876 is an imperfect acoustic
classifier warning, not evidence of duplicate files. Human perceptual review
is still warranted; all 321 named and 144 NPC files are hash-distinct.
Model weights, synthetic
reference recordings and embeddings are private authoring dependencies.

For the eventual real cast, record dry original performances from consenting
performers and preserve commercial-use permissions privately. Prefer 48 kHz,
24-bit mono source WAVs and natural delivery of the exact canonical cue words.
Export runtime 24 kHz mono MP3 at 96 kb/s, match approximately 0.10 dialogue
RMS and peak no higher than 0.8 without pitch or timing alterations. Keep
the existing cue IDs and URI paths; verify every actual performance and
update only its measured duration and SHA256 in the cue registry. The
existing scene director automatically uses those durations. No rewriting
of missions or cutscenes is necessary; retain source recordings, retakes
and performer agreements in the private production workspace. Run the
full named bank decode checks and actual story playback after replacing
an actor's complete validated cue set.
