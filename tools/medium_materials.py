"""Make a tiny shared greyscale detail atlas from verified CC0 photographs.
Retains actual board, mortar, stone, concrete and aggregate appearance without
reusing someone else's facade or claiming these are individual Rochester homes.
"""
from pathlib import Path
from argparse import ArgumentParser
import hashlib,json
import numpy as np
from PIL import Image
N=256;PAD=4;INNER=N-PAD*2
ASSETS=[('clapboard','brown_planks_07','brown_planks_07.jpg'),('vinyl','white_planks_clean','white_planks_clean.jpg'),
        ('weathered','weathered_plank_siding','weathered_plank_siding.jpg'),('brick','red_brick','brick-color.jpg'),
        ('stone','concrete_brick_wall_001','stone-color.jpg'),('concrete','concrete_wall_009','concrete-color.jpg'),
        ('metal','factory_wall','factory_wall.jpg'),('aggregate','asphalt_02','road-color.jpg')]
def build(photos,materials,out):
    atlas=np.zeros((2*N,4*N),np.uint8);sources=[]
    for i,(role,asset,name) in enumerate(ASSETS):
        p=photos/name
        if not p.exists():p=materials/name
        if not p.exists():raise FileNotFoundError(p)
        raw=p.read_bytes()
        im=Image.open(p).convert('L')
        # White plank photo has vertical board seams. Rotate to match horizontal siding.
        if role=='vinyl':im=im.rotate(90)
        a=np.array(im.resize((INNER,INNER),Image.Resampling.LANCZOS),dtype=np.float32)
        # Remove average cast/shading, retain actual spatial photographic features.
        qlo,qhi=np.quantile(a,[.035,.965]);a=np.clip((a-qlo)/max(1,qhi-qlo),0,1)
        a=(a*.76+.12)*255
        padded=np.pad(a.astype(np.uint8),PAD,mode='wrap')
        x=(i%4)*N;y=(i//4)*N;atlas[y:y+N,x:x+N]=padded
        sources.append({'role':role,'asset':asset,'source':'https://polyhaven.com/a/'+asset,'license':'CC0 1.0','sha256':hashlib.sha256(raw).hexdigest(),'url':json.loads((photos/(asset+'.json')).read_text())['url'] if (photos/(asset+'.json')).is_file() else 'existing verified ROC Bottom map material'})
    out.mkdir(parents=True,exist_ok=True)
    dest=out/'building-detail.webp';Image.fromarray(atlas,'L').save(dest,'WEBP',quality=88,method=6)
    (out/'material-sources.json').write_text(json.dumps({'schema':'roc-medium-detail/1','description':'Photo-derived, normalized grayscale surface grain; no individual building facade photos','resolution':[4*N,2*N],'tile':N,'padding':PAD,'sources':sources,'atlas_sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'bytes':dest.stat().st_size,'license':'CC0 1.0','license_url':'https://creativecommons.org/publicdomain/zero/1.0/'},indent=2))
    print('Atlas bytes',dest.stat().st_size)
if __name__=='__main__':
    p=ArgumentParser(description=__doc__)
    for k in ['photos','materials','out']:p.add_argument('--'+k,required=True,type=Path)
    a=p.parse_args();build(a.photos,a.materials,a.out)
