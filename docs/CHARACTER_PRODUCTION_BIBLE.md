# ROC Bottom — Character Production Reference

Version 1 · Source review: main at df95d7124618eb3bf5881ce9375c1aa75c693e1e · **Technical reference derived exclusively from the sole Story Bible; neither a second narrative bible nor a delivered character asset pack.**

The authoritative cast is the Google-Doc-synced [story bible](STORY_BIBLE.md), not the placeholder names previously introduced in [story_campaign.mjs](../story_campaign.mjs). Every named character below retains the exact story name; stable technical IDs such as `nico` are compatibility keys only, never production/on-screen names. The story document itself and prototype campaign logic are unchanged by this data correction. Existing world simulation roles and unnamed narrative roles are explicitly separated. Roles only mentioned in dialogue do not need rendered assets until a scene uses them.

All characters are fictional original art directions. Narrative role, relationships and explicitly specified clothing are evidence; physical specifics not stated in the script are deliberately proposed art choices. Never train on, identify, scan, impersonate or reproduce a real private person or a real employee's face or voice. No private addresses, contact data, real employer logos, detailed criminal procedures or real identifying appearance should enter the registry. Nicknames in the source are not evidence of nationality, ethnicity or accent. The author’s exact story names and aliases are the source of truth. All visual and performance designs remain original fictional art choices, not claims about a person outside the supplied script. User-approved original character art is required before replacing the current look.

## Production pipeline (one ID, two renderers)

1. Concept lock: original front / side / back turnarounds in neutral lighting, face expression sheet (rest, subtle smile, concern, irritation), palette chips, height/foot origin against generic rig, outerwear variants, silhouette at gameplay camera distance. Review identity consistency, not celebrity or acquaintance resemblance. Approval status initially **design proposed**.
2. Browser: rigged GLB from the existing compatible Quaternius universal humanoid bind pose; export one named character at a time with meter-normalized scale, predictable skeleton, named animations and stable ID metadata. Keep existing renderer/fallback unchanged until an asset passes visual checks. Face/body/skin surfaces must share the rig's actual bind pose; no detached limbs. Quadrupeds use species-specific skeletons; no human retargeting.
3. Material pass: base color in sRGB; normals/roughness/metalness in linear space. Matte varied skin with subtle roughness (no metallic skin); faded cloth/canvas/leather/rubber; hair cards or lightweight mesh; texture atlas and baked occlusion. Limit per-tier geometry and materials; GLB should use self-contained textures, compressed when validated. Hero close-up textures may use 2048 only on devices that meet budget; keep browser Low caps and use 512 at distance. Avoid duplicate textures across outfits; separate weather variants only when necessary. Test glTF import and inspect all LOD swaps.
4. UE5: create original MetaHuman-compatible human design and wardrobe with engine-approved tools and licenses; preserve body proportions, rig semantics, ID, color palette, outfit names, gesture timing and contact points. Use Manny/Quinn IK Retargeter where appropriate and species-specific skeletal meshes for pets. No claim that a MetaHuman build or exact automatic port already exists. Keep source animation and review images legally redistributable; never upload restricted MetaHuman source content unless license permits. Optimize LOD, hair and textures per engine target.
5. Motion: place plant feet and smooth acceleration/turns while preserving existing controls and collisions; match locomotion playback to measured world speed. Use independent upper layers for gaze/breath/face; gaze and blink bounds are tuning starting points, not biological facts. Lean is a visual maximum, not a movement acceleration. Procedural idles use seeded phase offsets; no synchronized crowds. Preserve weather pace modifiers and existing Ringo commands. Animation proposals for vehicle/door/tool actions are visual/cinematic only, never procedural guidance for real weapons or criminal acts.
6. QA: verify 30/60 FPS timing invariance, walk/jog/sprint transitions, turn/stop, foot planting, grounding, slope/stairs, pelvis/head stability, camera first/third person, hands on actual handles and seating, door sweep and safe collision, face/blink comfort, sleep/wake/streaming, phone/UI, no save changes. Inspect simultaneous characters at sidewalk and close-up views under day/night/weather, plus 10-minute pedestrian crowd/traffic performance; compare with baseline on the user's current laptop. Don't promise a frame rate until it is measured.
7. Version and ownership: registry schema changes require migration and tests. Stable IDs never change on outfit/rig upgrade. Keep authoring source and rights/provenance per file, optional larger future UE assets separately. Commit only role-neutral fiction and verified redistributable assets. No paid motion capture or assets required for this specification.

## Browser and UE performance envelope

These are budgets per nearby character before compression, not measured asset stats. Web LOD0/1/2 indicate maximum triangles and should switch with hysteresis, not repeatedly pop. Browser Low: use LOD1 for normal play, LOD2 for crowd/distance, higher only for nearby story/cinematic scenes subject to profiling; 2–3 material slots. UE max texture is per-map starting cap; close-up hero upgrades only with evidence and budget. Share clothing, hair and animation data where possible; far crowd uses instancing or simplified static meshes where appropriate. Facial controls should include blink L/R, brow inner/up/down, smile/frown, jaw open and lips; use morph targets only where provided by the actual rig, otherwise head/eye motion fallback. No false claims of implemented facial morphs.

## 1. Authoritative named script characters

The following 16 named characters are directly sourced from the script. IDs are stable technical keys and may reflect earlier prototype naming; do not render them as character names.

| Stable ID | Exact display name | Role | Tier |
| --- | --- | --- | --- |
| `connor` | Connor | Playable protagonist; commercial equipment and junk-removal worker | hero |
| `nico` | Anthony "DiLeo" DiLeo | Equal partner; logistics and administration | named |
| `lena` | Lauren | Domestic anchor; Connor’s partner | named |
| `rae` | Lex | Independent domestic reality check | named |
| `wes` | Wilkie | Roommate; fictional casino floor manager | named |
| `broker` | Pete the Gambler | Estate referral broker | named |
| `brick` | Ryan "Headlocker" Haigh | Longtime friend and freight worker | named |
| `mick` | Mario the Greek | Used-vehicle dealer | named |
| `jules` | Christian the Guido | Door-to-door salesperson | named |
| `hank` | Greg the Plower | Plow operator and recovery helper | named |
| `zeke` | Zach (Miami) | Florida contact | named |
| `cal` | Jimmy | HVAC foreman and traveling visitor | named |
| `noa` | Nina | Jimmy’s observant partner | named |
| `callahan` | Declan Callahan | Fictional Buffalo Brass boss (future individual) | named |
| `sammy` | Sammy | Narrative family dog | animal |
| `lola` | Lola | Narrative family cat | animal |

