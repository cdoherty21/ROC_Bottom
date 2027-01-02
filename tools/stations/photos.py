"""Builds the shop pictures (shelves, coolers, pump, floor) from openly licensed photographs.

    python3 tools/stations/photos.py <folder for the downloaded originals>

Sources: the Open Images dataset, photographs by Flickr users under CC BY 2.0. Originals stay out of the repository; only the cropped,
straightened and retouched pieces are kept, with author, title, link and licence per photograph in cloud/stations/credits.json.
Brick, block, render and wood are Poly Haven photographs (CC0).
They are real shops and a real pump, but not the Rochester ones. Lettering on packets is softened, and the brand on the pump is painted out.
"""
import csv, json, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.path.join(ROOT, 'cloud', 'stations')
SRC = json.load(open(os.path.join(OUT, 'credits.json')))['photos']; RAW = sys.argv[1]

def photo(pid):
    p = os.path.join(RAW, pid + '.jpg')
    if not os.path.exists(p):
        with urllib.request.urlopen(f"https://open-images-dataset.s3.amazonaws.com/{SRC[pid]['split']}/{pid}.jpg", timeout=60) as r, open(p, 'wb') as f: f.write(r.read())
    return Image.open(p).convert('RGB')

def warp(im, quad, size):
    """Straighten a quad (top left, top right, bottom right, bottom left) to size."""
    w, h = size; A, b = [], []
    for (x, y), (u, v) in zip([(0, 0), (w, 0), (w, h), (0, h)], quad):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    return im.transform(size, Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(b, float)).tolist(), Image.BICUBIC)

def balance(im, k=.55, mean=None):
    """Pull the light toward neutral, so photos from different shops sit under the same ceiling lights."""
    a = np.asarray(im, float); top = np.percentile(a.reshape(-1, 3), 96, axis=0); a *= 1 + k * (top.max() / top - 1)
    if mean: a *= mean / max(1, a.mean())
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))

def soften(im, n=5):
    """Packets keep their shape and colour; small print and brand names do not stay readable."""
    return im.filter(ImageFilter.MedianFilter(n)).filter(ImageFilter.UnsharpMask(1.6, 60, 2))

# Goods, measured on each photo drawn 956 wide (or 716 tall): a box, or four corners. Each piece is one shelf of goods without its rail.
GOODS = {
 'bags': [('2fb96a23a8239ab0', (0, 124, 716, 244)), ('2fb96a23a8239ab0', (0, 588, 716, 694))],
 'snacks': [('2fb96a23a8239ab0', (0, 264, 716, 345)), ('3cf219c45c1c7f56', (0, 138, 428, 276))],
 'boxes': [('37ce9a6cc1c5068f', (422, 188, 812, 178, 812, 276, 422, 270)), ('0ad1ff2509157d07', (365, 78, 530, 62, 530, 118, 365, 134)), ('0ad1ff2509157d07', (365, 145, 768, 128, 768, 205, 365, 206)), ('37ce9a6cc1c5068f', (320, 300, 812, 307, 812, 393, 320, 371))],
 'tins': [('42b640231de88906', (0, 142, 955, 232)), ('42b640231de88906', (0, 236, 955, 322))],
 'cans': [('01a011d1c5ce42d8', (0, 30, 465, 151)), ('01a011d1c5ce42d8', (478, 182, 952, 293)), ('01a011d1c5ce42d8', (504, 38, 952, 150)), ('01a011d1c5ce42d8', (478, 320, 952, 424))],
 'bottles': [('01a011d1c5ce42d8', (0, 520, 463, 706)), ('5a35ae8804f9177a', (60, 468, 726, 664)), ('01a011d1c5ce42d8', (0, 374, 463, 488))],
 'small': [('5a35ae8804f9177a', (68, 184, 860, 281)), ('01a011d1c5ce42d8', (474, 577, 952, 706)), ('01a011d1c5ce42d8', (474, 449, 952, 546))],
 'packs': [('37ce9a6cc1c5068f', (322, 402, 808, 420, 808, 526, 322, 484)), ('0ad1ff2509157d07', (428, 226, 672, 224, 672, 297, 428, 289)), ('37ce9a6cc1c5068f', (10, 385, 285, 396, 285, 462, 10, 442))],
 'candy': [('3cf219c45c1c7f56', (0, 297, 428, 426)), ('33bca05f765b4a36', (500, 345, 878, 375, 878, 520, 500, 478)), ('3cf219c45c1c7f56', (0, 442, 428, 551))],
}
ROWS = {'bags': [16, 180], 'snacks': [204, 170], 'boxes': [382, 160], 'tins': [550, 170], 'cans': [728, 170], 'bottles': [906, 230], 'small': [1144, 170], 'packs': [1322, 150], 'candy': [1480, 150]}  # must match station3d.js
W, H = 2048, 1640

def quad(im, q):
    k = im.width / min(956, 716 * im.width / im.height); q = [v * k for v in q]
    return [(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3])] if len(q) == 4 else list(zip(q[::2], q[1::2]))

def goods():
    sheet = Image.new('RGB', (W, H), (255, 255, 255))
    for kind, pieces in GOODS.items():
        y, h = ROWS[kind]; x = i = 0
        while x < W:
            pid, q = pieces[i % len(pieces)]; im = photo(pid); c = quad(im, q); wide = (c[1][0] - c[0][0] + c[2][0] - c[3][0]) / 2; tall = (c[3][1] - c[0][1] + c[2][1] - c[1][1]) / 2
            w = round(wide * h / tall); piece = soften(balance(warp(im, c, (w, h)), mean=104)); sheet.paste(piece, (x, y)); x += w; i += 1
        sheet.paste(sheet.crop((0, y, W, y + 1)).resize((W, 4)), (0, y - 4)); sheet.paste(sheet.crop((0, y + h - 1, W, y + h)).resize((W, 4)), (0, y + h)) # bleed for the mip levels
    sheet.save(os.path.join(OUT, 'goods.webp'), quality=82, method=6)

