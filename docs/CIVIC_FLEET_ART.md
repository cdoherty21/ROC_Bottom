# Original civic vehicle redesign

All fifteen service roles use original hand-authored section geometry: school bus, postal step-van, utility and rescue ambulance, parcel and food-supply vans, construction/landscaping/parks pickups and compact recovery truck, compact refuse, leaf collection, salt/plow, mechanical sweeper and fire rescue apparatus. The old factory remains only for exact comparison and an unsupported-role fallback. No external mesh, brand logo, photograph, generated material image, real school or postal route is included. All models share existing traffic body dimensions, axle centres, wheel radii, safe service stops, caps and vehicle collision.

The authored assemblies use longitudinal section lofts, actual wheel openings, tapered bonnets, curved shoulders and roof crowns, inset glasses, separate grille bars and lenses, hinges, door handles, mirrors, interior seat/dashboard/entry steps, sculpted tyre sidewalls/treads, hub recesses and lug hardware. Folding school doors and sliding step-van doors are real geometry. Brake/work lamps and door animation remain driven by existing service state. The new bodies are material-batched; wheel groups retain rotation/contact support. Subtle original roughness texture generated deterministically on load.

## Public styling and dimensional references

Reference only, not asset acquisition, exact reproduction, or actual service operations. The game keeps its previously verified class dimensions rather than claiming a specific real vehicle exact scale or likeness.

- [Blue Bird Vision brochure](https://blue-bird.com/wp-content/uploads/2024/04/vision-brochure-web-ready.pdf): conventional front-engine silhouette, school bus passenger-window spacing, roof height and folding door.
- [Utilimaster walk-in utility van](https://www.utilimaster.com/walk-in-van/): low step entry, walk-in cargo body, modular side/rear door proportions.
- [Ford E-Series cutaway dimensions](https://media.ford.com/content/dam/fordmedia/North%20America/US/product/2022/e-series/22ESeries_TechSpecs.pdf): cab and wheelbase envelope for typical cutaway style.
- [Demers type III ambulance comparison](https://www.demers-ambulances.com/us/ambulances/model-comparison-chart/): distinct cab and tall modular box body.
- [Freightliner M2 specification](https://www.freightliner.com/trucks/m2-106-plus/specifications/): sloping hood, tinted windscreen and low step-in utility cab.

QA uses the actual WebGL renderer on the exact regional build, with identical camera/light framing for old/new geometry. Art screenshots are prototype renderer outputs, not photographs or independently calibrated CAD replicas.

The close meshes batch by material response (linear vertex colors preserve the original colors); close tyre/rim/hinge art is created lazily. Low switches to a coherent authored silhouette at 39m, with 8m hysteresis; higher mode at 62m. Far wheels, rounded body sections, role equipment silhouette and markers remain. Actual model draw counts and triangle counts are reported per role. The existing Greg-specific driveway plow work mechanism remains separate and unchanged.

Further public style references: [Heil rear loader](https://www.heil.com/body-rear-load-garbage-trucks/) and [Elgin mechanical sweeper](https://www.elginsweeper.com/products/mechanical). The existing shorter plow collider envelope means compact fictional municipal vehicles rather than exact full-size commercial models.
