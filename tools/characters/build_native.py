"""Build generic clothed anatomical game templates from CC0 source data.
No reference photos or person-specific likeness parameters are used.
Usage: python tools/characters/build_native.py SOURCE_DIR OUTPUT_DIR
SOURCE_DIR supplies licensed original face_source, assets and anatomy_source directories.
"""
from pathlib import Path
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw
import json,struct,re,math,hashlib,sys
ROOT=Path(sys.argv[1]).resolve()
O=Path(sys.argv[2]).resolve();O.mkdir(parents=True,exist_ok=True)
P=ROOT/'face_source/proxies';DATA=ROOT/'face_source/data'
def read_obj(path):
    v=[];uv=[];faces=[];group=''
    for line in path.open(encoding='utf-8',errors='replace'):
        p=line.split()
        if not p or p[0].startswith('#'): continue
        if p[0]=='v':v.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':uv.append([float(x) for x in p[1:3]])
        elif p[0]=='g':group=p[1]
        elif p[0]=='f':
            a=[tuple(int(x)-1 if x else -1 for x in s.split('/')[:2]) for s in p[1:]]
            for i in range(1,len(a)-1):faces.append((group,[a[0],a[i],a[i+1]]))
    return np.asarray(v,np.float32),np.asarray(uv,np.float32),faces
V,UV,F=read_obj(DATA/'3dobjs/base.obj')
G=defaultdict(set)
for group,tri in F:
 for a,b in tri:G[group].add(a)
G={k:np.array(sorted(v)) for k,v in G.items()}
R=json.loads((ROOT/'anatomy_source/default.mhskel').read_text())
W0=json.loads((ROOT/'anatomy_source/default_weights.mhw').read_text())
assert R['license']==W0['license']=='CC0'
B=R['bones'];J=R['joints'];W0=W0['weights']
def target_delta(name):
 paths=sorted((DATA/'targets').glob(name+'.target'))
 if not paths:raise ValueError('Missing target '+name)
 delta=np.zeros_like(V)
 for path in paths:
  for line in path.open():
   row=line.split()
   if len(row)!=4 or row[0].startswith('#'): continue
   i=int(row[0]);delta[i]+=np.array(row[1:],np.float32)
 return delta

def vertex_norm(v,f):
 n=np.zeros_like(v);ii=np.array([[a for a,b in t] for g,t in f]);cross=np.cross(v[ii[:,1]]-v[ii[:,0]],v[ii[:,2]]-v[ii[:,0]])
 for j in range(3): np.add.at(n,ii[:,j],cross)
 n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8);return n
def game_rig(female):
 p=ROOT/'assets/characters'/('Superhero_Female.glb' if female else 'Superhero_Male.glb')
 b=p.read_bytes();n=struct.unpack('<I',b[12:16])[0];d=json.loads(b[20:20+n]);o=20+n+8
 acc=d['accessors'][d['skins'][0]['inverseBindMatrices']];view=d['bufferViews'][acc['bufferView']]
 a=np.frombuffer(b,dtype='<f4',count=acc['count']*16,offset=o+view.get('byteOffset',0)+acc.get('byteOffset',0)).reshape(-1,4,4).transpose(0,2,1)
 bind=np.linalg.inv(a);names=[d['nodes'][j]['name'] for j in d['skins'][0]['joints']]
 return names,dict(zip(names,bind[:,:3,3]))