## 2. Script factions and unnamed story roles

These are generic scene functions, not additional named individuals.

| Stable ID | Exact display name | Role | Tier |
| --- | --- | --- | --- |
| `brass` | The Buffalo Brass | Script faction; collective contact ID in current prototype | named |
| `rival` | The Waste Ninjas | Script rival firm; collective contact ID in current prototype | named |
| `brass-enforcer` | Brass Enforcer | Fictional background faction member | crowd |
| `brass-collector` | Brass Collector | Fictional account collector | crowd |
| `brass-tracker` | Brass Tracker | Unnamed fictional antagonist representative | crowd |
| `brass-financier` | Regional Financier | Fictional decision-maker | crowd |
| `waste-ninjas-worker` | Waste Ninjas Worker | Fictional rival crew worker | crowd |
| `casino-security` | Casino Security | Fictional casino security staff | crowd |
| `casino-staff` | Casino Staff | Fictional guest/service employee | crowd |
| `private-security` | Private Security | Fictional suburb patrol role | crowd |
| `state-police` | State Police | Fictional uniformed road authority role | crowd |
| `pittsford-employer` | Household Employer | Unnamed childcare employer (future scene role) | crowd |
| `estate-bookmaker` | Estate Bookmaker | Deceased fictional former estate occupant; narrative only | crowd |
| `police-officer` | Police Officer | Fictional public-order NPC | crowd |
| `unidentified-spotter` | Unidentified spotters | Unnamed story-role template; no visual identity specified | crowd |
| `brass-interceptor` | Callahan’s highway interceptors | Unnamed Buffalo Brass story-role template | crowd |
| `brass-hit-squad` | Hit squad | Unnamed Buffalo Brass story-role template | crowd |

## 3. Runtime-only templates

These are existing game roles/companion profiles, not characters contained in the story script.

| Stable ID | Exact display name | Role | Tier |
| --- | --- | --- | --- |
| `customer` | Customer / Dispatcher | Recurring legitimate mission client and depot contact | crowd |
| `commuter` | Commuter | Pedestrian commuter | crowd |
| `stroller` | Stroller | Unhurried pedestrian | crowd |
| `phone` | Phone User | Pedestrian on phone | crowd |
| `talker` | Talker | Sociable pedestrian | crowd |
| `jogger` | Jogger | Recreational runner | crowd |
| `traffic-driver` | Traffic Driver | Traffic vehicle occupant | crowd |
| `desk-sergeant` | Desk Sergeant | Fictional booking/release contact | crowd |
| `nurse` | Nurse | Fictional hospital contact | crowd |
| `shop-clerk` | Shop Clerk | Fictional shop interaction role | crowd |
| `service-worker` | Service Worker | Generic logistics or worksite extra | crowd |
| `ringo` | ROC Ringo | Existing game companion, outside the synced story cast | animal |

## Named script character production cards

