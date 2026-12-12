"""Run upstream Orthofacade's prefetch with ROC's local OSM buildings.

Runs inside the pilot's own Python environment (standard library plus upstream's
dependencies). Two changes from running upstream's fetch stage directly:

* OSM buildings come from the JSON file ROC wrote from its own snapshot (the
  Finger Lakes extract), so no public Overpass server is queried at all;
* requests carry a plain user agent naming the upstream tool instead of
  upstream's default, which presents itself as the Arnis client.

Everything else (Mapillary search, SfM clusters, panoramas, thumbnails) is
upstream's own code, unchanged.
"""
import argparse
import json
import sys

USER_AGENT = "orthofacade (+https://github.com/louis-e/orthofacade)"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--lab", required=True, help="upstream checkout (holds prefetch.py)")
    ap.add_argument("--osm", required=True, help="Overpass-shaped JSON written by world_orthofacade")
    args, rest = ap.parse_known_args(argv)
    sys.path.insert(0, args.lab)
    import prefetch
    with open(args.osm, encoding="utf-8") as f:
        osm = json.load(f)

    def local_buildings(_bbox):
        return osm

    prefetch.USER_AGENT = USER_AGENT
    prefetch.OVERPASS_MIRRORS = []
    prefetch.fetch_osm = local_buildings
    prefetch.main(rest)


if __name__ == "__main__":
    main()