def bone_map(k):
 if k=='root':return 'pelvis'
 if k.startswith('spine'):return {'spine01':'spine_03','spine02':'spine_02','spine03':'spine_01','spine04':'spine_01','spine05':'pelvis'}[k]
 if k.startswith('neck'):return 'neck_01' if k!='neck03' else 'Head'
 if k.startswith('breast'):return 'spine_03'
 if k.endswith(('.L','.R')):
  side=k[-1].lower();n=k[:-2]
  for key,target in [('pelvis','pelvis'),('clavicle','clavicle'),('shoulder','clavicle'),('upperarm','upperarm'),('lowerarm','lowerarm'),('wrist','hand'),('metacarpal','hand'),('upperleg','thigh'),('lowerleg','calf'),('foot','foot'),('toe','ball')]:
   if n.startswith(key):return target if target=='pelvis' else f'{target}_{side}'
  m=re.match(r'finger([1-5])-([1-3])',n)
  if m:
   f=['','thumb','index','middle','ring','pinky'][int(m[1])]
   return f'{f}_{int(m[2]):02d}_{side}'
 return 'Head'

def mapped_weights(names):
 M=np.zeros((len(V),len(names)),np.float32);I={x:i for i,x in enumerate(names)}
 for k,rows in W0.items():
  name=bone_map(k)
  for i,w in rows:M[i,I[name]]+=w
 empty=M.sum(1)<1e-8;M[empty,I['Head']]=1;M/=M.sum(1,keepdims=True)
 return M

def rotation(a,b):
 a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);x=np.cross(a,b);c=np.dot(a,b);K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]])
 if c<-.999:
  u=np.cross(a,[0,1,0] if abs(a[1])<.8 else [1,0,0]);u/=np.linalg.norm(u);return 2*np.outer(u,u)-np.eye(3)
 return np.eye(3)+K+K@K/(1+c)

def source_joint(v,k,end='head'):return v[J[B[k][end]]].mean(0)

def make_warp(v,names,T,female):
 j=lambda k,e='head':source_joint(v,k,e)
 # Source skeleton trunk/head anchors are transformed continuously;
 # all facial bones use this same map, preventing a separate head seam.
 sy=np.array([v[G['body'],1].min(),j('foot.L')[1],j('lowerleg01.L')[1],j('root','tail')[1],j('spine03')[1],j('spine02')[1],j('spine01')[1],j('neck01')[1],j('head')[1],v[G['body'],1].max()])
 assert np.all(np.diff(sy)>0),sy
 ty=np.array([0.,T['foot_l'][1],T['calf_l'][1],T['pelvis'][1],T['spine_01'][1],T['spine_02'][1],T['spine_03'][1],T['neck_01'][1],T['Head'][1],T['Head'][1]+.152])
 tz=np.array([-.06,T['foot_l'][2],T['calf_l'][2],T['pelvis'][2],T['spine_01'][2],T['spine_02'][2],T['spine_03'][2],T['neck_01'][2],T['Head'][2],T['Head'][2]])
 eye=(v[G['joint-l-eye']].mean(0)+v[G['joint-r-eye']].mean(0))*.5
 # Measured from the source FICTIONAL game-rig eye mesh's bind bounding box,
 # not from a real person's face. Restore uniform anatomical facial scale
 # and softly join it to the weighted native neck without a separate mesh.
 eye_target=np.array([0,1.6560454,.05912381] if female else [0,1.6985719,.06593597])
 face_scale=.112 if female else .108
 def trunk(p):
  p=np.asarray(p);a=p.copy();a[:,0]=p[:,0]*.1;a[:,1]=np.interp(p[:,1],sy,ty)+np.maximum(0,p[:,1]-sy[-1])*.1+np.minimum(0,p[:,1]-sy[0])*.1;a[:,2]=p[:,2]*.1+np.interp(p[:,1],sy,tz)
  u=np.clip((p[:,1]-(eye[1]-1.75))/.55,0,1);u=u*u*(3.-2.*u)
  face=(p-eye)*face_scale+eye_target
  return a*(1-u[:,None])+face*u[:,None]
 transforms={}
 def segment(name,sh,st,th,tt,rad=.1):
  sh=np.array(sh);st=np.array(st);th=np.array(th);tt=np.array(tt);a=st-sh;b=tt-th
  if np.linalg.norm(a)<.001 or np.linalg.norm(b)<.001:return
  u=a/np.linalg.norm(a);r=rotation(a,b);fac=np.linalg.norm(b)/np.linalg.norm(a);M=r@(np.eye(3)*rad+np.outer(u,u)*(fac-rad));transforms[name]=(M,th-M@sh)
 for s,S in [('l','L'),('r','R')]:
  k=lambda n:f'{n}.{S}'
  t=lambda n:T[f'{n}_{s}']
  segment('upperarm_'+s,j(k('upperarm01')),j(k('lowerarm01')),t('upperarm'),t('lowerarm'))
  segment('lowerarm_'+s,j(k('lowerarm01')),j(k('wrist')),t('lowerarm'),t('hand'))
  segment('hand_'+s,j(k('wrist')),j(k('finger3-1')),t('hand'),t('middle_01'))
  for f,n in enumerate(['thumb','index','middle','ring','pinky'],1):
   for a in range(1,4):
    name=f'{n}_{a:02d}_{s}';tail=f'{n}_{a+1:02d}_{s}' if a<3 else f'{n}_04_leaf_{s}'
    segment(name,j(k(f'finger{f}-{a}')),j(k(f'finger{f}-{a}'),'tail'),T[name],T[tail],.094)
  segment('thigh_'+s,j(k('upperleg01')),j(k('lowerleg01')),t('thigh'),t('calf'))
  segment('calf_'+s,j(k('lowerleg01')),j(k('foot')),t('calf'),t('foot'))
  transforms['foot_'+s]=(np.eye(3)*.1,t('foot')-j(k('foot'))*.1)
  transforms['ball_'+s]=transforms['foot_'+s]
 def warp(p,weights):
  trunkv=trunk(p);out=np.zeros_like(trunkv)
  for i,name in enumerate(names):
   w=weights[:,i]
   if not np.any(w):continue
   if name in transforms:
    M,t=transforms[name];xyz=p@M.T+t
   else: xyz=trunkv
   out+=xyz*w[:,None]
  return out
 return warp

