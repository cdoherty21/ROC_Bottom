"""Bake the reviewed, fixed April 2025 Liberty Pole reference set on the CPU."""
import json
import threading
from io import BytesIO
from pathlib import Path

from PIL import Image
from tools.sibley_photos import project
from tools.asset_sources import mapillary_token
import world_photo_cache as photos
import world_store
import world_detail
import world_facades

# Control points in the 2048px originals. Panorama samples use local tangent
# planes before the planar perspective fit. Only the entry uses a perspective frame.
FRAMES = {
    'triangle': ('638635625703681', [(1904,171),(2100,151),(2099,559),(1906,553)], (288,640)),
    'point': ('1327792741663754', [(1468,1),(1645,1),(1646,852),(1459,826)], (216,952)),
    'bank': ('1154174522846569', [(814,427),(1007,397),(1005,551),(816,546)], (576,400)),
    'door': ('3243974842420689', [(1233,419),(1306,419),(1303,541),(1234,541)], (320,384)),
    'franklin': ('3243974842420689', [(1102,454),(1210,430),(1210,537),(1102,531)], (640,360)),
    'end': ('1198467985194084', [(1659,291),(1693,238),(1694,479),(1659,486)], (192,544)),
    'pier': ('1198467985194084', [(1720,235),(1738,242),(1738,479),(1720,478)], (96,704)),
}


def rectify(im, corners, size):
    """Resample a spherical camera onto the plane spanned by four measured rays."""
    import numpy as np
    from tools.roc_video_facades import homography
    w,h = size
    angles = np.array(corners) * (2*np.pi / im.width)
    yaw, pitch = angles[:,0], np.pi/2-angles[:,1]
    yaw0 = yaw.mean()
    x = np.tan(yaw-yaw0)
    y = -np.tan(pitch)/np.cos(yaw-yaw0)
    a,b,c,d,e,f,g,k = homography(list(zip(x,y)), [(0,0),(w,0),(w,h),(0,h)])
    v,u = np.mgrid[:h,:w].astype(float)
    den = g*u+k*v+1
    tx,ty = (a*u+b*v+c)/den,(d*u+e*v+f)/den
    col = ((np.arctan(tx)+yaw0) * im.width/(2*np.pi)) % im.width
    row = np.clip((np.pi/2+np.arctan2(ty,np.hypot(1,tx)))*im.height/np.pi,0,im.height-1)
    i,j = col.astype(int),row.astype(int)
    rgb = np.asarray(im,dtype=np.float32)
    def linear(index):
        return rgb[index,i]*(1-(col-i))[...,None]+rgb[index,(i+1)%im.width]*(col-i)[...,None]
    return Image.fromarray(np.rint(linear(j)*(1-(row-j))[...,None]+linear(np.minimum(j+1,im.height-1))*(row-j)[...,None]).astype('uint8'))


def install(directory=None):
    token = None if directory else mapillary_token()
    area = world_store.project(*world_detail.SPAWN)
    if directory:
        index = {r['image_id']:r for r in json.loads((Path(directory)/'attribution.json').read_text())}
    credits, tiles = {}, {}
    for name,(key,corners,size) in FRAMES.items():
        if directory:
            row = index[key]
            path = Path(directory)/(key+'.jpg')
            meta = dict(creator=row['creator'], captured_at=row['captured_at_ms'],
                        geometry=dict(coordinates=row['coordinates']),compass_angle=row.get('compass_angle'))
        else:
            meta = photos.cached(key,area)
            if not meta:
                if not token:
                    raise ValueError('Save your Mapillary client token in Studio first.')
                photos.fetch_one(key,area,token)
                meta = photos.cached(key,area)
            path = photos.paths(key)[0]
        if not meta or not photos.inside(meta,area) or meta.get('creator')!='Lanka6359':
            raise ValueError('Camera location or attribution changed. Review this source again.')
        with Image.open(BytesIO(path.read_bytes())) as source:
            if source.size != (2048,1536 if name=='point' else 1024):
                raise ValueError('Camera resolution changed. Review registration before baking.')
            image = source.convert('RGB')
        tiles[name] = (project if name=='point' else rectify)(image,corners,size)
        # Remove foreground obstructions from the repeated patches.
        if name == 'triangle':
            tile = tiles[name]
            tile.paste(tile.crop((210,300,288,640)).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (0,300))
            tile.paste(tile.crop((90,547,150,625)), (35,547))
            tile.paste(tile.crop((90,547,150,625)), (186,547))
        if name == 'franklin':
            tile = tiles[name]
            tile.paste(tile.crop((342,200,635,360)), (41,200))
        credits[name] = dict(source='https://www.mapillary.com/app/?pKey='+key,
            creator=meta['creator'], captured_at=meta['captured_at'], location=meta.get('geometry'),
            heading=meta.get('compass_angle'), license='https://creativecommons.org/licenses/by-sa/4.0/',
            changes='Rectified facade crop. Some bays repeat. Approximate alignment.')
    for name,tile in tiles.items():
        target = world_facades.tile_path('lp25_'+name)
        buf = BytesIO()
        tile.save(buf,format='JPEG',quality=94,subsampling=0)
        target.parent.mkdir(parents=True,exist_ok=True)
        photos.atomic_write(target,buf.getvalue())
    photos.atomic_write(target.parent/'lp25_credits.json',json.dumps(credits,indent=2).encode())



_lock = threading.Lock()
_running = False
_error = None


def status():
    with _lock:
        if _running:
            return {'state': 'running'}
        if _error:
            return {'state': 'error', 'error': _error}
        ready = all(world_facades.tile_path('lp25_' + s).is_file() for s in FRAMES)
        return {'state': 'installed' if ready else 'available'}


def _run():
    global _running, _error
    try:
        install()
    except Exception as exc:
        with _lock:
            _error = 'Check the local Mapillary token and connection or use the offline pack. ' + type(exc).__name__
    finally:
        with _lock:
            _running = False


def start():
    global _running, _error
    with _lock:
        if not _running:
            _running, _error = True, None
            threading.Thread(target=_run, daemon=True).start()
    return status()


if __name__ == '__main__':
    install()
