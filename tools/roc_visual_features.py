"""CPU facade descriptors, optionally augmented by an already installed local OpenCLIP."""
import io
import json
import os
import sys
from pathlib import Path

VERSION = 1
MODEL = None
TRIED = False


def model():
    global MODEL, TRIED
    if TRIED:
        return MODEL
    TRIED = True
    path = os.environ.get("ROC_CLIP_CHECKPOINT")
    if not path or not Path(path).is_file():
        return None
    try:
        import torch
        import open_clip
        name = os.environ.get("ROC_CLIP_MODEL", "ViT-B-32")
        net, _, prep = open_clip.create_model_and_transforms(name, pretrained=None, device="cpu")
        open_clip.load_checkpoint(net, str(Path(path).resolve()))
        net.eval()
        MODEL = net, prep, torch, name + ":" + str(Path(path).stat().st_mtime_ns)
    except Exception:
        pass
    return MODEL


def fingerprint():
    p = os.environ.get("ROC_CLIP_CHECKPOINT")
    if p and Path(p).is_file():
        s = Path(p).stat()
        return [VERSION, os.environ.get("ROC_CLIP_MODEL","ViT-B-32"), s.st_size, s.st_mtime_ns]
    return [VERSION,"pixels"]


def describe(raw,crop=None):
    import numpy as np
    from PIL import Image
    with Image.open(io.BytesIO(raw)) as image:
        if image.width*image.height>24_000_000 or min(image.size)<24:
            raise ValueError("Invalid image size")
        rgb=image.convert("RGB")
        if crop:
            x0,y0,x1,y1=crop
            rgb=rgb.crop((round(x0*rgb.width),round(y0*rgb.height),round(x1*rgb.width),round(y1*rgb.height)))
            if min(rgb.size)<24:
                raise ValueError("Preview subject too small")
        hsv=np.asarray(rgb.resize((96,96)).convert("HSV"),dtype=float)/255
        gray=np.asarray(rgb.resize((96,96)).convert("L"),dtype=float)/255
        if gray.std()<.012:
            raise ValueError("Blank image")
        h,s,v=hsv[:,:,0],hsv[:,:,1],hsv[:,:,2]
        hue=np.where(s<.15,12,np.minimum(11,(h*12).astype(int)))
        hist=np.bincount(hue.ravel(),minlength=13)/hue.size
        sh=np.histogram(s,bins=5,range=(0,1))[0]/s.size
        vh=np.histogram(v,bins=5,range=(0,1))[0]/v.size
        gx=np.abs(np.diff(gray,axis=1)).mean(axis=0)
        gy=np.abs(np.diff(gray,axis=0)).mean(axis=1)
        def profile(a):
            x=np.array([part.mean() for part in np.array_split(a,8)])
            return x/max(.04,float(x.sum()))
        out={"version":VERSION,"color":np.r_[hist,sh,vh].round(5).tolist(),
             "structure":np.r_[profile(gx),profile(gy),gx.mean(),gy.mean()].round(5).tolist()}
        m=model()
        if m:
            net,prep,torch,ident=m
            try:
                with torch.inference_mode():
                    vec=net.encode_image(prep(rgb).unsqueeze(0)).float()[0]
                    vec/=vec.norm().clamp_min(1e-8)
                out.update(model=ident,embedding=vec.tolist())
            except Exception:
                pass  # pixel features remain available
        return out


def main():
    request=json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    rows={}
    for item in request:
        try:
            rows[item["id"]]=describe(Path(item["file"]).read_bytes(),item.get("crop"))
        except Exception:
            continue
    Path(sys.argv[2]).write_text(json.dumps(rows),encoding="utf-8")


if __name__=="__main__":
    main()