### Connor (`connor`)
- **Role / source aliases:** Playable protagonist; commercial equipment and junk-removal worker; none.
- **Script/source facts:** Pragmatic, weary, oversized hoodies, sweatpants and work boots (script). Current renderer uses green hoodie/jeans/sneakers temporarily. No real appearance inferred. Sources: `docs/STORY_BIBLE.md#primary-crew`; `connor.js#CONNOR`.
- **Original design (not factual biography):** Mid-20s (story); exact age unknown. Build: Medium build; slightly tired carriage; fictional face. Wardrobe/materials: Oversized faded teal fleece hoodie, charcoal sweatpants, scuffed leather work boots; prototype jeans/sneakers retained until approved. Separate fabric and rubber roughness.. Skin: Warm peach prototype tint; subtle pore roughness, no identifying marks. Hair/fur: Short dark brown, textured side part matching prototype palette. Eyes: Muted hazel design choice.
- **Story direction:** Keep work and family stable; increasing consequences force reassessment. Relationships: Anthony equal partner; Lauren girlfriend; Lex sister; Wilkie roommate; Ringo existing game companion, not in script..
- **Movement:** Relaxed shoulders, uneven work-day weight shifts; deliberate foot placement; walk/jog/sprint 1.43/3.1/5.3 m/s; maximum visual lean 6°; blink interval 2.4–5.8 s; look radius 7.5 m.
- **Micro-motion:** Slow exhale, brow pinch, restrained smile, natural blinks. Environment: Clock in, reach handle, kneel near equipment, lift empty lightweight game proxy, sit for dinner. Vehicle: Reach door, lower into seat, wheel contact, exit and straighten; distinct sedan/work-truck poses. Item: Phone glances, receipt exchange; abstract fictional held prop only.
- **Voice:** Measured, conversational, dry pauses; accent unspecified. Range: Dry humor, fatigue, restrained anger, relief. Original suggested line; not canonical dialogue: “That was supposed to be a quick job.”
- **Technical target:** Web GLB, 22000, 11000, 3600 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Anthony "DiLeo" DiLeo (`nico`)
- **Role / source aliases:** Equal partner; logistics and administration; Anthony, DiLeo, Anthony DiLeo.
- **Script/source facts:** Script: 5 ft 6 in, clean-cut, sharp-tongued and high-strung; mid-20s, corporate finance day job, equal business partner. Casual address DiLeo; Anthony in escalating situations. All other traits are design choices. Sources: `docs/STORY_BIBLE.md#primary-crew`.
- **Original design (not factual biography):** Mid-20s (story); exact age unknown. Build: Script height 5 ft 6 in (approximately 1.68 m); compact, neatly presented; all other proportions are original art choices.. Wardrobe/materials: Clean slate button-up/office chinos, tidy work jacket and gloves after hours; leather belt and fabric seams. Skin: Neutral tan; original generic complexion. Hair/fur: Neat cropped dark hair. Eyes: Brown.
- **Story direction:** Protect business viability and partnership; pressure conflicts with caution. Relationships: Connor 50/50 business partner; Lex wife; Lauren close to Lex..
- **Movement:** Brisk short stride, upright spine, quick turn to speaker; walk/jog/sprint 1.57/3.25/5.05 m/s; maximum visual lean 5°; blink interval 1.9–4.8 s; look radius 7.0 m.
- **Micro-motion:** Fast glances at phone, small jaw set, brief eyebrow lift. Environment: Review paperwork, count receipts, shared cargo handoff, sit at table. Vehicle: Passenger seat, buckle, driver entry as assigned. Item: Clipboard, smartphone, invoice and keys.
- **Voice:** Clipped and precise; quicker under stress; accent unspecified. Range: Wry impatience, worry, loyalty, remorse. Original suggested line; not canonical dialogue: “Can we please finish one job without a surprise?”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Lauren (`lena`)
- **Role / source aliases:** Domestic anchor; Connor’s partner; none.
- **Script/source facts:** Script: grounded and sharp-witted; Connor’s girlfriend, private nanny, close confidante of Lex; recurring date night. Sources: `docs/STORY_BIBLE.md#primary-crew`.
- **Original design (not factual biography):** Mid-20s (story); exact age unknown. Build: Average-height adult, relaxed balanced build. Wardrobe/materials: Oat knit sweater, dark straight trousers, casual shoes; rain shell; simple practical bag; knit normals. Skin: Medium neutral brown chosen for original art. Hair/fur: Shoulder-length dark textured hair, tied variant. Eyes: Dark brown.
- **Story direction:** Prioritize safety and ordinary relationship time. Relationships: Connor boyfriend; Lex close confidante; Wilkie roommate..
- **Movement:** Open stance, steady stride, pauses before responding; walk/jog/sprint 1.36/2.85/4.8 m/s; maximum visual lean 4°; blink interval 2.5–6.2 s; look radius 7 m.
- **Micro-motion:** Warm eye contact, skeptical brow tilt, soft smile, stressed lip press. Environment: Dinner chair sit/stand, doorway greeting, bag pickup, phone dialogue. Vehicle: Passenger entry, seat belt, natural head turn to Connor. Item: Phone, mug, everyday bag.
- **Voice:** Clear, warm, dry timing; accent unspecified. Range: Affection, skepticism, firm concern, relief. Original suggested line; not canonical dialogue: “I would like one evening without another crisis.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Lex (`rae`)
- **Role / source aliases:** Independent domestic reality check; none.
- **Script/source facts:** Script: fiercely independent; Connor’s sister and Anthony DiLeo’s wife; close to Lauren, separate from business operations. Sources: `docs/STORY_BIBLE.md#primary-crew`.
- **Original design (not factual biography):** Mid-20s (story); exact age unknown. Build: Average stature, strong grounded silhouette. Wardrobe/materials: Deep plum overshirt, cream tee, dark jeans; season-appropriate boots, cotton twill. Skin: Light olive chosen. Hair/fur: Dark wavy bob. Eyes: Gray-green.
- **Story direction:** Keep loved ones honest and maintain independence. Relationships: Connor brother; Anthony DiLeo husband; Lauren close friend..
- **Movement:** Balanced stance, weight mostly over heels, direct orientation to speaker; walk/jog/sprint 1.35/2.9/4.85 m/s; maximum visual lean 4.5°; blink interval 2.6–6.0 s; look radius 7 m.
- **Micro-motion:** Raised eyebrow, brief half-smile, narrowed eyes, long exhale. Environment: Table sit/stand, quiet listening, domestic doorway talk. Vehicle: Passenger entry and exit. Item: Coffee cup, phone, bag.
- **Voice:** Unhurried and direct; accent unspecified. Range: Wry disbelief, firmness, concern. Original suggested line; not canonical dialogue: “I heard that. Start again, without the excuses.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Wilkie (`wes`)
- **Role / source aliases:** Roommate; fictional casino floor manager; none.
- **Script/source facts:** Script: Connor and Lauren’s third roommate; floor manager at the fictional Genesee Crown. Sources: `docs/STORY_BIBLE.md#primary-crew`.
- **Original design (not factual biography):** Mid-20s (story); exact age unknown. Build: Tall lean adult shape, composed presentation. Wardrobe/materials: Navy manager blazer, pale shirt, discreet fictional badge, polished shoes; casual home layer. Skin: Deep brown chosen. Hair/fur: Short tightly curled hair. Eyes: Brown.
- **Story direction:** Maintain workplace boundaries and protect roommates. Relationships: Connor and Lauren roommates; casino colleagues..
- **Movement:** Straight upright stance; controlled gestures and small precise turns; walk/jog/sprint 1.3/2.75/4.65 m/s; maximum visual lean 3.5°; blink interval 2.8–6.5 s; look radius 8 m.
- **Micro-motion:** Measured gaze shift, half-blink before speaking, restrained discomfort. Environment: Welcome/greet, check clipboard, stand at service entry, discreet phone call. Vehicle: Passenger entry, stand near curb. Item: Badge and delivery clipboard, smartphone.
- **Voice:** Quiet professional rhythm; accent unspecified. Range: Courtesy, discomfort, resolve. Original suggested line; not canonical dialogue: “I work here. Please keep my colleagues out of it.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Pete the Gambler (`broker`)
- **Role / source aliases:** Estate referral broker; Pete.
- **Script/source facts:** Script: high-rolling, hyperactive real estate agent, source of estate cleanout contracts and later financial pressure. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Slender energetic adult; fictional silhouette. Wardrobe/materials: Muted burgundy sport jacket, busy patterned tie, dark trousers; clean coat for meetings. Skin: Fair neutral chosen. Hair/fur: Swept-back ash brown; generic design. Eyes: Blue-gray.
- **Story direction:** Keep referrals alive and repair trust as debts escalate. Relationships: Connor and Anthony business contacts; Declan Callahan’s faction is a creditor in the plot..
- **Movement:** Fast alternating weight shifts, sudden stops, energetic hand gestures; walk/jog/sprint 1.62/3.05/4.8 m/s; maximum visual lean 6.5°; blink interval 1.7–4.7 s; look radius 8.0 m.
- **Micro-motion:** Rapid speaking blinks, strained grin, gaze drifts when worried. Environment: Present contract, check phone, receipt handoff, queue wait. Vehicle: Sedan passenger, hurried door close. Item: Folder, receipt, phone.
- **Voice:** Quick upbeat sales cadence, then halting; accent unspecified. Range: Optimism, overconfidence, shame, anxiety. Original suggested line; not canonical dialogue: “I have a contract. Just hear me out.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Ryan "Headlocker" Haigh (`brick`)
- **Role / source aliases:** Longtime friend and freight worker; Ryan, Headlocker, Haigh, Ryan Haigh.
- **Script/source facts:** Script: childhood friend of Connor and Mario; hulking, overnight freight worker and enforcer. No operational methods included. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Script says hulking; broad-shouldered adult silhouette, exact height/build unestablished.. Wardrobe/materials: Heavy navy work jacket, utility trousers, worn boots, unbranded reflective strips. Skin: Medium warm tan chosen. Hair/fur: Very short dark crop. Eyes: Hazel.
- **Story direction:** Protect old friends while facing consequences. Relationships: Connor and Mario childhood friends; crew contact..
- **Movement:** Deliberate broad stride, squared shoulders, slower turn; walk/jog/sprint 1.25/2.7/4.55 m/s; maximum visual lean 5°; blink interval 2.3–5.8 s; look radius 8.2 m.
- **Micro-motion:** Tired eyelids, jaw tension releasing, guarded glance. Environment: Lift and set game-safe cargo, lean on counter, check manifest. Vehicle: Work truck/van seat, slower door transitions. Item: Work gloves, clipboard, phone; abstract prop poses only.
- **Voice:** Low measured register, short sentences; accent unspecified. Range: Stoicism, loyalty, remorse. Original suggested line; not canonical dialogue: “This is bigger than a bad night at work.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Mario the Greek (`mick`)
- **Role / source aliases:** Used-vehicle dealer; Mario.
- **Script/source facts:** Script: sleazy, unhinged used-car broker. Nickname is exact script text, not evidence of ethnicity or accent. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Average adult with animated hand gestures. Wardrobe/materials: Dark red track jacket, plain tee, work jeans, weathered sneakers; matte fabric. Skin: Medium olive chosen, independent of nickname. Hair/fur: Short wavy dark hair. Eyes: Brown.
- **Story direction:** Keep the fictional business and reputation intact. Relationships: Connor and Anthony business contacts; Ryan childhood friend; Christian later scene partner..
- **Movement:** Loose stance, frequent open-handed gestures, sidesteps during conversation; walk/jog/sprint 1.46/3.0/4.8 m/s; maximum visual lean 6°; blink interval 2–5 s; look radius 7.6 m.
- **Micro-motion:** Broad smile, rapid side glances, tightened lips. Environment: Inspect vehicle finish, hand over keys, review paperwork. Vehicle: Lean beside car; driver entry and exit. Item: Keys, fictional documents, phone.
- **Voice:** Quick, theatrical, playful delivery; not an accent imitation. Range: Charm, agitation, fear, regret. Original suggested line; not canonical dialogue: “I said it was a deal. I did not say it was a good one.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Christian the Guido (`jules`)
- **Role / source aliases:** Door-to-door salesperson; Christian.
- **Script/source facts:** Script: high-gloss door-to-door cosmetic veneer salesperson, involved in the crew’s plot. Name is exact script text; no ethnicity or accent inference. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Lean, polished adult; expressive posture. Wardrobe/materials: Pale blue fitted shirt, navy trousers, tidy coat, understated shoes; satin tie optional. Skin: Medium warm brown chosen. Hair/fur: Neat swept dark hair. Eyes: Dark brown.
- **Story direction:** Maintain credibility and get through awkward encounters. Relationships: Connor accompanies Christian in mission 5; Mario scene partner in mission 18..
- **Movement:** Straight energetic posture, open hand gestures, animated pivot; walk/jog/sprint 1.53/3.15/5 m/s; maximum visual lean 5.5°; blink interval 2–5.1 s; look radius 8 m.
- **Micro-motion:** Practiced smile, small head tilt, smile fades under pressure. Environment: Greet at doorway, present brochure, listen, end conversation politely. Vehicle: Sedan passenger, seat turn to driver. Item: Brochure, phone, fictional sample card.
- **Voice:** Smooth and persuasive, pace accelerates under stress; accent unspecified. Range: Confidence, embarrassment, worry. Original suggested line; not canonical dialogue: “Let me start with the least complicated part of the pitch.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Greg the Plower (`hank`)
- **Role / source aliases:** Plow operator and recovery helper; Greg.
- **Script/source facts:** Script: heavyweight snowplow fleet operator; winter escort and recovery work. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Script says heavyweight; broad heavyset adult silhouette, exact dimensions and health unestablished.. Wardrobe/materials: Layered canvas work coat, thermal hat, dark insulated gloves, waterproof insulated boots; reflective neutral stripes. Skin: Fair warm chosen. Hair/fur: Brown-gray stubble; cap hides most hair. Eyes: Gray.
- **Story direction:** Get crew and equipment safely through winter. Relationships: Connor and Anthony crew contacts; Ryan participates in later sequence..
- **Movement:** Sturdy stance, shorter measured steps on wet/icy surfaces; walk/jog/sprint 1.2/2.6/4.15 m/s; maximum visual lean 4.5°; blink interval 2.7–6.3 s; look radius 7.8 m.
- **Micro-motion:** Squint in snowfall, dry half-smile, visible breath gesture. Environment: Brush snow from sleeve, inspect worksite, lift light prop, warm hands. Vehicle: Plow seat, boot-step boarding, settle at controls. Item: Gloves, work radio prop, plain keys.
- **Voice:** Unhurried deadpan; accent unspecified. Range: Calm, frustration, protective resolve. Original suggested line; not canonical dialogue: “Just enough snow to ruin everybody’s plans.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Zach (Miami) (`zeke`)
- **Role / source aliases:** Florida contact; Zach.
- **Script/source facts:** Script: former Rochester native and hospitality concierge in Miami; offers Connor an arrangement remotely. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Lean composed adult, intentionally generic. Wardrobe/materials: Crisp light shirt, dark hospitality slacks, linen casual layer; no real logo. Skin: Deep warm brown chosen. Hair/fur: Short close crop. Eyes: Dark brown.
- **Story direction:** Maintain connection despite distance; conflicting goals create tension. Relationships: Connor contact; Jimmy and Zach hold active mutual contempt in the script..
- **Movement:** Controlled stance and small economical gestures; walk/jog/sprint 1.4/2.85/4.8 m/s; maximum visual lean 4.5°; blink interval 2.8–6 s; look radius 7 m.
- **Micro-motion:** Easy smile shifts to guarded stillness, brief gaze breaks. Environment: Remote phone scene, hotel-like original neutral set, greet and wait. Vehicle: Passenger entry only if physical future scene approved. Item: Phone, blank clipboard.
- **Voice:** Polished measured voice, accent unspecified. Range: Warmth, persuasion, pressure, uncertainty. Original suggested line; not canonical dialogue: “Think about it. I will call tomorrow.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Jimmy (`cal`)
- **Role / source aliases:** HVAC foreman and traveling visitor; Jimmy (Orlando).
- **Script/source facts:** Script: former Rochester local and Orlando HVAC installation foreman; Nina partner; Sammy and Lola pets; mutual contempt with Zach. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Sturdy average-height adult with practical stance. Wardrobe/materials: Olive canvas work shirt, dark utility trousers, boots; road-trip hoodie. Skin: Medium peach chosen. Hair/fur: Short sandy hair and light stubble. Eyes: Brown.
- **Story direction:** Protect partner and pets; find normalcy. Relationships: Nina partner; Sammy and Lola pets; Zach mutually disliked; Connor regional contact..
- **Movement:** Grounded stride, hands free, purposeful lean while talking; walk/jog/sprint 1.4/3.0/4.9 m/s; maximum visual lean 5°; blink interval 2.4–5.7 s; look radius 7.3 m.
- **Micro-motion:** Frown before checking family, relaxed smile, attentive glances. Environment: Check bags, carry lightweight props, handoff paperwork, visit group. Vehicle: Van/utility vehicle entry and passenger check. Item: Tool bag, phone, travel cup.
- **Voice:** Practical, mildly irritable then reassuring; accent unspecified. Range: Protectiveness, frustration, relief. Original suggested line; not canonical dialogue: “Everyone accounted for? Good. Let’s keep moving.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Nina (`noa`)
- **Role / source aliases:** Jimmy’s observant partner; Nina (Orlando).
- **Script/source facts:** Script: hyper-observant partner of Jimmy; former Rochester local, travels with Sammy and Lola. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult; specific age unestablished. Build: Average compact adult silhouette. Wardrobe/materials: Weatherproof navy jacket, taupe top, dark travel trousers, practical walking shoes. Skin: Medium neutral chosen. Hair/fur: Long dark hair, loosely tied. Eyes: Hazel.
- **Story direction:** Keep travel group safe and together. Relationships: Jimmy partner; Sammy and Lola pets..
- **Movement:** Observant upright stance, slow turn, purposeful step; walk/jog/sprint 1.34/2.85/4.8 m/s; maximum visual lean 4.5°; blink interval 2.4–5.9 s; look radius 8.5 m.
- **Micro-motion:** Small gaze shifts and nods, restrained smile, tense focus. Environment: Check luggage and pets, seated ride, group conversations. Vehicle: Passenger entry/exit, look out window. Item: Bag, phone, pet carrier.
- **Voice:** Clear observant cadence, deliberately unhurried; accent unspecified. Range: Concern, humor, reassurance. Original suggested line; not canonical dialogue: “Please tell me where the cat carrier is.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Declan Callahan (`callahan`)
- **Role / source aliases:** Fictional Buffalo Brass boss (future individual); Declan, Callahan.
- **Script/source facts:** Script names Declan Callahan as leader of the Buffalo Brass, central antagonist and final encounter. Current runtime uses a collective faction stand-in; no visual biography given. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`.
- **Original design (not factual biography):** Adult; exact age unestablished. Build: Broad refined mature adult design; age not canonical. Wardrobe/materials: Dark charcoal wool coat, muted suit, plain gloves; no faction-coded ethnicity. Skin: Light neutral chosen. Hair/fur: Short graying hair, optional clean-shaven variant. Eyes: Gray-blue.
- **Story direction:** Retain authority in fiction; negotiate final conflict. Relationships: Buffalo Brass authority; Connor and Anthony antagonists in the plot..
- **Movement:** Still and economical, deliberate turns, minimal unnecessary movements; walk/jog/sprint 1.19/2.7/4.5 m/s; maximum visual lean 3.5°; blink interval 3–7 s; look radius 8 m.
- **Micro-motion:** Soft controlled blink, gaze holds, restrained frown. Environment: Sit for negotiation; calm walk, turn, short hand gestures. Vehicle: Unbranded sedan passenger; door entry as needed. Item: Plain folder, phone.
- **Voice:** Measured low cadence; accent not assigned by faction identity. Range: Cold restraint, annoyance, resignation. Original suggested line; not canonical dialogue: “We need to settle the conversation.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Sammy (`sammy`)
- **Role / source aliases:** Narrative family dog; Sammy the Akita.
- **Script/source facts:** Script names Sammy, an Akita traveling with Jimmy and Nina; specific fur colors and markings unknown. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult or age unknown; exact age unestablished. Build: Script Akita breed; original Akita-inspired silhouette, no particular real markings inferred.. Wardrobe/materials: No clothes; optional plain collar only with art approval.. Skin: Natural animal skin beneath fur; nose/pads with roughness.. Hair/fur: Cream and muted reddish topcoat design choice, soft undercoat card normals. Eyes: Dark brown design choice.
- **Story direction:** Stay comfortable near family. Relationships: Jimmy and Nina’s dog; Lola co-traveler..
- **Movement:** Alert but relaxed canine quadruped; walk/jog/sprint 1.4/3.5/6.8 m/s; maximum visual lean 6°; blink interval 2.8–7.5 s; look radius 8 m.
- **Micro-motion:** Ear flick, blink, pant, soft head tilt. Environment: Walk, trot, sit, lie, sniff, rest in safe family area. Vehicle: Board and rest in safe travel pose. Item: Toy or leash as visual prop.
- **Voice:** No human voice; soft original dog sounds. Range: Curiosity, comfort, startle through body language. Non-verbal proposed sound; no voice actor imitation: “[gentle pant]”
- **Technical target:** Web GLB, 7000, 3200, 1100 triangle LODs, 512px textures, ≤2 slots, Species-specific quadruped rig; Unreal UE5 species-specific skeletal mesh, 1024px texture cap.

### Lola (`lola`)
- **Role / source aliases:** Narrative family cat; Lola the cat.
- **Script/source facts:** Script names Lola, a grey domestic cat traveling with Jimmy and Nina; exact markings unknown. Sources: `docs/STORY_BIBLE.md#extended-syndicate--contacts`.
- **Original design (not factual biography):** Adult or age unknown; exact age unestablished. Build: Original domestic cat shape. Wardrobe/materials: No clothes; optional plain collar only with art approval.. Skin: Natural animal skin beneath fur; nose/pads with roughness.. Hair/fur: Script grey domestic cat; soft gray fur palette with subtle cool variation proposed.. Eyes: Amber design choice.
- **Story direction:** Stay near familiar family. Relationships: Jimmy and Nina’s cat; Sammy co-traveler..
- **Movement:** Relaxed cautious quadruped, tail balance; walk/jog/sprint 1.35/3.8/7 m/s; maximum visual lean 6°; blink interval 2.8–8 s; look radius 6.8 m.
- **Micro-motion:** Blink, ear flick, sniff, groom. Environment: Walk, trot, sit, groom, carrier rest. Vehicle: Carrier/seat rest in travel scene; never uncontrolled movement during car action. Item: Toy visual only.
- **Voice:** No human voice; original short cat sounds. Range: Curiosity, comfort, startle through body language. Non-verbal proposed sound; no voice actor imitation: “[quiet meow]”
- **Technical target:** Web GLB, 7000, 3200, 1100 triangle LODs, 512px textures, ≤2 slots, Species-specific quadruped rig; Unreal UE5 species-specific skeletal mesh, 1024px texture cap.


