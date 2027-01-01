from PIL import Image,ImageEnhance,ImageFilter,ImageOps
# Quadrilateral in visible review at 1000px width, scaled to source 1:1.
# The crop rectifies only the optical assembly or grille texture, no plate,
# branding, person, backdrop or car-specific identifying information.
def crop(name,source,corners,size,brightness=1.0,sat=1.):
 im=Image.open('tmp/camry-'+source+'.jpg').convert('RGB');s=im.width/1000
 pts=tuple(float(x)*s for p in corners for x in p)
 im=im.transform(size,Image.Transform.QUAD,pts,resample=Image.Resampling.BICUBIC)
 im=ImageEnhance.Color(im).enhance(sat);im=ImageEnhance.Brightness(im).enhance(brightness)
 im.save('work/photos/'+name+'.jpg',quality=90,optimize=True,subsampling=0)
 print(name,im.size)
# QUAD order: upper left, lower left, lower right, upper right.
crop('sedan_head','front',[(357,233),(397,303),(639,300),(607,270)],(384,96),1.0,.72)
crop('sedan_tail','rear',[(436,183),(410,249),(586,235),(610,200)],(384,96),.85,.9)
crop('sedan_grille','front',[(625,410),(602,467),(655,458),(681,397)],(128,128),1.3,.4)
# Atlas coordinates are the corresponding bounded UV rectangles in car_core.
import io,base64
atlas=Image.new('RGB',(512,512),'#141519')
for name,(x,y) in [('sedan_head',(8,8)),('sedan_tail',(8,120)),('sedan_grille',(8,232))]:
 im=Image.open('work/photos/'+name+'.jpg');w,h=im.size;atlas.paste(im,(x,y))
 atlas.paste(im.crop((0,0,w,1)).resize((w,4)),(x,y-4));atlas.paste(im.crop((0,h-1,w,h)).resize((w,4)),(x,y+h))
 atlas.paste(im.crop((0,0,1,h)).resize((4,h)),(x-4,y));atlas.paste(im.crop((w-1,0,w,h)).resize((4,h)),(x+w,y))
b=io.BytesIO();atlas.save(b,format='JPEG',quality=91,subsampling=0,optimize=True)
open('car_photo_optics.mjs','w').write('// Derived CC0 optical materials; VistaSunset, 2015 Toyota Camry front/rear. See docs/PHOTO_CONTOUR_SEDAN.md.\nexport const CAR_PHOTO_ATLAS="data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()+'";\n')
