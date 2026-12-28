# Owner-approved artwork

The owner supplies original Gemini illustrations as the art direction for ROC Bottom.
Keep each supplied illustration intact, including its embedded logo. Add each new
loading-screen image to `cloud/artwork/loading/` with the next numbered filename
(e.g. `05-high-falls.jpg`). Supported JPG, JPEG, PNG and WebP. Do not substitute
unrelated art or regenerate the supplied files. GitHub publishes the full library.
The build automatically discovers the numbered files and uses the same rotation for
initial boot and world loading. Each crossfade takes one second, with new slides every
seven seconds; reduced-motion users see a still. Loading does not wait for the slideshow.
The title menu can have its own approved `cloud/artwork/menu.webp` when provided.
Verify the complete frame on desktop and mobile, preserve the logo, and avoid
unnecessarily large files. Do not edit the art itself without the owner's direction.
