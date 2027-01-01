# Photo contour + optical material pilot (midsize sedan only)

The pilot supplements the game's existing coherent native sedan body, whose functioning doors, cabin, seats,
wheels and physical dimensions remain. It is not a full photogrammetry scan or a brand-specific replica.
The broadside photo supplies hood and rear deck silhouette observations; exterior cap adjustments are constrained
to the original native geometry and terminate before cabin/door regions. We keep the existing fictional identity,
paint, plate generation, wheelbase, occupants, LEDs, and LOD. The image atlas contains only actual
rectified optical assembly and grille surfaces (no plate, people, logos, exterior context, or raw photos).

* Broadside reference: Sardaka, [Toyota Camry 001aaa](https://commons.wikimedia.org/wiki/File:Toyota_Camry_001aaa.jpg),
  CC0. Review at 960×627, rear wheel center (250,508); front wheel center (728,488).
  Orient with wheel-center line and scale to native 2.825m wheelbase, ground radius .343m.
  Measured silhouette sample positions (distance aft of front bumper, height in m): 
  (.133,.722) front upper; (.523,.844) hood mid; (.938,.962) hood over axle (clamped .921 for original cowl);
  (4.598,1.062) rear deck (constrained 1.046); roof/doors not displaced.
  Photo tracing is approximate because perspective and lens distortion are not surveyed.
* Front and rear optical crops: VistaSunset, [2015 Toyota Camry Atara S front](https://commons.wikimedia.org/wiki/File:2015_Toyota_Camry_Atara_S_Silver_Pearl.jpg)
  and [rear](https://commons.wikimedia.org/wiki/File:2015_Toyota_Camry_Atara_S_Silver_Pearl_Rear.jpg), CC0.
  Source photos are only input references. Rectified, color-neutralized details mapped to curved existing shell.

To regenerate offline, download the source images locally as tmp/camry-front.jpg and tmp/camry-rear.jpg,
mkdir -p work/photos, run tools/photo_car/crop_materials.py with Pillow. Atlas is generated with 4px edge padding
and UVs confined to the three optical rectangles. The rear and front real lamps retain existing narrow emissive strips.
The atlas is one shared lazily loaded material. Other 157 bodies remain unchanged. No API cost or runtime 3D model service.

## Second silhouette pass
The side photo also constrains the convex upper roof line (photo-derived center
peak at d≈2.627m, taper to the rear rail), a narrow structural roof rail,
quarter-glass wrap and the narrow body-color handles. The front three-quarter
photo supplies a distinct narrow upper intake and flared lower intake, larger
swept lamp and corner reflector rather than a generic circular badge/fog lamp.
The 15 fine alloy spokes are modeled from the visible source wheel pattern;
tire width/radius, centers, wheelbase, rim envelope, hub and all control pivots
remain native. The original door clipping envelope and eye are preserved.
Paint is still independently recolorable, but the pilot uses a broader sky
and ground reflection with a restrained Fresnel component rather than a
sharp fabricated street horizon stripe. Roof/cabin materials and geometry
remain authored game art, not photographic interior reconstruction.
