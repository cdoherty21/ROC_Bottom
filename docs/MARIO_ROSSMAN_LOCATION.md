# Rossman Drive story exterior

The previous generic Plank Road staging location is replaced by the requested Rossman Drive site. This is a fictional game dealership and its parked vehicles are invented, not a claim about the property or its residents. No real interior, names, ownership records, or private imagery are incorporated.

Source audit (2027-01-01):

- NYS ITS public address geocoder, score 100; independent US Census geocoder confirms the same street address. The NYS location lies inside the existing Microsoft building footprint in the published map tile 256:27:12; no building footprint or height changes were made.
- Rossman Drive is mapped OSM way 20131971, tagged public residential asphalt. The story arrival centerline error is 0.00027 m when compared to the published road polyline. The game destination uses the public road, not the house itself.
- Monroe County GIS public parcel geometry (geometry-only query, no owner attributes) confirms both fictional display-car footprints and the outdoor interaction point are contained in the parcel. This is a game staging verification, not a legal survey. No parcel geometry is embedded in the game.
- Both cars use the existing cached car models with a ground-fitted pose and solid collision, gated to this one source footprint/chunk. Their appearance is fictional. No additional roads, pavement, or house modifications.

Source services: [NYS geocoder](https://nysgeohub.ny.gov/arcgis/rest/services/Geocoder/NYS_Geocoder/GeocodeServer), [US Census geocoder](https://geocoding.geo.census.gov/geocoder/), [Monroe County parcel GIS](https://maps.monroecounty.gov/server/rest/services/Hosted/Parcels_Public/FeatureServer/0).

All five destinations that touch Mario use the existing common Act I site object, including map fast travel, M4 routine transit and the M5 origin. Older story stage saves stay unchanged and route to the corrected site. All 15 route legs connect in the exact published graph; the static decorative vehicles do not replace assigned mission vehicles. The canonical Google Doc is untouched.

QA: the replay fixture is a synthetic completed campaign save from actual browser run 53165874289 (not a player's save). The dedicated workflow validates all routes, optional M4/M5 transit and isolated replays via normal game input. Long replay travel is shortened only by collision-safe QA positioning, not by forced advancement.
