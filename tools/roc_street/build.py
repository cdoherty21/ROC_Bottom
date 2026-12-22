"""ROC Bottom street kit. Blender 4.3+, run with --factory-startup in background."""
import argparse,sys,json,random,math,struct
from pathlib import Path
from math import pi,cos,sin,atan2
import bpy,bmesh
from mathutils import Vector,Matrix
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT))
from layout import Profile,Route,sockets
arg=argparse.ArgumentParser()
arg.add_argument('--out',type=Path,default=ROOT/'output')
arg.add_argument('--config',type=Path)
arg.add_argument('--maps',type=Path,default=ROOT/'maps')
arg.add_argument('--sibley',type=Path)
arg.add_argument('--glb',action='store_true')
arg.add_argument('--render',action='store_true')
arg.add_argument('--width',type=int,default=1280)
arg.add_argument('--samples',type=int,default=12)
opt=arg.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if not bpy.app.background or '--factory-startup' not in sys.argv or bpy.data.filepath:
    raise RuntimeError('Run in a fresh process with blender -b --factory-startup -P build.py')
bpy.ops.wm.read_factory_settings(use_empty=True)
config=json.loads(opt.config.read_text()) if opt.config else {}
P=Profile(**config.get('profile',{}))
R=Route(P,config.get('controls'))
rand=random.Random(P.seed)
out=opt.out.resolve()
out.mkdir(exist_ok=True,parents=True)
sc=bpy.context.scene
sc.name='Rochester street study'
sc.unit_settings.system='METRIC'
def collection(name,parent=None):
    c=bpy.data.collections.new(name)
    (parent or sc.collection).children.link(c)
    return c
lib=collection('Library | drag linked copies')
street=collection('Street')
props=collection('Sockets',street)
study=collection('Presentation')
M={}
trim=['black','zinc','yellow','iron','bronze']
def rgb(h):
    return tuple(((i/255+.055)/1.055)**2.4 for i in bytes.fromhex(h))+(1,)
def mat(name,h,r=.66,m=0,e=0):
    a=bpy.data.materials.new(name)
    M[name]=a
    a.diffuse_color=rgb(h)
    a.use_nodes=True
    b=a.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=rgb(h)
    b.inputs['Metallic'].default_value=m
    b.inputs['Roughness'].default_value=r
    if e:
        b.inputs['Emission Color'].default_value=rgb(h)
        b.inputs['Emission Strength'].default_value=e
    return a,b
for k,h in dict(white='EAECEF',paint='DCDAD3',gold='D99B26',grit='4A342B',rose='7E6359',
 granite='7D8082',brick='7C4338',blind='141517',patch='26282C',wood='4E3524',green='1B5E3A',
 blue='155581',orange='EF5014',red='9F1E17',lime='70AD3C',leaf='59682B',sage='889353',darkleaf='324729',
 soil='33261D',bark='574231',screen='79968B',post='2C3034',brass='AB804A',bike='357453',
 gum='484440',ash='867965',paper='DFD7AC',flag='D4A017',leafdry='975A20',pit='333233').items():
    mat(k,h,{'blind':.25,'patch':.8,'wood':.65,'brass':.34,'pit':.96}.get(k,.67),.72 if k=='brass' else 0)
for key,h,e in [('lamp','FFE4B5',2.1),('walk','FAF9F0',2),('stop','FF4511',3),('go','11FC82',2)]:
    mat(key,h,.24,0,e)
glass,bs=mat('glass','63929D',.09)
bs.inputs['Alpha'].default_value=.24
bs.inputs['IOR'].default_value=1.52
glass.surface_render_method='DITHERED'
a,b=mat('steam','C8D5DC',.96)
b.inputs['Alpha'].default_value=.035
a.surface_render_method='DITHERED'
def pbr(key,h):
    a,b=mat(key,h)
    tree=a.node_tree
    def node(t,x,y):
        n=tree.nodes.new('ShaderNode'+t)
        n.location=(x,y)
        return n
    def link(u,i,v,j):
        tree.links.new(u.outputs[i],v.inputs[j])
    def tex(ch,y):
        n=node('TexImage',-1340,y)
        n.image=bpy.data.images.load(str(opt.maps/(key+'_'+ch+'.png')),check_existing=True)
        if ch!='Albedo':n.image.colorspace_settings.name='Non-Color'
        return n
    col=tex('Albedo',560)
    orm=tex('ORM',200)
    norm=tex('Normal',-160)
    sep=node('SeparateColor',-975,50)
    link(orm,0,sep,0)
    link(sep,2,b,'Metallic')
    normal=node('NormalMap',-510,-290)
    link(norm,0,normal,'Color')
    link(normal,0,b,'Normal')
    # glTF uses the unmodified packed maps. Cycles also evaluates world weather.
    if key=='Hardware':
        info=node('ObjectInfo',-1010,826)
        intensity=node('Math',-752,766)
        intensity.operation='MULTIPLY'
        intensity.inputs[1].default_value=.24
        link(info,'Random',intensity,0)
        variation=node('MixRGB',-464,604)
        variation.blend_type='MULTIPLY'
        variation.inputs[2].default_value=(.44,.35,.29,1)
        link(intensity,0,variation,0)
        link(col,0,variation,1)
        link(variation,0,b,'Base Color')
        link(sep,1,b,'Roughness')
        return
    pos=node('NewGeometry',-1450,1110)
    noise=node('TexNoise',-1190,1130)
    noise.inputs['Scale'].default_value=.42
    noise.inputs['Detail'].default_value=5.
    link(pos,'Position',noise,'Vector')
    mask=node('Attribute',-1150,830)
    mask.attribute_name='Weather'
    bands=node('SeparateColor',-905,780)
    link(mask,0,bands,0)
    def op(method,x,y,left,right):
        q=node('Math',x,y)
        q.operation=method
        for i,src in enumerate([left,right]):
            if isinstance(src,tuple):link(*src,q,i)
            else:q.inputs[i].default_value=src
        return (q,0)
    grime=op('MULTIPLY',-690,890,(noise,0),(bands,2))
    salt=op('MULTIPLY',-675,680,(bands,0),P.salt)
    wet=node('MapRange',-860,1260)
    wet.inputs['From Min'].default_value=.54
    wet.inputs['From Max'].default_value=.68
    link(noise,0,wet,0)
    pool=op('MULTIPLY',-590,1190,(wet,0),(bands,1))
    puddle=op('MULTIPLY',-400,1190,pool,min(1.,P.wet*2.2))
    r=op('MULTIPLY',-495,0,puddle,.72)
    link(*op('MAXIMUM',-155,-145,op('SUBTRACT',-342,-62,(sep,1),r),.08),b,'Roughness')
    def mix(x,y,left,right,f):
        n=node('MixRGB',x,y)
        link(*f,n,0)
        link(left,0,n,1)
        n.inputs[2].default_value=rgb(right)
        return n
    worn=mix(-487,599,col,'292527',grime)
    dry=mix(-248,612,worn,'C8CCD0',salt)
    result=mix(-22,610,dry,'23272B',puddle)
    link(result,0,b,'Base Color')
