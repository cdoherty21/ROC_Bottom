"""Offline road routing and map display, tied to the game's pinned snapshot."""
from collections import defaultdict
from contextlib import closing
from functools import lru_cache
import heapq
import json
import math
import threading
from pathlib import Path
import zlib

import world_store as store

CELL = 512
MAJOR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
         'motorway_link', 'trunk_link', 'primary_link', 'secondary_link'}
ROAD_TYPES = MAJOR | {'residential', 'unclassified', 'living_street', 'service', 'road', 'tertiary_link'}
CACHE_LOCK = threading.Lock()
FOOT = {'footway','path','pedestrian','sidewalk','steps'}
CLOSED = {'no','private','military','permit','restricted'}
ARRIVAL = {'Airport Road - Arrivals Level','Airport Road','Brooks Avenue'}
PUBLIC_AIRPORT = ARRIVAL | {'Airport Road - Departures Level','Airport Expressway'}


def airport_inside(p,airport):
    if not airport or not airport.get('perimeter'): return False
    x,y=p
    x0,y0,x1,y1=airport['bounds']
    if not (x0<=x<=x1 and y0<=y<=y1): return False
    inside=False
    ring=airport['perimeter']
    for a,b in zip(ring,ring[-1:]+ring[:-1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]: inside=not inside
    return inside


def open_road(tags,mode):
    kind=tags.get('highway','')
    if tags.get('access') in CLOSED: return False
    if mode=='walk':
        return (tags.get('foot') not in CLOSED and tags.get('indoor')!='yes' and tags.get('tunnel')!='building_passage'
                and not kind.startswith(('motorway','trunk')) and kind in ROAD_TYPES|FOOT)
    return kind in ROAD_TYPES and tags.get('motor_vehicle',tags.get('vehicle',tags.get('access'))) not in CLOSED



def distance(a, b):
    return math.hypot(a[0]-b[0], a[1]-b[1])


def cell(p):
    return math.floor(p[0]/CELL), math.floor(p[1]/CELL)


def project(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
    q = a[0]+t*dx, a[1]+t*dy
    return distance(p, q), t, q


def simplify_way(points,tolerance):
    if len(points)<=2: return points
    keep={0,len(points)-1}
    pending=[(0,len(points)-1)]
    while pending:
        a,b=pending.pop()
        if b-a<=1: continue
        if points[a]==points[b]:
            dist,i=max((distance(points[a],points[i]),i) for i in range(a+1,b))
        else:
            dist,i=max((project(points[i],points[a],points[b])[0],i) for i in range(a+1,b))
        if dist>tolerance:
            keep.add(i)
            pending.extend(((a,i),(i,b)))
    return [points[i] for i in sorted(keep)]


class RoadGraph:
    def __init__(self, features, covered=lambda p: True, mode="drive",airport=None):
        self.mode,self.airport=mode,airport
        self.safe=[]
        self.nodes = []
        self.edges = []
        self.adj = defaultdict(list)
        self.grid = defaultdict(list)
        self.names = defaultdict(list)
        self.overview_ways = []
        ids = {}
        def node(p):
            if p not in ids:
                ids[p] = len(self.nodes)
                self.nodes.append(p)
            return ids[p]
        for f in features:
            tags = f.get('tags', {})
            kind = tags.get('highway')
            if not open_road(tags,mode):
                continue
            direction = tags.get('oneway', 'yes' if kind=='motorway' or tags.get('junction')=='roundabout' else 'no')
            blocked=tags.get('roc_deck_unresolved')=='yes'
            forward, reverse = not blocked and (mode=='walk' or direction!='-1'), not blocked and (mode=='walk' or direction not in ('yes','1','true'))
            name = f.get('name') or tags.get('ref') or ''
            points = [tuple(round(float(v), 3) for v in p[:2]) for p in f.get('points', [])]
            # Retain each continuous map way, rather than sending thousands of short ramp segments.
            run=[]
            collect=kind in MAJOR and not kind.endswith('_link')
            def finish_run():
                if len(run)>1:
                    bb=(min(p[0] for p in run),min(p[1] for p in run),max(p[0] for p in run),max(p[1] for p in run))
                    self.overview_ways.append((bb,run[:],name,kind))
                run.clear()
            for a, b in zip(points, points[1:]):
                if a==b or not all(covered(p) and (not airport_inside(p,airport) or name in PUBLIC_AIRPORT) for p in ((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t) for t in (0,.25,.5,.75,1))):
                    if run and a!=b: finish_run()
                    continue
                if collect:
                    if not run: run.append(a)
                    run.append(b)
                u,v = node(a),node(b)
                length=distance(a,b)
                eid=len(self.edges)
                self.edges.append((u,v,length,forward,reverse,name,kind))
                self.safe.append(not blocked and open_road(tags,'drive') and not (kind in FOOT or kind.startswith(('motorway','trunk')) or kind.endswith('_link') or tags.get('bridge','no')!='no' or tags.get('tunnel','no')!='no' or tags.get('layer','0') not in ('0',0,None,'') or tags.get('indoor')=='yes'))
                if forward: self.adj[u].append((v,length,eid))
                if reverse: self.adj[v].append((u,length,eid))
                x0,y0=cell((min(a[0],b[0]),min(a[1],b[1])))
                x1,y1=cell((max(a[0],b[0]),max(a[1],b[1])))
                for x in range(x0,x1+1):
                    for y in range(y0,y1+1): self.grid[x,y].append(eid)
                if name: self.names[name].append(eid)
            if run: finish_run()

    def nearby(self, p, radius=600):
        x0,y0=cell((p[0]-radius,p[1]-radius))
        x1,y1=cell((p[0]+radius,p[1]+radius))
        seen=set()
        for x in range(x0,x1+1):
            for y in range(y0,y1+1):
                for eid in self.grid.get((x,y),()):
                    if eid not in seen:
                        seen.add(eid)
                        yield eid

    def snap(self,p):
        best=None
        for eid in self.nearby(p):
            u,v,_,forward,reverse,*_=self.edges[eid]
            if not forward and not reverse: continue
            d,t,q=project(p,self.nodes[u],self.nodes[v])
            if d<=600 and (best is None or d<best[0]): best=(d,eid,t,q)
        if best is None: raise ValueError('No playable road within 600 m of that location')
        return best

    def route(self, start, end):
        _,s,st,sp=self.snap(start)
        _,e,et,ep=self.snap(end)
        u,v,l,f,r,_,_=self.edges[s]
        a,b,m,ef,er,_,_=self.edges[e]
        starts=[]
        if f or st==1: starts.append((v,(1-st)*l))
        if r or st==0: starts.append((u,st*l))
        goals={}
        if ef or et==0: goals[a]=et*m
        if er or et==1: goals[b]=(1-et)*m
        best=float('inf')
        final=None
        if s==e and ((et>=st and f) or (et<=st and r)):
            best=abs(et-st)*l
        queue=[]
        costs={}
        prev={}
        for n,g in starts:
            if g<costs.get(n,float('inf')):
                costs[n]=g
                heapq.heappush(queue,(g+distance(self.nodes[n],ep),g,n))
        while queue:
            estimate,g,n=heapq.heappop(queue)
            if estimate>=best: break
            if costs[n]!=g: continue
            if n in goals and g+goals[n]<best:
                best=g+goals[n];final=n
            for nxt,length,eid in self.adj[n]:
                ng=g+length
                if ng<costs.get(nxt,float('inf')):
                    costs[nxt]=ng
                    prev[nxt]=(n,eid)
                    heapq.heappush(queue,(ng+distance(self.nodes[nxt],ep),ng,nxt))
        if not math.isfinite(best): raise ValueError('No connected road route in this saved world')
        points=[ep]
        if final is not None:
            n=final
            while True:
                points.append(self.nodes[n])
                if n not in prev: break
                n=prev[n][0]
        points.append(sp)
        points.reverse()
        points=[p for i,p in enumerate(points) if not i or p!=points[i-1]]
        return {'points':points,'distance_m':round(best),'destination':ep,
                'destination_name':self.edges[e][5] or 'Selected road'}

    def candidates(self,p,arrival=False):
        ids=sorted({e for name in ARRIVAL for e in self.names.get(name,())}) if arrival else self.nearby(p)
        snaps=[]
        for e in ids:
            u,v,_,forward,reverse,*_=self.edges[e]
            if not forward and not reverse: continue
            d,t,q=project(p,self.nodes[u],self.nodes[v])
            if arrival:
                x0,y0,x1,y1=self.airport['bounds']
                if not self.safe[e] or not (x0<=q[0]<=x1 and y0<=q[1]<=y1): continue
            elif d>600: continue
            snaps.append((d,e,t,q))
        snaps.sort()
        if not snaps:return []
        limit=float('inf') if arrival else snaps[0][0]+40
        out=[]
        for snap in snaps:
            if snap[0]>limit or len(out)>=(512 if arrival else 8):break
            if not any(distance(o[3],snap[3])<8 for o in out):out.append(snap)
        return out

    def nearby_safe_arrival(self,p):
        # Separate the walking route destination from a real, safe public-road
        # landing. A distant or restricted road never becomes a waypoint.
        if airport_inside(p,self.airport): return None
        best=None
        for e in self.nearby(p,20):
            if not self.safe[e]: continue
            u,v,*_=self.edges[e]
            d,_,q=project(p,self.nodes[u],self.nodes[v])
            if d>20 or airport_inside(q,self.airport) or best is not None and (d,e)>=(best[0],best[1]): continue
            best=(d,e,q,self.edges[e][5] or 'Nearby public road')
        return best

    def approach(self,start,end):
        airport=airport_inside(end,self.airport)
        starts,goals=self.candidates(start),self.candidates(end,airport)
        if not starts or not goals:raise ValueError('No playable public road or path near that location')
        targets,cost,prev,origin,queue={}, {}, {}, {}, []
        best,final,chosen_start,chosen_goal=float('inf'),None,None,None
        def add_goal(n,g,b):
            if n not in targets or g<targets[n][0]:targets[n]=(g,b)
        for b in goals:
            d,e,t,_=b
            u,v,length,f,r,*_=self.edges[e]
            if f or t==0:add_goal(u,t*length+3*d,b)
            if r or t==1:add_goal(v,(1-t)*length+3*d,b)
        def add_start(n,g,a):
            if g<cost.get(n,float('inf')):
                cost[n]=g;origin[n]=a;heapq.heappush(queue,(g+distance(self.nodes[n],end),g,n))
        for a in starts:
            d,e,t,_=a
            u,v,length,f,r,*_=self.edges[e]
            if f or t==1:add_start(v,(1-t)*length+3*d,a)
            if r or t==0:add_start(u,t*length+3*d,a)
            for b in goals:
                if e==b[1] and ((b[2]>=t and f) or (b[2]<=t and r)):
                    g=abs(b[2]-t)*length+3*(d+b[0])
                    if g<best:best,chosen_start,chosen_goal,final=g,a,b,None
        while queue:
            estimate,g,n=heapq.heappop(queue)
            if estimate>=best:break
            if cost.get(n)!=g:continue
            if n in targets and g+targets[n][0]<best:
                best,final,chosen_start,chosen_goal=g+targets[n][0],n,origin[n],targets[n][1]
            for nxt,length,_ in self.adj[n]:
                ng=g+length
                if ng<cost.get(nxt,float('inf')):
                    cost[nxt]=ng;prev[nxt]=n;origin[nxt]=origin[n];heapq.heappush(queue,(ng+distance(self.nodes[nxt],end),ng,nxt))
        if chosen_goal is None:raise ValueError('No connected public road or path to this waypoint')
        a,b=chosen_start,chosen_goal
        points=[b[3]]
        if final is not None:
            n=final
            while True:
                points.append(self.nodes[n])
                if n not in prev:break
                n=prev[n]
        points.append(a[3]);points.reverse()
        points=[p for i,p in enumerate(points) if not i or p!=points[i-1]]
        arrival=self.nearby_safe_arrival(end) if not self.safe[b[1]] and not airport else None
        return {'points':points,'distance_m':round(best-3*(a[0]+b[0])),'destination':b[3],
                'fast_travel':self.safe[b[1]],**({'fast_travel_destination':arrival[2],'fast_travel_name':arrival[3]} if arrival else {}),'mode':self.mode,'pin':end,'approach':'airport-public' if airport else 'mapped-approach' if b[0]>15 else 'exact-road',
                'offset_m':round(b[0]),'start_offset_m':round(a[0]),
                'destination_name':'Airport public approach' if airport else self.edges[b[1]][5] or ('Mapped path' if self.mode=='walk' else 'Selected road')}

    def search(self,query):
        query=query.casefold().strip()
        if not query:return []
        matches=sorted((k for k in self.names if query in k.casefold()),key=lambda k:(not k.casefold().startswith(query),k.casefold()))[:20]
        return [{'name':k,'point':self.nodes[self.edges[self.names[k][len(self.names[k])//2]][0]]} for k in matches]

    def overview(self,bounds):
        """Continuous major roads simplified to below one screen pixel in the regional view."""
        tolerance=max(8,min(50,max(bounds[2]-bounds[0],bounds[3]-bounds[1])/1900))
        result=[]
        for (a,b,c,d),pts,name,kind in self.overview_ways:
            if c<bounds[0] or a>bounds[2] or d<bounds[1] or b>bounds[3]: continue
            # A tiny tertiary fragment is usually an interchange stub, not a readable route at this zoom.
            if kind=='tertiary' and max(c-a,d-b)<tolerance*.32: continue
            result.append({'points':simplify_way(pts,tolerance),'name':name,'tags':{'highway':kind}})
        return result

    def map(self,bounds,major,limit=18000):
        x0,y0=cell(bounds[:2]); x1,y1=cell(bounds[2:])
        # Regional views must retain the main highways even when the response is capped.
        if (x1-x0+1)*(y1-y0+1)>12000:
            candidates=range(len(self.edges))
        else:
            candidates=sorted({e for x in range(x0,x1+1) for y in range(y0,y1+1) for e in self.grid.get((x,y),())})
        tiers=[[],[],[],[]]
        for eid in candidates:
            u,v,_,_,_,name,kind=self.edges[eid]
            if major and kind not in MAJOR: continue
            a,b=self.nodes[u],self.nodes[v]
            if max(a[0],b[0])<bounds[0] or min(a[0],b[0])>bounds[2] or max(a[1],b[1])<bounds[1] or min(a[1],b[1])>bounds[3]: continue
            family=kind.removesuffix('_link')
            tier=0 if family in ('motorway','trunk') else 1 if family in ('primary','secondary') else 2 if family=='tertiary' else 3
            tiers[tier].append((a,b,name,kind))
        result=[]
        for tier in tiers:
            # Spread samples throughout the extract rather than cutting off one side of the region.
            room=limit-len(result)
            if room<=0: break
            if len(tier)>room: tier=[tier[i*len(tier)//room] for i in range(room)]
            result.extend({'points':[a,b],'name':name,'tags':{'highway':kind}} for a,b,name,kind in tier)
        return result


def footprints(snapshot,bounds):
    """Bounded, deduplicated overview polygons from the same offline snapshot."""
    with closing(store.database(snapshot)) as db:
        size=json.loads(db.execute("SELECT value FROM metadata WHERE key='size'").fetchone()[0])
        x0,y0,x1,y1=[math.floor(v/size) for v in bounds]
        if (x1-x0+1)*(y1-y0+1)>576: return []
        ids=[store.chunk_id(x*size,y*size,size) for x in range(x0,x1+1) for y in range(y0,y1+1)]
        query="SELECT DISTINCT f.id,f.payload FROM membership m JOIN features f ON f.id=m.feature WHERE m.chunk IN ("+','.join('?' for _ in ids)+") AND f.kind='building' ORDER BY f.id"
        result=[]; vertices=0
        for fid,payload in db.execute(query,ids):
            f=json.loads(zlib.decompress(payload))
            g=f.get('geometry') or {}
            polygons=[g['coordinates']] if g.get('type')=='Polygon' else g.get('coordinates') if g.get('type')=='MultiPolygon' else [[f.get('points',[])]]
            for poly in polygons:
                if not poly or len(poly[0])<3: continue
                ring=poly[0]
                if max(p[0] for p in ring)<bounds[0] or min(p[0] for p in ring)>bounds[2] or max(p[1] for p in ring)<bounds[1] or min(p[1] for p in ring)>bounds[3]: continue
                vertices+=sum(len(r) for r in poly)
                if vertices>60000 or len(result)>=4200: return result
                result.append([[[round(p[0],1),round(p[1],1)] for p in r] for r in poly if len(r)>=3])
        return result


@lru_cache(maxsize=2)
def _graph(snapshot,mode=None):
    with closing(store.database(snapshot)) as db:
        cells={(x,y) for x,y in db.execute('SELECT x,y FROM chunks')}
        size=json.loads(db.execute("SELECT value FROM metadata WHERE key='size'").fetchone()[0])
        features=(json.loads(zlib.decompress(raw)) for raw, in db.execute("SELECT payload FROM features WHERE kind='road'"))
        airport=None
        if mode:
            if mode not in ('drive','walk'):raise ValueError('Invalid route mode')
            airport=json.loads((Path(__file__).parent/'shared_world/airport_roc.json').read_text())
        return RoadGraph(features,lambda p:(math.floor(p[0]/size),math.floor(p[1]/size)) in cells,mode or 'drive',airport)


def graph(snapshot,mode=None):
    with CACHE_LOCK:
        return _graph(snapshot,mode)


def point(value):
    if not isinstance(value,list) or len(value)!=2 or any(not isinstance(x,(int,float)) or not math.isfinite(x) or abs(x)>1e7 for x in value):
        raise ValueError('Invalid map coordinates')
    return tuple(value)
