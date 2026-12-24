"""Make the game's asphalt grain (vendor/asphalt-grain.jpg, vendor/asphalt-normal.jpg) from a CC0 scan.

    python tools/make_asphalt_grain.py <asphalt_pit_lane diffuse 2k> <nor_gl 2k>

Source: Poly Haven "asphalt_pit_lane" (CC0, 2 m x 2 m).  Everything wider than a few stones is
divided out, so the tile holds only grain: no stain, seam or crack that could repeat down a
street.  Those come from evidence instead (world_pavement, world_defects).
Grain is stored as .5 x (stone / average) per channel, linear.
"""
import sys

import numpy as np
from PIL import Image

N, SOFT = 1024, 14      # output pixels (2 mm each); gaussian (pixels) above which variation is removed


def blur(a, s):
    f = np.fft.rfft2(a, axes=(0, 1))
    y, x = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
    g = np.exp(-2 * (np.pi * s) ** 2 * (x * x + y * y))
    return np.fft.irfft2(f * (g[..., None] if a.ndim == 3 else g), a.shape[:2], axes=(0, 1))   # wraps: the tile stays seamless


def load(path):
    return np.asarray(Image.open(path).convert('RGB').resize((N, N), Image.LANCZOS), float) / 255


def main(colour, normal):
    lin = load(colour) ** 2.2
    ratio = lin / np.maximum(blur(lin, SOFT), .01)
    lum = ratio @ [.2126, .7152, .0722]
    spread = np.sqrt(blur((lum - 1) ** 2, SOFT * 3))                 # same contrast everywhere, or bald spots repeat
    ratio = 1 + (ratio - 1) * (spread.mean() / np.maximum(spread, .02))[..., None]
    ratio /= ratio.mean((0, 1))
    n = load(normal)[..., :2] * 2 - 1
    n -= blur(n, SOFT)
    s2 = np.sqrt(blur((n ** 2).sum(-1), SOFT * 3))
    n *= (s2.mean() / np.maximum(s2, .01))[..., None]
    out = np.concatenate([n * .5 + .5, np.full(n.shape[:2] + (1,), .5)], -1)
    Image.fromarray((np.clip(ratio * .5, 0, 1) * 255 + .5).astype(np.uint8)).save('vendor/asphalt-grain.jpg', quality=86)
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save('vendor/asphalt-normal.jpg', quality=84)
    print('grain contrast', round(float(lum.std()), 3), 'normal', round(float(n.std()), 3))


if __name__ == '__main__':
    main(*sys.argv[1:3])