## Script faction and unnamed role production cards

### The Buffalo Brass (`brass`)
- **Role / source aliases:** Script faction; collective contact ID in current prototype; Buffalo Brass.
- **Script/source facts:** The script identifies the Buffalo Brass under Declan Callahan. Runtime uses a collective stand-in; not an individually named person. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`; `story_campaign.mjs#CAST`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Neutral adult build variation. Wardrobe/materials: Muted dark work coat or plain business layer; generic cloth/leather. Skin: Diverse authored neutral tint variants. Hair/fur: Diverse original styles. Eyes: Diverse neutral options.
- **Story direction:** Represent faction’s story pressure. Relationships: Callahan fictional authority; Connor crew encounters.
- **Movement:** Formal and composed, restrained gestures; walk/jog/sprint 1.3/2.9/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6.2 s; look radius 8 m.
- **Micro-motion:** Watchful gaze, brief frown, controlled blink. Environment: Neutral meeting, approach, dialogue choices, walk-away. Vehicle: Passenger/driver entry as context requires. Item: Phone, folder, neutral prop.
- **Voice:** Matter-of-fact, no accent requirement. Range: Suspicion, impatience, measured resolve. Original suggested line; not canonical dialogue: “We can discuss this.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### The Waste Ninjas (`rival`)
- **Role / source aliases:** Script rival firm; collective contact ID in current prototype; Waste Ninjas.
- **Script/source facts:** The script names the Waste Ninjas and high-visibility clothing. A foreman is a runtime stand-in, not a named script character. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`; `story_campaign.mjs#CAST`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Stocky adult variation; no violence-linked physical assumptions. Wardrobe/materials: Safety vest in muted high-vis orange/lime, weathered sweatshirt, utility trousers, boots; fictional logo. Skin: Tan neutral chosen. Hair/fur: Short hair partially hidden by cap. Eyes: Brown.
- **Story direction:** Business rivalry and work territory tension. Relationships: Waste Ninjas workers; Connor and Anthony rivals.
- **Movement:** Firm planted stance, brusque conversational gestures; walk/jog/sprint 1.38/3.0/4.85 m/s; maximum visual lean 5.4°; blink interval 2.2–5.3 s; look radius 7.6 m.
- **Micro-motion:** Tight mouth, raised eyebrow, easing expression when disengaging. Environment: Yard check-in, confrontational dialogue, walk-away, work pickup. Vehicle: Work pickup boarding. Item: Clipboard, gloves, keys.
- **Voice:** Blunt and impatient; accent unspecified. Range: Irritation, competitiveness, de-escalation. Original suggested line; not canonical dialogue: “We can both finish our jobs if we stop arguing.”
- **Technical target:** Web GLB, 18000, 9000, 3000 triangle LODs, 1024px textures, ≤3 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 2048px texture cap.