for name,h in [('Hardware','282928'),('Asphalt','414448'),('Concrete','9A9B98'),('Pavers','7A4236')]:
    pbr(name,h)

I=Matrix.Identity(3)
Z=Vector((0,0,1))
X=Vector((1,0,0))
Y=Vector((0,1,0))
def basis(a,z=Z):
    t=Vector((cos(a),sin(a),0))
    return Matrix((t,z.cross(t),z)).transposed()

class Mesh:
    def __init__(self):
        self.bm=bmesh.new()
        self.slots=[]
        self.uv=self.bm.loops.layers.uv.new()
        self.attr=self.bm.loops.layers.float_color.new('Weather')
    def paint(self,f,k,weather=(0,0,0)):
        key='Hardware' if k in trim else k
        if key not in self.slots:self.slots.append(key)
        f.material_index=self.slots.index(key)
        f.normal_update()
        axis=max(range(3),key=lambda i:abs(f.normal[i]))
        for loop in f.loops:
            pt=loop.vert.co
            u,v=[pt[i] for i in range(3) if i!=axis]
            if k in trim:
                uv=(.5+.49*math.tanh(.57*u),1-(trim.index(k)+.5+.455*math.tanh(v*.72))/5)
            else:
                scale={'Pavers':2.4,'Concrete':1.5,'Asphalt':5.75}.get(k,1)
                uv=(u/scale,v/scale)
            loop[self.uv].uv=uv
            loop[self.attr]=(*((weather(pt) if callable(weather) else weather)),1)
    def poly(self,k,pts,weather=(0,0,0)):
        vs=[self.bm.verts.new(p) for p in pts]
        self.paint(self.bm.faces.new(vs),k,weather)
    def solid(self,k,p,d,rot=I,n=0,taper=1):
        if n==-1:
            vs=bmesh.ops.create_icosphere(self.bm,subdivisions=1,radius=.5)['verts']
        elif n:
            vs=bmesh.ops.create_cone(self.bm,cap_ends=True,segments=n,radius1=.5,
                 radius2=.5*taper,depth=1)['verts']
        else:vs=bmesh.ops.create_cube(self.bm,size=1)['verts']
        bmesh.ops.transform(self.bm,matrix=Matrix.Translation(Vector(p))@rot.to_4x4()@Matrix.Diagonal((*d,1)),verts=vs)
        for f in {face for v in vs for face in v.link_faces}:self.paint(f,k)
    def box(self,k,x,y,z,w,d,h,angle=0):
        self.solid(k,(x,y,z),(w,d,h),basis(angle))
    def cyl(self,k,x,y,z,r,h,n=16,taper=1):
        self.solid(k,(x,y,z),(2*r,2*r,h),I,n,taper)
    def rod(self,k,a,b,r,n=8):
        a,b=Vector(a),Vector(b)
        if (b-a).length<.00001:return
        self.solid(k,(a+b)/2,(2*r,2*r,(b-a).length),Z.rotation_difference(b-a).to_matrix(),n)
    def line(self,k,pts,r,n=8):
        for a,b in zip(pts,pts[1:]):self.rod(k,a,b,r,n)
    def text(self,k,words,x,y,z,h,w,flat=False,angle=0,vertical=False):
        font=bpy.data.curves.new('mark','FONT')
        font.body=words
        font.align_x='CENTER'
        font.align_y='CENTER'
        font.resolution_u=2
        temp=bpy.data.objects.new('type',font)
        study.objects.link(temp)
        dg=bpy.context.evaluated_depsgraph_get()
        ev=temp.evaluated_get(dg)
        g=ev.to_mesh()
        scale=min(h/max(temp.dimensions.y,.01),w/max(temp.dimensions.x,.01))
        rot=basis(angle)@(I if flat else Matrix.Rotation(pi/2,3,'X'))
        if vertical:rot=rot@Matrix.Rotation(pi/2,3,'Z')
        pts=[Vector((x,y,z))+rot@v.co*scale for v in g.vertices]
        for p in g.polygons:self.poly(k,[pts[i] for i in p.vertices])
        ev.to_mesh_clear()
        bpy.data.objects.remove(temp,do_unlink=True)
        bpy.data.curves.remove(font)
    def finish(self,name,target):
        data=bpy.data.meshes.new(name)
        for m in self.slots:data.materials.append(M[m])
        self.bm.normal_update()
        self.bm.to_mesh(data)
        self.bm.free()
        data.update()
        obj=bpy.data.objects.new(name,data)
        target.objects.link(obj)
        return obj

catalog={}
def asset(key,g):
    o=g.finish(key,lib)
    catalog[key]=o
    o.asset_mark()
    return o
def bolts(g,r,z,count=6,x=0,y=0,material='zinc'):
    for i in range(count):
        a=2*pi*i/count
        g.cyl(material,x+r*cos(a),y+r*sin(a),z,.014,.017,6)

