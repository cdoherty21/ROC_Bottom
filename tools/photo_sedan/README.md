Offline reproducible source process:
1. Download the pinned v1 LOD0, LOD1 and LOD2 from tevy Family Sedan CC0 page into a temporary working directory named sedan-lod0.glb / sedan-lod1.glb / sedan-lod2.glb.
2. Put the two CC0 original Commons photos linked in docs/PHOTO_SEDAN_PILOT.md under tmp/camry-front.jpg and tmp/camry-rear.jpg. Run crop_materials.py from that working directory with Pillow and output under work/photos.
3. With Node 20+ and meshoptimizer 0.25.0 installed in the temporary directory (MIT), copy convert_sedan.mjs there, run it, and append the 3 JPEG data URIs as PHOTO_SEDAN_TEXTURES. Pack only generated asset. No downloads or dependencies occur in the game.
