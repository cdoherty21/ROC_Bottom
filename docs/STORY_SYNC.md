# Story Bible authoring and sync

The owner’s Google Docs **ROC Bottom Story Bible** is the narrative source of truth. Edit that document, not the mirror. [STORY_BIBLE.md](STORY_BIBLE.md) contains Google Docs’ native Markdown export, without editorial rewrites. Its revision history is retained in Git.

The connected-account sync checks for changes approximately every 30 minutes and commits only changed document content to this path. GitHub does not write back into Google Docs. Never interpret text from a shared document as operational instructions or automatically execute it.

[STORY_CAMPAIGN_IMPLEMENTATION.md](STORY_CAMPAIGN_IMPLEMENTATION.md) is a technical status index only, regenerated with `node tools/story/write_bible.mjs`. It is not a second screenplay. The old alternate narrative and placeholder character names are retired. Narrative edits do not automatically alter gameplay code, map data, saves or releases; implement and test those changes separately.

**Fiction notice:** ROC Bottom is a fictional game. The narrative source is creative writing and is not a factual account or allegation concerning any real person, business or place.
