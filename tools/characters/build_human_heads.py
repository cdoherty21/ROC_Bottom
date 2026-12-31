"""Offline derivative of CC0 Vitruvian head, texture and morph assets.
No reference photos or biometric data. Builds the actual ROC skeleton.
"""
import json,struct,sys,copy
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
ROOT=Path(sys.argv[1]).resolve()
RIGS=Path(sys.argv[2]).resolve()
OUT=Path(sys.argv[3]).resolve();OUT.mkdir(parents=True,exist_ok=True)
class GLB:
 def __init__(self,p):
  b=Path(p).read_bytes(); n=struct.unpack_from('<I',b,12)[0];self.d=json.loads(b[20:20+n]);self.data=b[28+n:]
 def arr(self,i):
  a=self.d['accessors'][i];ct={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
  dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}; ty=dtype[a['componentType']]
  def view(q,n,ty,ct):
   v=self.d['bufferViews'][q['bufferView']]
   assert not v.get('byteStride') or v['byteStride']==ct*np.dtype(ty).itemsize
   return np.frombuffer(self.data,ty,count=n*ct,offset=v.get('byteOffset',0)+q.get('byteOffset',0)).reshape(-1,ct).copy()
  arr=view(a,a['count'],ty,ct) if 'bufferView' in a else np.zeros((a['count'],ct),dtype=ty)
  if 'sparse' in a:
   s=a['sparse'];idx=view(s['indices'],s['count'],dtype[s['indices']['componentType']],1).ravel();arr[idx]=view(s['values'],s['count'],ty,ct)
  return arr
src=GLB(ROOT/'vitruvian_head.glb')
old={s:GLB(RIGS/('native-'+s+'.glb')) for s in ('male','female')}
base=np.load(ROOT/'upstream/vertices.npy')[:,[0,2,1]];base[:,2]*=-1
sourceTree=cKDTree(base)
shapeKeys=['Cheeks_BoneDefinition','Cheeks_BuccalFat','Chin_Height','Chin_Width','Chin_Portrusion','Face_Puffy','Jaw_Width','Jaw_Definition','Nose_BridgeProminence','Nose_NoseHeight','Nose_Potrusion','Nose_Tip_Potrusion','Mouth_Lips_Length','Mouth_Lips_Height','Eyes_UpperLidOpenness','Head_SideScalpPotrusion','Head_TopScalpPotrusion','Face_FrontalBone_BrowRidge','Face_Zygomatic_Bone']
def morph(name):
 p=np.load(ROOT/'upstream/morphs/L2'/f'{name}.npz')
 d=np.zeros_like(base); a=p['delta'][:,[0,2,1]];a[:,2]*=-1;d[p['idx']]=a;return d
def sample(p,delta):
 dist,i=sourceTree.query(p,k=3);w=1/(dist+.0002)**2;w/=w.sum(axis=1,keepdims=True)
 return (delta[i]*w[:,:,None]).sum(axis=1)
def norm(p,idx):
 a=idx.reshape(-1,3);cross=np.cross(p[a[:,1]]-p[a[:,0]],p[a[:,2]]-p[a[:,0]])
 n=np.zeros_like(p);np.add.at(n,a.ravel(),np.repeat(cross,3,axis=0))
 keys=np.round(p*1e6).astype(np.int32);_,inv=np.unique(keys,axis=0,return_inverse=True)
 ns=np.zeros((inv.max()+1,3));np.add.at(ns,inv,n);n=ns[inv];return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def smooth(v,a,b):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
# Lightweight texture budget; preserve source tones and detail maps.
tex={
 'face':'vit_face_bc.png','norm':'vit_face_n.png','rough':'vit_face_rough.png',
 'sclera':'vit_sclera.png','iris':'vit_iris.png','mouth':'vit_mouth.png'
}
for key,f in tex.items():
 im=Image.open(ROOT/f).convert('RGB');size=1024 if key in ('face','norm') else 512
 im=im.resize((size,size),Image.Resampling.LANCZOS)
 if key=='rough':im=Image.fromarray(np.clip(140+np.asarray(im,dtype=np.float32)*.30,0,255).astype(np.uint8))
 if key=='sclera':im=Image.fromarray(np.clip(np.asarray(im,dtype=np.float32)*.51+np.array([230.,227.,220.])*.49,0,255).astype(np.uint8))
 im.save(OUT/f'human-{key}.jpg',quality=91 if key=='face' else 87,optimize=True,subsampling=0 if key in ('norm','iris') else 2)
