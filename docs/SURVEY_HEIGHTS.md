# Fallback heights for Rochester

The browser, shared catalog and export use the same partial set of roof estimates.
It covers a sample of the mapped area. Neither the source footprints nor the
height estimates establish current building appearance.

The input is [USGS 3DEP public domain data](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/NY_FEMAR2_Central_3_2018/ept.json)
from the 2018 NY FEMA R2 Central 3 project. The table lists the EPT keys.
Footprint matching uses © OpenStreetMap contributors under [ODbL](https://www.openstreetmap.org/copyright).
The game uses metres relative to the Rochester origin in EPSG 32618.

Each row holds a footprint digest, the estimated height in metres and counts
of supporting roof and ground samples. We use single returns inside an inset
footprint, subtract the median ground elevation from a nine-metre surrounding
band and estimate the roof at the 90th percentile. The estimator rejects low
coverage, thin strips, steep ground, wide height spreads and sparse samples.
Tree cover, rooftop equipment, additions and demolition since 2018 can still
cause errors. The table does not supply terrain or replace local detailed scans.

Only an exact feature ID and geometry match with placeholder status qualifies.
Explicit height and level tags, dated buildings, roof-only features and
construction stay out. The original snapshot stays intact. A local measured
height takes priority. Catalog corrections and authored models remain intact.
House models constrain pitch, so a surveyed height can guide storey count
without reproducing the exact peak.

To reproduce the table from the local mapped inputs and listed EPT tiles, run

    python world_survey.py mapped-building-inputs.jsonl ept-data candidate.json

Use a directory containing only the listed LAZ files, in EPSG 3857. The tool
does no downloads. Compare the candidate against rochester_heights.json before
replacing it. For a Studio check use the saved survey-block and
survey-block-overview views. The test apartment is osm-way-1077720320.