def hydrant(holly):
    g=Mesh()
    lid='white' if holly else 'yellow'
    g.cyl('iron',0,0,.026,.189,.052,16)
    g.cyl('yellow',0,0,.32,.123,.55)
    for i in range(10):
        a=i*pi/5
        g.cyl('yellow',.12*cos(a),.12*sin(a),.24,.013,.29,6)
    for z in [.077,.12,.591,.63]:
        g.cyl(lid if z>.61 else 'yellow',0,0,z,.17,.032)
        bolts(g,.145,z+.022,8,material='grit')
    for i in range(4):
        g.cyl(lid,0,0,.653+.032*i,[.15,.137,.114,.085][i],.033,20,[.92,.83,.75,.56][i])
    g.cyl('iron',0,0,.793,.036,.045,5)
    for x,y,r in [(0,-1,.05715),(-1,0,.03175),(1,0,.03175)]:
        def at(t):return (x*t,y*t,.443)
        for l,t,rad,k,n in [(.07,.189,r+.026,'yellow',16),(.186,.2,r+.039,'zinc',16),(.2,.235,r+.024,lid,16),(.235,.26,.026,lid,5)]:
            g.rod(k,at(l),at(t),rad,n)
        # Short alternating links follow the sag between the cap and barrel.
        for j in range(19):
            t=j/18
            u=.123+.09*t
            pos=Vector((x*u-y*.052,y*u+x*.052,.418-.17*sin(t*pi)))
            long=Vector((.09*x,.09*y,-.17*pi*cos(t*pi))).normalized()*.018
            lateral=Vector((-y,x,0))
            width=(lateral if j%2 else lateral.cross(long).normalized())*.009
            g.line('iron',[pos+cos(i*pi/3)*long+sin(i*pi/3)*width for i in range(7)],.0028,4)
    g.rod('orange',(.14,0,.64),(.19,0,1.84),.009)
    g.box('orange',.255,0,1.768,.15,.012,.114)
    g.box('white',.255,-.007,1.77,.14,.004,.02)
    asset('hydrant_holly' if holly else 'hydrant',g)

def lights():
    for key in ['lamp','pendant','bollard']:
        g=Mesh()
        g.cyl('Concrete',0,0,.035,.234,.07,8)
        g.cyl('black',0,0,.115,.20,.096,8)
        bolts(g,.16,.175,4)
        g.cyl('black',0,0,.343,.14,.38,12,.74)
        end=.89 if key=='bollard' else 3.61
        g.cyl('black',0,0,(end+.5)/2,.079,end-.5,14)
        for i in range(10):
            a=i*pi/5
            g.cyl('black',.077*cos(a),.077*sin(a),(end+.5)/2,.009,end-.52,5)
        for z in [.22,.49,.55,end-.13,end]:
            g.cyl('gold' if key=='bollard' and z==end-.13 else 'black',0,0,z,.112,.049)
        if key=='bollard':
            g.cyl('black',0,0,.926,.104,.048,16,.45)
        else:
            if key=='lamp':
                g.cyl('black',0,0,3.71,.116,.19,16,1.67)
                g.cyl('lamp',0,0,3.97,.18,.38,18,1.33)
                for i in range(8):
                    a=i*pi/4
                    g.rod('black',(.174*cos(a),.174*sin(a),3.8),(.24*cos(a),.24*sin(a),4.16),.011)
                g.cyl('black',0,0,4.22,.27,.14,18,.29)
                g.cyl('black',0,0,4.36,.059,.14,12,.1)
            else:
                g.line('black',[(0,-.40+.4*cos(pi*i/15),3.6+.48*sin(pi*i/15)) for i in range(16)],.035)
                g.line('black',[(0,-.31+.20*cos(.32*i),3.71+.13*sin(.32*i)) for i in range(19)],.019)
                g.cyl('black',0,-.8,3.56,.254,.146,18,.45)
                g.cyl('lamp',0,-.8,3.34,.08,.31,16,2.78)
            for z in [2.24,3.36]:g.rod('black',(0,0,z),(.72,0,z),.023)
            g.box('blue',.394,0,2.8,.561,.027,1.10)
            g.box('gold',.17,-.016,2.80,.035,.01,1.1)
            g.text('white','DOWNTOWN' if key=='lamp' else 'EAST END',.4,-.016,2.8,.136,1.,vertical=True)
            g.box('post',-.106,0,3.18,.077,.10,.18)
        asset(key,g)
    g=Mesh()
    g.box('Concrete',0,0,.06,.55,.55,.12)
    g.cyl('zinc',0,0,4.49,.147,8.92,14,.5)
    bolts(g,.18,.143,6)
    g.rod('zinc',(0,0,6.1),(0,-6.9,6.1),.089)
    g.rod('zinc',(0,0,7.01),(0,-3.4,6.1),.042)
    g.line('zinc',[(0,0,8.5),(0,-.61,8.94),(0,-2.31,9.1)],.048)
    g.box('zinc',0,-2.42,9.02,.36,.74,.17)
    g.box('lamp',0,-2.42,8.919,.27,.6,.045)
    for y in [-2.35,-5.65]:
        g.box('yellow',0,y,5.36,.205,.493,1.34)
        g.box('black',.121,y,5.36,.143,.428,1.27)
        for i,c in enumerate(['red','grit','go']):
            z=5.75-i*.39
            g.rod(c,(.184,y,z),(.205,y,z),.149,18)
            g.box('black',.29,y,z+.163,.238,.37,.025)
            for s in (-1,1):g.box('black',.28,y+s*.177,z+.053,.215,.021,.20)
    g.box('white',.074,-3.93,5.68,.082,2.15,.53)
    g.text('black','CLINTON AVE',.117,-3.93,5.68,.22,1.99,angle=pi/2)
    g.text('black','E MAIN ST',.031,-3.93,5.68,.217,1.96,angle=-pi/2)
    asset('mast',g)
    for key in ['push','ped','cabinet','utility']:
        g=Mesh()
        if key in ['cabinet','utility']:
            h=1.4 if key=='cabinet' else 1.19
            g.box('Concrete',0,0,.06,.69,.59,.12)
            g.box('zinc' if key=='cabinet' else 'green',0,0,h/2+.06,.60,.47,h-.12)
            for i in range(7):g.box('post',0,-.24,.32+i*.036,.37,.023,.014)
            g.box('iron',.223,-.255,.84,.026,.034,.13)
            g.box('paper',-.06,-.239,1,.22,.015,.115)
            g.text('black','RG&E' if key=='utility' else 'SIGNAL',-.06,-.25,1,.05,.187)
        else:
            h=1.1 if key=='push' else 3
            g.cyl('black',0,0,h/2,.064,h)
            g.cyl('iron',0,0,.046,.107,.092)
            if key=='push':
                g.box('yellow',0,-.082,.934,.16,.11,.295)
                g.rod('zinc',(0,-.13,.89),(0,-.156,.89),.055,14)
                g.text('black','>>',0,-.141,1.02,.049,.135)
            else:
                g.box('black',0,-.125,2.72,.58,.324,.53)
                g.box('post',0,-.31,2.72,.51,.06,.45)
                g.text('stop','12',.124,-.345,2.72,.156,.199)
                g.box('stop',-.125,-.346,2.68,.121,.012,.108)
                for i in range(4):
                    g.box('stop',-.17+i*.03,-.35,2.77,.021,.012,.115)
                g.rod('stop',(-.161,-.35,2.65),(-.226,-.35,2.747),.016)
                g.box('black',.187,0,2.72,.20,.40,.51)
                for a,b in [((0,2.796),(0,2.70)),((0,2.77),(.082,2.716)),((0,2.77),(-.082,2.714)),((0,2.70),(-.064,2.6)),((0,2.70),(.078,2.60))]:
                    g.rod('walk',(.291,*a),(.291,*b),.019)
                g.rod('walk',(.287,0,2.85),(.303,0,2.85),.037,12)
        asset(key,g)

