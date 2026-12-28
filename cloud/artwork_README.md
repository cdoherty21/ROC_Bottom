# Owner-approved artwork

The owner supplies original Gemini illustrations as the art direction for ROC Bottom.
Keep each supplied illustration intact, including its embedded logo. Add each new
loading-screen image to `cloud/artwork/loading/` with the next numbered filename
(e.g. `05-high-falls.jpg`). Supported JPG, JPEG, PNG and WebP. Do not substitute
unrelated art or regenerate the supplied files. GitHub publishes the full library.
The build automatically discovers the numbered files and uses the same rotation for
initial boot and world loading. Each loading view shuffles the full rotation, avoiding the previous first image within the same tab. Each crossfade takes one second, with new slides every seven seconds; reduced-motion users see a still. Loading does not wait for the slideshow.
The title menu uses the separately supplied High Falls illustration in `cloud/artwork/menu.jpg`. The original logo stays intact; the interactive controls sit in the lower left on landscape displays and below the artwork in portrait. Replace the menu file only when the owner supplies new main-menu art. JPG, JPEG, WebP and PNG are supported (use one menu file).
Verify the complete frame on desktop and mobile, preserve the logo, and avoid
unnecessarily large files. Do not edit the art itself without the owner's direction.
