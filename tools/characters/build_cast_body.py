"""Derive complete CC0 natural-body meshes on the exact existing ROC bind skeleton.
The body is a garment-fitting surface for named actors; game masks covered skin.
Usage: python tools/characters/build_cast_body.py SOURCE_DIR models/cast
The same MakeHuman source as tools/characters/build_native.py is used, no photos.
"""
from pathlib import Path
import numpy as np,sys
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
# build_native initializes source arrays from the CLI source and output paths.
from build_native import V,UV,F,game_rig,mapped_weights,target_delta,make_warp,glb,embed_rig,O
for sex in ('male','female'):
 female=sex=='female';names,T=game_rig(female);W=mapped_weights(names)
 delta=sum((target_delta(f'macrodetails/{k}-{sex}-young') for k in ['african','asian','caucasian']),np.zeros_like(V))/3
 v=V+delta;warp=make_warp(v,names,T,female)
 body=[(g,t) for g,t in F if g=='body']
 # Derive only fine grain from the existing licensed generic skin map.
 # Remove low-frequency painted color/shadows before generating a subtle
 # tangent-space micro-normal; no source photographs or personal likeness.
 im=Image.open(O.parent/'people'/f'{sex}-skin.jpg').convert('L').resize((512,512),Image.Resampling.LANCZOS)
 a=np.asarray(im,dtype=np.float32)/255.;detail=a-gaussian_filter(a,2.0);gy,gx=np.gradient(detail)
 n=np.stack((-gx*.85,-gy*.85,np.ones_like(a)),axis=2);n/=np.linalg.norm(n,axis=2,keepdims=True)
 normal=f'human-body-{sex}-normal.jpg';Image.fromarray(np.uint8(np.clip((n*.5+.5)*255,0,255))).save(O/normal,quality=88,subsampling=0,optimize=True)
 p=O/f'human-body-{sex}.glb';stats=glb(p,[('skin',warp(v,W),UV,body,W,{'tex':'../people/'+sex+'-skin.jpg','rough':.70,'normal':normal,'normalScale':.23})],names);embed_rig(p,female,names)
 print(sex,stats['skin'],p.stat().st_size,flush=True)
