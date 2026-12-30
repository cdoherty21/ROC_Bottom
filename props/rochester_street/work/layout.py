"""Distances are metres along the roadway spline. Positive offset is left."""
import math
from dataclasses import dataclass

@dataclass(frozen=True)
class Profile:
    length:int=90
    chunk:int=30
    lanes:int=2                  # per direction
    transit:bool=True
    bike:float=1.65
    parking:bool=True
    walk:float=4.15             # curb, band, pedestrian zone
    band:float=1.
    curb:str='concrete'
    seed:int=14604
    salt:float=.23
    wet:float=.28
    historic:bool=False
    bridge:bool=False
    def __post_init__(self):
        if self.chunk not in (15,30) or self.length%self.chunk or self.length<15:
            raise ValueError('Use whole 15 or 30 m modules')
        if self.lanes<1 or self.curb not in ('concrete','medina','granite'):
            raise ValueError('Invalid lane count or curb')
        if not .9<=self.band<=1.2 or not 2.4<=self.walk<=4.5 or self.walk-self.band-.15<1.8:
            raise ValueError('Keep at least 1.8 m beyond the curb and band')
        if self.bike and not 1.5<=self.bike<=1.8:
            raise ValueError('Bike width must be zero or 1.5 to 1.8')
        if not .15<=self.salt<=.35 and self.salt!=0:
            raise ValueError('Salt must be off or 0.15 to 0.35')
    @property
    def lane(self): return 3.35 if self.transit else 3.05
    @property
    def half(self): return self.lane*self.lanes+self.bike+2.4*self.parking
    def curb_at(self,s):
        t=min(max((min(s,self.length-s)-5)/5,0.),1.)
        return self.half-2.4*self.parking*(1-t*t*(3-2*t))
    def height(self,s,d):
        # Drop the outer 1.8 m across the pedestrian crossing. Side flares
        # interpolate back to the full 150 mm reveal.
        dx=max(0,abs(min(s,self.length-s)-1.5)-1.2)
        return min(.15,(max(0,d)+dx)/12)

class Route:
    """Sample a cubic Bezier by approximate arc length. Reject tight folds."""
    def __init__(self,p,control=None):
        self.p=p
        L=p.length
        self.ctrl=control or [(0,0),(L/3,0),(2*L/3,0),(L,0)]
        def curve(t):
            return tuple(sum(w*v for w,v in zip(((1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3),axis))
                         for axis in zip(*self.ctrl))
        self.pts=[curve(i/1200) for i in range(1201)]
        self.dist=[0.]
        for a,b in zip(self.pts,self.pts[1:]):
            self.dist.append(self.dist[-1]+math.dist(a,b))
        if abs(self.dist[-1]-L)>.03:
            raise ValueError('Spline arc length must match module run within 3 cm')
        for a,b,c in zip(self.pts,self.pts[1:],self.pts[2:]):
            v=math.dist(a,b)
            if v<1e-6 or math.dist(c,(2*b[0]-a[0],2*b[1]-a[1]))>v*v/(p.half+p.walk+3):
                raise ValueError('Degenerate or too tight for cross section')
    def frame(self,s,d=0):
        from bisect import bisect_right
        i=max(0,min(1199,bisect_right(self.dist,s)-1))
        a,b=self.pts[i:i+2]
        u=(s-self.dist[i])/(self.dist[i+1]-self.dist[i])
        theta=math.atan2(b[1]-a[1],b[0]-a[0])
        return (a[0]+u*(b[0]-a[0])-d*math.sin(theta),
                a[1]+u*(b[1]-a[1])+d*math.cos(theta),theta)

# Longitudinal footprint, transverse footprint. Origin sits on the support.
SIZE={'lamp':(.72,.48),'hydrant':(.62,.52),'bench':(1.8,.66),'bins':(1.35,.69),
      'rack':(.8,.19),'tree':(1.2,1.2),'planter':(.9,.9),'bollard':(.25,.25),
      'mast':(.6,.56),'ped':(.45,.39),'push':(.22,.22),'cabinet':(.6,.52),
      'parking':(.34,.15),'pay':(.42,.42),'bus':(.4,.19),'shelter':(3.6,1.5),
      'papers':(1.4,.45),'woodpole':(.38,.36),'street':(.96,.19)}
def sockets(p):
    rows=[]
    for side in (1,-1):
        occupied=[]
        def put(key,x,d=None):
            w,b=SIZE[key]
            d=d if d is not None else max(.15+b/2,.15+p.band/2)
            if d+b/2>p.walk-1.8+1e-6 or d-b/2<.15-1e-6:return False
            if x-w/2<2.7 or x+w/2>p.length-2.7:return False
            if any(abs(x-a)<(w+c)/2+.17 for a,c in occupied):return False
            occupied.append((x,w))
            rows.append(dict(kind=key,s=x,side=side,offset=d,width=w,depth=b))
            return True
        for end,direction in [(0,1),(p.length,-1)]:
            put('hydrant',end+4.25*direction,.5)
            put('push',end+2.99*direction)
            put('ped',end+3.51*direction)
            put('mast',end+5.11*direction)
        x=8.3 if side==1 else 20.8
        while x<=p.length-5.8:
            put('lamp',x)
            x+=25
        for key,x in [('street',6.76),('cabinet',10.7),('parking',11.8),('bus',26.7),
                      ('shelter',29.2),('bench',14),('bins',16.1),('rack',18.25),
                      ('planter',23.1),('papers',36.1),('bollard',5.82),('bollard',p.length-5.82)]:
            if key in ('bus','shelter','papers') and side<0:continue
            if key=='parking' and not p.parking:continue
            if key=='shelter' and p.walk<3.48:continue
            put(key,x,1. if key=='shelter' else None)
        if p.parking:
            for x in range(12,p.length-6,30):put('pay',x+.55)
        for x in range(21,p.length-7,17):
            put('tree',x,.75)
        if not p.transit:
            for x in range(24,p.length-6,25):put('woodpole',x)
        for x in range(39,p.length-7,24):
            for k,a in [('bench',0),('bins',2),('rack',4),('planter',9)]:put(k,x+a)
    return rows
