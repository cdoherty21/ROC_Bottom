import argparse, sys, json, struct, math, hashlib
from pathlib import Path
import bpy
from mathutils import Matrix, Vector, Quaternion
sys.path.insert(0,str(Path(__file__).resolve().parent))
import retarget_blender as R
parser=argparse.ArgumentParser(description='Export in-place browser animation tracks in the exact target GLB joint coordinates.')
parser.add_argument('--target',type=Path,required=True)
parser.add_argument('--input',type=Path,required=True,help='Private directory with source FBX files')
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--clip',action='append',required=True,help='filename.fbx=runtime_clip_name (repeatable)')
parser.add_argument('--source-profile',choices=['auto','canonical','mixamo'],default='auto')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
target_path=args.target
clip_specs=[tuple(x.split('=',1)) for x in args.clip]
if any(len(c)!=2 or Path(c[0]).name!=c[0] or not c[1] for c in clip_specs) or len({c[1] for c in clip_specs})!=len(clip_specs): raise ValueError('Use distinct filename.fbx=runtime_clip_name entries')
raw=target_path.read_bytes(); length=struct.unpack_from('<I',raw,12)[0]
nodes=json.loads(raw[20:20+length])['nodes']
parent={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
names={n['name']:i for i,n in enumerate(nodes)}
def mat(n):
    if 'matrix' in n: return Matrix([n['matrix'][i::4] for i in range(4)])
    p=n.get('translation',[0,0,0]); x,y,z,w=n.get('rotation',[0,0,0,1]); s=n.get('scale',[1,1,1])
    return Matrix.LocRotScale(Vector(p),Quaternion((w,x,y,z)),Vector(s))
def gw(i): return gw(parent[i]) @ mat(nodes[i]) if i in parent else mat(nodes[i])
C=Matrix(((1.,0.,0.),(0.,0.,1.),(0.,-1.,0.))).to_4x4()
Cinv=C.inverted()
clips=[]
for f,clipname in clip_specs:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    target=R.load_armature(target_path)
    source=R.load_armature(args.input/f)
    mapping,table,_=R.source_mapping(source,target,R.mapping('quaternius'),args.source_profile,'quaternius')
    diag=R.retarget(source,target,table,True,clipname,mapping)
    bones=sorted(target.pose.bones,key=lambda b:len(b.parent_recursive))
    rest={b.name:gw(names[b.name]) for b in bones}
    br={b.name:C @ target.matrix_world @ b.bone.matrix_local for b in bones}
    errs=[(br[b.name].translation-rest[b.name].translation).length for b in bones]
    if max(errs)>=0.001: raise ValueError(f'Native rest pose mismatch: {f}, {max(errs)} m')
    tracks={b.name:[] for b in bones if b.name!='root'}
    pelvic=[]; times=[]; maxerr=0; foots=[]
    prev={}
    for frame in range(1,diag['frames']+1):
        bpy.context.scene.frame_set(frame)
        worlds={}; times.append(round((frame-1)/diag['fps'],6))
        for b in bones:
            i=names[b.name]; n=nodes[i]; base_local=mat(n)
            p=b.parent; parent_world=worlds[p.name] if p else gw(parent[i])
            pose=C @ target.matrix_world @ b.matrix
            delta=pose.to_quaternion()@br[b.name].to_quaternion().inverted()
            desired=(delta@rest[b.name].to_quaternion()).normalized()
            q=(parent_world.to_quaternion().inverted()@desired).normalized()
            if b.name=='root': q=base_local.to_quaternion()
            if b.name in prev and q.dot(prev[b.name])<0:q.negate()
            prev[b.name]=q.copy()
            pos=base_local.translation
            if b.name=='pelvis':
                pos=parent_world.inverted() @ pose.translation
                pelvic.extend(round(x,7) for x in pos)
            if b.name!='root': tracks[b.name].extend(round(x,7) for x in (q.x,q.y,q.z,q.w))
            worlds[b.name]=parent_world@Matrix.LocRotScale(pos,q,base_local.to_scale())
            maxerr=max(maxerr,(worlds[b.name].translation-pose.translation).length)
        foots.append(min(worlds[n].translation.y for n in ['ball_l','ball_r','foot_l','foot_r']))
    if maxerr>=0.003: raise ValueError(f'Native animated pose mismatch: {f}, {maxerr} m')
    # Omit constantly identical rest tracks; keep constant offsets (T-pose is not neutral animation).
    out=[]
    for b,vals in tracks.items():
        r=mat(nodes[names[b]]).to_quaternion()
        if all(abs(Quaternion((vals[i+3],*vals[i:i+3])).dot(r))>1-1e-9 for i in range(0,len(vals),4)):continue
        out.append({'name':b+'.quaternion','type':'quaternion','times':times,'values':vals})
    out.append({'name':'pelvis.position','type':'vector','times':times,'values':pelvic})
    clip={'name':clipname,'duration':times[-1],'tracks':out}
    clips.append(clip)
    print('NATIVE',f,'mapped',diag['mapped_bones'],'tracks',len(out),'rest error',max(errs),'pose error',maxerr,'foot height',min(foots),max(foots))
args.output.parent.mkdir(parents=True,exist_ok=True)
args.output.write_text(json.dumps({'schemaVersion':1,'targetSha256':hashlib.sha256(raw).hexdigest(),'clips':clips},separators=(',',':')))