def proxy_full(folder,v,M):
 folder=P/folder;mhclo=next(folder.glob('*.mhclo')); obj=None;material=None;mapping=[];scales={};active=False;deleting=False;deleted=set()
 for ln in mhclo.read_text(errors='ignore').splitlines():
  row=ln.split()
  if not row or row[0].startswith('#'):continue
  if row[0]=='obj_file':obj=folder/row[1]
  elif row[0]=='material':material=folder/row[1]
  elif row[0] in ('x_scale','y_scale','z_scale'):scales['xyz'.index(row[0][0])]=(int(row[1]),int(row[2]),float(row[3]))
  elif row[0]=='vertexboneweights_file':continue
  elif row[0]=='verts':active=True
  elif row[0]=='delete_verts':active=False;deleting=True
  elif deleting:
   i=0
   while i<len(row):
    if not row[i].isdigit():break
    a=int(row[i])
    if i+2<len(row) and row[i+1]=='-' and row[i+2].isdigit():deleted.update(range(a,int(row[i+2])+1));i+=3
    else:deleted.add(a);i+=1
  elif active:
   if len(row)==1:mapping.append((np.array([int(row[0])]),np.array([1.0]),np.zeros(3)))
   elif len(row)>=9:mapping.append((np.array(row[:3],int),np.array(row[3:6],float),np.array(row[6:9],float)))
   else:active=False
 if not obj or not obj.exists():obj=next(folder.glob('*.obj'))
 pv,uv,faces=read_obj(obj);assert len(mapping)==len(pv),(folder,len(mapping),len(pv))
 fac=np.ones(3)
 for axis,(a,b,den) in scales.items():
  if abs(den)>1e-7:fac[axis]=abs(v[a,axis]-v[b,axis])/abs(den)
 wm=np.zeros((len(pv),M.shape[1]),np.float32)
 for i,(ix,w,off) in enumerate(mapping):
  pv[i]=(v[ix]*w[:,None]).sum(0)+off*fac
  wm[i]=np.maximum(0,(M[ix]*w[:,None]).sum(0));s=wm[i].sum();wm[i]=wm[i]/s if s>1e-6 else M[ix[0]]
 tex={}
 if material and material.exists():
  for l in material.read_text(errors='ignore').splitlines():
   a=l.split()
   if len(a)>1 and a[0].lower() in ('diffusetexture','normalmaptexture','aomaptexture'):
    p=folder/a[1]
    if p.exists():tex[a[0].lower()]=p
 if 'diffusetexture' not in tex:
  f=next((x for x in folder.glob('*.png') if 'normal' not in x.name.lower() and 'ao' not in x.name.lower()),None)
  if f:tex['diffusetexture']=f
 return pv,uv,faces,wm,deleted,tex

