"""Offline image comparison, executable by Studio Python (not Unreal's Python).
No model download or photo upload. The lightweight default uses actual pixel features.
Optional OpenCLIP uses only a user-installed package and an existing local checkpoint.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import sys

VERSION = 2
_MODEL = None


def embedding(image):
    global _MODEL
    checkpoint = os.environ.get("ROC_OPENCLIP_CHECKPOINT")
    if not checkpoint or not Path(checkpoint).is_file():
        return None
    try:
        import torch
        import open_clip
        if _MODEL is None:
            model, _, preprocess = open_clip.create_model_and_transforms(
                os.environ.get("ROC_OPENCLIP_ARCH", "ViT-B-32"), pretrained=checkpoint,
                device="cpu")
            _MODEL = (model.eval(), preprocess)
        model, preprocess = _MODEL
        with torch.inference_mode():
            v = model.encode_image(preprocess(image).unsqueeze(0))[0]
            return (v / v.norm().clamp_min(1e-8)).tolist()
    except Exception:
        return None


def describe(image, semantic=True):
    from PIL import Image
    image = image.convert("RGB")
    image.thumbnail((384, 384))
    small = image.resize((64, 64), Image.Resampling.BILINEAR)
    px = list(small.getdata())
    if len(px) != 4096:
        raise ValueError("Invalid image")
    # A color histogram plus normalized directional edge/texture measures.
    # Lightness is deliberately downweighted because street lighting differs.
    histogram = [0.] * 64
    gray = []
    for r,g,b in px:
        total = max(1, r+g+b)
        u,v = min(3, int(r/total*4)), min(3, int(g/total*4))
        lum = min(3, int((r+g+b)/3/64))
        histogram[(u*4+v)*4+lum] += 1/4096
        gray.append((r+g+b)/765)
    horizontal = sum(abs(gray[y*64+x]-gray[y*64+x-1]) for y in range(64) for x in range(1,64))/4032
    vertical = sum(abs(gray[y*64+x]-gray[(y-1)*64+x]) for y in range(1,64) for x in range(64))/4032
    if max(gray)-min(gray) < .025:
        raise ValueError("Nearly blank image")
    return {"hist": histogram, "edges": [horizontal, vertical],
            "clip": embedding(image) if semantic else None}


def distance(a,b):
    if not a or not b:
        return None
    try:
        if len(a["hist"]) != 64 or len(b["hist"]) != 64:
            return None
        colors = sum(abs(x-y) for x,y in zip(a["hist"],b["hist"]))/2
        edges = min(1, sum(abs(x-y) for x,y in zip(a["edges"],b["edges"]))*3)
        score = .8*colors + .2*edges
        x,y = a.get("clip"),b.get("clip")
        if x and y and len(x)==len(y):
            score = .35*score + .65*max(0,min(1,(1-sum(i*j for i,j in zip(x,y)))/2))
        return score if math.isfinite(score) else None
    except (KeyError, TypeError, ValueError):
        return None


def compare(references, candidates):
    scores = [distance(r,c) for r in references for c in candidates]
    scores = [s for s in scores if s is not None]
    return min(scores) if scores else None


def cached_image(path, cache, semantic=True, crop=None):
    from PIL import Image
    path = Path(path)
    if path.stat().st_size > 48*1024**2:
        raise ValueError("Image exceeds visual feature size limit")
    # Model-specific cache: don't mix embeddings from different checkpoints.
    checkpoint = os.environ.get("ROC_OPENCLIP_CHECKPOINT", "") if semantic else ""
    fingerprint = ""
    if checkpoint and Path(checkpoint).is_file():
        s=Path(checkpoint).stat()
        fingerprint=f"{checkpoint}:{s.st_size}:{s.st_mtime_ns}:{os.environ.get('ROC_OPENCLIP_ARCH','ViT-B-32')}"
    key = hashlib.sha256(str(VERSION).encode()+fingerprint.encode()+json.dumps(crop).encode()+path.read_bytes()).hexdigest()
    cache = Path(cache)
    output = cache / (key+".json")
    if output.is_file():
        try:
            return json.loads(output.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            pass
    with Image.open(path) as image:
        if image.width*image.height>24_000_000:
            raise ValueError("Image dimensions exceed limit")
        if crop is not None:
            if len(crop)!=4 or not all(0<=v<=1 for v in crop):
                raise ValueError("Invalid preview crop")
            x0,y0,x1,y1=crop
            image=image.crop((round(x0*image.width),round(y0*image.height),round(x1*image.width),round(y1*image.height)))
            if min(image.size)<24:
                raise ValueError("Preview subject too small")
        result=describe(image,semantic)
    cache.mkdir(parents=True,exist_ok=True)
    tmp=output.with_suffix(".tmp")
    tmp.write_text(json.dumps(result),encoding="utf-8")
    tmp.replace(output)
    return result


if __name__ == "__main__":
    # A single candidate image, called using the existing Studio interpreter.
    try:
        crop=json.loads(sys.argv[3]) if len(sys.argv)>3 else None
        print(json.dumps(cached_image(sys.argv[1],sys.argv[2],crop=crop)))
    except Exception:
        print("null")
