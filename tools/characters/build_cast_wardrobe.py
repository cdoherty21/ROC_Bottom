"""Derive real CC0 MakeHuman clothing proxy meshes on ROC's exact 65-bone bind.
No personal photos or external services. Usage:
python tools/characters/build_cast_wardrobe.py SOURCE_DIR models/cast/wardrobe
Original source inputs follow build_native.py. Garment texture atlases are
neutralized/recolored and source logo pixels removed; true seams and folds
remain. Shorts and sleeveless/short sleeve openings are clipped continuously,
with corresponding exposed body triangles restored.
"""
import sys,math,json,hashlib,gzip
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image,ImageFilter
from build_native import V,UV,F,game_rig,mapped_weights,target_delta,make_warp,proxy_full,glb,embed_rig,O

SOURCE=Path(sys.argv[1])/'face_source/proxies/clothes'
assets={}
# Explicitly licensed system source packs: license statements in every .mhclo.
def image_map(folder,kind,src):
    key=(folder,kind)
    if key in assets:return assets[key]
    basename=f'{folder}-{kind}.jpg';dest=O/basename
    im=Image.open(src).convert('RGB')
    im.thumbnail((512,512),Image.Resampling.LANCZOS)
    a=np.asarray(im,dtype=np.float32).copy();h,w=a.shape[:2];yy,xx=np.mgrid[0:h,0:w]
    # Remove only the source example MakeHuman chest marks (never transplant
    # actual person/brand logos). Sample adjacent pixels within the same cloth
    # island with feathered transitions.
    patches={'male_casualsuit02':[(.555,.169,.081,.092,0,.13)],
             'male_casualsuit06':[(.245,.132,.052,.040,0,.09),(.547,.153,.100,.057,0,.10)],
             'female_casualsuit01':[(.79,.23,.105,.099,-.56,0)],
             'female_casualsuit02':[(.79,.23,.105,.099,-.56,0)]}
    for cx,cy,rx,ry,dx,dy in patches.get(folder,[]):
        r=np.sqrt(((xx/w-cx)/rx)**2+((yy/h-cy)/ry)**2)
        blend=np.clip((1.12-r)/.18,0,1)
        sx=np.clip(np.round(xx+dx*w).astype(int),0,w-1);sy=np.clip(np.round(yy+dy*h).astype(int),0,h-1)
        a=a*(1-blend[:,:,None])+a[sy,sx]*blend[:,:,None]
    im=Image.fromarray(np.uint8(np.clip(a,0,255)))
    if kind=='diffuse':im=im.convert('L').convert('RGB')
    im.save(dest,quality=88,optimize=True,subsampling=0 if kind=='normal' else 2)
    assets[key]=basename;return basename

def cut_mesh(pos,uv,faces,weights,axis,bound,keep_ge=True):
    """Sutherland-Hodgman per triangle, cache edge intersections by OBJ
    vertex and UV key. Interpolate and renormalize the exact skin weights."""
    P=list(pos.copy());U=list(uv.copy());W=list(weights.copy());keep=[];cuts={}
    def dist(k):return (P[k[0]][axis]-bound)*(1 if keep_ge else -1)
    def cross(a,b):
        key=tuple(sorted((a,b)))
        if key in cuts:return cuts[key]
        u=dist(a)/(dist(a)-dist(b));v=np.asarray(P[a[0]]*(1-u)+P[b[0]]*u,np.float32);v[axis]=bound
        tex=np.asarray(U[a[1]]*(1-u)+U[b[1]]*u,np.float32);wt=np.maximum(0,W[a[0]]*(1-u)+W[b[0]]*u);wt/=max(wt.sum(),1e-8)
        k=(len(P),len(U));P.append(v);U.append(tex);W.append(wt);cuts[key]=k;return k
    for group,tri in faces:
        ring=[]
        for a,b in zip(tri,tri[1:]+tri[:1]):
            ia,ib=dist(a)>=-1e-7,dist(b)>=-1e-7
            if ia:ring.append(a)
            if ia!=ib:ring.append(cross(a,b))
        for i in range(1,len(ring)-1):
            t=[ring[0],ring[i],ring[i+1]]
            if len(set(k[0] for k in t))==3:keep.append((group,t))
    return np.asarray(P,np.float32),np.asarray(U,np.float32),keep,np.asarray(W,np.float32)