def glb(path,meshes,names):
 D={'asset':{'version':'2.0','generator':'ROC generic native rig transfer'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'textures':[],'images':[],'samplers':[{}],'buffers':[{}],'bufferViews':[],'accessors':[]}
 data=bytearray();stats={}
 def buf(a,typ,target):
  while len(data)%4:data.append(0)
  bi=len(D['bufferViews']);b=a.tobytes();D['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':len(b),'target':target});data.extend(b)
  comp={np.dtype('float32'):5126,np.dtype('uint16'):5123,np.dtype('uint32'):5125}[a.dtype]
  A={'bufferView':bi,'componentType':comp,'type':typ,'count':len(a)}
  if typ=='VEC3':A.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  i=len(D['accessors']);D['accessors'].append(A);return i
 def tex(n):
  i=next((i for i,x in enumerate(D['images']) if x['uri']==n),None)
  if i is None:i=len(D['images']);D['images'].append({'uri':n});D['textures'].append({'source':i,'sampler':0})
  return {'index':i}
 for name,v,uv,f,weights,mat in meshes:
  normals=vertex_norm(v,f);pairs={};pos=[];nor=[];st=[];js=[];ws=[];ind=[]
  for g,tri in f:
   for a,b in tri:
    k=(a,b)
    if k not in pairs:
     pairs[k]=len(pos);pos.append(v[a]);nor.append(normals[a]);st.append([uv[b,0],1-uv[b,1]])
     ids=np.argsort(weights[a])[-4:][::-1];w=weights[a,ids];w=w/max(1e-8,w.sum());js.append(ids);ws.append(w)
    ind.append(pairs[k])
  pos=np.asarray(pos,np.float32);nor=np.asarray(nor,np.float32);st=np.asarray(st,np.float32);js=np.asarray(js,np.uint16);ws=np.asarray(ws,np.float32);ind=np.asarray(ind,np.uint32)
  assert np.isfinite(pos).all() and np.allclose(ws.sum(1),1,atol=1e-4)
  pbr={'baseColorFactor':mat.get('tint',[1,1,1])+[1],'roughnessFactor':mat.get('rough',.72),'metallicFactor':0}
  if mat.get('tex'):pbr['baseColorTexture']=tex(mat['tex'])
  ma={'name':name,'pbrMetallicRoughness':pbr,'doubleSided':mat.get('mask',False)}
  if mat.get('mask'):ma.update(alphaMode='MASK',alphaCutoff=.23)
  if mat.get('normal'):ma['normalTexture']={**tex(mat['normal']),'scale':mat.get('normalScale',.8)}
  if mat.get('ao'):ma['occlusionTexture']={**tex(mat['ao']),'strength':.7}
  mi=len(D['materials']);D['materials'].append(ma)
  a={'POSITION':buf(pos,'VEC3',34962),'NORMAL':buf(nor,'VEC3',34962),'TEXCOORD_0':buf(st,'VEC2',34962),'JOINTS_0':buf(js,'VEC4',34962),'WEIGHTS_0':buf(ws,'VEC4',34962)}
  i=len(D['meshes']);D['meshes'].append({'name':name,'primitives':[{'attributes':a,'indices':buf(ind,'SCALAR',34963),'material':mi}]});D['nodes'].append({'name':name,'mesh':i});D['scenes'][0]['nodes'].append(i)
  stats[name]={'vertices':len(pos),'triangles':len(ind)//3,'bounds':[pos.min(0).tolist(),pos.max(0).tolist()],'normalizedWeights':True}
 D['buffers'][0]['byteLength']=len(data);j=json.dumps(D,separators=(',',':')).encode();j+=b' '*((-len(j))%4);data+=b'\0'*((-len(data))%4)
 path.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(data))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data)
 return stats