### Brass Enforcer (`brass-enforcer`)
- **Role / source aliases:** Fictional background faction member; none.
- **Script/source facts:** Narrative repeated enforcer role; not a distinct named person. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain dark jacket, understated jeans and boots. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Approach meeting, wait and walk away. Vehicle: Neutral passenger/driver entry only as needed. Item: Generic unbranded prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Brass Collector (`brass-collector`)
- **Role / source aliases:** Fictional account collector; none.
- **Script/source facts:** Story mission 14 collectors; campaign has collective contact. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain work coat, slacks. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand, hand receipt, leave. Vehicle: Neutral passenger/driver entry only as needed. Item: Folder.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Brass Tracker (`brass-tracker`)
- **Role / source aliases:** Unnamed fictional antagonist representative; none.
- **Script/source facts:** Narrative mission 19 lead tracker; not an actual surveillance person. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Neutral rain shell, dark jeans. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Waiting, dialogue, leave. Vehicle: Neutral passenger/driver entry only as needed. Item: Phone (visual prop).
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Regional Financier (`brass-financier`)
- **Role / source aliases:** Fictional decision-maker; none.
- **Script/source facts:** Story mission 22 regional financiers; current representative stand-in. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Muted formal jacket and plain trousers. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Table seating, folder exchange, negotiation. Vehicle: Neutral passenger/driver entry only as needed. Item: Folder.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Waste Ninjas Worker (`waste-ninjas-worker`)
- **Role / source aliases:** Fictional rival crew worker; none.
- **Script/source facts:** Repeated role; high visibility apparel evidence only. Sources: `docs/STORY_BIBLE.md#section-3-antagonists--rival-factions`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: High-vis vest, faded sweatshirt and work boots. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Carry game proxy, yard stand, walk away. Vehicle: Neutral passenger/driver entry only as needed. Item: Gloves and clipboard.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Casino Security (`casino-security`)
- **Role / source aliases:** Fictional casino security staff; none.
- **Script/source facts:** Story mission 23 casino security; not real employee identity. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Fictional plain uniform and non-branded badge. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Greeting, attentive idle, guide visitor. Vehicle: Neutral passenger/driver entry only as needed. Item: Radio prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Casino Staff (`casino-staff`)
- **Role / source aliases:** Fictional guest/service employee; none.
- **Script/source facts:** Casino staff and colleagues recurring; representative not individually named. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Neutral dark hospitality uniform. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Greet, walk, show visitor queue. Vehicle: Neutral passenger/driver entry only as needed. Item: Tray or clipboard.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Private Security (`private-security`)
- **Role / source aliases:** Fictional suburb patrol role; none.
- **Script/source facts:** Story mission 05 private security role. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain fictional uniform; no existing company badges. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Greet, wait, step aside. Vehicle: Neutral passenger/driver entry only as needed. Item: Radio prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### State Police (`state-police`)
- **Role / source aliases:** Fictional uniformed road authority role; none.
- **Script/source facts:** Story mission 10 role; generic design distinct from actual personnel. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Fictional outdoor uniform and reflective weather coat. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand, converse, enter/exit assigned vehicle. Vehicle: Neutral passenger/driver entry only as needed. Item: Radio prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Household Employer (`pittsford-employer`)
- **Role / source aliases:** Unnamed childcare employer (future scene role); none.
- **Script/source facts:** Story Lauren/Lauren household employer implied; no physical biography. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Neutral daywear with modest seasonal variation. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Doorway greeting, seated dialogue. Vehicle: Neutral passenger/driver entry only as needed. Item: Mug or bag.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Estate Bookmaker (`estate-bookmaker`)
- **Role / source aliases:** Deceased fictional former estate occupant; narrative only; none.
- **Script/source facts:** Story mission 03 deceased bookmaker; no on-screen model required, no appearance evidence. Sources: `docs/STORY_BIBLE.md#section-5-master-campaign-outline`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Unknown; production placeholder neutral clothing only if flashback requested. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: None in present-time gameplay; flashback requires separate approval. Vehicle: Neutral passenger/driver entry only as needed. Item: No item required.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Police Officer (`police-officer`)
- **Role / source aliases:** Fictional public-order NPC; none.
- **Script/source facts:** Current officer role; do not model a real officer or agency accurately. Sources: `police.js`; `police_world.js`; `open_world.js#officerModel`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Fictional uniform and ordinary equipment silhouettes. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Walk, run, radio gesture, stand, dialogue, de-escalation. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Radio prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Unidentified spotters (`unidentified-spotter`)
- **Role / source aliases:** Unnamed story-role template; no visual identity specified; none.
- **Script/source facts:** Recurring unnamed role explicitly appears in story mission 16. No individual name or physical trait established. Sources: `docs/STORY_BIBLE.md#mission-16`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain dark jacket, understated jeans and boots. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Serve the narrative scene’s dramatic conflict without inventing a named character.. Relationships: Fictional role only; no asserted private identity..
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Approach meeting, wait and walk away. Vehicle: Neutral passenger/driver entry only as needed. Item: Generic unbranded prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Callahan’s highway interceptors (`brass-interceptor`)
- **Role / source aliases:** Unnamed Buffalo Brass story-role template; none.
- **Script/source facts:** Recurring unnamed role explicitly appears in story mission 20. No individual name or physical trait established. Sources: `docs/STORY_BIBLE.md#mission-20`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain dark jacket, understated jeans and boots. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Serve the narrative scene’s dramatic conflict without inventing a named character.. Relationships: Fictional role only; no asserted private identity..
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Approach meeting, wait and walk away. Vehicle: Neutral passenger/driver entry only as needed. Item: Generic unbranded prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Hit squad (`brass-hit-squad`)
- **Role / source aliases:** Unnamed Buffalo Brass story-role template; none.
- **Script/source facts:** Recurring unnamed role explicitly appears in story mission 21. No individual name or physical trait established. Sources: `docs/STORY_BIBLE.md#mission-21`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Plain dark jacket, understated jeans and boots. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Serve the narrative scene’s dramatic conflict without inventing a named character.. Relationships: Fictional role only; no asserted private identity..
- **Movement:** Natural balanced stance, small contextual gesture; walk/jog/sprint 1.3/2.85/4.7 m/s; maximum visual lean 4.5°; blink interval 2.5–6 s; look radius 7 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Approach meeting, wait and walk away. Vehicle: Neutral passenger/driver entry only as needed. Item: Generic unbranded prop.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Let’s talk this through.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

