# Act I cinematic presentation

The canonical Google Doc story Bible remains the narrative authority. The playable
Act I runtime supplies short dialogue cues and fixed scene pages. The presentation
layer does not change the story state, objective rules, money, route, or mission
availability. Completion still flows through the existing guarded Story interaction;
exiting a scene, pausing, or replaying dialogue does not award or advance anything.

* `story_cinematic_core.mjs` builds the exact speaking-line and shot plans. There
  are 25 presentations across five Act I missions, including the two-page discovery
  and three-page final-hand scenes. The fixed fictional story balance is separate
  from the personal/free-roam wallet; the scene has no random wager or real funds.
* `story_cinematics.js` directs the existing game renderer and licensed skinned
  cast. It uses shot/reverse shot, establishing/insert/reaction shots, bounded
  dolly motion, talking/idle/seated animation blends, supported eye/head and blink
  layers, a phone IK prop, the staged physical box and ledger, and a fixed
  three-dimensional last-card turn. There is no true phoneme lip-sync track in the
  present rig; dialogue playback does not imply accurate facial articulation.
* In a playable mission room, the cinematics reuse the exact authored fictional
  interior art and handled-item visibility when camera/actor ray and floor checks
  succeed. Cinematic actors and reveal props remain isolated from live gameplay
  collision and state. A bounded fictional staging set remains the fallback for
  outdoor and cramped scenes, never a new story destination or real private
  floor plan.
* `act_one_voice.mjs` maps the exact full script cue to an original synthesized
  fictional voice. The clip volume uses the existing Effects setting. The world
  effects are muted only during the cutscene; captions remain available if the
  voice asset is missing, decode fails, or playback is blocked.
* Controls: Pause/Resume, Replay Dialogue, Next Line, Exit Scene (no objective
  advancement), Continue Scene/Return to Play (normal guarded completion). The
  browser accessibility and keyboard controls are retained. The motion director
  handles controller face-button/Start rising edges independently while the
  gameplay input loop is paused.

These are in-engine browser cutscenes, not rendered concept art or proof of final
AAA likeness. The model/animation pipeline may improve independently without
changing story identities or publishing private images. The authored game itself
stays in metric scale, with bounded local cinematics and no global streaming or
render-quality downgrade.
