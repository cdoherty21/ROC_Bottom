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
