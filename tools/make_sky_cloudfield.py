"""Original tileable cloud-density and slope atlas (no source photos).
RGB = fractal density, horizontal and vertical slopes; linear data, not color.
Rebuild with Python, NumPy and Pillow. Periodic gradients make wrap seamless.
"""
import numpy as np
from PIL import Image
from pathlib import Path
N=512
rng=np.random.default_rng(121880)
Y,X=np.mgrid[0:N,0:N].astype(np.float32)* (1/N)
def field(cells,x=X,y=Y):
    ang=rng.random((cells,cells))*2*np.pi
    grad=np.stack((np.cos(ang),np.sin(ang)),axis=-1)
    u=x*cells;v=y*cells;i=np.floor(u).astype(int);j=np.floor(v).astype(int)
    a=u-i;b=v-j
    s=a**3*(a*(a*6-15)+10);t=b**3*(b*(b*6-15)+10)
    def dot(ox,oy):
        g=grad[(j+oy)%cells,(i+ox)%cells]
        return g[...,0]*(a-ox)+g[...,1]*(b-oy)
    return ((1-s)*dot(0,0)+s*dot(1,0))*(1-t)+((1-s)*dot(0,1)+s*dot(1,1))*t
# Domain-warped 6-octave fBm, broad bodies with smaller turbulent edges.
wx=X+.016*field(7);wy=Y+.016*field(7)
d=sum(w*field(c,wx,wy) for c,w in [(12,.47),(24,.26),(48,.15),(96,.075),(144,.032),(224,.013)])
# Normalize density to a weather-independent range and encode smooth slopes.
d=np.clip(.5+d*1.43,0,1)
dx=(np.roll(d,-1,axis=1)-np.roll(d,1,axis=1))*N/2/16
dy=(np.roll(d,-1,axis=0)-np.roll(d,1,axis=0))*N/2/16
rgb=np.stack((d,.5+np.clip(dx,-2,2)*.25,.5+np.clip(dy,-2,2)*.25),axis=-1)
path=Path(__file__).resolve().parents[1]/'vendor/sky-cloudfield.png'
Image.fromarray(np.round(np.clip(rgb,0,1)*255).astype(np.uint8),'RGB').save(path,optimize=True)
print(path, path.stat().st_size, 'density percentiles',np.percentile(d,[1,10,50,90,99]))
