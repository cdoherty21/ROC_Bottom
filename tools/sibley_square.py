"""Sibley Square | procedural architectural study for Blender 4.3.
Run in Blender's Text Editor, or blender -b --factory-startup -t 6 -P sibley_square.py -- --out DIR --render
Creates a NEW scene. The command line writes only when --out is passed.
Local metres: Clinton corner origin, +X along East Main, +Y towards rear.
Footprint adapted from OSM way 108356292 © OpenStreetMap contributors (ODbL).
Photo references and limitations in Sibley_Model.md. No external textures.
"""
import argparse
import math
import sys
from pathlib import Path
from math import pi, sin, cos, atan2, hypot
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

SHOP = 5.65
STOREY = 4.15
OFFICE = 3.55
BASE = SHOP + 4*STOREY
TOP = BASE + 7*OFFICE
CLOCK = (36.77, 3.65)
MAIN_DOORS = (3, 6)
CLINTON_DOORS = (5,)
# CCW perimeter, merged collinear East Main nodes. Upper well runs clockwise.
A, B, C, D = (0,0), (59.15,0), (95.70,0), (132.05,46.64)
E, F = (119.49,78.35), (78.23,77.05)
REAR = [(105.89,112.71),(88.21,104.97),(89.17,95.52),(56.93,93.69),
        (55.62,103.09),(-2.97,101.17),(-1.39,62.87)]
BLOCK = [A,B,C,D,E]+REAR
TOWER = [B,C,D,E,F]
WELL = [(82,27),(88,56),(108,56),(109,42),(97,27)]
COLLECTIONS = ['Base_5Story','Tower_12Story','Clock_Tower','Storefronts','Roof_Details','Presentation']
M, groups, modules = {}, {}, {}
I = Matrix.Identity(3)
Z = Vector((0,0,1))

def rgb(s):
    def linear(x):
        c=int(x,16)/255
        return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    return tuple(linear(s[i:i+2]) for i in (0,2,4))+(1,)

