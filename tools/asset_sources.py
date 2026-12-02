"""Query official asset catalogs and street-level reference metadata.

Run from the repository: python tools/asset_sources.py --help.
Results are metadata only; save references and selected licensed assets in data/.
"""
import argparse
import json
import os
import re
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, quote
from urllib.request import Request, urlopen


def request_json(url, params=None, token=None):
    if params:
        url += "?" + urlencode(params)
    headers = {"User-Agent": "ROC-Bottom-Asset-Research/1.0", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "OAuth " + token
    with urlopen(Request(url, headers=headers), timeout=30) as response:
        return json.load(response)


def poly_haven(asset=None):
    if asset:
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", asset):
            raise ValueError("Invalid Poly Haven asset ID")
        return request_json("https://api.polyhaven.com/files/" + quote(asset))
    return request_json("https://api.polyhaven.com/assets", {"t": "textures"})


def ambient_cg(query):
    return request_json("https://ambientCG.com/api/v3/assets",
                        {"q": query, "type": "material", "include": "downloads"})


def mapillary(bounds):
    west, south, east, north = bounds
    if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
        raise ValueError("Provide west south east north in decimal degrees")
    if east - west > 0.01 or north - south > 0.01:
        raise ValueError("Select a single building or small block (maximum 0.01 degrees per side)")
    token = os.environ.get("ROC_MAPILLARY_TOKEN")
    if not token:
        raise ValueError("Set ROC_MAPILLARY_TOKEN to your Mapillary client access token first")
    result = request_json("https://graph.mapillary.com/images", {
        "bbox": ",".join(map(str, bounds)),
        "fields": "id,geometry,captured_at,compass_angle",
        "limit": 100,
    }, token=token)
    # Return reference IDs/metadata only. Pagination links can contain credentials.
    return {"data": result.get("data", []),
            "license": "CC BY-SA; preserve image and contributor attribution",
            "reference_url_template": "https://www.mapillary.com/app/?pKey={id}"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="source", required=True)
    ph = sub.add_parser("polyhaven", help="Poly Haven CC0 texture catalog or file metadata")
    ph.add_argument("--asset")
    ac = sub.add_parser("ambientcg", help="ambientCG CC0 material search")
    ac.add_argument("query")
    mp = sub.add_parser("mapillary", help="Mapillary reference metadata for one block")
    mp.add_argument("bounds", nargs=4, type=float, metavar="COORD")
    args = parser.parse_args()
    try:
        if args.source == "polyhaven":
            result = poly_haven(args.asset)
        elif args.source == "ambientcg":
            result = ambient_cg(args.query)
        else:
            result = mapillary(args.bounds)
    except HTTPError as error:
        parser.exit(1, f"Provider returned HTTP {error.code}. Check access and try again later.\n")
    except (URLError, TimeoutError):
        parser.exit(1, "Provider unavailable. Try again later.\n")
    except ValueError as error:
        parser.exit(1, str(error) + "\n")
    json.dump(result, sys.stdout, indent=2)
    print()


if __name__ == "__main__":
    main()
