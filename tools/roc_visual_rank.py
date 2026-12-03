"""Deterministic photo-to-preview comparison, independent of Unreal."""
import math


def distance(a,b):
    try:
        if a["version"]!=b["version"] or any(len(d["color"])!=23 or len(d["structure"])!=18 for d in (a,b)):
            return None
        c=sum(abs(x-y) for x,y in zip(a["color"],b["color"]))/6
        s=sum(abs(x-y) for x,y in zip(a["structure"],b["structure"]))/4
        v=.65*c+.35*s
        if a.get("model") and a["model"]==b.get("model") and len(a.get("embedding",[]))==len(b.get("embedding",[])) and a["embedding"]:
            dot=sum(x*y for x,y in zip(a["embedding"],b["embedding"]))
            v=.45*v+.55*(1-max(-1,min(1,dot)))
        return v if math.isfinite(v) else None
    except (ValueError,TypeError,KeyError):
        return None


def score(references,previews):
    values=[distance(r.get("descriptor",{}),p) for r in references for p in previews]
    values=[v for v in values if v is not None]
    return min(values) if values else None


def order(paths,references,previews):
    def key(path):
        v=score(references,previews.get(path,[]))
        return (v is None,v if v is not None else 0,path)
    return sorted(paths,key=key)