def parts(folder,v,weights,names,warp):
    meta=(SOURCE/folder/(folder+'.mhclo'))
    assert 'explicitly released as CC0' in meta.read_text(errors='ignore'),folder
    pos,uv,faces,w,deleted,tex=proxy_full('clothes/'+folder,v,weights)
    pos=warp(pos,w);parent=list(range(len(pos)))
    def find(i):
      while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
      return i
    for g,t in faces:
     for a,b in t[1:]:parent[find(a)]=find(t[0][0])
    comps=defaultdict(list)
    for i in range(len(pos)):comps[find(i)].append(i)
    lower=w[:,[i for i,n in enumerate(names) if n.startswith(('thigh','calf','foot','ball'))]].sum(1)
    roles={k:('jeans' if lower[ids].mean()>.40 and float(pos[ids,1].max())<1.20 else 'hoodie') for k,ids in comps.items()}
    mats={'rough':.84}
    for a,b in [('diffusetexture','diffuse'),('normalmaptexture','normal'),('aomaptexture','ao')]:
      if a in tex:mats['tex' if a=='diffusetexture' else b]=image_map(folder,b,tex[a])
    if 'normal' in mats:mats['normalScale']=.55
    return pos,uv,faces,w,deleted,mats,roles,find

# Dedicated reference-style kits. Same neutral assets tint per cast member.
KITS={
 'male':{
   'sports':('male_casualsuit06','male_casualsuit06','shoes05','shorts',None),
   'shirt':('male_casualsuit03','male_casualsuit03','shoes04',None,'short-sleeves'),
   'crew':('male_casualsuit02','male_casualsuit02','shoes05',None,None),
   'suit':('male_elegantsuit01','male_elegantsuit01','shoes04',None,None),
   'tee':('male_casualsuit06','male_casualsuit06','shoes05',None,None),
   'puffer':('male_casualsuit05','male_casualsuit05','native-boots',None,None),
 },
 'female':{
   'pink':('female_elegantsuit01','female_elegantsuit01','shoes05',None,'short-sleeves'),
   'tank':('female_casualsuit01','female_casualsuit01','shoes05',None,'tank'),
   'puffer':('male_casualsuit05','male_casualsuit05','shoes05',None,None),
 }}
