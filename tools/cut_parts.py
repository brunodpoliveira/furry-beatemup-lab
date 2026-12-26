# Cut AI character pictures into cutout parts. Coordinates are in source pixels. Both figures face left,
# so every piece is mirrored to face right. A limb piece is a capsule around its bone (round joint ends).
# A rigid piece (head, chest, pelvis) is a box, with one piece for each view angle.
import json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

def load(path, scale):
    src = Image.open(path).convert('RGB')
    big = src.resize((src.width * scale, src.height * scale), Image.LANCZOS) if scale > 1 else src
    a = np.asarray(big).astype(np.float32)
    bg = a[4:12, 4:12].reshape(-1, 3).mean(axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(axis=2))
    alpha = np.clip((dist - 22) / 22, 0, 1)
    al = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))
    return np.dstack([np.asarray(big), np.asarray(al)])

SIDE_H, F34_H = 485, 995      # figure height in each picture, in source pixels
K = 1.3 * 1.78                # limbs are drawn 30% wider: the skeleton is taller than the picture figures
SOURCES = [
  dict(file='art/turn_1.png', scale=2, parts={
    'head':   dict(view='side', box=(20, 0, 150, 127), A=(88, 122), B=(88, 50), bone=0.24),
    'chest':  dict(view='side', box=(36, 122, 104, 214), A=(87, 197), B=(95, 133), bone=0.24),
    'pelvis': dict(view='side', box=(40, 188, 104, 290), A=(78, 268), B=(87, 197), bone=0.28),
  }),
  dict(file='art/tpose_1.png', scale=1, parts={
    'head':     dict(view='f34', box=(398, 8, 612, 260), A=(520, 252), B=(520, 112), bone=0.24),
    'chest':    dict(view='f34', box=(424, 244, 548, 424), A=(503, 385), B=(515, 270), bone=0.24),
    'pelvis':   dict(view='f34', box=(398, 372, 546, 568), cut=[(380, 545, 406, 650)], A=(490, 520), B=(503, 385), bone=0.28),
    'neck':     dict(view='side', cap=30, A=(522, 266), B=(518, 236), mpp=K / F34_H),
    'upperArm': dict(view='side', cap=31, cut=[(587, 250, 640, 378)], A=(562, 302), B=(575, 440), mpp=K / F34_H),
    'forearm':  dict(view='side', cap=29, A=(575, 440), B=(578, 572), mpp=K / F34_H),
    'hand':     dict(view='side', cap=33, cut=[(584, 616, 660, 720)], A=(578, 574), B=(566, 630), mpp=K / F34_H),
    'thigh':    dict(view='side', cap=76, cut=[(549, 600, 700, 900), (360, 540, 412, 650)], A=(478, 568), B=(500, 748), mpp=0.6 * K / F34_H),
    'shin':     dict(view='side', cap=38, A=(489, 750), B=(487, 936), mpp=0.95 * K / F34_H),
    'foot':     dict(view='side', cap=46, A=(515, 948), B=(440, 985), mpp=0.8 * K / F34_H),
    'tail1':    dict(view='side', cap=58, cut=[(380, 560, 549, 900)], A=(585, 648), B=(600, 712), mpp=0.9 * K / F34_H),
    'tail2':    dict(view='side', cap=66, cut=[(380, 560, 549, 900)], A=(600, 704), B=(598, 826), mpp=0.9 * K / F34_H),
  }),
]

meta = {}
cells = []
for srcdef in SOURCES:
    S = srcdef['scale']
    rgba = load(srcdef['file'], S)
    H, W = rgba.shape[:2]
    for name, d in srcdef['parts'].items():
        A = np.array(d['A'], np.float32) * S
        B = np.array(d['B'], np.float32) * S
        if 'cap' in d:
            R = d['cap'] * S
            x0, y0 = int(max(min(A[0], B[0]) - R, 0)), int(max(min(A[1], B[1]) - R, 0))
            x1, y1 = int(min(max(A[0], B[0]) + R, W)), int(min(max(A[1], B[1]) + R, H))
        else:
            x0, y0, x1, y1 = [v * S for v in d['box']]
        piece = rgba[y0:y1, x0:x1].copy()
        if 'cap' in d:
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            ab = B - A
            t = np.clip(((xx - A[0]) * ab[0] + (yy - A[1]) * ab[1]) / float(ab @ ab), 0, 1)
            dd = np.hypot(xx - (A[0] + t * ab[0]), yy - (A[1] + t * ab[1]))
            piece[..., 3] = (piece[..., 3] * np.clip((R - dd) / 2 + 0.5, 0, 1)).astype(np.uint8)
        for cx0, cy0, cx1, cy1 in d.get('cut', []):
            px0, py0 = max(cx0 * S - x0, 0), max(cy0 * S - y0, 0)
            px1, py1 = min(cx1 * S - x0, piece.shape[1]), min(cy1 * S - y0, piece.shape[0])
            if px1 > px0 and py1 > py0:
                piece[py0:py1, px0:px1, 3] = 0
        piece = piece[:, ::-1]
        w = piece.shape[1]
        pa = [float(w - 1 - (A[0] - x0)), float(A[1] - y0)]
        pb = [float(w - 1 - (B[0] - x0)), float(B[1] - y0)]
        mpp = d['bone'] / float(np.hypot(pb[0] - pa[0], pb[1] - pa[1])) if 'bone' in d else d['mpp'] / S
        fn = f"{name}_{d['view']}.png"
        Image.fromarray(piece, 'RGBA').save('art/ai2d/' + fn)
        meta.setdefault(name, {})[d['view']] = {'file': fn, 'A': pa, 'B': pb, 'mpp': mpp}
        c = Image.new('RGBA', (piece.shape[1], piece.shape[0]), (200, 60, 200, 255))
        c.alpha_composite(Image.fromarray(piece, 'RGBA'))
        dr = ImageDraw.Draw(c)
        dr.ellipse([pa[0] - 5, pa[1] - 5, pa[0] + 5, pa[1] + 5], fill=(255, 0, 0, 255))
        dr.ellipse([pb[0] - 5, pb[1] - 5, pb[0] + 5, pb[1] + 5], fill=(0, 255, 0, 255))
        cells.append(c)
json.dump(meta, open('art/ai2d/parts.json', 'w'), indent=1)
sheet = Image.new('RGBA', (sum(c.width for c in cells) + 8 * len(cells), max(c.height for c in cells)), (40, 40, 40, 255))
x = 0
for c in cells:
    sheet.paste(c, (x, 0)); x += c.width + 8
sheet.save('art/ai2d_sheet.png')
print('pieces', len(cells), 'sheet', sheet.size)
