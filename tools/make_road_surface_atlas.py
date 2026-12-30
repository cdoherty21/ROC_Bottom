"""Assemble small CC0 photographic street-cover decals with original dirt masks.

Input: unpacked official ambientCG 1K-JPG archives (see docs/ROAD_SURFACE_DETAILS.md).
This tool is offline and the production game never downloads the original archives.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance

SIZE=512
SPECS=[('ManholeCover005',(0,4,1018,1019),(362,362)),
       ('ManholeCover009',(34,24,986,989),(362,362)),
       ('Grate002',(15,195,999,825),(354,276))]
def grit(seed,kind):
    rng=np.random.default_rng(seed)
    y,x=np.mgrid[-1:1:complex(SIZE),-1:1:complex(SIZE)]
    coarse=Image.fromarray((rng.random((18,18))*255).astype(np.uint8)).resize((SIZE,SIZE),Image.Resampling.BICUBIC)
    field=np.asarray(coarse)/255
    grain=rng.random((SIZE,SIZE))
    if kind==3:
        r=np.sqrt((x*.93)**2+(y*1.08)**2)
        mask=np.clip((.90-r+(.18*(field-.5)))*1.8,0,1)
        alpha=mask*(.10+.32*field)*(.55+.45*grain)
    else:
        r=np.sqrt(x*x+y*y) if kind<2 else np.sqrt((x*.99)**2+(y*1.15)**2)
        mask=np.clip((.95-r+(.13*(field-.5)))*2.9,0,1)
        alpha=mask*(.12+.31*field)*(.62+.38*grain)
    rgb=np.stack([45+20*field+11*grain,43+18*field+10*grain,39+15*field+8*grain,
                  np.minimum(255,alpha*255)],axis=-1).astype(np.uint8)
    return Image.fromarray(rgb,'RGBA')
def build(root,out):
    col=Image.new('RGBA',(1024,1024));normal=Image.new('RGB',(1024,1024),(128,128,255))
    for i in range(4):
        ox=(i%2)*SIZE;oy=(i//2)*SIZE
        tile=grit(840+i,i)
        if i<3:
            source,box,dim=SPECS[i];prefix=root/source/(source+'_1K-JPG')
            diffuse=Image.open(str(prefix)+'_Color.jpg').convert('RGB').crop(box).resize(dim,Image.Resampling.LANCZOS)
            diffuse=ImageEnhance.Color(diffuse).enhance(.88)
            diffuse=ImageEnhance.Brightness(diffuse).enhance(.94)
            mask=Image.open(str(prefix)+'_Opacity.jpg').convert('L').crop(box).resize(dim,Image.Resampling.LANCZOS)
            diffuse.putalpha(mask)
            x=(SIZE-dim[0])//2;y=(SIZE-dim[1])//2
            tile.alpha_composite(diffuse,(x,y))
            n=Image.open(str(prefix)+'_NormalGL.jpg').convert('RGB').crop(box).resize(dim,Image.Resampling.LANCZOS)
            normal.paste(n,(ox+x,oy+y),mask)
        col.paste(tile,(ox,oy))
    out.mkdir(parents=True,exist_ok=True)
    col.save(out/'road-surface.webp',quality=91,method=6)
    normal.save(out/'road-surface-normal.webp',quality=90,method=6)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    build(a.source,a.output)
