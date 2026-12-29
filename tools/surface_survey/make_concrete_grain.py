"""Derive a seam-free microscopic mineral-grain material from the existing CC0
Poly Haven concrete_pavement_02 diffuse scan (inside one slab, not its joints).
No Rochester-specific stains or cracks are fabricated."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from make_asphalt_grain import blur
def main(src,out):
    with Image.open(src) as im:
        # Crop well inside a photographed 170px slab, avoiding its joint.
        a=np.asarray(im.convert('RGB').crop((193,190,321,318)),float)/255
    lin=a**2.2
    ratio=lin/np.maximum(blur(lin,9),.015)
    ratio/=ratio.mean((0,1))
    # Mirror only micro-grain at boundaries; 0.82 is the original flag shader's neutral.
    a=np.concatenate([ratio,ratio[:,::-1]],1);a=np.concatenate([a,a[::-1]],0)
    srgb=np.clip(.82*a,.0,1.)**(1/2.2)
    Image.fromarray(np.uint8(srgb*255+.5)).save(out,quality=90,subsampling=0)
if __name__=='__main__':main(*sys.argv[1:3])
