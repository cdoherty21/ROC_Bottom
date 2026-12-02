"""Offline road routing and map display, tied to the game's pinned snapshot."""
from collections import defaultdict
from contextlib import closing
from functools import lru_cache
import heapq
import json
import math
import threading
import zlib

import world_store as store

CELL = 512
MAJOR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
         'motorway_link', 'trunk_link', 'primary_link', 'secondary_link'}
ROAD_TYPES = MAJOR | {'residential', 'unclassified', 'living_street', 'service', 'road', 'tertiary_link'}
CACHE_LOCK = threading.Lock()


def distance(a, b):
    return math.hypot(a[0]-b[0], a[1]-b[1])


def cell(p):
    return math.floor(p[0]/CELL), math.floor(p[1]/CELL)


def project(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
    q = a[0]+t*dx, a[1]+t*dy
    return distance(p, q), t, q


class RoadGraph:
    def __init__(self, features, covered=lambda p: True):
        self.nodes = []
        self.edges = []
        self.adj = defaultdict(list)
        self.grid = defaultdict(list)
        self.names = defaultdict(list)
        ids = {}
        def node(p):
            if p not in ids:
                ids[p] = len(self.nodes)
                self.nodes.append(p)
            return ids[p]
        for f in features:
            tags = f.get('tags', {})
            kind = tags.get('highway')
            if kind not in ROAD_TYPES or tags.get('motor_vehicle', tags.get('vehicle', tags.get('access'))) in ('no', 'private'):
                continue
            direction = tags.get('oneway', 'yes' if kind=='motorway' or tags.get('junction')=='roundabout' else 'no')
            forward, reverse = direction != '-1', direction not in ('yes', '1', 'true')
            name = f.get('name') or tags.get('ref') or ''
            points = [tuple(round(float(v), 3) for v in p[:2]) for p in f.get('points', [])]
            for a, b in zip(points, points[1:]):
                if a == b or not all(covered((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t)) for t in (0,.25,.5,.75,1)):
                    continue
                u,v = node(a),node(b)
                length=distance(a,b)
                eid=len(self.edges)
                self.edges.append((u,v,length,forward,reverse,name,kind))
                if forward: self.adj[u].append((v,length,eid))
                if reverse: self.adj[v].append((u,length,eid))
                x0,y0=cell((min(a[0],b[0]),min(a[1],b[1])))
                x1,y1=cell((max(a[0],b[0]),max(a[1],b[1])))
                for x in range(x0,x1+1):
                    for y in range(y0,y1+1): self.grid[x,y].append(eid)
                if name: self.names[name].append(eid)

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
            u,v,*_=self.edges[eid]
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

    def search(self,query):
        query=query.casefold().strip()
        if not query:return []
        matches=sorted((k for k in self.names if query in k.casefold()),key=lambda k:(not k.casefold().startswith(query),k.casefold()))[:20]
        return [{'name':k,'point':self.nodes[self.edges[self.names[k][len(self.names[k])//2]][0]]} for k in matches]

    def map(self,bounds,major):
        x0,y0=cell(bounds[:2]); x1,y1=cell(bounds[2:])
        # Overview uses only principal roads. Bound payload for low-powered clients.
        if (x1-x0+1)*(y1-y0+1)>12000:
            candidates=range(len(self.edges))
        else:
            candidates=set(e for x in range(x0,x1+1) for y in range(y0,y1+1) for e in self.grid.get((x,y),()))
        result=[]
        for eid in candidates:
            u,v,_,_,_,name,kind=self.edges[eid]
            if major and kind not in MAJOR: continue
            a,b=self.nodes[u],self.nodes[v]
            if max(a[0],b[0])<bounds[0] or min(a[0],b[0])>bounds[2] or max(a[1],b[1])<bounds[1] or min(a[1],b[1])>bounds[3]: continue
            result.append({'points':[a,b],'name':name,'tags':{'highway':kind}})
            if len(result)>=18000: break
        return result


@lru_cache(maxsize=1)
def _graph(snapshot):
    with closing(store.database(snapshot)) as db:
        cells={(x,y) for x,y in db.execute('SELECT x,y FROM chunks')}
        size=json.loads(db.execute("SELECT value FROM metadata WHERE key='size'").fetchone()[0])
        features=(json.loads(zlib.decompress(raw)) for raw, in db.execute("SELECT payload FROM features WHERE kind='road'"))
        return RoadGraph(features,lambda p:(math.floor(p[0]/size),math.floor(p[1]/size)) in cells)


def graph(snapshot):
    with CACHE_LOCK:
        return _graph(snapshot)


def point(value):
    if not isinstance(value,list) or len(value)!=2 or any(not isinstance(x,(int,float)) or not math.isfinite(x) or abs(x)>1e7 for x in value):
        raise ValueError('Invalid map coordinates')
    return tuple(value)