def pump():
    """Left: the black console as photographed. Middle: the lower front, in grey so the game can colour it. Right: a brushed steel side."""
    im = photo('e47e8bae1048a3bf'); k = im.width / 956; sheet = Image.new('RGB', (1024, 512), (128, 128, 128)); at = lambda *q: [(x * k, y * k) for x, y in q]
    top = warp(im, at((389, 265), (619, 265), (619, 386), (389, 384)), (480, 252)); top.paste(top.crop((330, 18, 364, 68)), (436, 18)); sheet.paste(top.filter(ImageFilter.UnsharpMask(1.2, 60, 2)), (0, 0))
    low = np.asarray(warp(im, at((389, 385), (619, 387), (615, 596), (386, 594)), (480, 436)), float).copy(); g = low.max(axis=2); flat = np.array(Image.fromarray(g.astype('uint8')).filter(ImageFilter.GaussianBlur(2)), float)
    g[6:148, 4:356] = 66 + np.random.default_rng(3).normal(0, .8, (142, 352)) + np.linspace(3, -3, 142)[:, None]  # the brand panel, painted out
    g[:112, 436:] = np.minimum(g[:112, 436:], 26); w = np.clip((g - 40) / 26, 0, 1); g = g * .9 * (1 - w) + np.clip(g * 3.3, 0, 232) * w; grey = Image.fromarray(np.clip(g, 0, 255).astype('uint8')).convert('RGB'); sheet.paste(grey, (488, 0)); del flat
    steel = warp(im, at((286, 374), (370, 374), (370, 590), (286, 590)), (48 * 1, 436)).convert('L').point(lambda v: min(255, int(v * 2.1))).convert('RGB'); sheet.paste(steel, (976, 0)); sheet.paste(warp(im, at((286, 374), (370, 374), (370, 590), (286, 590)), (480, 252)).convert('L').point(lambda v: min(255, int(v * 2.1))).convert('RGB'), (0, 258))
    sheet.save(os.path.join(OUT, 'pump.webp'), quality=88, method=6)

def flat(name, pid, corners, size, mean, colour):
    """A repeating square of floor or ceiling: straightened on the joints of the real tiles, with the uneven light and some of the colour cast taken out."""
    im = photo(pid); k = im.width / 956; a = np.asarray(warp(im, [(x * k, y * k) for x, y in corners], (size, size)), float)
    a = np.pad(a, ((size, size), (size, size), (0, 0)), 'symmetric'); wide = np.asarray(Image.fromarray(a.mean(axis=2).astype('uint8')).filter(ImageFilter.GaussianBlur(size / 5)), float)[:, :, None]; a = (a / wide * mean)[size:-size, size:-size]
    g = a.mean(axis=2, keepdims=True); a = np.clip(g + (a - g) * colour, 0, 255)
    Image.fromarray(a.astype('uint8')).save(os.path.join(OUT, name + '.webp'), quality=86, method=6)

HAVEN = {'brick-red': ('red_brick', 1.0, 128), 'brick-dark': ('red_brick_03', 1.1, 112), 'block': ('brick_wall_003', 1.0, 158), 'render': ('white_plaster_02', .35, 222)}

def haven(name):
    """A surface from Poly Haven (CC0), 1024 pixels across."""
    p = os.path.join(RAW, 'haven-' + name + '.jpg'); get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'game-asset-tool/1.0'}), timeout=60).read()
    if not os.path.exists(p):
        f = json.loads(get('https://api.polyhaven.com/files/' + name)); k = next(k for k in f if k.lower().startswith('diff') or k.lower() == 'color')
        with open(p, 'wb') as o: o.write(get(f[k]['1k']['jpg']['url']))
    return Image.open(p).convert('RGB')

def walls():
    for out, (name, colour, mean) in HAVEN.items():
        a = np.asarray(haven(name), float); g = a.mean(axis=2, keepdims=True); a = g + (a - g) * colour
        if out == 'render': b = np.pad(a, ((256, 256), (256, 256), (0, 0)), 'wrap'); a = a / np.asarray(Image.fromarray(b.mean(axis=2).astype('uint8')).filter(ImageFilter.GaussianBlur(40)), float)[256:-256, 256:-256, None]  # no blotches to repeat
        a = a / a.mean() * mean  # render is near white: it takes its paint from the site
        Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(os.path.join(OUT, out + '.webp'), quality=80, method=6)
    wood = haven('ash_veneer').resize((256, 256), Image.LANCZOS); sheet = Image.new('RGB', (2048, 250))  # 8 m of counter front, 1 m high
    for i in range(8): sheet.paste((wood if i % 2 == 0 else wood.transpose(Image.FLIP_LEFT_RIGHT)).crop((0, 3, 256, 253)), (i * 256, 0))
    sheet.save(os.path.join(OUT, 'wood.webp'), quality=82, method=6)

if __name__ == '__main__':
    os.makedirs(RAW, exist_ok=True); goods(); pump(); walls()
    flat('floor', '064e5cfaa911ab53', [((180 + x / 2) / 1.0711, (500 + y / 2) / 1.0711) for x, y in [(559, 230), (1021, 230), (1101, 490), (493, 490)]], 512, 188, .55)
    flat('ceiling', '54a79d702b21b583', [(x / 1.0711, y / 1.0711) for x, y in [(161, 83), (647, 153), (583, 253), (190, 215)]], 512, 214, .3)