def read_glb(p):
 b=p.read_bytes();n=struct.unpack('<I',b[12:16])[0];d=json.loads(b[20:20+n]);off=20+n;bl=struct.unpack('<I',b[off:off+4])[0];return d,bytearray(b[off+8:off+8+bl])

def write_glb(p,d,b):
 d['buffers'][0]['byteLength']=len(b);j=json.dumps(d,separators=(',',':')).encode();j+=b' '*((-len(j))%4);b+=b'\0'*((-len(b))%4)
 p.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b)

def texture(src,name,size=512,alpha=False,neutral=False):
    ext='.png' if alpha else '.jpg'
    dst=O/(name+ext)
    im=Image.open(src).convert('RGBA' if alpha else 'RGB')
    im.thumbnail((size,size),Image.Resampling.LANCZOS)
    if name=='female_casualsuit01-diffuse':
        a=np.asarray(im,dtype=np.float32);h,w=a.shape[:2];yy,xx=np.mgrid[0:h,0:w]
        radius=np.sqrt(((xx/w-.79)/.103)**2+((yy/h-.23)/.096)**2)
        sx=np.clip((xx-.56*w).astype(int),0,w-1)
        blend=np.clip((1.16-radius)/.16,0,1)
        im=Image.fromarray(np.uint8(a*(1-blend[:,:,None])+a[yy,sx]*blend[:,:,None]))
    if neutral:
        # Neutral diffuse preserves stitching/fold luminosity without forcing source hue.
        im=im.convert('L').convert('RGB')
    if alpha:im.save(dst,optimize=True)
    else:im.save(dst,quality=87,optimize=True)
    return dst.name

def embed_rig(p,female,names):
    d,b=read_glb(p)
    src,raw=read_glb(ROOT/'assets/characters'/('Superhero_Female.glb' if female else 'Superhero_Male.glb'))
    skin=src['skins'][0];J=skin['joints'];N=[src['nodes'][i]['name'] for i in J];assert N==names
    a=src['accessors'][skin['inverseBindMatrices']];v=src['bufferViews'][a['bufferView']]
    begin=v.get('byteOffset',0)+a.get('byteOffset',0);matrix=raw[begin:begin+a['count']*64]
    while len(b)%4:b.append(0)
    view=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(b),'byteLength':len(matrix)});b.extend(matrix)
    ai=len(d['accessors']);d['accessors'].append({'bufferView':view,'componentType':5126,'count':len(N),'type':'MAT4'})
    start=len(d['nodes']);remap={j:start+i for i,j in enumerate(J)}
    for j in J:
        q=src['nodes'][j];node={k:q[k] for k in ['name','matrix','translation','rotation','scale'] if k in q}
        kids=[remap[k] for k in q.get('children',[]) if k in remap]
        if kids:node['children']=kids
        d['nodes'].append(node)
    d['skins']=[{'name':'ROC Game Skeleton','inverseBindMatrices':ai,'joints':[remap[j] for j in J],'skeleton':remap[J[0]]}]
    for n in d['nodes'][:start]:
        if 'mesh' in n:n['skin']=0
    d['scenes'][0]['nodes'].append(remap[J[0]])
    write_glb(p,d,b)