## Runtime-only production cards

### Customer / Dispatcher (`customer`)
- **Role / source aliases:** Recurring legitimate mission client and depot contact; Customer, Dispatcher.
- **Script/source facts:** Current role reused for customer, signed receipt and dispatcher. Separate variants should remain ordinary NPCs. Runtime-only design template; not a script character. Sources: `story_campaign.mjs#CAST`; `story_campaign.mjs#CAMPAIGN-missions-1-2`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Several adult sizes; neutral stance. Wardrobe/materials: Work polo/vest, simple casual client layers, practical shoes; unbranded. Skin: Varied tints. Hair/fur: Modular hair styles. Eyes: Varied neutral palette.
- **Story direction:** Complete an ordinary delivery or service. Relationships: Connor and crew as legitimate workers.
- **Movement:** Friendly upright pause, small gestures; walk/jog/sprint 1.25/2.8/4.6 m/s; maximum visual lean 4°; blink interval 2.7–6.5 s; look radius 6.5 m.
- **Micro-motion:** Attentive eye contact, blink, polite smile. Environment: Sign delivery ticket, show work area, exchange receipt, wait. Vehicle: Enter or exit ordinary car. Item: Clipboard, ticket, phone.
- **Voice:** Clear ordinary conversational cadence; accent unspecified. Range: Courtesy, impatience, appreciation. Original suggested line; not canonical dialogue: “Let me find the delivery ticket.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Commuter (`commuter`)
- **Role / source aliases:** Pedestrian commuter; none.
- **Script/source facts:** Runtime PERSONAS pace 1.5; phone idle chance .12. Runtime-only design template; not a script character. Sources: `world_sim.js#PERSONAS`; `world_sim.js#paceFor`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonally modular neutral street clothes; jogger gets athletic layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Brisk path-directed walk, purposeful head turns; walk/jog/sprint 1.5/2.8/5 m/s; maximum visual lean 5°; blink interval 2.4–6.3 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Crosswalk waits, station approach, phone glance. Vehicle: Ordinary seated travel if assigned. Item: Phone or bag.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Sorry, I’m going to miss my bus.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Stroller (`stroller`)
- **Role / source aliases:** Unhurried pedestrian; none.
- **Script/source facts:** Runtime PERSONAS pace 1.05; look/talk idles. Runtime-only design template; not a script character. Sources: `world_sim.js#PERSONAS`; `world_sim.js#paceFor`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonally modular neutral street clothes; jogger gets athletic layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Relaxed strolling and pauses, curious head tilt; walk/jog/sprint 1.05/2.8/5 m/s; maximum visual lean 5°; blink interval 2.4–6.3 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Look at storefront, pause and chat. Vehicle: Ordinary seated travel if assigned. Item: Shopping bag.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “A good day to go for a walk.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Phone User (`phone`)
- **Role / source aliases:** Pedestrian on phone; none.
- **Script/source facts:** Runtime PERSONAS pace 1.2; phone idle chance .45. Runtime-only design template; not a script character. Sources: `world_sim.js#PERSONAS`; `world_sim.js#paceFor`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonally modular neutral street clothes; jogger gets athletic layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** One relaxed elbow, head near phone, stop before longer replies; walk/jog/sprint 1.2/2.8/5 m/s; maximum visual lean 5°; blink interval 2.4–6.3 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Walk, stop, check phone, pocket phone. Vehicle: Ordinary seated travel if assigned. Item: Phone.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “I will call back in a minute.”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Talker (`talker`)
- **Role / source aliases:** Sociable pedestrian; none.
- **Script/source facts:** Runtime PERSONAS pace 1.2; talk idle chance .4. Runtime-only design template; not a script character. Sources: `world_sim.js#PERSONAS`; `world_sim.js#paceFor`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonally modular neutral street clothes; jogger gets athletic layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Turn shoulders toward conversational partner, open gesture; walk/jog/sprint 1.2/2.8/5 m/s; maximum visual lean 5°; blink interval 2.4–6.3 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand chatting, nod, continue walk. Vehicle: Ordinary seated travel if assigned. Item: Cup or bag.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “How’s your day going?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Jogger (`jogger`)
- **Role / source aliases:** Recreational runner; none.
- **Script/source facts:** Runtime PERSONAS active pace 2.9 jogging; no idle list. 1.4 walk is fallback design. Runtime-only design template; not a script character. Sources: `world_sim.js#PERSONAS`; `world_sim.js#paceFor`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonally modular neutral street clothes; jogger gets athletic layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Light athletic cadence, natural counter swing; walk/jog/sprint 1.4/2.9/5 m/s; maximum visual lean 5°; blink interval 2.4–6.3 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Jog, walk recovery, wait at crosswalk. Vehicle: Ordinary seated travel if assigned. Item: Unbranded watch.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “On your left!”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Traffic Driver (`traffic-driver`)
- **Role / source aliases:** Traffic vehicle occupant; none.
- **Script/source facts:** Current vehicle drivers react to interruptions. Runtime-only design template; not a script character. Sources: `gameplay.js#traffic`; `open_world.js#traffic-car-interaction`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Seasonal everyday street layer. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Sit, look toward mirrors, step out, walk toward sidewalk. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Keys.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Desk Sergeant (`desk-sergeant`)
- **Role / source aliases:** Fictional booking/release contact; none.
- **Script/source facts:** The release text mentions desk sergeant. Runtime-only design template; not a script character. Sources: `world_sim.js#wakeLines`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Fictional uniform and plain name-free badge. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Sit behind desk, speak, stand. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Blank paperwork.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Nurse (`nurse`)
- **Role / source aliases:** Fictional hospital contact; none.
- **Script/source facts:** Hospital wake line mentions nurse. Runtime-only design template; not a script character. Sources: `world_sim.js#wakeLines`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Neutral scrubs, comfortable shoes. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand, walk, seated paperwork, reassure visitor. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Clipboard.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Shop Clerk (`shop-clerk`)
- **Role / source aliases:** Fictional shop interaction role; none.
- **Script/source facts:** Shop opening and service functionality; no named actor required. Runtime-only design template; not a script character. Sources: `shops.js`; `world_sim.js#openAt`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Generic store polo/apron, no real logos. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand behind counter, greet, handle generic item. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Receipt.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### Service Worker (`service-worker`)
- **Role / source aliases:** Generic logistics or worksite extra; none.
- **Script/source facts:** Job and cargo interactions imply background workers. Runtime-only design template; not a script character. Sources: `jobs.js`; `story_campaign.mjs#CAMPAIGN`.
- **Original design (not factual biography):** Adult unless later script establishes otherwise. Build: Diverse ordinary adult builds; no role-specific body or identity stereotype. Wardrobe/materials: Weathered workwear, gloves and practical footwear. Skin: Diverse, original skin tones; no identity inference. Hair/fur: Modular short/long styles and hair colors; headwear optional. Eyes: Diverse natural eye colors.
- **Story direction:** Fulfill the recurring scene function without stereotyped appearance. Relationships: Scene contacts only; unique persistent instance ID when needed.
- **Movement:** Contextual posture; seated comfort or normal standing and walking; walk/jog/sprint 1.4/2.9/4.8 m/s; maximum visual lean 4.7°; blink interval 2.6–6 s; look radius 6.8 m.
- **Micro-motion:** Natural blink, gaze shift and expression appropriate to context; crowd LOD uses head movement only. Environment: Stand, walk, safe cargo handoff, clipboard. Vehicle: Ordinary vehicle entry/exit for movement-connected roles. Item: Clipboard.
- **Voice:** Natural role-appropriate pacing, no assigned regional or ethnic accent. Range: Contextual neutrality, interest, concern or relief. Original suggested line; not canonical dialogue: “Can I help you?”
- **Technical target:** Web GLB, 8500, 4000, 1200 triangle LODs, 512px textures, ≤2 slots, Quaternius universal humanoid or current compatible rig; Unreal UE5 MetaHuman-compatible original character, subject to retarget and licensing verification, 1024px texture cap.

