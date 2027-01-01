# Character animation (browser build)

**January 1, 2027: jogging, getting in and out of cars, people on the sidewalk.**
- **Jog** (`humanoid.js`, `this.trim` and `this.rise`): the library jog clip sinks deep after each landing. `plant()` levels the hips
  around 1.1 leg lengths (bob 15 cm -> about 10 cm at 4.3 m/s) and slower joggers take shorter, quicker steps. The sprint is unchanged.
- **Cars** (`carFeet` in `action_core.mjs`, 2.05 s): right foot over the sill, sit, left foot follows, door shuts; getting out is the
  reverse. Feet are placed with two-bone IK from stand points beside the car. Foot timing is an estimate, by eye.
- **Pedestrians**: each has their own arm swing, sway, slouch and weight shift (`manner`, `mannerSeed`), sometimes glances around,
  speeds up over a step or two and slows behind someone. A person who stands still is talking, phoning, visiting or waiting.
- Checks: `tests/test_action_core.mjs`, `tests/test_character_rig.mjs`, and stills filmed frame by frame in the real game.

**Current (December 8, 2026): composed realistic characters.** When the character pack is downloaded
(`world_props.py` `PACKS["quaternius_people"]`, pinned to one commit of a public mirror, MD5-checked),
`humanoid.js` builds each person from Quaternius' "Universal Base Characters" (CC0: realistic male and
female body and face), a hair style (and sometimes a beard), and an outfit, all on one 65-bone skeleton:
the outfit's skeleton drives everything, the head and neck are cut from the base body (triangles skinned
to `Head`/`neck_01`), eyes, brows and hair are re-bound to it by bone name. The only free outfits in the
pack are rustic shirt/trousers/boots sets, so their cloth is recoloured per person in the shader (shirt
takes the look's top colour, trousers the bottom colour, boots the shoe colour; leather keeps its own
colour; the texture's folds survive as brightness). Clips come from the pack's `UAL1.glb` (same
skeleton; rotations only, plus the pelvis height scaled to each body), so the same `ClipAnimator` drives
them. Pedestrians alternate male and female with varied hair, skin, height and clothes.

**Earlier fallback: skinned humanoid with real animation clips.** `humanoid.js` loads the
"Universal Animation Library" by Quaternius (CC0 1.0: free for commercial use, no attribution required;
we credit it anyway). ROC Studio downloads it with the photo materials (`world_props.py`, pinned glTF copy).
Connor and every pedestrian share the one model; clothing colours are painted per body region from the
skin weights. `ClipAnimator` is our own blend logic: idle / walk / jog / sprint weighted by speed, cycles
kept in phase and played at the character's real speed (no foot sliding), jump start / airborne / landing,
swimming, aiming, a hit reaction when running into something, and riders walking to bus doors. No clips
from any commercial game are used. The procedural rig below remains the fallback when the library is not
downloaded.


Connor (the player) and every pedestrian use one jointed rig and one animator: `connor.js`.
All motion is original and generated in code; no animation clips from any game are copied or
imported. We studied the principles behind good third-person movement and wrote our own:

- Richard Williams, *The Animator's Survival Kit*: the walk as a controlled fall caught by the
  front foot (contact, down, passing, up poses).
- Procedural locomotion write-ups such as Max Kaufmann's "Procedural Animation: Locomotion"
  (Little Polygon blog, 2023), which describes leaning into acceleration with a smoothed spring,
  a hip bob at twice the step rate and a hip roll at the step rate. David Rosen's GDC 2014 talk on
  Overgrowth covers building movement from a few key poses.
- GTA IV / V movement feels weighty partly because of physics-driven balance reactions
  (NaturalMotion's Euphoria). We do not use or imitate that software; the stumble reaction below
  is a small original effect in the same spirit.

## Rig

`makeHuman(look)` builds: root → lean (bank and swim tilt) → pelvis → thighs → shins → feet, and
pelvis → spine (hoodie) → neck → head, spine → shoulders → upper arms → forearms → hands.
Forward is local −z. `CONNOR` holds Connor's colours (green ROC hoodie, jeans, white-soled shoes).
Pedestrians get mixed coat, trouser, skin and hair colours and heights between about 1.65 and 1.9 m.

## Layers in `Animator.update`

| Layer | What it does |
| --- | --- |
| Gait | Stride length grows with speed (about 0.7 m per step walking, 1.5 m running); cadence = speed / stride. Walk blends into a run with a flight phase. |
| Legs | Thigh swing; knee straight at heel contact, most bent at passing; slight flex while loading; feet kept level. |
| Pelvis | Bob twice per stride (low at contact when walking, low at mid-stance when running), drop on the swing side, twist with the forward leg. |
| Spine and arms | Shoulders counter-twist; arms swing against the legs; elbows bend from about 20° walking to 90° running. |
| Balance | Lean into acceleration, back when stopping; bank into turns; the head stays level and looks ahead. |
| Idle | Breathing, a slow weight shift from foot to foot, glancing around every few seconds. |
| Air and landing | Legs tuck, arms lift outward; the knees absorb the landing in proportion to the fall speed. |
| Swimming | Body tipped flat, front crawl with a bent-elbow recovery, flutter kick, a breath every third stroke. |
| Stumble | Running into something throws the torso back and the arms out, then recovers. |
| Aim | With a weapon out, both arms come up and the chest turns slightly. |

Movement has a little weight: speeding up takes a bit longer than stopping (`play3d.js`).

## Next steps

- Feet: ground the stance foot by ray (foot IK) on kerbs and stairs.
- Turn-in-place steps and a short start/stop step when standing still.
- More actions: enter/exit car, throw, interact, sitting on benches, phone.
- For film-quality motion later (Unreal): licensed motion capture, or our own capture.

## Vehicles and weapons (same pass)

Press E beside any traffic car to borrow it; the driver hands over the keys with a complaint.

`vehicles.js` builds original vehicles from smooth side silhouettes: Lilac Hatch (Connor's car),
Ontario Sedan, Seabreeze SUV, Plowmaster 2500 pickup, Flower City Cab, Garbage Plate Express van
and a Lake-Effect Plow. Traffic mixes them. All names are parody.

Weapons (Tab wheel): Lake-Effect Launcher (snowballs), Flashbulb Camera, Foam Dart Pistol (instant,
leaves a dart mark) and Paintball Marker (fast, flat shots that leave coloured splats on walls and
the ground, the oldest 120 are cleared).

## Door and equipment actions (December 28, 2026)
The browser now uses a reversible 1.65-second vehicle transfer: walking to the
driver's door using the normal mover, reaching, swinging it on its hinge,
turning and sitting into the cabin, then closing it. Exiting reverses the
sequence once nearly stopped. The existing procedural player-car geometry is
partitioned only once on demand; the actual paint, glass and trim move as one
panel and the unchanged original body draws while the door is closed. No
articulated geometry is added to traffic or parked background cars. The public
bus retains its fixed door shell; the boarding path uses its passenger side.
Door openings and hinge positions are procedural estimates, not measurements.
Obstructed entrances/exits are refused; emergency resets bypass animation, and
saves during a transition retain the safe adjacent sidewalk/road position.

The regular skinned idle/crouch/sitting and interaction clips (if installed) are
blended for the transfer; the built-in procedural rig gets an original reaching,
stepping and sitting pose. Weapon-wheel changes keep existing fictional prop
logic and foam-dart presentation; other selections use a brief interaction pose
rather than an instant stance change. This is not a new or real weapon model.