def eye_texture():
    # Original generic iris/sclera atlas (not a photograph).
    size=256; yy,xx=np.indices((size,size));x=(xx/size-.707)/.275;y=(1-yy/size-.700)/.275;r=np.hypot(x,y)
    iris=r<.39;pupil=r<.18;rgb=np.ones((size,size,3),np.float32)*[.93,.91,.87]
    radial=.82+.18*np.sin(np.arctan2(y,x)*40+r*18)
    rgb[iris]=np.array([.38,.29,.21])*radial[iris,None]
    rgb[pupil]=[.038,.026,.021]
    Image.fromarray(np.uint8(rgb*255)).save(O/'eyes.jpg',quality=94)
    return 'eyes.jpg'

def build(label,female,garment,hair):
    names,T=game_rig(female);M=mapped_weights(names)
    family='female' if female else 'male'
    delta=sum((target_delta(f'macrodetails/{k}-{family}-young') for k in ['african','asian','caucasian']),np.zeros_like(V))/3
    v=V+delta;warp=make_warp(v,names,T,female);meshes=[];deleted=set()
    for garment_name in (garment,'shoes05' if female else 'shoes03'):
        pv,pu,pf,pw,dele,tx=proxy_full('clothes/'+garment_name,v,M);deleted|=dele
        isshoe=garment_name.startswith('shoes')
        if garment_name=='shoes05':
            cutoff=source_joint(v,'foot.L')[1]+.52
            pf=[(g,t) for g,t in pf if all(pv[a,1]<=cutoff for a,b in t)]
        mat={'rough':.83}
        if 'diffusetexture' in tx:mat['tex']=texture(tx['diffusetexture'],garment_name+'-diffuse',512,neutral=True)
        if 'normalmaptexture' in tx:mat['normal']=texture(tx['normalmaptexture'],garment_name+'-normal',512)
        if 'aomaptexture' in tx:mat['ao']=texture(tx['aomaptexture'],garment_name+'-ao',512)
        if garment_name=='female_casualsuit01':
            # A relaxed cloth panel bridges anatomical hollows rather than
            # suggesting the material is glued to the body.
            low=source_joint(v,'spine02')[1]-.25;high=source_joint(v,'neck01')[1]-.48
            xx,yy,zz=pv.T;cx=np.abs(xx);front=(yy>low)&(yy<high)&(cx<1.42)&(zz>.65)
            if front.sum()>12:
                peak=np.percentile(zz[front],86);t=np.clip((yy-low)/max(.1,high-low),0,1)
                fade=np.maximum(0,np.sin(np.pi*t))**.65*np.clip((1.42-cx)/.38,0,1)
                desired=peak-.31*(cx/1.42)**2-.32*(1-t)
                pv[:,2]+=np.maximum(0,desired-zz)*fade*front*.88
        posed=warp(pv,pw)
        if garment_name=='female_casualsuit01':
            x,y,z=posed.T;center=T['spine_03'][1]-.025;sx=np.abs(x)
            front=(z>.045)&(sx<.15)&(y>center-.145)&(y<center+.11)
            if front.sum()>12:
                peak=np.percentile(z[front],88);fy=np.clip((y-(center-.145))/.255,0,1)
                area=np.maximum(0,np.sin(np.pi*fy))**.45*np.clip((.15-sx)/.035,0,1)
                desired=peak*(.92+.08*np.exp(-((y-center)/.10)**2))*np.sqrt(np.maximum(0,1-(sx/.177)**2))
                blend=np.clip(area*front*.98,0,1);posed[:,2]=z*(1-blend)+desired*blend
                panel=np.zeros_like(pw);t=np.clip((y-(center-.14))/.22,0,1)
                panel[:,names.index('spine_02')]=1-t;panel[:,names.index('spine_03')]=t
                pw=pw*(1-blend[:,None])+panel*blend[:,None];pw/=np.maximum(1e-8,pw.sum(1,keepdims=True))
            mat['normalScale']=.18
        if isshoe:meshes.append(('shoe',posed,pu,pf,pw,mat))
        else:
            # Split connected garment islands by their leg contribution rather than chopping at the waist.
            parent=list(range(len(pv)))
            def find(i):
                while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
                return i
            for g,t in pf:
                for a,b in t[1:]:parent[find(a)]=find(t[0][0])
            lower=pw[:,[i for i,n in enumerate(names) if n.startswith(('thigh','calf','foot','ball'))]].sum(1)
            components=defaultdict(list)
            for i in range(len(pv)):components[find(i)].append(i)
            roles={k:('jeans' if lower[ids].mean()>.4 else 'hoodie') for k,ids in components.items()}
            for role in ('hoodie','jeans'):
                faces=[(g,t) for g,t in pf if roles[find(t[0][0])]==role]
                if faces:meshes.append((role,posed,pu,faces,pw,mat))
    body=[(g,t) for g,t in F if g=='body' and sum(a in deleted for a,b in t)<2]
    skin=texture(P/f'skins/young_caucasian_{family}/young_lightskinned_{family}_diffuse.png',family+'-skin',1024)
    meshes.append(('skin',warp(v,M),UV,body,M,{'tex':skin,'rough':.60}))
    for name,folder in [('eyes','eyes/high-poly'),('hair','hair/'+hair),('brows','eyebrows/eyebrow001')]+([] if female else [('beard','clothes/wdg_scruffy_beard')]):
        pv,pu,pf,pw,dele,tx=proxy_full(folder,v,M)
        if name=='eyes':
            pu=np.zeros((len(pv),2),np.float32)
            for side in [-1,1]:
                sel=pv[:,0]*side>0;lo=pv[sel].min(0);hi=pv[sel].max(0);c=(lo+hi)*.5;r=(hi-lo)*.5
                pu[sel,0]=.707+np.clip((pv[sel,0]-c[0])/max(r[0],.001),-1,1)*.275
                pu[sel,1]=.700+np.clip((pv[sel,1]-c[1])/max(r[1],.001),-1,1)*.275
            pf=[(g,[(a,a) for a,b in t]) for g,t in pf];tex=eye_texture()
        else:
            tex=texture(tx['diffusetexture'],folder.replace('/','-'),512,alpha=True)
            if name=='beard':
                # Shorter generic trim, preserving head-compatible topology.
                low=np.percentile(pv[:,1],45);pv[:,1]+=np.maximum(0,low-pv[:,1])*.66
                # Avoid double-multiplying the dark original color by the runtime hair tint.
                img=Image.open(O/tex).convert('RGBA');a=np.asarray(img).copy();lum=a[:,:,:3].astype(float)@np.array([.2126,.7152,.0722])
                a[:,:,:3]=np.uint8(np.clip(145+lum*.5,0,255))[:,:,None]
                a[:,:,3]=np.uint8(a[:,:,3]*.8);Image.fromarray(a).save(O/tex,optimize=True)
        meshes.append((name,warp(pv,pw),pu,pf,pw,{'tex':tex,'rough':.35 if name=='eyes' else .75,'mask':name!='eyes'}))
    path=O/(label+'.glb');stats=glb(path,meshes,names);embed_rig(path,female,names)
    return {'template':label,'bones':len(names),'meshes':stats,'triangles':sum(x['triangles'] for x in stats.values()),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'hiddenSkinVertices':len(deleted)}

if __name__=='__main__':
    result={}
    for args in [('native-male',False,'male_casualsuit05','short01'),('native-female',True,'female_casualsuit01','long01')]:
        result[args[0]]=build(*args);print(args[0],result[args[0]]['triangles'],flush=True)
    (O/'manifest.json').write_text(json.dumps(result,indent=2))