def material(name, color, rough=.65, metal=0, light=0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.diffuse_color=rgb(color)
    mat.roughness=rough
    mat.metallic=metal
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=rgb(color)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if light:
        bs.inputs['Emission Color'].default_value=rgb(color)
        bs.inputs['Emission Strength'].default_value=light
    M[name]=mat
    return mat,bs

def shaders():
    for args in [('Buff','C9BFA8'),('Iron','242624',.45,.8),('Mortar','A08B76',.89),
                 ('Shadow','201E1E',.82),('Bronze','614933',.38,.72),
                 ('Roof','575858',.87),('Cap','928675',.66,.25),
                 ('Brass','C29955',.31,.76),('Dial','F6E6BB',.46,0,.18),
                 ('Warm','FFBC72',.61,0,2.2),('Paving','958E84',.92),
                 ('Stone','A8947B',.74),('Green','39584F',.52,.44)]:
        material(*args)
    for name in ['Brick','Copper','Glass','Curtain']:
        mat,bs=material(name,dict(Brick='855E49',Copper='4E7A69',Glass='648196',Curtain='817461')[name],
                        dict(Brick=.8,Copper=.48,Glass=.05,Curtain=.92)[name],.58 if name=='Copper' else 0)
        tree=mat.node_tree
        def node(t,x,y):
            n=tree.nodes.new('ShaderNode'+t)
            n.location=(x,y)
            return n
        def link(a,o,b,i):
            tree.links.new(a.outputs[o],b.inputs[i])
        def ramp(n,lo,hi,x,y,output=0):
            r=node('ValToRGB',x,y)
            for e,c,p in zip(r.color_ramp.elements,[lo,hi],[.27,.73]):
                e.color=rgb(c)
                e.position=p
            link(n,output,r,0)
            return r
        if name=='Glass':
            bs.inputs['IOR'].default_value=1.52
            bs.inputs['Transmission Weight'].default_value=.76
            bs.inputs['Coat Weight'].default_value=.32
            bs.inputs['Coat Roughness'].default_value=.055
            # A thin-sheet mix lets daylight reach the interior cards.
            bs.location=(-360,260)
            clear=node('BsdfTransparent',-320,490)
            mix=node('MixShader',0,440)
            mix.inputs[0].default_value=.33
            link(bs,0,mix,1)
            link(clear,0,mix,2)
            link(mix,0,tree.nodes.get('Material Output'),'Surface')
            continue
        if name=='Curtain':
            info=node('ObjectInfo',-710,0)
            r=ramp(info,'332E29','B3AA98',-420,0,'Random')
            link(r,0,bs,'Base Color')
            continue
        coords=node('TexCoord',-1760,80)
        noise=node('TexNoise',-1290,-350)
        noise.inputs['Scale'].default_value=2.6
        noise.inputs['Detail'].default_value=5
        link(coords,'Object',noise,0)
        bump=node('Bump',-210,-430)
        bump.inputs['Strength'].default_value=.38
        bump.inputs['Distance'].default_value=.012
        link(bump,0,bs,'Normal')
        if name=='Copper':
            r=ramp(noise,'3B2F28','4E7A69',-720,70)
            link(r,0,bs,'Base Color')
            link(noise,0,bump,'Height')
            continue
        # Module X and Z are horizontal and vertical. Y supplies the return faces.
        sep=node('SeparateXYZ',-1550,480)
        link(coords,'Object',sep,0)
        xy=node('Math',-1350,500)
        link(sep,'X',xy,0)
        link(sep,'Y',xy,1)
        v=node('CombineXYZ',-1150,550)
        link(xy,0,v,'X')
        link(sep,'Z',v,'Y')
        br=node('TexBrick',-920,600)
        link(v,0,br,0)
        for k,val in [('Scale',1),('Brick Width',.305),('Row Height',.066),
                      ('Mortar Size',.004),('Mortar Smooth',.012),('Color1',rgb('6E4B3A')),
                      ('Color2',rgb('855E49')),('Mortar',rgb('AE9681'))]:
            br.inputs[k].default_value=val
        br.offset=.5
        br.offset_frequency=2
        bump.invert=True
        link(br,'Fac',bump,'Height')
        rough=node('MapRange',-540,-370)
        rough.inputs['To Min'].default_value=.75
        rough.inputs['To Max'].default_value=.85
        link(noise,0,rough,0)
        link(rough,0,bs,'Roughness')
        # The bay starts at the spandrel. Decay downwards below its sill.
        stretch=node('VectorMath',-1080,0)
        stretch.operation='MULTIPLY'
        stretch.inputs[1].default_value=(12,12,1.35)
        link(coords,'Object',stretch,0)
        drip=node('TexNoise',-850,0)
        drip.inputs['Scale'].default_value=1
        link(stretch,0,drip,0)
        mask=node('MapRange',-870,-560)
        mask.inputs['From Max'].default_value=.78
        mask.inputs['To Max'].default_value=.75
        link(sep,'Z',mask,0)
        tint=ramp(drip,'705E50','FFFFFF',-640,180)
        mix=node('MixRGB',-340,370)
        mix.blend_type='MULTIPLY'
        link(mask,0,mix,0)
        link(br,0,mix,1)
        link(tint,0,mix,2)
        link(mix,0,bs,'Base Color')

class Kit:
    """One bmesh per distinct module. Coordinates are local, centred on the bay."""
    def __init__(self):
        self.bm=bmesh.new()
        self.slots=[]
    def slot(self,m):
        if m not in self.slots:
            self.slots.append(m)
        return self.slots.index(m)
    def solid(self,m,p,d,rot=I,sides=0):
        if sides:
            verts=bmesh.ops.create_cone(self.bm,cap_ends=True,cap_tris=False,segments=sides,
                                      radius1=.5,radius2=.5,depth=1)['verts']
        else:
            verts=bmesh.ops.create_cube(self.bm,size=1)['verts']
        idx=self.slot(m)
        tf=Matrix.Translation(Vector(p)) @ rot.to_4x4() @ Matrix.Diagonal((*d,1))
        bmesh.ops.transform(self.bm,matrix=tf,verts=verts)
        for v in verts:
            for f in v.link_faces:
                f.material_index=idx
    def box(self,m,x,y,z,w,d,h,rot=I):
        self.solid(m,(x,y,z),(w,d,h),rot)
    def rod(self,m,a,b,r,n=8):
        u,v=Vector(a),Vector(b)
        self.solid(m,(u+v)/2,(2*r,2*r,(v-u).length),Z.rotation_difference(v-u).to_matrix(),n)
    def line(self,m,points,r,n=6):
        for a,b in zip(points,points[1:]):
            self.rod(m,a,b,r,n)
    def deck(self,loops,z,m='Roof'):
        paths=[[Vector((x,y,z)) for x,y in loop] for loop in loops]
        verts=[self.bm.verts.new(v) for path in paths for v in path]
        for tri in tessellate_polygon(paths):
            f=self.bm.faces.new([verts[i] for i in tri])
            f.normal_update()
            if f.normal.z<0:
                f.normal_flip()
            f.material_index=self.slot(m)
    def mesh(self,name):
        data=bpy.data.meshes.new(name)
        for key in self.slots:
            data.materials.append(M[key])
        self.bm.normal_update()
        self.bm.to_mesh(data)
        self.bm.free()
        if data.validate():
            raise ValueError('Invalid geometry: '+name)
        data.update()
        return data

def place(group,name,data,pos=(0,0,0),angle=0,bevel=0):
    if isinstance(data,Kit):
        data=data.mesh(name)
    ob=bpy.data.objects.new(name,data)
    groups[group].objects.link(ob)
    ob.location=pos
    ob.rotation_euler.z=angle
    if bevel:
        mod=ob.modifiers.new('Edge highlights','BEVEL')
        mod.width=bevel
        mod.segments=1
        mod.limit_method='ANGLE'
        mod.harden_normals=True
    return ob

def bay(kind,w,h,blind):
    k=Kit()
    b=k.box
    shop=kind in ('entry','display')
    office=kind=='office'
    skin='Buff' if shop else 'Brick'
    iron='Iron' if shop else 'Bronze'
    pier=.74 if shop else (.76 if office else .86)
    width=w-pier
    low=.14 if shop else (.72 if office else .82)
    top=h-(.38 if shop else .46)
    reveal=1.52 if kind=='entry' else (.54 if shop else .38)
    thick=reveal+.08
    for s in (-1,1):
        b(skin,s*(w/2-pier/4),thick/2,h/2,pier/2,thick,h)
    b(skin,0,thick/2,low/2,width,thick,low)
    b(skin,0,thick/2,(top+h)/2,width,thick,h-top)
    b('Buff',0,reveal/2-.09,low,width+.19,reveal+.22,.115)
    b('Stone',0,.035,top,width+.08,.24,.115)
    mid=(low+top)/2
    b('Glass',0,reveal,mid,width,.036,top-low)
    # Interior returns prevent sky leaks through the glass at oblique angles.
    back=reveal+(.95 if shop else .46)
    b('Shadow',0,back+.06,mid,width,.06,top-low)
    for side in (-1,1):
        b('Shadow',side*width/2,(back+reveal)/2,mid,.045,back-reveal,top-low)
        b('Shadow',0,(back+reveal)/2,mid+side*(top-low)/2,width,back-reveal,.05)
    def bar(x,z,ww,hh):
        b(iron,x,reveal-.056,z,ww,.114,hh)
    for s in (-1,1):
        bar(s*width/2,mid,.085,top-low)
    if shop:
        transom=3.48
        for sign in (-1,1):
            x=sign*(w/2-pier*.25)
            b('Stone',x,-.052,.31,pier*.48,.13,.62)
            b('Buff',x,-.08,.65,pier*.49,.19,.09)
            b('Stone',x,-.048,top-.05,pier*.47,.14,.16)
            for j in range(1,6):
                b('Stone',x,-.011,.65+.74*j,pier*.49,.03,.018)
        b('Bronze',0,.032,.205,width,.18,.11)
        bar(0,transom,width,.155)
        for i in range(1,6):
            bar((i/6-.5)*width,(top+transom)/2,.059,top-transom)
        for i in range(3):
            b('Curtain',(i-1)*width/3,back-.08,2.04,width*.325,.035,3.69)
            b('Warm',(i-1)*width/3,back-.12,3.15,width*.28,.09,.115)
            b('Warm',(i-1)*width/3,back-.40,1.05,width*.235,.25,.038)
            b('Stone',(i-1)*width/3,back-.43,1.28,width*.078,.21,.43)
            b('Bronze',(i-1)*width/3,back-.33,.56,width*.27,.53,.88)
        b('Warm',0,back-.055,4.22,width-.2,.05,.09)
        if kind=='entry':
            for x in (-1.08,0,1.08):
                bar(x,(low+transom)/2,.105,transom-low)
            for x in (-.54,.54):
                bar(x,.37,1,.4)
                bar(x,2.63,1,.12)
                a=(.15 if x>0 else -.15)
                k.rod('Brass',(a,reveal-.19,.95),(a,reveal-.19,1.62),.024)
                for z in (.97,1.6):
                    k.rod('Brass',(a,reveal-.19,z),(a,reveal-.08,z),.024)
            for sign in (-1,1):
                b('Bronze',sign*(width/2-.045),reveal/2,1.78,.084,reveal,3.25)
            for j in range(9):
                b('Warm',(j-4)*.56,-1.17,3.53,.048,1.98,.036)
            b('Iron',0,-1.16,3.63,w-.05,2.51,.17)
            b('Bronze',0,-2.39,3.72,w+.08,.15,.27)
            b('Brass',0,-2.478,3.77,w+.1,.035,.042)
            for i in range(13):
                b('Warm',(i-6)*(w-.42)/12,-2.22,3.526,.088,.088,.043)
            for s in (-1,1):
                k.rod('Iron',(s*(w/2-.19),-.025,5.39),(s*(w/2-.19),-2.29,3.75),.034)
        else:
            for x in (-width/6,width/6):
                bar(x,(low+transom)/2,.081,transom-low)
    else:
        if not office:
            # Fine articulated face of the outer pier and a shadow course.
            for sign in (-1,1):
                b('Brick',sign*(w/2-.145),-.045,h/2,.288,.095,h)
            b('Stone',0,-.042,low-.124,width+.16,.085,.048)
        b('Curtain',0,back,mid,width-.04,.038,top-low-.02)
        drop=(.22,.72,1.24)[blind]
        b('Curtain',0,reveal+.15,top-drop*.5,width-.035,.039,drop)
        b('Cap',0,reveal+.135,top-drop,width-.035,.051,.031)
        if office:
            for x in (-width/6,width/6):
                b('Brick',x,.18,mid,.22,.44,top-low)
            for i in (-1,0,1):
                bar(i*width/3,mid,width/3-.07,.066)
        else:
            for s in (-1,1):
                bar(s*width*.28,mid,.106,top-low)
                bar(s*width*.39,mid,width*.22,.075)
            bar(0,top-.45,width,.052)
    return k

def edge(a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    return hypot(dx,dy),atan2(dy,dx)

def row(a,b,count,z,h,kind,entries=()):
    length,angle=edge(a,b)
    w=length/count
    for i in range(count):
        style='entry' if i in entries else kind
        group={'display':3,'entry':3,'chicago':0,'office':1}[style]
        # Reuse three blind positions without duplicating every mesh.
        blind=(i*7+i//3+round(z*2))%3 if style in ('office','chicago') and count>=7 else 0
        key=(style,round(w,5),h,blind)
        if key not in modules:
            modules[key]=bay(style,w,h,blind).mesh('%s | %.3fm'%(style,w))
        x,y=[p+(q-p)*(i+.5)/count for p,q in zip(a,b)]
        place(group,style,modules[key],(x,y,z),angle,.013 if style=='entry' else 0)

def edges(loop):
    return zip(loop,loop[1:]+loop[:1])

def cap(group,a,b,z,ornate=False):
    length,ang=edge(a,b)
    k=Kit()
    for offset,depth,high,mat in [(-.5,.36,.19,'Stone'),(-.21,.69,.16,'Buff'),
                                  (.01,.98,.19,'Bronze'),(.35,.35,.56,'Brick'),(.67,.5,.09,'Cap')]:
        k.box(mat,0,.16-depth*.44,z+offset,length+.08,depth,high)
    if ornate:
        n=round(length/.48)
        for i in range(n):
            k.box('Buff',(i+.5)*length/n-length/2,-.21,z-.35,.245,.31,.205)
        for height,depth in [(SHOP,.43),(z-1.07,.27)]:
            k.box('Buff',0,-.06,height,length+.05,depth,.20)
    place(group,'Dentils and belts' if ornate else 'Tower coping',k,
          ((a[0]+b[0])/2,(a[1]+b[1])/2,0),ang,.019)

def base_store():
    for i,(a,b) in enumerate(edges(BLOCK)):
        n={0:10,1:6,2:10,len(BLOCK)-1:10}.get(i,max(1,round(edge(a,b)[0]/5.9)))
        doors={0:MAIN_DOORS,len(BLOCK)-1:CLINTON_DOORS}.get(i,())
        row(a,b,n,0,SHOP,'display',doors)
        for j in range(4):
            row(a,b,n,SHOP+j*STOREY,STOREY,'chicago')
        if i not in (1,2,3):
            cap(0,a,b,BASE,True)
        else:
            size,rot=edge(a,b)
            k=Kit()
            k.box('Buff',size/2,-.08,SHOP,size,.46,.28)
            place(0,'Podium belt',k,(*a,0),rot)
    k=Kit()
    k.deck([BLOCK],BASE)
    k.deck([WELL[::-1]],BASE+.04,'Paving')
    # Trim around the light-well terrace, following its irregular perimeter.
    for a,b in edges(WELL):
        length,theta=edge(a,b)
        k.box('Cap',(a[0]+b[0])/2,(a[1]+b[1])/2,BASE+.09,length,.46,.11,Matrix.Rotation(theta,3,'Z'))
    place(0,'Store roof and light court floor',k)

def tower():
    for loop in (TOWER,WELL):
        for i,(a,b) in enumerate(edges(loop)):
            n=max(2,round(edge(a,b)[0]/4.92))
            if loop is TOWER:
                n=[7,11,6,8,10][i]
            for j in range(7):
                row(a,b,n,BASE+OFFICE*j,OFFICE,'office')
            cap(1,a,b,TOP)
    k=Kit()
    k.deck([TOWER,WELL],TOP)
    place(1,'Open light well | ring roof',k)

def clock_face():
    k=Kit()
    def arc(m,x,y,z,r,a,b,t,n=24):
        k.line(m,[(x+r*cos(a+(b-a)*i/n),y,z+r*sin(a+(b-a)*i/n))
                  for i in range(n+1)],t)
    # Local front elevation. Open gallery between the corner piers.
    for s in (-1,1):
        k.box('Brick',2.38*s,-2.83,10.06,1.43,.76,12.6)
        k.box('Buff',s*2.94,-3.18,10.2,.245,.26,12.8)
        k.box('Stone',s*1.70,-3.19,9.05,.19,.24,8.92)
        for z in [4.2,4.45,15.53,16.08]:
            k.box('Buff',s*2.4,-3.21,z,1.52,.46,.20)
        k.rod('Copper',(s*1.33,-3.16,5.25),(s*1.33,-3.16,11.25),.103,10)
        k.box('Copper',s*1.33,-3.16,10.94,.43,.38,.28)
    k.box('Brick',0,-2.86,14.18,3.41,.76,4.31)
    arc('Buff',0,-3.49,3.64,2.36,0,pi,.24)
    arc('Stone',0,-3.49,3.64,1.96,0,pi,.14)
    k.rod('Buff',(0,-3.28,3.64),(0,-3.54,3.64),1.76,40)
    k.rod('Stone',(0,-3.54,3.64),(0,-3.57,3.64),1.32,40)
    k.rod('Buff',(0,-3.57,3.64),(0,-3.62,3.64),1.06,40)
    for i in range(13):
        a=i*pi/12
        k.rod('Buff',(1.35*cos(a),-3.55,3.64+1.35*sin(a)),
              (1.7*cos(a),-3.55,3.64+1.7*sin(a)),.045)
    arc('Copper',0,-3.2,10.97,1.33,0,pi,.108)
    # Pediment and paired volutes.
    k.line('Buff',[(-3.32,-3.42,16.2),(0,-3.42,18.54),(3.32,-3.42,16.2)],.185,8)
    k.line('Copper',[(-3.32,-3.43,16.38),(0,-3.43,18.76),(3.32,-3.43,16.38)],.086)
    for s in (-1,1):
        for x,z,r in [(2.39,17.12,.52),(1.28,11.05,.35)]:
            spiral=[]
            for i in range(31):
                t=i/30
                a=2.45*pi*t
                spiral.append((s*(x+r*(1-t*.87)*cos(a)),-3.47,z+r*(1-.87*t)*sin(a)))
            k.line('Copper',spiral,.079)
    # Recessed tympanum between the raking stone courses.
    front=[k.bm.verts.new(p) for p in [(-2.94,-3.32,16.24),(2.94,-3.32,16.24),(0,-3.32,18.43)]]
    k.bm.faces.new(front).material_index=k.slot('Stone')
    k.rod('Copper',(0,-3.33,17.19),(0,-3.49,17.19),.41,24)
    k.rod('Brass',(0,-3.49,17.19),(0,-3.54,17.19),.245,24)
    for s in (-1,1):
        k.rod('Copper',(s*2.86,-3.15,16.56),(s*2.86,-3.15,18.94),.101)
        k.box('Green',s*2.86,-3.15,18.89,.38,.38,.28)
        k.line('Buff',[(s*2.94,-3.36,5.24),(s*2.94,-3.36,15.37)],.077)
    k.box('Buff',0,-3.38,16.39,.48,.3,.62)
    z=13.53
    for m,y,r in [('Stone',-3.38,2.05),('Iron',-3.52,1.92),('Dial',-3.56,1.765)]:
        k.rod(m,(0,y+.16,z),(0,y,z),r,64)
    arc('Brass',0,-3.59,z,1.78,0,2*pi,.035,64)
    arc('Bronze',0,-3.59,z,1.26,0,2*pi,.027,48)
    for i in range(60):
        a=i*pi/30
        k.box('Iron',1.684*sin(a),-3.593,z+1.684*cos(a),.036,.046,.155 if i%5==0 else .074,
              Matrix.Rotation(a,3,'Y'))
    for i,numeral in enumerate(('XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI')):
        a=i*pi/6
        def on_face(u,v):
            return (u*cos(a)+v*sin(a),-3.618,z-u*sin(a)+v*cos(a))
        for j,char in enumerate(numeral):
            u=(j-(len(numeral)-1)/2)*.15
            strokes={'I':[(0,0)],'V':[(0,-.063),(0,.063)],'X':[(-.062,.062),(.062,-.062)]}
            for x0,x1 in strokes[char]:
                k.rod('Iron',on_face(u+x0,1.316),on_face(u+x1,1.585),.021,5)
    for a,length,r in [(pi/3,1.48,.047),((10+1/6)*pi/6,1.03,.074)]:
        k.rod('Iron',(0,-3.69,z),(sin(a)*length,-3.69,z+cos(a)*length),r)
    k.rod('Brass',(0,-3.58,z),(0,-3.76,z),.138,16)
    return k

def clock_tower():
    anchor=(*CLOCK,BASE)
    k=Kit()
    k.box('Brick',0,0,2.05,6.86,6.86,4.1)
    for z,w,h,m in [(.28,7.4,.56,'Stone'),(3.36,7.06,.28,'Buff'),(3.79,7.28,.19,'Buff'),
                    (4.16,6.94,.21,'Stone'),(16.15,6.66,.33,'Buff'),(17.25,5.92,2.05,'Brick'),
                    (18.55,5.67,1.22,'Brick'),(19.15,6.04,.22,'Copper')]:
        k.box(m,0,0,z,w,w,h)
    for i in range(4):
        for j in (0,1):
            r=2.72
            k.box('Brick',r*cos(i*pi/2+pi/4)*1.414,r*sin(i*pi/2+pi/4)*1.414,
                  18.02+j*1.06,.59,.59,1.05)
    place(2,'Clock | masonry drum',k,anchor,bevel=.04)
    face=clock_face().mesh('Clock elevation | Roman numerals and hands')
    for i in range(4):
        place(2,'Clock | elevation '+str(i+1),face,anchor,i*pi/2)
    k=Kit()
    profile=[(3.09,19.20),(3.14,19.4),(2.92,19.55),(2.82,20.41),(2.61,21.03),
             (2.17,21.69),(1.52,22.18),(.91,22.54),(.62,22.88),(.54,23.17)]
    rings=[]
    for r,z in profile:
        rings.append([k.bm.verts.new((r*cos(i*pi/16),r*sin(i*pi/16),z)) for i in range(32)])
    for a,b in zip(rings,rings[1:]):
        for i in range(32):
            f=k.bm.faces.new([a[i-1],a[i],b[i],b[i-1]])
            f.material_index=k.slot('Copper')
            f.smooth=True
    for i in range(16):
        a=i*pi/8
        k.line('Green',[(r*cos(a),r*sin(a),z) for r,z in profile],.053)
    for z1,z2,r,m in [(23.1,23.31,.65,'Copper'),(23.3,24,.36,'Green'),
                      (24,24.26,.45,'Copper'),(24.24,25.22,.11,'Brass'),(25.2,26.2,.032,'Iron')]:
        k.rod(m,(0,0,z1),(0,0,z2),r,16)
    place(2,'Clock | seamed verdigris cupola',k,anchor)

def roof_details():
    k=Kit()
    for s in (-1,1):
        rot=Matrix.Rotation(-s*.23,3,'X')
        k.box('Glass',0,s*3.07,1.45,25,6.34,.085,rot)
        for i in range(-10,11):
            k.box('Iron',i*1.24,s*3.07,1.53,.09,6.36,.125,rot)
        k.box('Cap',0,s*6.14,.42,25.2,.26,.84)
    k.box('Green',0,0,2.24,25.3,.27,.21)
    for x in (-12.49,12.49):
        k.box('Cap',x,0,.42,.14,12.4,.84)
        for i in range(24):
            y=(i-11.5)*.51
            k.box('Glass',x,y,1.45-abs(y)*.115,.075,.51,1.45-abs(y)*.23)
    place(4,'Ridged atrium | glazed monitor',k,(35,36,BASE),bevel=.009)
    for i,(x,y,z,w,d,h) in enumerate([(89,12,TOP,10,6,3.6),(13,48,BASE,7,5,3.35),(50,74,BASE,8,5,3)]):
        k=Kit()
        k.box('Brick',0,0,h/2,w,d,h)
        k.box('Cap',0,0,h,w+.42,d+.42,.23)
        k.box('Iron',1,-d/2-.05,1.16,1.15,.12,2.32)
        for j in range(10):
            k.box('Cap',-1.52,-d/2-.07,1.15+j*.114,1.65,.18,.068)
        place(4,'Lift overrun '+str(i+1),k,(x,y,z),bevel=.024)
    k=Kit()
    k.box('Cap',0,0,.82,3.6,1.78,1.43)
    for x in (-.91,.91):
        k.rod('Shadow',(x,0,1.52),(x,0,1.58),.72,20)
        for i in range(-4,5):
            k.box('Cap',x,i*.144,1.6,1.41-abs(i)**2*.035,.041,.04)
    k.box('Roof',0,0,.098,3.5,1.68,.196)
    fan=k.mesh('Twin condenser')
    for i in range(6):
        place(4,'Plant',fan,(24+4.36*(i%3),61+3.3*(i//3),BASE))

    k=Kit()
    for x in (24,28.36,32.72):
        k.box('Cap',x,56,.34,.57,10.1,.47)
        for j in range(6):
            k.box('Roof',x,51.4+1.75*j,.34,.59,.055,.49)
    k.box('Cap',23.4,51,.34,19.2,.75,.47)
    place(4,'Plant | service ducts',k,bevel=.034)

def setup():
    global scene
    groups.clear()
    modules.clear()
    M.clear()
    scene=bpy.data.scenes.new('Sibley Square | Rochester')
    bpy.context.window.scene=scene
    scene.unit_settings.system='METRIC'
    scene['ROC origin XY metres']=[-826.967,507.279]
    scene['ROC rotation radians']=atan2(.25,1)
    scene['Evidence']='OSM 108356292, Commons reference photos, owner brief. Estimated elevations and detailing.'
    for i,name in enumerate(COLLECTIONS):
        groups[i]=bpy.data.collections.new(name)
        scene.collection.children.link(groups[i])
    shaders()
    base_store()
    tower()
    clock_tower()
    roof_details()

def studio():
    k=Kit()
    k.box('Paving',50,52,-.21,192,177,.38)
    k.box('Roof',50,52,-.55,1500,1500,.28)
    place(5,'Study plinth',k)
    scene.world=bpy.data.worlds.new('Overcast blue')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    nodes=scene.world.node_tree.nodes
    links=scene.world.node_tree.links
    coord=nodes.new('ShaderNodeTexCoord')
    sep=nodes.new('ShaderNodeSeparateXYZ')
    sky=nodes.new('ShaderNodeValToRGB')
    coord.location=(-850,100)
    sep.location=(-630,100)
    sky.location=(-420,100)
    sky.color_ramp.elements[0].color=(.94,1.07,1.26,1)
    sky.color_ramp.elements[1].color=(.22,.46,.86,1)
    sky.color_ramp.elements[1].position=.59
    links.new(coord.outputs['Generated'],sep.inputs[0])
    neg=nodes.new('ShaderNodeMath')
    neg.operation='MULTIPLY'
    neg.inputs[1].default_value=-1
    neg.location=(-610,-130)
    links.new(sep.outputs[2],neg.inputs[0])
    links.new(neg.outputs[0],sky.inputs[0])
    links.new(sky.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value=.68
    sun=bpy.data.lights.new('Sun','SUN')
    sun.energy=4.1
    sun.color=(1,.857,.70)
    sun.angle=.058
    ob=bpy.data.objects.new('Afternoon',sun)
    groups[5].objects.link(ob)
    ob.rotation_euler=Vector((.51,.74,-.94)).to_track_quat('-Z','Y').to_euler()
    scene.render.engine='CYCLES'
    scene.cycles.samples=48
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=5
    scene.cycles.transmission_bounces=4
    scene.render.resolution_percentage=100
    scene.render.resolution_x=1280
    scene.render.resolution_y=850
    scene.render.image_settings.file_format='PNG'
    scene.view_settings.view_transform='AgX'
    cams=[]
    for name,pos,aim,lens in [
        ('Main',(-50,-116,17),(46,25,21),40),
        ('Court',(175,-126,156),(58,43,15),43),
        ('Clock',(9,-42,38),(37,4,35),42),
        ('Clinton',(-27,-55,3.8),(26,8,20),32),
        ('Entry',(11,-19,2.0),(21,0,4.25),37)]:
        cam=bpy.data.cameras.new(name)
        cam.lens=lens
        cam.clip_end=2000
        obj=bpy.data.objects.new(name,cam)
        groups[5].objects.link(obj)
        obj.location=pos
        obj.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        cams.append(obj)
    scene.camera=cams[0]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D' and screen==bpy.context.window.screen:
                view=area.spaces.active
                view.clip_end=2500
                view.region_3d.view_location=(52,32,21)
                view.region_3d.view_distance=155
                view.region_3d.view_perspective='CAMERA'
                view.shading.color_type='MATERIAL'
    return cams

def check():
    meshes={o.data for g in range(5) for o in groups[g].objects}
    assert all(len(groups[i].objects) for i in range(5))
    assert len([o for o in groups[2].objects if o.name.startswith('Clock | elevation')])==4
    assert all(m.users>=1 for m in modules.values())
    def area(loop):
        return sum(x*v-u*y for (x,y),(u,v) in edges(loop))/2
    roof=next(o.data for o in groups[1].objects if o.name.startswith('Open light well'))
    assert abs(sum(p.area for p in roof.polygons)-area(TOWER)-area(WELL))<.05
    stats=(len(meshes),sum(len(m.vertices) for m in meshes),
           sum(len(o.data.loop_triangles) for i in range(5) for o in groups[i].objects))
    print('SIBLEY CHECK | distinct meshes %d, shared vertices %d, placed triangles before bevel %d'%stats,flush=True)
    print('Court area %.1f m2 | roof %.1f m2'%(-area(WELL),area(TOWER)+area(WELL)),flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path)
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--views',default='Main,Court,Clock,Clinton,Entry')
    parser.add_argument('--width',type=int,default=1280)
    parser.add_argument('--samples',type=int,default=48)
    opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    clean_export=(bpy.app.background and '--factory-startup' in sys.argv
                  and not bpy.data.filepath and opt.out and len(bpy.data.scenes)==1 and len(bpy.context.scene.objects)==3)
    start=bpy.context.scene
    setup()
    if clean_export:
        bpy.data.scenes.remove(start)
    cams=studio()
    check()
    if opt.out:
        out=opt.out.resolve()
        out.mkdir(exist_ok=True,parents=True)
        scene.render.resolution_x=opt.width
        scene.render.resolution_y=round(opt.width*2/3)
        scene.cycles.samples=opt.samples
        # Write a self-contained copy of this one scene. Other user scenes stay untouched.
        file=str(out/'Sibley_Square.blend')
        if clean_export:
            bpy.ops.wm.save_as_mainfile(filepath=file,copy=True,compress=True)
        else:
            bpy.data.libraries.write(file,{scene},compress=True)
        if opt.render:
            for cam in cams:
                if cam.name.split('.')[0] in opt.views.split(','):
                    scene.camera=cam
                    scene.render.filepath=str(out/('Sibley_'+cam.data.name.split('.')[0]+'.png'))
                    bpy.ops.render.render(write_still=True,scene=scene.name)
    return scene

if __name__=='__main__':
    main()
