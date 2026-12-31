# Act I fictional voice production

Act I's existing authored runtime dialogue is the authoritative text in `story_act_one.mjs`: mission conversations, phone conversations, interactive character lines, and cinematic panels. The 62 unique performances cover all 66 occurrences, including the blackjack title joke and the cash-loss reveal. Narration is also voiced. No canonical story changes are made here.

The voice actors are original synthetic character performances, not recordings or clones of Connor or any of his real-life friends. No private photos or recordings, online inference services, copyrighted music, or purchased voice assets were used. Human performance direction and listening edits remain appropriate for an eventual professional release.

## Runtime contract

`act_one_voice.mjs` exports `ACT_ONE_VOICE` and `voiceFor(fullAuthoredLine)`. Lookup uses the exact authorial speaker/text line; unknown lines return null. Entry IDs are the first 16 hex characters of SHA256(full UTF-8 line). Each contains speaker, original subtitle text, stable URL, measured duration, and selected take. Assets are 24 kHz mono MP3s (80 kb/s) in `audio/act1/`. The cloud manifest includes each finished clip; no runtime voice model, authoring recordings or model weights are distributed. A browser may lazy-load individual lines rather than delay the game startup.

## Casting

Voice direction is distinct for each role: Connor blunt/direct; Anthony lower-key and dry; Lauren warm and steady; Wilkie energetic; Pete quick, optimistic and comic; Mario easygoing; Ryan lowered and guarded; Waste Ninja confrontational; business roles concise; narrator quiet. Profanity and character phrasing remain exactly as written. Numeric values are spoken in full, and local pronunciation overrides are provided for Irondequoit, Genesee and DiLeo.

## Reproduction

- Python 3.12, `kokoro-onnx==0.4.9`, `soundfile==0.14.0`, `onnxruntime==1.32.0`, Node.js, FFmpeg/ffprobe (libmp3lame).
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache-2.0; [voice pack documentation](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md); [Kokoro ONNX wrapper](https://github.com/thewh1teagle/kokoro-onnx), MIT, reports the model and voice assets Apache-2.0. Exact model archives (outside game repository):
  - [kokoro-v1.0.onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx), SHA256 `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5`.
  - [voices-v1.0.bin](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin), SHA256 `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d`.
- Create a temporary local authoring directory outside the game tree and install the pinned Python packages there. Download model files to that directory; model contents are checked by the script. No model or raw takes belong in Git.
- From this repository:

```sh
python tools/render_act_one_voice.py --model <model.onnx> --voices <voices.bin> --work <scratch-takes> --takes
# Optional local ASR review, faster-whisper==1.2.1. Use a predownloaded local model.
python tools/verify_act_one_voice.py --model <whisper-base.en> --takes <scratch-takes> --report <qa.json> --selection <selection.json>
python tools/render_act_one_voice.py --model <model.onnx> --voices <voices.bin> --work <scratch-takes> --selection tools/act_one_voice_selection.json --finalize
node tests/test_act_one_voice.mjs
```

Each take uses a different directed speed and licensed voice blend—not private voice embeddings. DC removal, bounded gain, short fades, natural inter-line timing and gentle filtering keep the sounds intelligible. ASR is an intelligibility indicator, not proof of performance fidelity; subtitles preserve the exact author text regardless of transcription spelling.

## Automated checks

- Every authored line occurrence and unique ID, correct speaker and subtitle, MP3 path, playback duration, and packaging route are verified by Node coverage tests; Python CI discovers the same coverage test.
- Actual Chromium AudioContext decoded all 62 finished clips with no errors, mono audio, peaks below clipping. The first line was played to its normal ended event. The static cloud build includes all 62 MP3 assets and the compiled ESM manifest.
- Local Whisper-base.en ASR reviewed the directed takes and verified the principal story reveals, including the casino punchline, the Buffalo Brass reveal, and the final twenty-one. Local names may be transcribed with alternate spellings. This is not a claim of human listening or professional recorded voice acting.
- Full local ASR take review: 124/124 takes, 62/62 selected utterances checked. With numeric and common contraction normalization, 50/62 selected lines were exact at the word level (18 edit-distance errors across 543 reference words, 3.3% WER). Remaining readings include homophonic spellings (Greece/grease, DiLeo/Delayo, Irondequoit phonetic variants, two/too), clipped conversational contractions and a minor tense variation in narration. All script-changing plot beats transcribed intact, including “Always double your 11s”, Buffalo Brass, the final twenty-one and $250,000 loss. The deliberate pause in Connor’s goodbye was verified after re-render.
