"""Pack authentic CC0 normal channels into the original shared photograph atlas.

Run with the original grayscale atlas and eight downloaded *normal GL* JPGs,
named <asset>_nor_gl_1k.jpg. All input hashes are pinned by relief-sources.json.
No live provider request is made by the game or release workflow.
"""
import argparse, hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image
N=256; PAD=4; INNER=N-2*PAD
def sha(data):return hashlib.sha256(data).hexdigest()
def build(original,normals,metadata,out):
    meta=json.loads(metadata.read_text())
    assert sha(original.read_bytes())==meta['source_atlas_sha256']
    old=np.asarray(Image.open(original).convert('L'));assert old.shape==(2*N,4*N)
    atlas=np.empty((2*N,4*N,3),np.uint8);atlas[:,:,0]=old
    for i,s in enumerate(meta['normal_sources']):
        raw=(normals/(s['asset']+'_nor_gl_1k.jpg')).read_bytes()
        assert sha(raw)==s['normal_sha256'],s['asset']
        im=Image.open(normals/(s['asset']+'_nor_gl_1k.jpg')).convert('RGB')
        # Original vinyl luminance was rotated to horizontal cladding;
        # rotate both its source tangent texture and tangent normal vector.
        if s['role']=='vinyl':im=im.rotate(90)
        n=np.asarray(im.resize((INNER,INNER),Image.Resampling.LANCZOS),dtype=np.float32)/127.5-1
        if s['role']=='vinyl':n=n[:,:,[1,0,2]];n[:,:,0]*=-1
        xy=n[:,:,:2];length=np.linalg.norm(xy,axis=2,keepdims=True)
        xy*=np.minimum(1,.94/np.maximum(length,1e-6))
        xy=np.clip(np.round((xy*127.5+127.5)/2)*2,0,255).astype(np.uint8)
        x=(i%4)*N;y=(i//4)*N
        atlas[y:y+N,x:x+N,1:]=np.pad(xy,[(PAD,PAD),(PAD,PAD),(0,0)],mode='wrap')
    Image.fromarray(atlas).save(out,'WEBP',lossless=True,method=6)
    verify=np.asarray(Image.open(out).convert('RGB'))
    assert np.array_equal(verify[:,:,0],old),'old actual photographic luminance is preserved byte-exact'
    print('packed atlas',out.stat().st_size,sha(out.read_bytes()))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['original','normals','metadata','out']:p.add_argument('--'+name,required=True,type=Path)
    a=p.parse_args();build(a.original,a.normals,a.metadata,a.out)
