# Free animation sources for ROC Bottom

Checked December 29, 2026. Prefer Quaternius CC0 because both ROC Bottom's browser rig and UE5 are targets. No subscription is required for the listed free portions. Account-gated libraries must be downloaded manually under their own terms.

| Source | Priorities | Formats / access | Commercial game and repository rights |
|---|---|---|---|
| [Quaternius UAL 1](https://quaternius.itch.io/universal-animation-library/purchase) ([author page](https://quaternius.com/packs/universalanimationlibrary.html)) | Locomotion, fictional combat, NPC idles/sitting/emotes | Standard ZIP $0 (select free download); FBX/GLB, UE-specific GLB. Root and in-place variants. Full Pro/source tier not free. | CC0; selected files and derivatives can be committed to GitHub. |
| [Quaternius UAL 2](https://quaternius.itch.io/universal-animation-library-2/purchase) ([author page](https://quaternius.com/packs/universalanimationlibrary2.html)) | Fictional combat, parkour, ambient work/fishing | Standard ZIP $0; FBX/GLB, UE-specific GLB. Full source tier not free; verify specific clips included. | CC0; same as UAL1. |
| [Kinemiq free game animations](https://github.com/Kinemiq/free-game-animations) | Walk/run/sprint, idles, jumps, climbing, pickup, sit/stand and reactions | 35 CC0 public FBX/GLB samples; 66-bone rig, 30 fps. | README says samples originate in Quaternius UAL; avoid duplicating clips. Larger online catalog is mixed CC0/CC BY; verify per clip. |
| [Ohio State ACCAD Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data) | Locomotion, general gestures, handspring | Public BVH ZIPs; other formats include ASF/AMC or C3D; not all FBX. | CC BY 3.0; commercial use/redistribution with author, source, license and modification notice. |
| [Mixamo](https://www.mixamo.com/) ([Adobe FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html), [Adobe licensing explanation](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400?lang=en)) | Locomotion, fictional character combat, parkour, ambient | FBX, free Adobe ID. | Royalty-free finished commercial-game use; raw files cannot be distributed outside the project team. Keep source and easily extractable derivatives out of the public repo/browser. |
| [ActorCore free motions](https://actorcore.reallusion.com/3d-motion/free) ([EULA](https://actorcore.reallusion.com/eula), [retargeting](https://actorcore.reallusion.com/learn-and-support/my-software)) | Selected character actions/interactions | FBX/BVH-capable service; Reallusion account; choose only FREE items. Actual download not tested. | Standard license is royalty-free but restricts extractable standalone 3D content. Keep sources/restricted output out of public repo; prefer CC0 for browser. |
| [CMU Graphics Lab mocap database](https://mocap.cs.cmu.edu/) | Walk/run, interactions and ambient scenarios | ASF/AMC and Vicon data require Blender or other conversion. No crawling. | Commercial products permitted, not standalone resale even after conversion. Attribute source; review specific redistribution before sharing original assets publicly. |

## Acquisition order

1. **Locomotion:** walk/run starts, stops, directional movement, crouch, turn, jump and land. UAL 1 first; fill genuine gaps.
2. **Fictional character combat animation:** UAL packs, visual poses, transitions and reactions, check which clips are free.
3. **Parkour:** UAL2 samples, climbs/jumps and handspring. Vault contact needs game geometry.
4. **NPC idles:** variation, seating, conversation, gesture, pickup and interactions; start with UAL and ACCAD.

## Asset policy

- Version the scripts, rig profiles and small, verified redistributable outputs. Raw video, local rigs, models and generated exports are ignored until their rights and size have been reviewed.
- Track internal ID, original filename, source URL, creator, license URL, changes, target rig, frame rate and root-motion mode in a sidecar.
- Example attribution: Open Motion Project by ACCAD/The Ohio State University, [project source](https://accad.osu.edu/research/motion-lab/mocap-system-and-data), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); retargeted and smoothed in Blender. [CC0 deed](https://creativecommons.org/publicdomain/zero/1.0/).
- Do not automatically trace third-party game motion from unauthorized clips. Use owned/authorized video or appropriately licensed footage. Free tools do not grant rights to input footage or outputs. Avoid [Ubisoft LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) and [Bandai Namco research motion dataset](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) for commercial output because their terms are noncommercial.
- Blender converts compatible BVH/FBX/GLB inputs. Review skeleton, foot contacts, root motion and source rights before using any clip in a commercial or publicly downloadable game. No paid providers or automated account logins.
