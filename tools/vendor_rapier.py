"""Fetch exactly the official free compat distribution once; no browser/CDN dependency."""
from pathlib import Path
import hashlib, io, tarfile, urllib.request, os, sys
ROOT=Path(__file__).resolve().parents[1]
VERSION="0.21.0"
URL=f"https://registry.npmjs.org/@dimforge/rapier3d-compat/-/rapier3d-compat-{VERSION}.tgz"
ARCHIVE_SHA512="b429751cf1b03a19f968241b82a59b387f8dc7fe5f9ebdc83c09f342e47bcc8842feb6aa8b6cb10ba2e1bd9aa3748d84979850818e510c0c03ac08c08b615d3c"
FILES={"package/dist/rapier.mjs":"rapier.mjs","package/LICENSE":"rapier.LICENSE.txt"}
def ensure(archive=None):
    folder=ROOT/"vendor"
    folder.mkdir(exist_ok=True)
    # Read only verified paths and verify exact content on later offline runs.
    if all((folder/name).is_file() and hashlib.sha256((folder/name).read_bytes()).hexdigest()==expected for name,expected in HASHES.items()):
        return folder/"rapier.mjs"
    with urllib.request.urlopen(URL,timeout=90) if archive is None else open(archive,"rb") as response:
        data=response.read(10*1024*1024)
    if hashlib.sha512(data).hexdigest()!=ARCHIVE_SHA512:
        raise RuntimeError("Rapier package checksum mismatch")
    with tarfile.open(fileobj=io.BytesIO(data),mode="r:gz") as pack:
        for member,name in FILES.items():
            f=pack.extractfile(member)
            if f is None: raise RuntimeError("Missing expected Rapier distribution member")
            content=f.read()
            if hashlib.sha256(content).hexdigest()!=HASHES[name]:raise RuntimeError("Rapier content checksum mismatch")
            temporary=folder/(name+".part")
            temporary.write_bytes(content)
            os.replace(temporary,folder/name)
    return folder/"rapier.mjs"
HASHES={
    "rapier.mjs":"02dc6a4e2fffc013bab08fbb44fa68f501d8303615e9afe4c7d89ad4eedda0d0",
    "rapier.LICENSE.txt":"4c05555705e3efde601fb1252ae48f1d63992af8a8fb8947745b7fa834e8f519"
}
if __name__=="__main__":
    print("Pinned Rapier", VERSION, "ready:",ensure(sys.argv[1] if len(sys.argv)>1 else None))
