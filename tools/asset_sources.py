"""Query official asset catalogs and street-level reference metadata.

Run from the repository: python tools/asset_sources.py --help.
Results are metadata only; save references and selected licensed assets in data/.
"""
import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, quote
from urllib.request import Request, urlopen, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit


class NoCredentialRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise HTTPError(req.full_url, code, "Credentialed redirect refused", headers, fp)


def request_json(url, params=None, token=None):
    if params:
        url += "?" + urlencode(params)
    headers = {"User-Agent": "ROC-Bottom-Asset-Research/1.0", "Accept": "application/json"}
    if token:
        parsed=urlsplit(url)
        if parsed.scheme!="https" or parsed.hostname!="graph.mapillary.com" or parsed.username or parsed.password or parsed.port not in (None,443):
            raise ValueError("Mapillary credentials require the official HTTPS Graph API")
        headers["Authorization"] = "OAuth " + token
    opener=build_opener(NoCredentialRedirect()).open if token else urlopen
    with opener(Request(url, headers=headers), timeout=30) as response:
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


def token_path():
    default = Path(__file__).resolve().parent.parent / "data" / "world"
    return Path(os.environ.get("ROC_WORLD_ROOT", default)) / "mapillary-token"


def mapillary_token():
    """Studio-saved token takes precedence over the legacy environment variable."""
    try:
        return token_path().read_text(encoding="utf-8").strip()
    except FileNotFoundError:
        return os.environ.get("ROC_MAPILLARY_TOKEN", "").strip()


def token_configured():
    token = mapillary_token()
    return bool(token and token != "YOUR_TOKEN")


def save_mapillary_token(value):
    if not isinstance(value, str):
        raise ValueError("Paste your Mapillary client access token")
    # Accept a copied token even if the clipboard includes the token label, quotes,
    # invisible formatting characters or spaces around the separators.
    cleaned = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff]", "", value).strip()
    match = re.search(r"MLY\s*\|\s*(\d+)\s*\|\s*([a-fA-F0-9]+)", cleaned)
    if match:
        token = "MLY|" + match.group(1) + "|" + match.group(2)
    else:
        token = cleaned.strip("\"' `")
    if not token or token == "YOUR_TOKEN" or len(token) > 800 or any(ord(c) < 33 or ord(c) > 126 for c in token):
        raise ValueError("Paste your client token beginning with MLY| from Mapillary.")
    path = token_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    # Private local file, written atomically so interrupted saves preserve the old token.
    fd, name = tempfile.mkstemp(prefix=".mapillary-", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(token)
            f.flush()
            os.fsync(f.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def mapillary(bounds):
    west, south, east, north = bounds
    if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
        raise ValueError("Provide west south east north in decimal degrees")
    if east - west > 0.01 or north - south > 0.01:
        raise ValueError("Select a single building or small block (maximum 0.01 degrees per side)")
    token = mapillary_token()
    if not token or token == "YOUR_TOKEN":
        raise ValueError("Save your Mapillary client access token in ROC Studio → Assets first")
    result = request_json("https://graph.mapillary.com/images", {
        "bbox": ",".join(map(str, bounds)),
        "fields": "id,geometry,captured_at,compass_angle",
        "limit": 100,
    }, token=token)
    # Return reference IDs/metadata only. Pagination links can contain credentials.
    return {"data": result.get("data", []),
            "license": "CC BY-SA; preserve image and contributor attribution",
            "reference_url_template": "https://www.mapillary.com/app/?pKey={id}"}


def test_mapillary_access():
    """Check the saved credential against a single downtown block."""
    if not token_configured():
        return "test_missing"
    try:
        result = mapillary([-77.610, 43.155, -77.607, 43.158])
        if not isinstance(result.get("data"), list):
            return "test_error"
        return "test_ok" if result["data"] else "test_empty"
    except HTTPError as error:
        if error.code in (401, 403):
            return "test_denied"
        if error.code == 429:
            return "test_rate"
        return "test_error"
    except (URLError, TimeoutError, OSError):
        return "test_network"
    except (ValueError, TypeError):
        return "test_error"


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