def furniture():
    for key in ['bench','bench_steel']:
        g=Mesh()
        for j in range(10):
            y,z,tilt=(-.223+.093*j,.47+.009*(j-2)**2,0) if j<5 else (.215+(j-5)*.019,.551+.091*(j-5),1.37)
            g.solid('wood' if key=='bench' else 'black',(0,y,z),(1.8,.082,.047),Matrix.Rotation(tilt,3,'X'))
            for x in [-.788,.788]:
                g.rod('zinc',(x,y,z),(x,y-.029*sin(tilt),z+.029*cos(tilt)),.009,6)
        for x in [-.788,0,.788]:
            g.line('black',[(x,-.232,.05),(x,-.183,.427),(x,.178,.417),(x,.33,.963)],.042)
            g.rod('black',(x,.18,.41),(x,.22,.034),.043)
            g.line('black',[(x,-.19,.445),(x,-.212,.65),(x,-.162,.723),(x,.054,.733),(x,.242,.684)],.027)
            for y in [-.23,.22]:g.box('iron',x,y,.023,.15,.13,.046)
        asset(key,g)
    g=Mesh()
    for x in [-.35,.35]:
        g.cyl('zinc',x,0,.024,.084,.048)
        bolts(g,.057,.055,4,x)
    g.line('black',[(-.35,0,.039),(-.35,0,.73),(-.31,0,.804),(-.265,0,.825),(.265,0,.825),(.31,0,.804),(.35,0,.73),(.35,0,.039)],.025,12)
    asset('rack',g)
    g=Mesh()
    for x in [-.344,.344]:
        g.cyl('post',x,0,.378,.251,.69,24)
        for i in range(30):
            a=i*pi/15
            g.box('black',x+.271*cos(a),.271*sin(a),.38,.028,.042,.69,a)
        for z in [.052,.66,.746]:
            g.cyl('blue' if x>0 and z>.6 else 'black',x,0,z,.301,.071,28)
        # Annular rain hood with an open throat and a liner below.
        for i in range(28):
            a,b=i*pi/14,(i+1)*pi/14
            for r,z,u,h in [(.303,.77,.254,.844),(.254,.844,.163,.896),(.163,.896,.142,.896),(.142,.896,.142,.786)]:
                g.poly('black',[(x+r*cos(a),r*sin(a),z),(x+r*cos(b),r*sin(b),z),
                                (x+u*cos(b),u*sin(b),h),(x+u*cos(a),u*sin(a),h)])
        g.cyl('blind',x,0,.785,.142,.006)
        for angle in (-.61,.61):
            g.box('iron',x+.287*sin(angle),-.287*cos(angle),.35,.015,.014,.566,angle)
        g.rod('zinc',(x+.108,-.268,.51),(x+.108,-.296,.51),.022)

        for z in [.24,.543]:g.box('zinc',x-.136,-.244,z,.027,.048,.068)
        g.box('blue' if x>0 else 'post',x,-.284,.48,.30,.04,.126)
        g.text('white','RECYCLE' if x>0 else 'LITTER',x,-.307,.48,.056,.274)
    asset('bins',g)
    g=Mesh()
    g.cyl('Concrete',0,0,.375,.45,.75,8)
    g.cyl('soil',0,0,.753,.393,.022,8)
    for i in range(88):
        a=rand.random()*pi*2
        x,y=rand.uniform(.05,.32)*cos(a),rand.uniform(.05,.32)*sin(a)
        g.poly(rand.choice(['leaf','darkleaf','sage']),[(x-.017,y,.76),(x+.015,y+.02,.76),(x*1.5,y*1.5,rand.uniform(.91,1.28))])
        if i%4==0:g.solid(rand.choice(['white','gold','red']),(x,y,1.02),(.068,.068,.051),I,-1)
    asset('planter',g)
    g=Mesh()
    g.box('iron',0,0,.007,1.2,1.2,.014)
    for i in range(36):
        a=i*pi/18
        g.rod('black',(.21*cos(a),.21*sin(a),.017),(.53*cos(a),.53*sin(a),.017),.019,5)
    for r in [.22,.268,.538]:
        g.line('iron',[(r*cos(i*pi/18),r*sin(i*pi/18),.027) for i in range(37)],.011)
    g.box('blind',0,0,.017,.011,1.2,.009)
    g.cyl('soil',0,0,.014,.21,.027)
    g.cyl('bark',0,0,2.11,.116,4.22,10,.46)
    for i in range(12):
        a=i*2.4
        g.rod('bark',(0,0,.26),(.19*cos(a),.19*sin(a),.045),.039)
        tip=(1.26*cos(a),1.26*sin(a),4.6+.21*i)
        g.rod('bark',(0,0,2.69+.126*i),tip,.048)
        for j in range(22):
            x,y,z=[v+rand.uniform(-.99,.99) for v in tip]
            g.rod('bark',tip,(x,y,z),.021,5)
            for l in range(21):
                v=Vector((x,y,z))+Vector([rand.uniform(-.58,.58) for r in range(3)])
                t=rand.random()*2*pi
                u=Vector((.20*cos(t),.20*sin(t),rand.uniform(-.18,.19)))
                w=Vector((-.128*sin(t),.128*cos(t),rand.uniform(-.12,.13)))
                g.poly(rand.choice(['leaf','darkleaf','leaf','sage']),[v-u,v+w,v+u+Z*.04,v-w])
    asset('tree',g)

