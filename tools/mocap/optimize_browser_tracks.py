import argparse,json,math,gzip
from pathlib import Path
import numpy as np
parser=argparse.ArgumentParser(description='Reduce animation keys without exceeding 0.15 degrees or 0.4 mm at source samples.')
parser.add_argument('--input',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args()
src=json.loads(args.input.read_text())
p=args.output.parent
p.mkdir(parents=True,exist_ok=True)
def interp(a,b,t,q):
    if not q:return a+(b-a)*t
    dot=np.clip(np.dot(a,b),-1,1)
    if dot<0:b=-b;dot=-dot
    if dot>0.9995:
        v=a+(b-a)*t;return v/np.linalg.norm(v)
    omega=math.acos(dot)
    return (math.sin((1-t)*omega)*a+math.sin(t*omega)*b)/math.sin(omega)
def err(a,b,q):
    if q:return 2*math.acos(min(1.,abs(float(np.dot(a,b)))))*180/math.pi
    return float(np.linalg.norm(a-b))
def optimize(t):
    q=t['type']=='quaternion';dim=4 if q else 3
    a=np.array(t['values']).reshape(-1,dim); tt=np.array(t['times'])
    if len(a)!=len(tt) or len(a)<2 or not np.isfinite(a).all() or not np.isfinite(tt).all() or np.any(np.diff(tt)<=0): raise ValueError('Invalid animation samples')
    if q:
        norms=np.linalg.norm(a,axis=1)
        if np.any(norms<1e-8):raise ValueError('Invalid zero quaternion')
        a/=norms[:,None]
    tol=.15 if q else .0004
    keep={0,len(a)-1};stack=[(0,len(a)-1)]
    while stack:
        i,j=stack.pop()
        if j<=i+1:continue
        w=max((err(a[k],interp(a[i],a[j],(tt[k]-tt[i])/(tt[j]-tt[i]),q),q),k) for k in range(i+1,j))
        if w[0]>tol:
            keep.add(w[1]);stack.extend([(i,w[1]),(w[1],j)])
    keep=sorted(keep)
    worst=0.
    for i,j in zip(keep,keep[1:]):
        worst=max(worst,max(err(a[k],interp(a[i],a[j],(tt[k]-tt[i])/(tt[j]-tt[i]),q),q) for k in range(i,j+1)))
    if worst>tol+1e-7: raise ValueError('Animation simplification exceeds tolerance')
    return {**t,'times':[float(tt[k]) for k in keep],'values':[round(float(x),7) for k in keep for x in a[k]]},len(a),len(keep),worst,err(a[0],a[-1],q)
report=[]
for c in src['clips']:
    counts=[optimize(t) for t in c['tracks']]
    c['tracks']=[x[0] for x in counts]
    report.append({'clip':c['name'],'duration':c['duration'],'before':sum(x[1] for x in counts),'after':sum(x[2] for x in counts),'max_rotation_error_deg':max(x[3] for x in counts if x[0]['type']=='quaternion'),'max_translation_error_m':max(x[3] for x in counts if x[0]['type']=='vector'),'largest_endpoint_rotation_deg':max(x[4] for x in counts if x[0]['type']=='quaternion')})
out=json.dumps(src,separators=(',',':')).encode()
args.output.write_bytes(out)
args.output.with_suffix(args.output.suffix+'.gz').write_bytes(gzip.compress(out,mtime=0))
args.output.with_suffix('.report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
