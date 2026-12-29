# Shared collision controller (browser)

The browser now uses the existing streamed, metre-scale world and a conservative swept character controller rather than independent axis probes. This is **not** Rapier or a full rigidbody engine. Adding Rapier without transferring the entire grade-aware world, collision fixtures, live cars and vehicle suspension would create inconsistent duplicate physics; the browser remains dependency-free and UE can reuse the same shapes.

* Upright player capsule: radius **0.35 m**, total height **1.8 m**, collision skin **0.02 m**. Static world geometry, mapped props, trees (trunk only), parked cars and live vehicle hulls use the same exact circle/prism tests. Building holes and vertical grade separation are respected.
* Bounded 0.10 m horizontal substeps test a swept volume; contact normal estimation projects remaining movement onto wall tangents. Terrain follows the existing heightfield/deck hints. Auto-step maximum 0.35 m with 0.25 m support; slopes steeper than 45° are not considered steps. Existing climb/vault actions, gravity and landing reactions remain separate gameplay motions.
* Cars use an eight-vertex chamfered chassis hull with a grade-aware vertical interval. Current 120 Hz tyre solver and 60 Hz suspension stay intact. Swept hull includes translational and corner motion, and glancing contact removes inward velocity rather than applying artificial tangential chassis drag. Road AI also checks live chassis trajectory against the walking capsule. This is conservative discrete CCD with microsteps, not a general continuous convex casting/contact manifold solver.
* Collision categories: WORLD, VEHICLE, CHARACTER. The driver's car is excluded for the seated player's ordinary world query only; scripted entry/exit narrowly exempt the own hull while checking external obstacles, and a candidate exterior position must be capsule-clear at the car's deck level before on-foot controls resume. Failed exit keeps the driver inside; emergency travel may release at a verified remote landing.
* Existing roof/terrain, rail, grade, indoor and traffic systems remain authoritative. The collision shapes represent physical occupied geometry rather than render mesh bounding boxes. Thin furniture silhouettes are conservative proxies; not every decorative mesh is solid. No invisible foliage canopy collider or flat manhole/drain collider.

```
node tests/test_collision_core.mjs
node tests/test_locomotion.mjs
node tests/test_vehicle_physics.mjs
node tests/test_play3d_syntax.js
```

UE handoff: configure the character capsule with the same radius/height (35 cm/180 cm including hemispheres), 2 cm sweep offset where supported, 35 cm Max Step Height and 45° Walkable Floor Angle; import aligned simple convex/chamfered vehicle hulls rather than triangle mesh chassis collision; map the collision groups to UE object channels such as WorldStatic, Vehicle and Pawn. On Unreal the actual movement component and Chaos collision settings must be tested with the imported mesh; browser numerical tests do not establish Unreal gameplay behavior.
