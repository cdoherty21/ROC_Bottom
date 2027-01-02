"""Conservative offline GLB asset budget and exact index compaction.

Use audit before choosing a triangle target. Do not automatically decimate a
skin or facial morph mesh. "pack" changes only eligible uint32 index storage
to uint16, never triangle order, UVs, textures, normals, weights or morphs.
Candidate output is separate from input and is never published by this tool.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct


def unpack(blob):
    magic, version, total = struct.unpack_from("<4sII", blob)
    if magic != b"glTF" or version != 2 or total != len(blob):
        raise ValueError("expected complete GLB 2")
    size, kind = struct.unpack_from("<I4s", blob, 12)
    if kind != b"JSON":
        raise ValueError("missing JSON")
    data = json.loads(blob[20:20 + size])
    off = 20 + size
    n, kind = struct.unpack_from("<I4s", blob, off)
    if kind != b"BIN\0" or off + 8 + n != len(blob):
        raise ValueError("expected exactly one BIN chunk")
    return data, blob[off + 8:]


def pack_json(data, binary):
    data["buffers"][0]["byteLength"] = len(binary)
    j = json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    j += b" " * (-len(j) % 4)
    binary += b"\0" * (-len(binary) % 4)
    return (struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(binary))
            + struct.pack("<I4s", len(j), b"JSON") + j
            + struct.pack("<I4s", len(binary), b"BIN\0") + binary)


def primitive_report(data):
    result = []
    for mesh in data.get("meshes", []):
        for prim in mesh["primitives"]:
            attrs = prim["attributes"]
            count = data["accessors"][attrs["POSITION"]]["count"]
            indices = data["accessors"][prim["indices"]]["count"] if "indices" in prim else count
            # No automatic topology changes for any deformation or morph targets.
            protected = "JOINTS_0" in attrs or "WEIGHTS_0" in attrs or bool(prim.get("targets"))
            result.append(dict(mesh=mesh.get("name"), vertices=count,
                triangles=indices // 3 if prim.get("mode", 4) == 4 else None,
                uv="TEXCOORD_0" in attrs, material=prim.get("material"),
                morphs=len(prim.get("targets", [])), protected=protected,
                topology_policy="retopology+pose review only" if protected else "static candidate+UV/material review"))
    return result


def view_data(data, binary, index):
    v = data["bufferViews"][index]
    off = v.get("byteOffset", 0)
    return binary[off:off + v["byteLength"]]


def index_values(data, binary, i):
    a = data["accessors"][i]
    v = view_data(data, binary, a["bufferView"])
    fmt = {5123: "H", 5125: "I"}[a["componentType"]]
    return struct.unpack_from("<" + fmt * a["count"], v, a.get("byteOffset", 0))


def compact(blob):
    data, binary = unpack(blob)
    if len(data["buffers"]) != 1 or data["buffers"][0].get("uri"):
        raise ValueError("external or multiple buffers unsupported")
    # Unknown extensions might encode offsets/accessors outside this schema.
    if data.get("extensionsUsed") or data.get("extensionsRequired"):
        return blob, []
    views = data["bufferViews"]
    access = data["accessors"]
    refs = {}
    for i, a in enumerate(access):
        if "bufferView" in a:
            refs.setdefault(a["bufferView"], []).append(i)
        for sub in a.get("sparse", {}).values():
            if isinstance(sub, dict) and "bufferView" in sub:
                refs.setdefault(sub["bufferView"], []).append(-1)
    for image in data.get("images", []):
        if "bufferView" in image:
            refs.setdefault(image["bufferView"], []).append(-1)
    idx = {p["indices"] for m in data["meshes"] for p in m["primitives"] if "indices" in p}
    nonidx = {i for m in data["meshes"] for p in m["primitives"]
              for i in p["attributes"].values()}
    nonidx.update(i for m in data["meshes"] for p in m["primitives"]
                  for t in p.get("targets", []) for i in t.values())
    nonidx.update(s["inverseBindMatrices"] for s in data.get("skins", []) if "inverseBindMatrices" in s)
    nonidx.update(s[k] for anim in data.get("animations", []) for s in anim["samplers"] for k in ("input", "output"))
    intervals = sorted((v.get("byteOffset", 0), v.get("byteOffset", 0) + v["byteLength"]) for v in views)
    if any(a[1] > b[0] for a, b in zip(intervals, intervals[1:])):
        return blob, []
    replacements = {}
    changes = []
    for i in sorted(idx - nonidx):
        a = access[i]
        vi = a.get("bufferView")
        if vi is None:
            continue
        v = views[vi]
        if (a["componentType"] != 5125 or a["type"] != "SCALAR" or a.get("sparse")
            or a.get("byteOffset", 0) or a.get("normalized") or refs.get(vi) != [i]
            or v.get("target") != 34963 or v.get("byteStride")
            or v["byteLength"] != 4 * a["count"]):
            continue
        values = index_values(data, binary, i)
        if not values or max(values) > 65535:
            continue
        replacements[vi] = struct.pack("<" + "H" * len(values), *values)
        a["componentType"] = 5123
        changes.append(dict(accessor=i, view=vi, indices=len(values), max_index=max(values)))
    if not changes:
        return blob, changes
    newbin = bytearray()
    for vi, v in enumerate(views):
        part = replacements.get(vi, view_data(data, binary, vi))
        newbin.extend(b"\0" * (-len(newbin) % 4))
        v["byteOffset"] = len(newbin)
        v["byteLength"] = len(part)
        newbin.extend(part)
    candidate = pack_json(data, bytes(newbin))
    verify(blob, candidate, changes)
    return (candidate, changes) if len(candidate) < len(blob) else (blob, [])


def verify(original, candidate, changes):
    a, ab = unpack(original)
    b, bb = unpack(candidate)
    assert primitive_report(a) == primitive_report(b)
    changed = {c["view"] for c in changes}
    for c in changes:
        i = c["accessor"]
        assert index_values(a, ab, i) == index_values(b, bb, i)
        assert a["accessors"][i]["componentType"] == 5125
        assert b["accessors"][i]["componentType"] == 5123
        b["accessors"][i]["componentType"] = 5125
    for i, (va, vb) in enumerate(zip(a["bufferViews"], b["bufferViews"])):
        if i not in changed:
            assert view_data(a, ab, i) == view_data(b, bb, i), i
        vb["byteOffset"] = va.get("byteOffset", 0)
        if "byteOffset" not in va:
            del vb["byteOffset"]
        vb["byteLength"] = va["byteLength"]
    b["buffers"][0]["byteLength"] = a["buffers"][0]["byteLength"]
    assert a == b, "unexpected JSON change"


def report(blob):
    candidate, changes = compact(blob)
    data, _ = unpack(blob)
    return dict(input_bytes=len(blob), candidate_bytes=len(candidate),
                bytes_saved=len(blob) - len(candidate), original_sha256=hashlib.sha256(blob).hexdigest(),
                candidate_sha256=hashlib.sha256(candidate).hexdigest(),
                primitives=primitive_report(data), exact_index_changes=changes,
                byte_and_index_equivalent=True)


def assess_static_candidate(original, candidate):
    """Preflight an authored/Blender LOD, never a visual equivalence claim."""
    src, _ = unpack(original)
    dst, _ = unpack(candidate)
    A, B = primitive_report(src), primitive_report(dst)
    if any(p["protected"] for p in A + B) or src.get("skins") or dst.get("skins"):
        raise ValueError("rigged/morph assets require retopology, weights and pose review")
    def roles(d, rows):
        return sorted((str(d["materials"][p["material"]].get("name", ""))
                       if p["material"] is not None else "",
                       p["uv"]) for p in rows)
    if roles(src, A) != roles(dst, B):
        raise ValueError("material/UV primitive roles changed")
    if any(p["triangles"] is None for p in A + B):
        raise ValueError("non-triangle primitives require individual review")
    a, b = sum(p["triangles"] for p in A), sum(p["triangles"] for p in B)
    if b >= a:
        raise ValueError("candidate did not reduce triangles")
    return dict(source_triangles=a, candidate_triangles=b,
                triangles_saved=a-b, source_bytes=len(original), candidate_bytes=len(candidate),
                topology_review_required=True, source=A, candidate=B,
                acceptance="Matched views, silhouette, UV seams, texel density, material maps, pivots, collision and lighting must be reviewed before promotion")



# Only licensed, generic public cast files that are already in the deployment
# manifest. Never scan private inputs, arbitrary GLBs or optional likeness rigs.
CAST_FILES = tuple(f"human-{part}-{sex}.glb" for part in ("body", "head")
                   for sex in ("male", "female"))


def pack_cast(source, staged):
    """Compact the staged deployment copies; preserve every source file."""
    source, staged = Path(source), Path(staged)
    if source.resolve() == staged.resolve():
        raise ValueError("refusing in-place source packing")
    manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
    prepared = []
    for name in CAST_FILES:
        a, b = source / name, staged / name
        if b.is_symlink() or b.resolve().parent != staged.resolve():
            raise ValueError(f"unsafe staged asset: {b}")
        original = a.read_bytes()
        sha = hashlib.sha256(original).hexdigest()
        record = manifest[name]
        if record["bytes"] != len(original) or record["sha256"] != sha:
            raise ValueError(f"source cast manifest mismatch: {name}")
        if b.read_bytes() != original:
            raise ValueError(f"expected exact original staging copy: {name}")
        candidate, changes = compact(original)
        if changes:
            verify(original, candidate, changes)
        elif candidate != original:
            raise ValueError(f"unexpected candidate change: {name}")
        prepared.append((b, candidate, len(original)))
    # Validate all four before modifying any staged bytes.
    summary = {}
    for path, candidate, old_bytes in prepared:
        if len(candidate) < old_bytes:
            path.write_bytes(candidate)
        summary[path.name] = {"source_bytes": old_bytes, "published_bytes": len(candidate),
                              "bytes_saved": old_bytes - len(candidate),
                              "published_sha256": hashlib.sha256(candidate).hexdigest()}
    return summary


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("--pack-cast", type=Path, help="stage-only directory; input is original cast directory")
    p.add_argument("--candidate", type=Path, help="optional new file, never overwritten")
    p.add_argument("--compare-lod", type=Path, help="audit a previously authored static LOD candidate")
    args = p.parse_args()
    if args.pack_cast:
        if args.candidate or args.compare_lod:
            p.error("choose --pack-cast alone")
        print(json.dumps(pack_cast(args.input, args.pack_cast), indent=2))
        return
    blob = args.input.read_bytes()
    if args.compare_lod:
        if args.candidate:
            p.error("choose --candidate or --compare-lod, not both")
        print(json.dumps(assess_static_candidate(blob, args.compare_lod.read_bytes()), indent=2))
        return
    info = report(blob)
    if args.candidate:
        candidate, changes = compact(blob)
        if not changes:
            raise SystemExit("No exact savings; keep original")
        with args.candidate.open("xb") as f:
            f.write(candidate)
    print(json.dumps(info, indent=2))


if __name__ == "__main__":
    main()