# Keep the locally installed source native shoes where already credited, rather
# than rebaking the same worn-work-boot mesh for the puffer kit.
report={}
for sex,kits in KITS.items():
    female=sex=='female';names,T=game_rig(female);W=mapped_weights(names)
    v=V+sum((target_delta(f'macrodetails/{k}-{sex}-young') for k in ['african','asian','caucasian']),np.zeros_like(V))/3
    warp=make_warp(v,names,T,female);bodyP=warp(v,W);H=float(T['pelvis'][1]);K=float(T['calf_l'][1]);A=float(abs(T['upperarm_l'][0]));meshes=[];cache={}
    def get(folder):
      if folder not in cache:cache[folder]=parts(folder,v,W,names,warp)
      return cache[folder]
    for kit,(upper,lower,shoe,legcut,armcut) in kits.items():
      deleted=set()
      for role,folder in [('hoodie',upper),('jeans',lower)]:
        pos,uv,faces,w,dele,mat,roles,find=get(folder)
        chosen=[(g,t) for g,t in faces if roles[find(t[0][0])]==role]
        assert chosen,(kit,role,folder)
        if upper!=lower:
           # Separate proxy masks at the waist for shirt/skirt combinations.
           dset=set(i for i in dele if (bodyP[i,1]>=H-.025 if role=='hoodie' else bodyP[i,1]<=H+.036))
        else:dset=set(i for i in dele if (bodyP[i,1]>=H-.065 if role=='hoodie' else bodyP[i,1]<=H+.065))
        if role=='jeans' and legcut=='shorts':
           cut=K+.073
           pos,uv,chosen,w=cut_mesh(pos,uv,chosen,w,1,cut,True)
           # Keep anatomical skin several centimeters up UNDER the cloth seam,
           # so body polygons cannot tear into the exposed knee during gait.
           dset={i for i in dset if bodyP[i,1]>=cut+.040}
        if role=='hoodie' and armcut:
           cut=A+(.090 if armcut=='short-sleeves' else .036)
           pos,uv,chosen,w=cut_mesh(pos,uv,chosen,w,0,-cut,True)
           pos,uv,chosen,w=cut_mesh(pos,uv,chosen,w,0,cut,False)
           dset={i for i in dset if abs(bodyP[i,0])<=cut-.032 or bodyP[i,1]<H+.20}
        deleted|=dset
        material=dict(mat);material['mask']=False
        if female and kit in ('pink','tank') and role=='hoodie':
           # Cloth bridges hollow spaces at the chest rather than making
           # a tight angular body-shell. Preserve the actual cut/seams/UVs.
           pos=pos.copy();w=w.copy();x,y,z=pos.T.copy();center=float(T['spine_03'][1])-.025;sx=np.abs(x)
           sel=(z>.045)&(sx<.15)&(y>center-.145)&(y<center+.11)
           if sel.sum()>12:
              peak=np.percentile(z[sel],88);fy=np.clip((y-(center-.145))/.255,0,1)
              area=np.maximum(0,np.sin(np.pi*fy))**.55*np.clip((.15-sx)/.035,0,1)
              want=peak*(.93+.07*np.exp(-((y-center)/.105)**2))*np.sqrt(np.maximum(0,1-(sx/.182)**2))
              blend=np.clip(area*sel*.82,0,1)
              pos[:,2]=np.maximum(z*.86+want*.14,z*(1-blend)+want*blend)
              # Only selected front cloth is changed; leave sleeve/waist
              # deformation and all skin weights exactly as authored.
              pos[~sel,2]=z[~sel]
           material['normalScale']=.28
        # A small skirt/shorts edge is modeled, not a sharp skin-painted shell.
        meshes.append((kit+':'+role,pos,uv,chosen,w,material))
      if shoe=='native-boots':
         # Existing boot coverage trimmed at the sock line using the same
         # skeleton. Boot meshes themselves remain the proven native asset.
         deleted.update(i for i,p in enumerate(bodyP) if p[1]<.115)
      else:
         pos,uv,faces,w,dele,mat,_,_=get(shoe)
         # Ankles and shoes stay physically present. Crop only sock upper
         # fabric to low crew height; preserve the true shoe sole and shape.
         cut=.155 if shoe=='shoes05' else .145
         pos,uv,faces,w=cut_mesh(pos,uv,faces,w,1,cut,False)
         deleted.update(i for i in dele if bodyP[i,1]<cut-.036)
         meshes.append((kit+':shoe',pos,uv,faces,w,dict(mat,rough=.78)))
      body=[(g,t) for g,t in F if g=='body' and sum(a in deleted for a,b in t)<2]
      meshes.append((kit+':skin',bodyP,UV,body,W,{'tex':f'../../people/{sex}-skin.jpg','normal':f'../human-body-{sex}-normal.jpg','normalScale':.23,'rough':.70}))
    dest=O/f'wardrobe-{sex}.glb';stats=glb(dest,meshes,names);embed_rig(dest,female,names)
    raw=dest.read_bytes();packed=dest.with_suffix('.glb.gz');packed.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0));dest.unlink()
    report[sex]={'bytes':len(raw),'packed_bytes':packed.stat().st_size,'sha256':hashlib.sha256(raw).hexdigest(),'packed_sha256':hashlib.sha256(packed.read_bytes()).hexdigest(),'kits':list(kits),'parts':stats}
    print(sex,'raw bytes',len(raw),'packed bytes',packed.stat().st_size,'parts',[(x,q['triangles']) for x,q in stats.items()],flush=True)
(O/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
