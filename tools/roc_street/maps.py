"""Generate tileable physical channels. Run with system Python, numpy and Pillow (scipy optional)."""
import sys
from pathlib import Path
import numpy as np
try:
    from scipy.ndimage import zoom
except ImportError:  # ROC Studio's own Python has NumPy and Pillow but not SciPy: same bilinear periodic zoom.
    def zoom(a, factor, order=1, mode='grid-wrap', grid_mode=True):
        n = a.shape[0]; m = int(round(n * factor))
        c = (np.arange(m, dtype=np.float64) + .5) / factor - .5
        i0 = np.floor(c).astype(int); t = (c - i0).astype(np.float32); i0 %= n; i1 = (i0 + 1) % n
        rows = a[i0] * (1 - t)[:, None] + a[i1] * t[:, None]
        return (rows[:, i0] * (1 - t)[None, :] + rows[:, i1] * t[None, :]).astype(a.dtype)
from PIL import Image

OUT=Path(sys.argv[1] if len(sys.argv)>1 else 'maps')
OUT.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(14604)
def color(h):
    return np.array(list(bytes.fromhex(h)),dtype=np.float32)/255
def field(n):
    return zoom(rng.standard_normal((n,n),dtype=np.float32),S/n,order=1,mode='grid-wrap',grid_mode=True)
def clamp(a):
    return np.clip(a,0,1)
def save(name,c,h,r,m,ao):
    def put(key,v):
        Image.fromarray((clamp(v)*255+.5).astype(np.uint8)).save(OUT/(name+'_'+key+'.png'),compress_level=2)
    dx=(np.roll(h,1,1)-np.roll(h,-1,1))*.5
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5
    normal=np.stack((dx,dy,np.ones_like(dx)),2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    put('Normal',normal*.5+.5)
    put('Albedo',c)
    put('Roughness',r)
    put('Metalness',m)
    put('AO',ao)
    put('ORM',np.stack((ao,r,m),2))
    print(name,S,flush=True)
def tile(name,n):
    global S
    S=n
    y,x=np.indices((S,S),dtype=np.float32)
    dust=field(9)*.55+field(33)*.3+field(124)*.2
    fleck=field(S)
    pore=field(S//2)
    m=np.zeros_like(x)
    if name=='Hardware':
        c=np.zeros((S,S,3),np.float32)
        r=m.copy()
        for i,(hexcode,metal,rough) in enumerate([
            ('1A1C1E',.75,.42),('9AA0A6',.85,.45),('E5B518',.2,.42),
            ('343230',.7,.65),('594337',.8,.45)]):
            sl=slice(i*S//5,(i+1)*S//5)
            c[sl]=color(hexcode)
            r[sl]=rough
            m[sl]=metal
        rust=clamp((dust+fleck*.21+pore*.3-1.03)*3.3)
        c=c*(1-rust[:,:,None])+color('843F22')*rust[:,:,None]
        c*=1+(dust*.09+fleck*.05)[:,:,None]
        r+=dust*.03+fleck*.028+rust*.28
        m*=1-rust*.69
        h=pore*.048-rust*.56
        ao=1-rust*.24
    elif name=='Asphalt':
        g=clamp((pore+fleck*.35-1.05)*1.8)
        grit=(color('B99186')+color('444C56')*clamp(fleck[:,:,None]))
        c=color('383B40')+(color('4B4E54')-color('383B40'))*clamp(.5+dust[:,:,None]*.55)
        c=c*(1-g[:,:,None]*.61)+grit*g[:,:,None]*.61+fleck[:,:,None]*.025
        h=pore*.32+fleck*.14+g*.2
        r=np.clip(.85+dust*.044+fleck*.035,.78,.92)
        ao=.95-.2*clamp(-pore-.6)
    else:
        if name=='Pavers':
            # 2.4 m square running bond, 12 x 24 units.
            u=x/S*12+np.floor(y/S*24)%2*.5
            v=y/S*24
            joint=clamp((.0029-np.minimum(abs(u-np.round(u))*.2,abs(v-np.round(v))*.1))*1100+fleck*.12)
            tone=rng.normal(1,.11,(24,12)).astype(np.float32)[v.astype(int)%24,u.astype(int)%12]
            c=color('7A4236')*tone[:,:,None]
            c=c*(1-joint[:,:,None])+color('9B9083')*joint[:,:,None]
            h=-joint*1.9+pore*.13
            ao=.96-joint*.37
        else:
            c=color('9A9B98')+np.zeros((S,S,1),np.float32)
            h=pore*.113+fleck*.067
            ao=.975-.2*clamp(-pore-1)
        c*=1+(dust*.083+fleck*.059)[:,:,None]
        r=.82+fleck*.037+dust*.04
    save(name,c,h,r,m,ao)

if __name__=='__main__':
    for name in ['Hardware','Asphalt','Concrete','Pavers']:
        tile(name,2048 if name=='Hardware' else 1024)