def signs():
    for key in ['street','parking','bus','pay']:
        g=Mesh()
        if key=='pay':
            g.box('post',0,0,.727,.37,.32,1.45)
            g.box('green',0,-.162,1.297,.33,.035,.225)
            g.text('white','P',0,-.184,1.30,.178,.15)
            g.box('screen',0,-.17,1.072,.245,.021,.146)
            g.text('black','PAY HERE',0,-.184,1.076,.039,.209)
            for i in range(12):
                g.box('zinc',-.073+.073*(i%3),-.173,.93-.045*(i//3),.055,.024,.033)
            g.solid('blue',(0,0,1.48),(.434,.385,.026),Matrix.Rotation(.146,3,'X'))
        else:
            g.box('zinc',0,0,1.33,.05,.05,2.66)
            for i in range(98):
                g.rod('blind',(0,-.025,i*.025+.07),(0,-.027,i*.025+.07),.006,6)
            if key=='bus':
                g.box('white',0,-.055,2.4,.417,.04,.60)
                g.box('blue',0,-.08,2.55,.393,.02,.213)
                g.text('white','RTS',0,-.093,2.56,.139,.33)
                g.box('lime',0,-.092,2.448,.399,.01,.031)
                g.text('blue','BUS STOP',0,-.083,2.349,.074,.375)
                g.text('post','  1    3    9  ',0,-.084,2.186,.09,.35)
            elif key=='street':
                for i,text in enumerate(['E MAIN ST','CLINTON AVE']):
                    g.box('white',0,-.052,2.67-i*.266,1.25,.038,.246)
                    g.box('blue' if P.historic else 'green',0,-.075,2.67-i*.266,1.224,.014,.216)
                    g.text('white',text,0,-.086,2.67-i*.266,.135,1.15)
            else:
                for i,words in enumerate(['NO\nPARKING\nANY TIME','2 HOUR\nPARKING\n8AM-6PM','ALTERNATE\nSIDE\nPARKING']):
                    z=2.6-i*.462
                    g.box('red' if i==0 else 'green',0,-.038,z,.3,.017,.45)
                    g.box('white',0,-.05,z,.281,.015,.424)
                    g.text('red' if i==0 else 'green',words,0,-.064,z,.29,.26)
        asset(key,g)
    g=Mesh()
    for x in [-1.754,1.754]:
        for y in [-.696,.696]:g.box('black',x,y,1.137,.074,.074,2.274)
        g.box('glass',x,0,1.19,.025,1.3,2.08)
    for x in [-.918,.918]:
        g.box('glass',x,.69,1.194,1.68,.033,2.089)
        g.box('paper',x,.65,1.32,.34,.022,.55)
        for i in range(10):g.box('blue',x,.633,1.465-i*.033,.285,.01,.008)
        g.text('green','RTS',x,.63,1.533,.063,.23)
    g.box('black',0,.675,1.11,.06,.06,2.22)
    for y in [-.72,.72]:g.box('black',0,y,2.21,3.6,.06,.125)
    for i in range(10):
        a=(i-4.5)*.085
        g.solid('glass',(0,1.8*sin(a),.55+1.8*cos(a)),(3.6,.157,.042),Matrix.Rotation(-a,3,'X'))
    for x in [-1.76,0,1.76]:
        g.line('black',[(x,1.8*sin(i*.085),.55+1.8*cos(i*.085)) for i in range(-5,6)],.032)
    for x in [-.92,.92]:g.box('black',x,.29,.22,.11,.34,.44)
    for y in [.143,.26,.377,.494]:g.box('black',0,y,.474,2.6,.106,.062)
    g.box('black',1.694,0,1.13,.11,1.26,1.91)
    g.box('lamp',1.628,0,1.13,.034,1.16,1.78)
    g.text('blue','ROC\nBOTTOM',1.604,0,1.26,.64,.964,angle=-pi/2)
    asset('shelter',g)
    g=Mesh()
    for i,c in enumerate(['blue','red','yellow']):
        x=(i-1)*.443
        g.box(c,x,0,.561,.418,.412,1.11)
        g.box('black',x,-.21,.73,.356,.03,.427)
        g.box('paper',x,-.235,.726,.294,.012,.335)
        g.text('post','WEEKLY',x,-.248,.83,.057,.263)
        g.box('zinc',x,-.26,.98,.32,.059,.031)
    g.line('iron',[(-.62,-.24,.32),(0,-.26,.248),(.62,-.24,.32)],.009)
    asset('papers',g)
    g=Mesh()
    g.cyl('bark',0,0,5,.182,10,12,.64)
    g.box('wood',0,0,9.26,.14,2.2,.14)
    for y in [-.94,0,.94]:g.cyl('glass',0,y,9.4,.082,.201)
    asset('woodpole',g)
    g=Mesh()
    g.box('brass',0,0,.66,.446,.077,.224)
    g.text('black','AUTO SPKR / STANDPIPE',0,-.043,.68,.061,.39)
    for x in [-.108,.108]:
        g.rod('brass',(x,0,.45),(x,-.186,.45),.074,12)
        g.rod('red',(x,-.187,.45),(x,-.232,.45),.085,12)
        g.line('brass',[(x,-.09,.44),(x,-.159,.303),(x,-.23,.445)],.005)
    asset('standpipe',g)

def drainage():
    for i,word in enumerate(['CITY OF ROCHESTER','PURE WATERS','RG&E']):
        g=Mesh()
        g.cyl('Concrete',0,0,.003,.469,.014,40)
        g.cyl('iron',0,0,.011,.343,.015,40)
        for r in [.288,.319]:
            g.line('blind',[(r*cos(j*pi/20),r*sin(j*pi/20),.02) for j in range(41)],.006,5)
        for j in range(-5,6):
            for t in range(-5,6):
                if t*t+j*j<30 and abs(t)>1:g.box('iron',j*.046,t*.046,.023,.033,.033,.009,.785)
        g.text('zinc',word,0,0,.023,.06,.534,flat=True)
        asset('manhole'+str(i),g)
    for key in ['drain','vault','hatch','tactile','tactile_rust']:
        g=Mesh()
        if key=='drain':
            g.box('Concrete',0,0,.004,1.12,.79,.009)
            g.box('blind',0,0,.01,.90,.6,.012)
            for i in range(14):g.box('iron',i*.066-.429,0,.019,.035,.60,.014)
            g.box('iron',0,0,.021,.9,.051,.019)
            g.box('blind',0,.338,.079,.916,.09,.15)
            g.box('iron',0,.328,.15,.97,.172,.033)
        elif key.startswith('tactile'):
            k='flag' if key=='tactile' else 'grit'
            g.box(k,0,0,.004,1.2,.609,.008)
            for j in range(20):
                for i in range(10):g.cyl(k,(j-9.5)*.059,(i-4.5)*.059,.011,.013,.006,8,.52)
        else:
            g.box('iron' if key=='hatch' else 'blind',0,0,.005,1.42,.76,.01)
            if key=='vault':
                for i in range(24):g.box('iron',i*.059-.68,0,.014,.032,.75,.013)
            else:
                for i in range(18):
                    for j in range(9):g.box('zinc',i*.076-.65,j*.08-.32,.012,.047,.012,.005,(-1)**(i+j)*.785)
            g.box('black',0,0,.022,.034,.76,.012)
        asset(key,g)
    g=Mesh()
    for i in range(8):
        g.solid('steam',(.049*sin(i),0,.16+.13*i),(.16+.058*i,.15+.055*i,.37),I,-1)
    asset('steam',g)

hydrant(False)
hydrant(True)
lights()
furniture()
signs()
drainage()
print('PROTOTYPES',len(catalog),flush=True)

# Sample the same station grid on every layer and across chunk borders.
L=P.length
def pt(s,d,z):
    x,y,_=R.frame(s,d)
    return (x,y,z)
def at(s,side,d,z):
    return pt(s,side*(P.curb_at(s)+d),z)
def depress(s,d):
    if d< -1.38:return 0
    h=0
    for station in (13.8,26.2,51.3,76.8):
        r=((s-station)/.48)**2+((d+.78)/.335)**2
        if r<1:
            h-=.046*(1-r)**.62
    return h
def face(g,k,points,side=1,weather=(0,0,0)):
    g.poly(k,points if side==1 else points[::-1],weather)
def salt(pt):
    return (.38,.9,.38)
def terrain(start,end,owner):
    road,curb,band,walk=[Mesh() for _ in range(4)]
    for side in (-1,1):
        for i in range(round((end-start)*10)):
            a=start+i/10
            b=a+.1
            edge=P.curb_at(a)
            track=P.lanes*P.lane-.72
            cuts=[0,.57,P.lane-.65,P.lane+.65,track,P.lane*P.lanes]
            cuts=sorted(set([d for d in cuts if d<min(P.curb_at(a),P.curb_at(b))-1.42]+
                        [min(P.curb_at(a),P.curb_at(b))-1.4]))
            for u,v in zip(cuts,cuts[1:]):
                face(road,'Asphalt',[pt(s,side*d,0) for s,d in [(a,u),(b,u),(b,v),(a,v)]],side,
                     (1. if P.bridge or abs(u-track)<.1 or abs(u-P.lane)<.9 else .16,.46,.23))
            for j in range(12):
                def edgept(s,k):
                    d=-1.4+1.4*k/12 if k else cuts[-1]-P.curb_at(s)
                    return at(s,side,d,depress(s,d))
                points=[edgept(a,j),edgept(b,j),edgept(b,j+1),edgept(a,j+1)]
                face(road,'pit' if min(p[2] for p in points)<-.017 else 'Asphalt',points,side,
                     (.2+.8*j/11,1,.3+.45*j/11))
            h=lambda s,d:P.height(s,d)
            cap='Concrete' if P.curb=='concrete' else ('rose' if P.curb=='medina' else 'granite')
            interval=30 if P.curb=='concrete' else 15
            joint=(round(a*10)+1)%interval==0
            def curbpt(s,k):
                chip=.027 if int(round(s*10))%37==14 else .0
                tilt=.009*sin(int((s+.01)/1.5)*4) if cap!='Concrete' else 0
                d=[0,0,.019+chip,.15][k]
                z=[-.03,max(0,h(s,0)-.025-chip),h(s,.02)+tilt-.38*chip,h(s,.15)][k]
                return at(s,side,d,z)
            for k in range(3):
                pts=[curbpt(a,k),curbpt(b,k),curbpt(b,k+1),curbpt(a,k+1)]
                face(curb,cap,pts,side,(.75,.33,.48))
                if joint:
                    jointpts=[curbpt(b-.009,k),curbpt(b,k),curbpt(b,k+1),curbpt(b-.009,k+1)]
                    face(curb,'grit',[(x,y-side*.001,z+.001) for x,y,z in jointpts],side)
            def paving(g,k,u,v):
                pts=[]
                for s,d in [(a,u),(b,u),(b,v),(a,v)]:
                    tilt=.004*sin(s*pi/1.5)*sin((d-.15-P.band)*pi/1.5) if g==walk else 0
                    pts.append(at(s,side,d,h(s,d)+tilt))
                face(g,k,pts,side,(.41,.20,.38))
            paving(band,'Pavers',.15,.15+P.band)
            u=.15+P.band
            while u<P.walk-.0001:
                v=min(u+1.5,P.walk)
                for j in range(3):
                    paving(walk,'Concrete',u+(v-u)*j/3,u+(v-u)*(j+1)/3)
                if v<P.walk-.01:
                    paving_line=[at(t,side,v,h(t,v)+.005) for t in [a,b]]
                    walk.rod('gum',*paving_line,.005,4)
                if round(a*10)%15==0:
                    walk.line('gum',[at(a,side,u+(v-u)*j/3,h(a,u+(v-u)*j/3)+.004) for j in range(4)],.004,4)
                u=v
        for i in range(int((end-start)*2.5)):
            s=rand.uniform(start,end)
            d=rand.uniform(P.band+.2,P.walk-.05)
            x,y,z=at(s,side,d,P.height(s,d))
            walk.cyl('gum',x,y,z+.006,rand.uniform(.007,.034),.002,7)
    for key,g in [('Road_Lanes',road),('Curb',curb),('Brick_Amenity_Band',band),('Concrete_Sidewalk',walk)]:
        g.finish(key+' '+str(start),owner)

def markings(start,end,owner):
    g=Mesh()
    def strip(a,b,y,w,k,z=.008,scuff=True):
        a,b=max(start,a),min(end,b)
        if b<=a:return
        n=max(1,math.ceil((b-a)/.43))
        for j in range(n):
            u=a+j*(b-a)/n
            v=a+(j+1)*(b-a)/n
            g.poly(k,[pt(s,d,z) for s,d in [(u,y-w/2),(v,y-w/2),(v,y+w/2),(u,y+w/2)]])
            if scuff:
                for _ in range(max(1,int(w*9))):
                    x=rand.uniform(u,v)
                    d=y+rand.uniform(-.5,.5)*w
                    g.poly('gum',[pt(x,d,z+.001),pt(min(x+.092,v),d-.009,z+.001),pt(x,d+.017,z+.001)])
    for side in (-1,1):
        strip(4,L-4,side*.107,.093,'gold')
        for i in range(1,P.lanes):
            for s in range(5,L-5,8):strip(s,min(s+3,L-4),side*P.lane*i,.122,'paint')
        y=side*P.lane*P.lanes
        if P.bike:
            strip(3,L-3,y,.12,'paint')
            strip(10,L-10,y+side*P.bike,.12,'paint')
            for x in range(12,L-9,28):
                if not start<=x<end:continue
                d=y+side*P.bike/2
                strip(x-1,x+1,d,P.bike-.2,'bike',.006,False)
                def stroke(coords,r=.036):
                    g.line('paint',[pt(x-u*side,d+v*side,.013) for u,v in coords],r,5)
                for dy in [-.321,.321]:
                    stroke([(-.31+.166*sin(i*pi/8),dy+.166*cos(i*pi/8)) for i in range(17)],.025)
                stroke([(-.31,-.32),(.02,-.128),(-.31,.04),(-.31,-.32),(.02,.14),(-.31,.32)])
                stroke([(.02,-.127),(.09,-.16),(.09,-.244)])
                stroke([(.02,.14),(.07,.14),(.07,.24)])
                stroke([(.27,0),(.86,0)])
                stroke([(.57,-.22),(.86,0),(.57,.22)])
        for s in range(11,L-10,6):
            if P.parking:strip(s,s+.103,side*(P.half-1.2),2.26,'paint')
    width=P.lane*P.lanes+P.bike
    strip(3.9,4.5,width/2,width-.23,'paint')
    strip(L-4.5,L-3.9,-width/2,width-.23,'paint')
    strip(.30,2.70,0,2*width,'Pavers',.007,False)
    for s in [.30,2.52]:strip(s,s+.18,0,2*width,'paint',.011)
    for i in range(-int(width/1.17),int(width/1.17)+1):
        strip(L-2.7,L-.30,i*1.17,.6,'paint')
    # Shallow, independent surface repairs and flexible sealant strips.
    for s in range(17,L-4,32):
        strip(s,s+2.14,0,2*(P.half-.49),'patch',.003,False)
        for x in (s,s+2.125):strip(x,x+.029,0,2*(P.half-.49),'blind',.005,False)
    for side in (-1,1):
        for j in range(4):
            s=rand.uniform(start+.4,end-3)
            d=side*rand.uniform(.62,P.lane*P.lanes-.35)
            pts=[]
            for i in range(28):
                d+=rand.uniform(-.096,.096)
                pts.append(pt(s,d,.005))
                s+=rand.uniform(.078,.22)
                if s>end-.18:break
            g.line('blind',pts,.019,5)
            for i in range(3,len(pts)-3,5):
                x,y,z=pts[i]
                g.line('blind',[pts[i-2],(x-.13,y+.17,z),(x+.114,y+.226,z),pts[i+2]],.011,4)
    g.finish('Markings and repairs '+str(start),owner)

for s in range(0,L,P.chunk):
    chunk=collection('%03d to %03d m'%(s,s+P.chunk),street)
    terrain(s,s+P.chunk,chunk)
    markings(s,s+P.chunk,chunk)
manifest=[]
def instance(key,s,side,d,z,angle=0,tilt=0):
    x,y,a=R.frame(s,side*(P.curb_at(s)+d))
    o=bpy.data.objects.new(key,catalog[key].data)
    props.objects.link(o)
    o.location=x,y,z
    o.rotation_euler=(tilt,0,a+(pi if side<0 else 0)+angle)
    manifest.append(dict(asset=key,station=s,side=side,offset=d,position=[x,y,z],yaw=o.rotation_euler.z))
    return o
rows=sockets(P)
for i,r in enumerate(rows):
    key,s,side,d=r['kind'],r['s'],r['side'],r['offset']
    if key=='hydrant' and P.transit:key='hydrant_holly'
    if key=='lamp' and s>32:key='pendant'
    if key=='bench' and s>33:key='bench_steel'
    o=instance(key,s,side,d,P.height(s,d),pi if key in ('bench','bench_steel','bins','rack') else 0)
    if key in ['lamp','pendant','mast','parking','street','bus']:
        g=Mesh()
        for j in range(14):
            a=rand.uniform(0,2*pi)
            radius=rand.uniform(.103,.269)
            g.cyl('grit',o.location.x+radius*cos(a),o.location.y+radius*sin(a),.154,rand.uniform(.008,.035),.002,7)
        g.finish('Footing grit',props)
for side in (-1,1):
    for s in (1.5,L-1.5):
        instance('tactile' if side>0 else 'tactile_rust',s,side,.469,.0395,tilt=math.atan(1/12))
    for j,s in enumerate(range(11,L-5,25)):
        instance('drain',s,side,-.38,0)
        instance('manhole'+str(j%3),s+2,side,-P.half+P.lane*min(1.31,P.lanes-.42),0)
        g=Mesh()
        for i in range(63):
            x,y,z=at(s+rand.uniform(-.66,.66),side,rand.uniform(-.78,-.12),.039)
            if i%4==0:g.box('paper',x,y,z,.034,.007,.007,rand.random()*pi)
            elif i%3==0:
                g.poly('leafdry',[(x-.034,y,z),(x,y-.032,z+.01),(x+.06,y+.013,z),(x+.014,y+.038,z+.02)])
            else:g.cyl('ash',x,y,z,.009,.007,5)
        g.finish('Drain litter',props)
    for x,key in [(15,'hatch'),(32,'vault'),(47,'hatch')]:
        if x<L-6:
            instance(key,x,side,P.walk-.68,.155)
            if P.salt and key=='vault':instance('steam',x,side,P.walk-.68,.17)
    if side==1 and L>=30 and P.walk-P.band>=2.75:
        if opt.sibley:instance('standpipe',16,1,P.walk-.045,.15)
        if P.walk>=3.96:instance('utility',24.5,1,P.walk-.38,.15)
    poles=[q for q in manifest if q['side']==side and q['asset']=='woodpole']
    if len(poles)>1:
        g=Mesh()
        for a,b in zip(poles,poles[1:]):
            for d in (-.94,0,.94):
                g.line('blind',[at(a['station']+(b['station']-a['station'])*i/24,side,a['offset']+d,9.64-.74*sin(i*pi/24)) for i in range(25)],.017)
        g.finish('Cable runs',props)
lib.hide_render=True
lib.hide_viewport=True
(out/'sockets.json').write_text(json.dumps(dict(profile=vars(P),controls=R.ctrl,placements=manifest,clearance_checks=rows),indent=2))
print('STREET',len(manifest),flush=True)

def bind_ao(path):
    # GLB metallicRoughnessTexture carries AO in red. Declare its second use
    # explicitly so stock glTF engines sample that channel.
    raw=path.read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+n])
    for mat in doc['materials']:
        pbr=mat.get('pbrMetallicRoughness',{})
        if mat['name'] in ('Asphalt','Hardware','Concrete','Pavers'):
            mat['occlusionTexture']=dict(pbr['metallicRoughnessTexture'])
    # Text glyphs have overlapping UVs. Tangents serve only normal-mapped
    # surfaces. Do not pass undefined frames to the renderer for flat labels.
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            if 'normalTexture' not in doc['materials'][prim['material']]:
                prim['attributes'].pop('TANGENT',None)
    buf=json.dumps(doc,separators=(',',':')).encode()
    buf+=b' '*((-len(buf))%4)
    body=struct.pack('<I4s',len(buf),b'JSON')+buf+raw[20+n:]
    path.write_bytes(struct.pack('<4sII',b'glTF',2,len(body)+12)+body)

