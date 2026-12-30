"""Build a tiny reusable ivy texture from ambientCG CC0 photo atlas LeafSet029.
Usage: python tools/build_facade_ivy.py LeafSet029_1K-JPG.zip OUTPUT.webp
No online requests. Source available at https://ambientcg.com/a/LeafSet029.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageEnhance
import io, random, sys, zipfile

def build(src, dest):
    rng=random.Random(40419); N=512
    with zipfile.ZipFile(src) as z:
        color=Image.open(io.BytesIO(z.read('LeafSet029_1K-JPG_Color.jpg'))).convert('RGB')
        mask=Image.open(io.BytesIO(z.read('LeafSet029_1K-JPG_Opacity.jpg'))).convert('L')
    color.putalpha(mask.point(lambda x:max(0,min(255,(x-18)*255//210))))
    w,h=color.size; leaves=[]
    for row in range(3):
        for col in range(3):
            a=color.crop((col*w//3,row*h//3,(col+1)*w//3,(row+1)*h//3)); bbox=a.getchannel('A').getbbox()
            if bbox:leaves.append(a.crop(bbox))
    out=Image.new('RGBA',(N,N),(0,0,0,0));d=ImageDraw.Draw(out)
    # Thin stems behind the photographic foliage, naturally overlapping.
    for i in range(12):
        x=rng.randrange(N);points=[(x,0)]
        for y in range(20,N+20,20):x+=rng.uniform(-11,11);points.append((x,y))
        for dx in [-N,0,N]:d.line([(x+dx,y) for x,y in points],fill=(77,77,47,190),width=2)
    for i in range(145):
        leaf=rng.choice(leaves[:7] if rng.random()<.86 else leaves).copy();a=leaf.getchannel('A')
        rgb=ImageEnhance.Brightness(leaf.convert('RGB')).enhance(rng.uniform(.55,.93));rgb=ImageEnhance.Color(rgb).enhance(rng.uniform(.63,.86));rgb.putalpha(a)
        target=rng.randrange(34,68);rgb.thumbnail((target,target),Image.Resampling.LANCZOS);rgb=rgb.rotate(rng.randrange(360),Image.Resampling.BICUBIC,expand=True)
        x,y=rng.randrange(N)-rgb.width//2,rng.randrange(N)-rgb.height//2
        for dx in [-N,0,N]:
            for dy in [-N,0,N]:out.alpha_composite(rgb,(x+dx,y+dy))
    out.save(dest,'WEBP',quality=90,method=6,exact=True)

if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