### ROC Ringo (`ringo`)
- **Role / source aliases:** Existing game companion, outside the synced story cast; Ringo, roc.companion.ringo.
- **Script/source facts:** Orange-and-white companion supported by the existing game art and code; not named in the authoritative story script. Preserve the approved markings. Sources: `ART_BIBLE.md#5-character-art-and-motion`; `gameplay.js#RINGO`; `open_world.js#ringoModel`.
- **Original design (not factual biography):** Adult or age unknown; exact age unestablished. Build: Compact domestic cat; current shape subject to revised approved model. Wardrobe/materials: No clothes; optional plain collar only with art approval.. Skin: Natural animal skin beneath fur; nose/pads with roughness.. Hair/fur: Orange tabby coat, white chest/muzzle/paws; preserve stripe placement across LOD; whisker cards or baked. Eyes: Green prototype choice.
- **Story direction:** Curious companion; stays near player. Relationships: Connor companion.
- **Movement:** Quadruped head/neck/tail follow natural center of mass; walk/jog/sprint 1.5/4.4/7.6 m/s; maximum visual lean 6°; blink interval 2.5–8.0 s; look radius 7.5 m.
- **Micro-motion:** Blink and slow blink; ear flick, whisker forward, sniff, head lick. Environment: Follow, come, stay, scout, fetch, sit, groom, idle, turn, climb approved small surfaces only. Vehicle: Hop safely into existing passenger position; seated or curled pose. Item: Carry light game token visually; no human rig.
- **Voice:** No human voice; original short meows/purr if approved. Range: Curiosity, comfort, startle through body language. Non-verbal proposed sound; no voice actor imitation: “[soft meow]”
- **Technical target:** Web GLB, 7000, 3200, 1100 triangle LODs, 512px textures, ≤2 slots, Species-specific quadruped rig; Unreal UE5 species-specific skeletal mesh, 1024px texture cap.

## Acceptance and coverage

Registry v1 now contains 45 profiles: 16 exact named script characters, 17 story faction/unnamed roles, and 12 explicitly runtime-only profiles. All actual campaign and ambient IDs are retained for compatibility. The character identities are corrected without replacing saved IDs or changing prototype mechanics.

Run `python -m unittest discover -s tests -p test_character_registry.py -v` and `python tools/validate_character_registry.py`. They validate schema, exact script names and categories, relationships, aliases, motion and existing runtime coverage. This is a character data/specification update, not yet rendered models.