class Writer:
 def __init__(self,old):
  self.d={'asset':{'version':'2.0','generator':'ROC Vitruvian CC0 cast adapter'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'images':[],'textures':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'skins':[],'accessors':[],'bufferViews':[],'buffers':[{}]}
  self.bin=bytearray()
  od=old.d;sk=od['skins'][0];joints=sk['joints'];m={j:i for i,j in enumerate(joints)}
  for i in joints:
   node=copy.deepcopy(od['nodes'][i]);node.pop('mesh',None);node.pop('skin',None);node['children']=[m[c] for c in node.get('children',[]) if c in m]
   if not node['children']:node.pop('children')
   self.d['nodes'].append(node)
  self.d['scenes'][0]['nodes']=[m[sk['skeleton']]]
  self.d['skins']=[{'name':'ROC Game Skeleton','joints':list(range(65)),'skeleton':m[sk['skeleton']],'inverseBindMatrices':self.add(old.arr(sk['inverseBindMatrices']),None,'MAT4')}]
  self.names=[x['name'] for x in self.d['nodes']]
  self.head=self.names.index('Head');self.neck=self.names.index('neck_01')
 def add(self,a,target=None,typ=None,minmax=False):
  a=np.asarray(a);dt=np.dtype(a.dtype)
  if a.dtype.kind=='f':a=a.astype('<f4');c=5126
  elif a.dtype.itemsize==2:a=a.astype('<u2');c=5123
  else:a=a.astype('<u4');c=5125
  if a.ndim==1:a=a[:,None]
  while len(self.bin)%4:self.bin.append(0)
  view={'buffer':0,'byteOffset':len(self.bin),'byteLength':a.nbytes}
  if target:view['target']=target
  self.bin.extend(a.tobytes());v=len(self.d['bufferViews']);self.d['bufferViews'].append(view)
  ac={'bufferView':v,'componentType':c,'count':len(a),'type':typ or {1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[a.shape[1]]}
  if minmax:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  self.d['accessors'].append(ac);return len(self.d['accessors'])-1
 def sparse(self,a):
  a=np.asarray(a,dtype=np.float32);ind=np.flatnonzero(np.linalg.norm(a,axis=1)>1e-7)
  if len(ind)>len(a)*.7:return self.add(a,34962,minmax=True)
  while len(self.bin)%4:self.bin.append(0)
  iv=len(self.d['bufferViews']);i=ind.astype('<u2');self.d['bufferViews'].append({'buffer':0,'byteOffset':len(self.bin),'byteLength':i.nbytes});self.bin.extend(i.tobytes())
  while len(self.bin)%4:self.bin.append(0)
  vv=len(self.d['bufferViews']);v=a[ind].astype('<f4');self.d['bufferViews'].append({'buffer':0,'byteOffset':len(self.bin),'byteLength':v.nbytes});self.bin.extend(v.tobytes())
  ac={'componentType':5126,'count':len(a),'type':'VEC3','min':a.min(0).tolist(),'max':a.max(0).tolist(),'sparse':{'count':len(ind),'indices':{'bufferView':iv,'componentType':5123},'values':{'bufferView':vv}}}
  self.d['accessors'].append(ac);return len(self.d['accessors'])-1
 def texture(self,key):
  uri=f'human-{key}.jpg'
  for i,v in enumerate(self.d['images']):
   if v['uri']==uri:return i
  n=len(self.d['images']);self.d['images'].append({'uri':uri});self.d['textures'].append({'source':n,'sampler':0});return n
 def material(self,role):
  r={'skin':('face',.98),'neck-projection':('face',.98),'sclera':('sclera',.28),'iris':('iris',.23),'pupil':(None,.32),'mouth':('mouth',.53),'caruncle':(None,.38)}
  key,rough=r[role]
  d={'name':role,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':rough,'baseColorFactor':[1,1,1,1]}}
  if key:d['pbrMetallicRoughness']['baseColorTexture']={'index':self.texture(key)}
  if role in ('skin','neck-projection'):
   d['normalTexture']={'index':self.texture('norm'),'scale':.35};d['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':self.texture('rough')}
  if role=='caruncle':d['pbrMetallicRoughness']['baseColorFactor']=[.26,.10,.09,1]
  if role=='pupil':d['pbrMetallicRoughness']['baseColorFactor']=[.007,.005,.004,1]
  self.d['materials'].append(d);return len(self.d['materials'])-1
 def mesh(self,role,p,n,uv,idx,weights,joints,targets={}):
  attrs={'POSITION':self.add(p,34962,minmax=True),'NORMAL':self.add(n,34962),'TEXCOORD_0':self.add(uv,34962),'JOINTS_0':self.add(joints.astype(np.uint16),34962),'WEIGHTS_0':self.add(weights,34962)}
  prim={'attributes':attrs,'indices':self.add(idx.astype(np.uint32),34963),'material':self.material(role)}
  m={'name':role,'primitives':[prim]}
  if targets:
   prim['targets']=[{'POSITION':self.sparse(t)} for t in targets.values()]
   m['weights']=[0.]*len(targets);m['extras']={'targetNames':list(targets)}
  idx=len(self.d['meshes']);self.d['meshes'].append(m);node=len(self.d['nodes']);self.d['nodes'].append({'name':role,'mesh':idx,'skin':0});self.d['scenes'][0]['nodes'].append(node)
 def save(self,path):
  self.d['buffers'][0]['byteLength']=len(self.bin)
  js=json.dumps(self.d,separators=(',',':')).encode();js+=b' '*(-len(js)%4);self.bin.extend(b'\0'*(-len(self.bin)%4))
  total=12+8+len(js)+8+len(self.bin)
  path.write_bytes(struct.pack('<III',0x46546C67,2,total)+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(self.bin),0x004E4942)+self.bin)
def clip_head(p,uv,idx,targets,lower):
 rows=[];tex=[];data={k:[] for k in targets};out=[];original={};edges={}
 def vert(i):
  if i not in original:
   original[i]=len(rows);rows.append(p[i]);tex.append(uv[i])
   for k,v in targets.items():data[k].append(v[i])
  return original[i]
 def edge(i,j):
  key=tuple(sorted((i,j)))
  if key in edges:return edges[key]
  f=(lower-p[i,1])/(p[j,1]-p[i,1])
  q=p[i]*(1-f)+p[j]*f;q[1]=lower
  a=len(rows);rows.append(q);tex.append(uv[i]*(1-f)+uv[j]*f)
  for k,v in targets.items():data[k].append(v[i]*(1-f)+v[j]*f)
  edges[key]=a;return a
 for t in idx.reshape(-1,3):
  poly=[]
  for a,b in zip(t,np.roll(t,-1)):
   inside=p[a,1]>=lower;nextinside=p[b,1]>=lower
   if inside:poly.append(vert(a))
   if inside!=nextinside:poly.append(edge(a,b))
  for i in range(1,len(poly)-1):out.extend((poly[0],poly[i],poly[i+1]))
 return np.array(rows),np.array(tex),np.array(out),{k:np.array(v) for k,v in data.items()}
# Source head preserves exact UVs and eyelids; new neck aligned to existing rig.
def make(sex):
 g=old[sex];w=Writer(g);eyes=np.array([0,1.6560725,.064684] if sex=='female' else [0,1.6986625,.07083428])
 oldSkin=next(x for x in g.d['meshes'] if x['name']=='skin')['primitives'][0]
 op=g.arr(oldSkin['attributes']['POSITION']);ow=g.arr(oldSkin['attributes']['WEIGHTS_0']);oj=g.arr(oldSkin['attributes']['JOINTS_0']);ot=cKDTree(op)
 srcEye=np.array([0,1.63440835,.04675692])
 scale=1.0 if sex=='male' else .98
 delta=morph('Gender_Male' if sex=='male' else 'Gender_Female')*(1.0 if sex=='male' else .75)
 # Keep realistic source face dimensions. Long neck is joined under the collar.
 def fit(p):
  q=(p-srcEye)*scale+eyes
  if sex=='male':q[:,1]-=.019*(1-smooth(p[:,1],1.485,1.545))
  return q
 def weights(p,force=False):
  if force:
   jj=np.zeros((len(p),4),np.uint16);jj[:,0]=w.head;ww=np.zeros((len(p),4));ww[:,0]=1;return ww,jj
  dist,inds=ot.query(p,k=4);f=1/(dist+.001)**2;f/=f.sum(1,keepdims=True)
  a=np.zeros((len(p),65))
  for j in range(4):
   for k in range(4):np.add.at(a,(np.arange(len(p)),oj[inds[:,j],k]),ow[inds[:,j],k]*f[:,j])
  q=smooth(p[:,1],eyes[1]-.11,eyes[1]-.075)
  a*=1-q[:,None];a[:,w.head]+=q
  ii=np.argsort(a,axis=1)[:,-4:][:,::-1];v=np.take_along_axis(a,ii,axis=1);v/=np.maximum(v.sum(1,keepdims=True),1e-9);return v,ii
 def source_prim(p,offset=None):
  a=src.arr(p['attributes']['POSITION']).astype(np.float64)
  if offset is not None:a+=offset
  return a,src.arr(p['attributes']['TEXCOORD_0']),src.arr(p['indices']).ravel()
 head=src.d['meshes'][-1];skin=head['primitives'][0]
 a,uv,idx=source_prim(skin);p=fit(a+sample(a,delta));n=norm(p,idx);ww,jj=weights(p)
 targets={}
 # True authored FACS blink (not a synthetic eyelid approximation), plus authored structural targets.
 blink_i=head['extras']['targetNames'].index('Eyes_Closed_Max')
 targets['blink']=src.arr(skin['targets'][blink_i]['POSITION'])*scale
 no_eye=[]
 for key in shapeKeys:
  if key in no_eye:continue
  targets[key]=sample(a,morph(key))*scale
 lower=1.515 if sex=='female' else 1.552
 t=idx.reshape(-1,3);keep=t[np.all(p[t,1]<lower+.037,axis=1)];used,inv=np.unique(keep,return_inverse=True)
 q=p[used];qidx=inv.ravel();qw,qj=weights(q)
 w.mesh('neck-projection',q,norm(q,qidx),uv[used],qidx,qw,qj)
 p,uv,idx,targets=clip_head(p,uv,idx,targets,lower)
 n=norm(p,idx);ww,jj=weights(p)
 w.mesh('skin',p,n,uv,idx,ww,jj,targets)
 skinP,skinT=p,idx
 # Real sclera + iris surfaces from the same source, individually positioned.
 for role,pi in [('sclera',0),('iris',1),('pupil',2)]:
  pp=[];uu=[];ii=[];nn=[];j=0
  for ni in (0,1):
   node=src.d['nodes'][ni];off=np.array(node['translation']);prim=src.d['meshes'][node['mesh']]['primitives'][pi]
   a,uv,idx=source_prim(prim,off)
   # socket delta comes from actual source surface around the eyeball.
   _,near=sourceTree.query(off,k=50);shift=np.median(delta[near],axis=0)
   # The Godot eye shader masks the iris aperture; use equivalent open
   # geometry in portable glTF so the opaque sclera cannot cover the iris.
   if role=='sclera':
    loc=a-off;tri=idx.reshape(-1,3);cent=loc[tri].mean(1)
    keep=~((cent[:,2]>.0085)&(np.linalg.norm(cent[:,:2],axis=1)<.0076))
    idx=tri[keep].ravel()
   else:
    # Seat iris into the eye opening, following the scleral curvature.
    loc=a-off;rr=np.linalg.norm(loc[:,:2],axis=1)
    a[:,2]+= (.0042 if role=='pupil' else .0045)-.0010*np.clip((rr/.0068)**2,0,1)
   p=fit(a+shift);n=src.arr(prim['attributes']['NORMAL'])
   pp.append(p);nn.append(n);uu.append(uv);ii.append(idx+j);j+=len(p)
  p=np.concatenate(pp);ww,jj=weights(p,True);w.mesh(role,p,np.concatenate(nn),np.concatenate(uu),np.concatenate(ii),ww,jj)
 # Lacrimal caruncle geometry is tiny and opaque; no transparent eye shell needed in Low.
 prim=src.d['meshes'][5]['primitives'][0];a,uv,idx=source_prim(prim);p=fit(a+sample(a,delta));ww,jj=weights(p,True);w.mesh('caruncle',p,norm(p,idx),uv,idx,ww,jj)
 # Mouth interior is needed if lip gap is visible; keep true inner lips/teeth,
 # but exclude deep unused vertices and scale to the neck-neutral bind.
 prim=head['primitives'][1];a,uv,idx=source_prim(prim);t=idx.reshape(-1,3);keep=t[np.all(a[t,2]>.068,axis=1)];used,inv=np.unique(keep,return_inverse=True)
 p=fit(a[used]+sample(a[used],delta));ww,jj=weights(p,True);idx=inv.ravel();w.mesh('mouth',p,norm(p,idx),uv[used],idx,ww,jj)
 w.save(OUT/f'human-head-{sex}.glb')
 print(sex,[(m['name'],w.d['accessors'][m['primitives'][0]['attributes']['POSITION']]['count'],w.d['accessors'][m['primitives'][0]['indices']]['count']//3) for m in w.d['meshes']], 'bytes', (OUT/f'human-head-{sex}.glb').stat().st_size)
for s in ('male','female'):make(s)