def export():
    # GLB core PBR compatibility. Blender retains the full world-space layers.
    # Split cylinder caps on export only. MikkTSpace requires tris and quads.
    for data in {obj.data for obj in [*street.all_objects,*lib.objects]}:
        bm=bmesh.new()
        bm.from_mesh(data)
        caps=[f for f in bm.faces if len(f.verts)>4]
        if caps:
            bmesh.ops.triangulate(bm,faces=caps)
            bm.to_mesh(data)
            data.update()
        bm.free()
    def glb(path):
        bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,
            export_texcoords=True,export_tangents=True,export_normals=True,export_materials='EXPORT',export_yup=True,
            export_vertex_color='NONE',export_attributes=False,export_image_format='AUTO',export_animations=False)
        bind_ao(path)
    for key in ['Hardware','Concrete','Asphalt','Pavers']:
        tree=M[key].node_tree
        bs=tree.nodes.get('Principled BSDF')
        albedo=next(n for n in tree.nodes if n.type=='TEX_IMAGE' and '_Albedo' in n.image.name)
        sep=next(n for n in tree.nodes if n.bl_idname=='ShaderNodeSeparateColor')
        tree.links.new(albedo.outputs[0],bs.inputs['Base Color'])
        tree.links.new(sep.outputs[1],bs.inputs['Roughness'])
    bpy.ops.object.select_all(action='DESELECT')
    for obj in street.all_objects:obj.select_set(True)
    glb(out/'Rochester_Street.glb')
    bpy.ops.object.select_all(action='DESELECT')
    lib.hide_viewport=False
    bpy.context.view_layer.update()
    for i,obj in enumerate(catalog.values()):
        obj.location=((i%7)*5,(i//7)*8,0)
        obj.select_set(True)
    glb(out/'Rochester_Props.glb')
    for obj in catalog.values():obj.location=(0,0,0)
    lib.hide_viewport=True

def presentation():
    if opt.sibley:
        with bpy.data.libraries.load(str(opt.sibley.resolve())) as (src,dst):
            dst.collections=[n for n in src.collections if n in ('Base_5Story','Tower_12Story','Clock_Tower','Storefronts','Roof_Details')]
        for c in dst.collections:
            obj=bpy.data.objects.new('Context '+c.name,None)
            obj.instance_type='COLLECTION'
            obj.instance_collection=c
            obj.location=(0,P.walk+P.half,.15)
            study.objects.link(obj)
    g=Mesh()
    g.box('Concrete',L/2,0,-.146,L+220,160,.212)
    for side in [-1,1]:
        for i in range(L*2):
            pts=[at(s,side,d,.146) for s,d in [(i/2,P.walk),((i+1)/2,P.walk),((i+1)/2,P.walk+7),(i/2,P.walk+7)]]
            face(g,'Concrete',pts,side)
    g.finish('Study surround',study)
    sc.world=bpy.data.worlds.new('Rochester daylight')
    sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.58,.73,.96,1)
    bg.inputs[1].default_value=.82
    sun=bpy.data.lights.new('December sunlight','SUN')
    sun.energy=4.6
    sun.color=(1,.85,.70)
    sun.angle=.055
    ob=bpy.data.objects.new('Sun',sun)
    study.objects.link(ob)
    ob.rotation_euler=Vector((.65,.62,-.73)).to_track_quat('-Z','Y').to_euler()
    views=[('Crossing',(-6,-1.7,1.75),(13,9.4,3.4),29),
           ('Hydrant',(2.98,6.19,1.13),(4.44,8.9,.82),39),
           ('Shelter',(22,3,1.72),(29,11.49,1.56),38),
           ('Block',(-28,-57,31),(38,12,15),31),
           ('Furniture',(9.29,7.98,1.51),(15.2,11.35,.98),37),
           ('Approach',(22,1.65,1.55),(4,6.7,3.16),38)]
    cameras=[]
    for name,pos,aim,lens in views:
        cam=bpy.data.cameras.new(name)
        cam.lens=lens
        o=bpy.data.objects.new(name,cam)
        study.objects.link(o)
        o.location=pos
        o.rotation_euler=(Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        cameras.append(o)
    sc.camera=cameras[0]
    sc.render.engine='CYCLES'
    sc.cycles.samples=opt.samples
    sc.cycles.use_denoising=False
    sc.cycles.max_bounces=4
    sc.render.resolution_percentage=100
    sc.render.resolution_x=opt.width
    sc.render.resolution_y=round(opt.width*.625)
    sc.render.image_settings.file_format='PNG'
    for a in bpy.context.screen.areas:
        if a.type=='VIEW_3D':
            view=a.spaces.active
            view.region_3d.view_distance=58
            view.region_3d.view_location=(30,4,2)
            view.region_3d.view_perspective='CAMERA'
            view.shading.color_type='MATERIAL'
    return cameras
cameras=presentation()
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Rochester_Street.blend'),compress=True)
if opt.render:
    for camera in cameras:
        sc.camera=camera
        sc.render.filepath=str(out/(camera.data.name+'.png'))
        bpy.ops.render.render(write_still=True)
if opt.glb:export()
